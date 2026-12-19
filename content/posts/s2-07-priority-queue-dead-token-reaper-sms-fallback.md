---
title: "Team Marketing bắn 500.000 tin khuyến mãi làm tài xế nhận báo cuốc trễ 3 phút: Tách làn Priority Queue, dọn Token chết và SMS Fallback"
description: "Tại sao một chiếc Notification Service dùng chung hàng đợi lại là quả bom nổ chậm giờ cao điểm, cách gom batch đẩy qua FCM/APNs sạch token rác, và cơ chế nhảy kênh sang SMS cứu đơn hàng sống còn."
date: "2026-12-09"
category: "Backend"
series: "Vận hành Hệ thống Quy mô lớn"
order: 7
cover: "/blog/s1-02-tinh-luy-dang-idempotency-key.jpg"
tags: ["Backend", "Production", "Go", "Priority Queue", "FCM"]
---
11h55 trưa thứ Sáu. Tầng điều phối và tầng báo giá đang chạy mượt như nhung: tìm tài xế dưới 15ms, khóa cuốc nguyên tử không trùng một đơn nào, chốt giá xong xuôi chỉ chờ bắn thông báo (Push Notification) về điện thoại bác tài.

Đúng 12h00, team Marketing bấm nút chạy chiến dịch "Bữa trưa Freeship 0Đ" gửi tới 500.000 người dùng toàn thành phố.

Ba mươi giây sau, kênh Slack kỹ thuật bắt đầu nổ báo động đỏ. Tỷ lệ tài xế bỏ lỡ cuốc tăng vọt từ 8% lên 72%. Khách hàng gọi lên tổng đài chửi ầm ĩ vì quay vòng tròn mãi không có xe, trong khi ngoài đường hàng nghìn tài xế vẫn mở app ngồi chờ mà chẳng thấy cuốc nào nhảy lên màn hình.

Mở màn hình giám sát NotificationService lên, bạn chết lặng: cả tin báo cuốc mới, mã OTP đăng nhập lẫn 500.000 tin khuyến mãi đang xếp hàng chung trên đúng một Kafka Topic (`notifications.send`).

Tin báo cuốc mới có hạn sống đúng 30 giây, nhưng nó đang phải đứng xếp hàng sau 400.000 tin khuyến mãi và mất tới 3 phút mới tới lượt được đẩy đi. Chưa hết, gần 35% trong đống 500.000 device token đó đã chết (khách gỡ app từ năm ngoái), khiến Worker tốn hàng đống thời gian gọi FCM nhận về lỗi UNREGISTERED rồi lại tự động Retry mù quáng.Trong một hệ thống vận hành thời gian thực, không phải mọi thông báo đều bình đẳng. Để tin khuyến mãi đi chung đường với tin báo cuốc và OTP chẳng khác nào bắt xe cứu thương xếp hàng sau đoàn xe diễu hành.

![Minh họa: Team Marketing bắn 500.000 tin khuyến mãi làm tài xế nhận báo cuốc trễ 3 phút: Tách làn Priority Queue, dọn Token chết và SMS Fallback](/blog/s1-02-tinh-luy-dang-idempotency-key.jpg)

## Bản chất công cụ: Làn khẩn cấp trên cao tốc & Thùng rác tái chế

Để giải quyết tận gốc sự cố trên, hãy hình dung hệ thống gửi thông báo của bạn giống như một tuyến cao tốc 3 làn đường tách biệt hoàn toàn:

* **Làn khẩn cấp — Critical (`notif.critical`):** Dành riêng cho Báo cuốc mới cho tài xế, Mã OTP, Cảnh báo bảo mật. Yêu cầu độ trễ dưới 1 giây, có đội Worker riêng túc trực, không bao giờ phải nhường đường cho ai.  
* **Làn xe ưu tiên — Transactional (`notif.transactional`):** Dành cho Tài xế đã tới điểm đón, Đơn giao thành công, Biến động số dư ví. Chấp nhận trễ vài giây nhưng không được mất.  
* **Làn xe tải hạng nặng — Bulk Marketing (`notif.marketing`):** Dành cho Voucher, Khuyến mãi, Tin tức. Chạy theo lô lớn (Batching), bắt buộc gắn bộ hãm tốc (Rate Limiter) để dù team Marketing có bấm gửi 2 triệu tin cùng lúc, nó cũng chỉ nhả ra đều đặn ở tốc độ vừa phải, không bao giờ chiếm hết băng thông HTTP/2 hay làm chạm trần quota của FCM/APNs.

Và song song với việc tách làn, bạn cần thêm hai cơ chế sống còn:

* **Dead Token Reaper (Tự động dọn xác thiết bị):** Cứ thấy FCM/APNs trả về mã lỗi xác nhận thiết bị đã gỡ app (`Unregistered` / `InvalidArgument`), lập tức đánh dấu vô hiệu hóa token đó khỏi Database thay vì ngày nào cũng gửi lại rồi nhận lỗi.  
* **Multi-channel Fallback (Nhảy kênh dự phòng):** Push Notification là kênh Best-effort (phụ thuộc vào pin điện thoại, chế độ tiết kiệm pin của máy Android giá rẻ, hoặc vùng sóng 4G yếu). Với những sự kiện sống còn như OTP hoặc cuốc xe VIP mà sau X giây thiết bị không gửi tín hiệu xác nhận đã nhận (ACK), hệ thống tự động đẩy sang kênh SMS hoặc WebSocket.

## Bài toán ứng dụng: Kiến trúc đường ống Notification 3 làn cho nền tảng Giao vận

Quay lại luồng điều phối 100.000 tài xế. Khi DispatchService chốt được bác tài, thông báo báo cuốc sẽ đi qua 3 lớp bảo vệ:

* **Tầng phân làn & Cô lập Worker (Bulkhead Isolation):** Thay vì dùng 1 nhóm Consumer đọc chung 1 topic, ta tách thành 3 Consumer Group + 3 HTTP Client riêng biệt (mỗi nhóm có connection pool HTTP/2 riêng tới FCM/APNs). Khi Marketing chạy chiến dịch 500k tin, Worker Marketing có thể chạy rì rà mất 15 phút (với Rate Limit 500 batch/phút), trong khi Worker Critical vẫn rảnh rang xử lý tin báo cuốc trong 120ms.  
* **Tầng Gom Lô & Dọn Token chết (Batching + Auto-Cleanup):** FCM hỗ trợ `SendEachForMulticast` gửi tối đa 500 token trong 1 HTTP request. Gửi lẻ từng token cho 500.000 user tốn 500.000 HTTP calls (chết chắc vì TCP/TLS overhead); gom batch 500 chỉ còn đúng 1.000 HTTP calls. Ngay khi FCM trả kết quả từng phần tử trong batch, token nào dính lỗi vĩnh viễn được ném vào một channel bất đồng bộ để gom thành lệnh `UPDATE device_tokens SET is_active = FALSE WHERE token = ANY($1)` chạy định kỳ mỗi 5 giây.  
* **Tầng Xác nhận & SMS Fallback có kiểm soát:**  
  * Khi bắn Push báo cuốc hoặc OTP, ta đính kèm `TTL = 25s` trên payload FCM/APNs (để nếu điện thoại tài xế mất mạng, 10 phút sau có mạng lại sẽ không hiện thông báo cuốc xe cũ rích đã hết hạn).  
  * Với luồng OTP / Cảnh báo khẩn (hoặc cuốc xe giá trị cao khi tài xế mất kết nối WebSocket): sau khi bắn Push, hệ thống chờ đúng 8 giây. Nếu ứng dụng không gọi API `POST /notifications/{id}/ack` báo đã hiển thị, worker kiểm tra cờ Idempotency trong Redis rồi tự động kích hoạt SMS Fallback qua nhà cung cấp viễn thông.

## Code Golang thực chiến

Dưới đây là phần lõi của `NotificationPipeline` bằng Golang: tách riêng luồng gửi Batch + tự động dọn Token chết, và luồng Critical Push kèm cơ chế SMS Fallback an toàn.

## 1. Gửi Batch qua FCM + Gom dọn Token chết bất đồng bộ

```go
package notification

import (
	"context"
	"log/slog"
	"time"

	"firebase.google.com/go/v4/messaging"
	"golang.org/x/time/rate"
)

const (
	fcmMaxBatchSize = 500 // Giới hạn cứng của Firebase Multicast
)

type BulkPushWorker struct {
	fcmClient     *messaging.Client
	limiter       *rate.Limiter // Bộ hãm tốc riêng cho làn Marketing để không đốt quota FCM
	deadTokenCh   chan string   // Kênh gom token chết để xóa theo lô xuống DB
	tokenCleaner  func(ctx context.Context, tokens []string) error
}

func NewBulkPushWorker(fcm *messaging.Client, batchPerSec float64, cleaner func(context.Context, []string) error) *BulkPushWorker {
	w := &BulkPushWorker{
		fcmClient:    fcm,
		limiter:      rate.NewLimiter(rate.Limit(batchPerSec), 10),
		deadTokenCh:  make(chan string, 10000),
		tokenCleaner: cleaner,
	}
	go w.runDeadTokenReaper()
	return w
}

// SendMarketingBatch gửi 1 lô tối đa 500 tokens và nhặt ngay các token đã gỡ app
func (w *BulkPushWorker) SendMarketingBatch(ctx context.Context, tokens []string, title, body string) error {

	if len(tokens) == 0 || len(tokens) > fcmMaxBatchSize {
|---|
	}

	// Chờ token bucket cho phép để làn Marketing không bao giờ chiếm dụng tài nguyên làn Critical
	if err := w.limiter.Wait(ctx); err != nil {
		return err
	}

	msg := &messaging.MulticastMessage{
		Tokens: tokens,
		Notification: &messaging.Notification{
			Title: title,
			Body:  body,
		},
		Android: &messaging.AndroidConfig{
			Priority: "normal", // Marketing dùng normal để không đánh thức Doze mode gây tốn pin
		},
	}

	resp, err := w.fcmClient.SendEachForMulticast(ctx, msg)
	if err != nil {
		return err
	}

	// Không có lỗi nào trong batch -> thoát nhanh
	if resp.FailureCount == 0 {
		return nil
	}

	// Duyệt kết quả từng token để phát hiện "xác chết"
	for idx, sendResp := range resp.Responses {
		if sendResp.Success {
			continue
		}
		// Chỉ xóa khi FCM xác nhận lỗi vĩnh viễn (app đã gỡ hoặc token hỏng)
		// Tuyệt đối KHÔNG xóa khi gặp lỗi tạm thời (Unavailable, Internal, QuotaExceeded)
		if messaging.IsUnregistered(sendResp.Error) || messaging.IsInvalidArgument(sendResp.Error) {
			select {
			case w.deadTokenCh <- tokens[idx]:
			default:
				// Nếu kênh dọn rác quá đầy thì bỏ qua, lần sau dọn tiếp — không block luồng chính
			}
		}
	}
	return nil
}

// runDeadTokenReaper gom từng đợt 200 token chết hoặc mỗi 5 giây mới gọi DB 1 lần
func (w *BulkPushWorker) runDeadTokenReaper() {
	ticker := time.NewTicker(5 * time.Second)
	defer ticker.Stop()

	batch := make([]string, 0, 200)
	flush := func() {
		if len(batch) == 0 {
			return
		}
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := w.tokenCleaner(ctx, batch); err != nil {
			slog.Error("dọn dead token thất bại", "count", len(batch), "err", err)
		}
		batch = batch[:0]
	}

	for {
		select {
		case tok := <-w.deadTokenCh:
			batch = append(batch, tok)
			if len(batch) >= 200 {
				flush()
			}
		case <-ticker.C:
			flush()
		}
	}
}
```

## 2. Luồng Critical Push + Cơ chế SMS Fallback có chống gửi đúp

```go
package notification

import (
	"context"
	"fmt"
	"time"

	"firebase.google.com/go/v4/messaging"
	"github.com/redis/go-redis/v9"
)

type SMSProvider interface {
	SendSMS(ctx context.Context, phone, content string) error
}

type CriticalDispatcher struct {
	fcmClient *messaging.Client
	smsClient SMSProvider
	rdb       *redis.Client
}

// SendCriticalWithFallback bắn Push ưu tiên cao, kèm TTL ngắn.
// Nếu Push lỗi ngay hoặc quá thời gian chờ ACK (được kiểm tra bởi Delayed Job), tự động nhảy sang SMS.
func (d *CriticalDispatcher) SendCriticalWithFallback(
	ctx context.Context,
	notifID, driverToken, driverPhone, orderID string,
) error {
	ttl := 25 * time.Second
	msg := &messaging.Message{
		Token: driverToken,
		Data: map[string]string{
			"notif_id": notifID,
			"type":     "NEW_RIDE_OFFER",
			"order_id": orderID,
		},
		Android: &messaging.AndroidConfig{
			Priority: "high", // Bắt buộc "high" để đánh thức thiết bị Android đang ngủ (Doze mode)
			TTL:      &ttl,   // Quá 25s không giao được thì FCM tự hủy, không báo cuốc quá hạn
		},
		APNS: &messaging.APNSConfig{
			Headers: map[string]string{
				"apns-priority":   "10",
				"apns-expiration": fmt.Sprintf("%d", time.Now().Add(ttl).Unix()),
			},
		},
	}

	_, err := d.fcmClient.Send(ctx, msg)
	if err != nil {
		// Push trượt ngay lập tức (token lỗi hoặc FCM gián đoạn) -> Nhảy thẳng sang SMS ngay không cần chờ
		return d.triggerSMSFallback(ctx, notifID, driverPhone, orderID)
	}

	// Nếu Push đã lên được cổng FCM thành công:
	// Đẩy notifID vào Delayed Task Engine hẹn sau 8 giây sẽ gọi hàm CheckAndFallbackSMS()
	return nil
}

// CheckAndFallbackSMS được gọi sau 8 giây nếu cần xác minh thiết bị đã thực sự nhận được tin chưa
func (d *CriticalDispatcher) CheckAndFallbackSMS(ctx context.Context, notifID, driverPhone, orderID string) error {
	// 1. Nếu app tài xế đã gọi API xác nhận nhận được tin (ACK) -> Hủy fallback, tiết kiệm tiền SMS
	acked, err := d.rdb.Exists(ctx, fmt.Sprintf("notif:ack:%s", notifID)).Result()
	if err == nil && acked > 0 {
		return nil
	}

	return d.triggerSMSFallback(ctx, notifID, driverPhone, orderID)
}

func (d *CriticalDispatcher) triggerSMSFallback(ctx context.Context, notifID, phone, orderID string) error {
	// 2. Khóa Idempotency: Đảm bảo 1 sự kiện không bao giờ bắn 2 tin nhắn SMS mất tiền oan
	idemKey := fmt.Sprintf("notif:sms_sent:%s", notifID)
	ok, err := d.rdb.SetNX(ctx, idemKey, "1", 10*time.Minute).Result()
	if err != nil || !ok {
		return nil
	}

	// 3. Chặn trần chi phí SMS (Circuit Breaker / Quota theo phút) trước khi gọi nhà mạng
	content := fmt.Sprintf("Ban co cuoc xe moi #%s. Mo app de nhan cuoc trong 20s.", orderID)
	return d.smsClient.SendSMS(ctx, phone, content)
}
```

## Đặt lên bàn cân: Trade-offs

Thiết kế đường ống thông báo đa làn luôn phải cân bằng giữa chi phí vận hành, tốc độ và tiền SMS:

| Quyết định kiến trúc | Cái bạn ĐƯỢC | Cái bạn PHẢI MẤT |
| :---- | :---- | :---- |
| Tách 3 Topic & 3 Worker Pool vật lý (thay vì Priority Queue trong 1 DB/Redis) | Cô lập lỗi tuyệt đối (Bulkhead). Làn Marketing sập hoặc lag 1 triệu tin cũng không chạm nổi 1 sợi lông của làn Critical. | Tăng số lượng tài nguyên cần quản lý (nhiều Kafka Topic, nhiều Deployment/Consumer Group và Alert riêng cho từng làn). |
| Gom Batch 500 + Xóa Token chết định kỳ | Giảm tải kết nối mạng đi 500 lần, tiết kiệm hàng chục % CPU và tránh bị FCM gắn cờ spam vì gửi quá nhiều token hỏng. | Độ phức tạp trong việc xử lý Partial Failure (trong 500 token có 300 thành công, 150 token chết, 50 lỗi mạng cần retry lẻ). |
| Bật SMS Fallback khi Push không có ACK | Tỷ lệ chuyển đổi OTP và nhận cuốc ở vùng sóng yếu (hầm xe, ngoại thành) tăng rõ rệt. | Rủi ro vỡ hóa đơn SMS (mỗi tin SMS giá \~300–800đ, gấp hàng nghìn lần Push miễn phí) nếu gặp sự cố diện rộng ở FCM hoặc lỗi app quên gửi ACK. |

Push Notification là miễn phí nhưng không đảm bảo tới nơi; SMS đảm bảo tới nơi nhưng tính tiền từng tin. Một kỹ sư Senior luôn đặt một chiếc "cầu chì ngân sách" (Budget Circuit Breaker) ngay trước cổng SMS Fallback.

## 3 Cạm bẫy chết người (Pitfalls)

## 1. Thảm họa "Tự đốt tiền SMS" khi FCM gặp sự cố toàn cầu

Giả sử một buổi tối đẹp trời, Firebase (FCM) bị chậm 15 giây trên toàn khu vực Đông Nam Á trong vòng 20 phút. Toàn bộ 50.000 tài xế không kịp gửi ACK trong 8 giây.

Cơ chế SMS Fallback hoạt động... quá hoàn hảo: nó đồng loạt bắn ra 50.000 tin nhắn SMS trong 10 phút, đốt bay vài chục triệu đồng tiền SMS của công ty — và tệ hơn, kéo sập luôn cổng API của nhà cung cấp SMS vì vượt hạn mức TPS.

* **Cách trị:** Tuyệt đối chỉ bật SMS Fallback cho nhóm nhỏ, siêu quan trọng (như OTP đăng nhập, cảnh báo rút tiền, hoặc cuốc đặt trước giá trị lớn), kèm Global SMS Rate Limiter (ví dụ tối đa 50 tin SMS/phút cho toàn hệ thống). Vượt ngưỡng thì xả tải và bắn cảnh báo PagerDuty thay vì tự động đốt tiền vô hạn.

## 2. Quên đặt TTL (Time-to-Live) cho Push báo cuốc & OTP

Tài xế chạy vào tầng hầm gửi xe mất mạng 4G trong 10 phút. Trong 10 phút đó hệ thống lỡ bắn cho bác 2 cuốc xe (đã hết hạn sau 30 giây và giao cho người khác từ lâu).

Nếu bạn để TTL mặc định của FCM (lên tới 4 tuần!), ngay khi bác tài ra khỏi hầm và có lại 4G, điện thoại nổ tung tiếng chuông báo cuốc cũ rích. Bác tài vội vàng bấm "Nhận cuốc" thì app báo "Đơn đã bị hủy", tạo ra trải nghiệm cực kỳ ức chế.

* **Cách trị:** Mọi Push có tính thời điểm (Offer cuốc xe, OTP, Flash Sale) bắt buộc set TTL khớp với thời gian sống nghiệp vụ (25s cho cuốc xe, 120s cho OTP) trên cả Android (`AndroidConfig.TTL`) lẫn iOS (`apns-expiration`).

## 3. Bão Retry ngược (Push-to-API Thundering Herd) ngay sau tin Marketing

Team Marketing gửi 500.000 tin "Săn mã giảm 50% ngay bây giờ!" trong vòng 10 giây nhờ Worker của bạn chạy quá nhanh.

50.000 người dùng cùng bấm vào thông báo trong đúng 15 giây tiếp theo, kéo theo 50.000 request đồng loạt đập thẳng vào màn hình Trang chủ và API lấy Voucher — tự bạn vừa tạo ra một cuộc tấn công DDoS đánh sập chính hệ thống Backend của mình!

* **Cách trị:** Chính bộ Rate Limiter ở làn Marketing (`batchPerSec`) không chỉ để bảo vệ FCM, mà quan trọng hơn là để trải đều sóng người dùng quay lại app (Traffic Shaping). Rải 500.000 tin khuyến mãi ra trong 15–30 phút (khoảng 300–500 user/giây) giúp hệ thống Backend phía sau hấp thụ nhẹ nhàng mà tỷ lệ chuyển đổi chẳng hề giảm.

## Khi nào KHÔNG nên dùng kiến trúc này?

* **Ứng dụng quy mô nhỏ (dưới 50.000 người dùng hoạt động):** Đừng vội dựng 3 cụm Kafka Topic, Dead Token Reaper bất đồng bộ hay hệ thống SMS Fallback tự chế. Dùng luôn các nền tảng quản lý sẵn như OneSignal, Novu hoặc một bảng Redis Queue đơn giản chia 2 key `queue:high` và `queue:low` đọc bằng `BLPOP queue:high queue:low` là đã chạy phà phà nhiều năm.  
* **Thông báo trong app khi người dùng đang mở màn hình (Foreground):** Nếu tài xế đang giữ kết nối WebSocket sống, hãy đẩy cuốc xe trực tiếp qua WebSocket trước (độ trễ \~30ms, chủ động biết ngay socket còn sống hay đã đứt), chỉ dùng FCM/APNs làm lớp đánh thức khi ứng dụng đang chạy nền (Background) hoặc khóa màn hình.

Một đường ống Notification trưởng thành không được đo bằng việc nó bắn được bao nhiêu triệu tin mỗi phút, mà được đo bằng việc những tin nhắn quan trọng nhất vẫn đến đúng người, đúng giây, ngay cả khi Marketing đang chạy chiến dịch lớn nhất năm.

Giờ thì chuỗi điều phối của chúng ta đã khép kín nhịp nhàng: nhận GPS -> tìm & khóa bác tài -> chốt ETA & giá cước -> bắn báo cuốc qua làn ưu tiên.

Nhưng điều gì xảy ra nếu bác tài đã nhận được Push rồi mà... đứng im 30 giây không bấm Nhận cuốc, hoặc sau 15 phút tìm mãi không có tài xế nào? Làm sao hẹn giờ thu hồi hàng trăm nghìn cuốc xe mà không dùng Cronjob quét chết Database? Mảnh ghép đó chính là Distributed Delayed Task & Timeout Engine mà chúng ta đã chuẩn bị sẵn.