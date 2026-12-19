---
title: "Bài 2: Một message lỗi làm tắc cả triệu đơn hàng: Xử lý Poison Pill, Consumer Lag và sự kiện đến sai thứ tự"
description: "Series 1 đã giúp bạn đẩy event ra khỏi Database an toàn bằng Transactional Outbox. Còn đây là những cú tát thực tế ở phía Consumer khi chỉ một bản ghi lỗi đủ sức kéo sập cả đường ống xử lý đơn hàng."
date: "2026-11-28"
category: "Production"
series: "Vận hành Hệ thống Quy mô lớn"
order: 2
cover: "/blog/s1-03-transactional-outbox-pattern.jpg"
tags: ["Production", "System Design", "Go", "Messaging", "DLQ"]
---
12h15 trưa thứ Ba, đỉnh điểm giờ đặt cơm và giao hàng siêu tốc. Hệ thống vẫn nhận đơn mới ầm ầm, nhưng toàn bộ màn hình app khách hàng đứng im ở trạng thái *"Đang tìm tài xế"* suốt 20 phút.

Tài xế đã giao xong hộp cơm, khách đã ăn xong, nhưng ví tài xế vẫn chưa được cộng tiền. Mở Grafana lên kiểm tra, đường biểu đồ **Consumer Lag** trên Kafka dựng đứng như một bức tường, vọt từ `0` lên `1.200.000` message tồn đọng.

Chui vào đọc log của Consumer, cả team chết lặng: thủ phạm chỉ là **duy nhất một đơn hàng** từ đối tác tích hợp gửi sai kiểu dữ liệu (`delivery_fee` là chuỗi `"15000"` thay vì số nguyên).

Consumer đọc trúng bản ghi đó, parse JSON lỗi, văng error rồi không commit offset. Kafka tưởng Consumer gặp trục trặc tạm thời nên gửi lại đúng message đó ở nhịp đọc kế tiếp — khóa cứng hoàn toàn cả partition trong một vòng lặp vô tận.

Hoảng quá, một bạn trong team vội cấu hình tăng gấp 3 số Pod Consumer và mở goroutine pool xử lý song song để xả nhanh đống tồn đọng. Lag tụt xuống thần tốc, nhưng 10 phút sau tổng đài cháy máy: hàng trăm đơn đã *"Giao thành công"* (`DELIVERED`) bất ngờ nhảy ngược trạng thái về *"Tài xế đang lấy hàng"* (`PICKED_UP`).

> Đẩy được message vào hàng đợi mới chỉ là một nửa chặng đường. Một đường ống bất đồng bộ chưa biết cách "nuốt trôi" dữ liệu bẩn và sự kiện đến trễ là một quả bom nổ chậm chờ đúng giờ cao điểm để phát nổ.

---

![Minh họa: Một message lỗi làm tắc cả triệu đơn hàng: Xử lý Poison Pill, Consumer Lag và sự kiện đến sai thứ tự](/blog/s1-03-transactional-outbox-pattern.jpg)

### Tại sao một bản ghi lỗi lại làm tắc cả băng chuyền?

Hãy hình dung một làn thu ngân siêu thị chỉ có đúng một nhân viên đứng quét mã vạch.

Phía sau là 500 vị khách đang xếp hàng dài chờ tính tiền. Bất ngờ vị khách đầu hàng đặt lên băng chuyền một hộp sữa bị rách mã vạch, máy không quét nổi.

Thay vì mời vị khách đó đứng nép sang quầy dịch vụ khách hàng để giải quyết riêng, nhân viên thu ngân cứ đứng bấm máy quét đi quét lại đúng hộp sữa đó suốt hai tiếng đồng hồ.

Kết quả là 499 vị khách hoàn toàn bình thường phía sau đứng chôn chân tại chỗ, đồ đông lạnh chảy nước hết cả giỏ.

Trong thế giới Message Queue (Kafka, RabbitMQ, SQS), hộp sữa rách mã vạch đó là **Poison Pill** (viên thuốc độc), còn cảnh 499 người phía sau tắc cứng chính là **Head-of-line Blocking** (tắc nghẽn đầu hàng).

---

### Bài toán 1: Phân loại lỗi & Tách luồng bằng Retry Topic + Dead Letter Queue (DLQ)

Sai lầm phổ biến nhất khi viết Consumer là đánh đồng mọi lỗi vào cùng một kịch bản retry mù quáng.

Trên Production, lỗi ở phía Consumer luôn chia làm hai nhóm rõ rệt với cách ứng xử trái ngược nhau hoàn toàn:

1. **Lỗi vĩnh viễn (Non-retryable / Poison Pill):** Sai cú pháp JSON, thiếu trường bắt buộc, vi phạm ràng buộc nghiệp vụ. Loại này bạn có thử lại 1.000 lần nữa nó vẫn chết y hệt. Cách duy nhất là đá thẳng sang **Dead Letter Queue (DLQ)**, commit offset và đi tiếp ngay lập tức.
2. **Lỗi tạm thời (Transient Error):** Database bị timeout chớp nhoáng, Redis mất kết nối 2 giây, hoặc dịch vụ đối tác trả về `503`. Loại này có cơ hội thành công nếu thử lại sau một khoảng giãn cách.

Nhưng **thử lại ở đâu** mới là thứ phân định hệ thống sống hay chết.

Tuyệt đối đừng dùng `time.Sleep` rồi lặp retry ngay trong vòng lặp chính của Consumer. Làm vậy đồng nghĩa bạn vẫn đang chặn đứng hàng nghìn đơn hàng sạch nằm phía sau trong cùng partition.

Kiến trúc chuẩn thực chiến là mô hình **Non-blocking Delayed Retry**:

*   **Main Topic (`order.events`):** Consumer đọc và xử lý nhanh nhất có thể. Gặp lỗi tạm thời → đẩy bản sao message (kèm metadata `retry_count = 1` và thời điểm được phép chạy lại) sang `order.events.retry.5s`, rồi **commit offset ngay** để giải phóng làn chính.
*   **Retry Topics (`retry.5s` → `retry.30s` → `retry.5m`):** Một nhóm Consumer tách biệt đọc các topic này theo chiến lược **Exponential Backoff + Jitter**. Nếu hết hạn mức thử lại (ví dụ 3 lần) mà vẫn thất bại → chuyển sang `order.events.dlq`.
*   **Dead Letter Queue (`order.events.dlq`):** Kho cách ly riêng cho các Poison Pill. Hệ thống lập tức bắn cảnh báo để kỹ sư kiểm tra, vá lỗi dữ liệu/code rồi chủ động phát lại (Replay).

---

### Bài toán 2: Event đến sai thứ tự & Hàng rào State Machine Guard

Xử lý xong Poison Pill, ta quay lại thảm họa thứ hai ở đầu bài: **tại sao đơn đã `DELIVERED` lại bị lùi ngược về `PICKED_UP`?**

Nhiều anh em tin rằng chỉ cần đặt `Partition Key = order_id` trên Kafka là mọi event của cùng một đơn hàng chắc chắn sẽ chạy đúng thứ tự. Thực tế trên Production, **Out-of-order (sai thứ tự)** vẫn luôn rình rập vì 3 kịch bản rất đời thường:

*   Event `PICKED_UP` gặp lỗi DB timeout nên phải đi vòng qua `retry.30s`. Trong 30 giây chờ đợi đó, event `DELIVERED` đi thẳng đường chính và ghi vào DB trước. 30 giây sau, `PICKED_UP` quay lại và ghi đè lên.
*   App tài xế mất sóng 4G dưới hầm chung cư nên gói tin `PICKED_UP` bị đẩy lên server trễ hơn gói tin `DELIVERED`.
*   Team bật goroutine pool đa luồng bên trong một Consumer để xả Lag nhanh hơn, vô tình phá vỡ tính tuần tự của partition.

Nếu tầng Message Queue không thể bảo đảm thứ tự 100% trong mọi biến cố, hàng rào cuối cùng phải nằm ở **tầng Application và Database**.

Đừng bao giờ viết câu SQL ngây thơ kiểu:
`UPDATE orders SET status = $1 WHERE id = $2`

Thay vào đó, hãy dựng cùng lúc hai lớp khiên bảo vệ:

1. **Monotonic Version (`version` tăng dần):** Producer gắn số phiên bản sự kiện (`1, 2, 3...`) tăng dần theo từng lần thay đổi của đơn hàng. Consumer chỉ chấp nhận cập nhật nếu `event.Version` lớn hơn `db.Version` hiện tại; mọi event cũ hoặc bị gửi lặp đều bị bỏ qua êm đẹp.
2. **State Machine một chiều:** Khóa cứng tập trạng thái được phép chuyển tiếp (`CREATED` → `ASSIGNED` → `PICKED_UP` → `DELIVERED`). Khi đơn đã vào trạng thái kết thúc (`DELIVERED` hoặc `CANCELLED`), không một event nào được phép lôi nó quay ngược lại.

---

### Code minh họa bằng Golang chuẩn thực chiến

Đoạn code dưới đây mô phỏng trọn vẹn hai lớp phòng thủ của một Consumer xử lý trạng thái đơn giao vận: phân luồng Retry/DLQ không chặn partition và kiểm soát State Machine + Version ngay trong transaction PostgreSQL.

```go
package consumer

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"time"
)

// ErrNonRetryable đánh dấu lỗi dữ liệu bẩn hoặc vi phạm luật nghiệp vụ (Poison Pill).
// Gặp lỗi này tuyệt đối không retry, đẩy thẳng sang DLQ.
var ErrNonRetryable = errors.New("non-retryable error")

type OrderStatus string

const (
	StatusCreated   OrderStatus = "CREATED"
	StatusAssigned  OrderStatus = "ASSIGNED"
	StatusPickedUp  OrderStatus = "PICKED_UP"
	StatusDelivered OrderStatus = "DELIVERED"
	StatusCancelled OrderStatus = "CANCELLED"
)

// Bảng luật chuyển trạng thái một chiều (Finite State Machine).
// DELIVERED và CANCELLED là trạng thái cuối, không có lối ra.
var allowedTransitions = map[OrderStatus]map[OrderStatus]bool{
	StatusCreated:  {StatusAssigned: true, StatusCancelled: true},
	StatusAssigned: {StatusPickedUp: true, StatusCancelled: true},
	StatusPickedUp: {StatusDelivered: true, StatusCancelled: true},
}

type OrderEvent struct {
	OrderID   string      `json:"order_id"`
	NewStatus OrderStatus `json:"new_status"`
	Version   int64       `json:"version"` // Số thứ tự tăng dần do Producer gắn vào
}

type Message struct {
	Key        []byte
	Value      []byte
	RetryCount int
}

type Router interface {
	PublishToRetry(ctx context.Context, msg Message, nextRetry int, delay time.Duration) error
	PublishToDLQ(ctx context.Context, msg Message, reason string) error
}

type OrderEventConsumer struct {
	db            *sql.DB
	router        Router
	logger        *slog.Logger
	retryBackoffs []time.Duration // Ví dụ: []time.Duration{5*time.Second, 30*time.Second, 5*time.Minute}
}

// HandleMessage là điểm vào cho từng message đọc từ Kafka/RabbitMQ.
// Hàm chỉ trả về error khi bản thân thao tác đẩy sang Retry/DLQ cũng thất bại,
// nhờ đó Consumer luôn commit được offset và không bao giờ kẹt partition.
func (c *OrderEventConsumer) HandleMessage(ctx context.Context, msg Message) error {
	err := c.applyOrderTransition(ctx, msg.Value)
	if err == nil {
		return nil
	}

	// Nhánh 1: Poison Pill -> Cách ly ngay lập tức sang DLQ
	if errors.Is(err, ErrNonRetryable) {
		c.logger.Error("Phát hiện Poison Pill, chuyển thẳng sang DLQ", "err", err)
		return c.router.PublishToDLQ(ctx, msg, err.Error())
	}

	// Nhánh 2: Lỗi tạm thời (DB timeout, mất mạng) -> Chuyển sang Retry Topic kế tiếp
	if msg.RetryCount < len(c.retryBackoffs) {
		delay := c.retryBackoffs[msg.RetryCount]
		c.logger.Warn("Lỗi tạm thời, chuyển sang Retry Topic",
			"next_retry", msg.RetryCount+1,
			"delay", delay.String(),
			"err", err,
		)
		return c.router.PublishToRetry(ctx, msg, msg.RetryCount+1, delay)
	}

	// Đã thử hết hạn mức mà vẫn thất bại -> Đẩy sang DLQ để vận hành can thiệp
	c.logger.Error("Hết lượt retry, chuyển sang DLQ", "err", err)
	return c.router.PublishToDLQ(ctx, msg, "max retries exceeded: "+err.Error())
}

func (c *OrderEventConsumer) applyOrderTransition(ctx context.Context, payload []byte) error {
	var evt OrderEvent
	if err := json.Unmarshal(payload, &evt); err != nil {
		// Sai định dạng JSON chắc chắn là Poison Pill
		return fmt.Errorf("%w: invalid json payload: %v", ErrNonRetryable, err)
	}

	if evt.OrderID == "" || evt.Version <= 0 {
		return fmt.Errorf("%w: missing order_id or invalid version", ErrNonRetryable)
	}

	tx, err := c.db.BeginTx(ctx, nil)
	if err != nil {
		return err // Lỗi hạ tầng DB -> Transient Error (được phép retry)
	}
	defer tx.Rollback()

	var currentStatus OrderStatus
	var currentVersion int64

	// Khóa dòng đơn hàng để tránh 2 worker cập nhật trạng thái đè nhau cùng lúc
	const selectQuery = `SELECT status, version FROM orders WHERE id = $1 FOR UPDATE`
	err = tx.QueryRowContext(ctx, selectQuery, evt.OrderID).Scan(&currentStatus, &currentVersion)
	if errors.Is(err, sql.ErrNoRows) {
		// Event ASSIGNED có thể đến sớm hơn event CREATED vài trăm ms.
		// Trả về lỗi thường (Transient) để sang retry.5s chờ bản ghi kịp tạo.
		return fmt.Errorf("order %s chưa tồn tại trong DB, thử lại sau", evt.OrderID)
	}
	if err != nil {
		return err
	}

	// Lớp khiên 1: Chống trùng lặp (Idempotent) & bỏ qua event cũ đến trễ (Out-of-order)
	if evt.Version <= currentVersion {
		c.logger.Info("Bỏ qua event cũ hoặc bị lặp",
			"order_id", evt.OrderID,
			"event_version", evt.Version,
			"db_version", currentVersion,
		)
		return nil
	}

	// Lớp khiên 2: State Machine Guard chặn chuyển trạng thái phi lý
	if !allowedTransitions[currentStatus][evt.NewStatus] {
		c.logger.Warn("Chặn bước chuyển trạng thái không hợp lệ",
			"order_id", evt.OrderID,
			"from", currentStatus,
			"to", evt.NewStatus,
		)
		return fmt.Errorf("%w: illegal transition %s -> %s", ErrNonRetryable, currentStatus, evt.NewStatus)
	}

	const updateQuery = `UPDATE orders SET status = $1, version = $2 WHERE id = $3 AND version = $4`
	if _, err := tx.ExecContext(ctx, updateQuery, evt.NewStatus, evt.Version, evt.OrderID, currentVersion); err != nil {
		return err
	}

	return tx.Commit()
}
```

Điểm tinh tế nằm ở cách xử lý `sql.ErrNoRows`: ta cố tình **không** bọc nó bằng `ErrNonRetryable`. Trong hệ thống phân tán, chuyện event `ASSIGNED` đến trước event `CREATED` vài trăm mili-giây xảy ra như cơm bữa. Đẩy nó sang `retry.5s` là đủ để bản ghi đơn hàng kịp xuất hiện ở lần thử tiếp theo thay vì vứt oan vào DLQ.

---

### 3 Cạm bẫy chết người & Trade-off trên Production

#### Cạm bẫy 1: Ngủ chờ `time.Sleep` trong Consumer Loop gây Rebalance Storm
Nhiều bạn dùng thư viện retry ngay trên RAM (chờ 1s → 2s → 4s → 8s → 16s) ngay trong hàm đọc Kafka.

Khi Database chậm diện rộng, cả cụm Consumer cùng rơi vào trạng thái ngủ chờ vượt quá ngưỡng `max.poll.interval.ms` của Kafka. Broker lập tức tưởng Consumer đã chết, đá nó khỏi nhóm và ép toàn cụm **Rebalance** (chia lại partition). Trong lúc Rebalance, hệ thống ngừng đọc hoàn toàn, Lag phình to hơn nữa và cả cụm rơi vào vòng xoáy Rebalance không hồi kết.

#### Cạm bẫy 2: Bật mặc định `enable.auto.commit = true`
Một số thư viện Kafka tự động bật cơ chế commit định kỳ mỗi 5 giây.

Nếu Consumer vừa kéo 500 đơn hàng về RAM để xử lý, đồng hồ 5 giây vừa điểm và báo *"đã đọc xong"* thì đúng lúc đó Pod bị OOMKill hoặc deploy tắt ngang. Toàn bộ 500 đơn hàng kia sẽ **bốc hơi vĩnh viễn** vì Kafka không bao giờ gửi lại nữa. Luôn tắt auto-commit và chỉ commit thủ công sau khi ghi DB hoặc đẩy Retry/DLQ thành công.

#### Cạm bẫy 3: Biến Dead Letter Queue thành "nghĩa địa dữ liệu"
Rất nhiều hệ thống dựng DLQ cho đủ quy trình nhưng lại không gắn cảnh báo Slack/PagerDuty khi lượng message trong DLQ lớn hơn `0`, và cũng không viết sẵn một công cụ **Replay** (đẩy lại message vào Main Topic sau khi vá bug). Đến cuối tháng đối soát mới phát hiện 3.000 đơn hàng nằm im lìm trong DLQ suốt 2 tuần không ai hay biết.

#### Trade-off (Sự đánh đổi phải chấp nhận)
*   **Strict Ordering vs High Throughput:** Nếu ép mọi message của cùng một đơn hàng phải đi đúng thứ tự tuyệt đối trên một partition (dừng hẳn partition khi gặp lỗi cho tới khi sửa xong), bạn giữ được thứ tự hoàn hảo nhưng đánh đổi bằng nguy cơ tắc cả triệu đơn hàng phía sau. Chọn **Non-blocking Retry Topic**, bạn chấp nhận *mất thứ tự tuyệt đối ở tầng Queue* để đổi lấy *làn chính luôn thông suốt*, rồi giao quyền bảo vệ tính đúng đắn cho **Version & State Machine** ở tầng DB.
*   **Micro-retry trên RAM vs Retry Topic:** Thử lại nhanh 1–2 lần trên RAM với độ trễ cực ngắn (`100ms - 200ms`) rất hiệu quả để nuốt các lỗi chập chờn mạng tức thời mà không tốn công đẩy qua lại Broker. Nhưng mọi khoảng chờ từ vài giây trở lên bắt buộc phải đẩy sang Retry Topic riêng.

---

### Khi nào KHÔNG nên áp dụng?

Không phải luồng bất đồng bộ nào cũng cần dựng nguyên dàn Retry Topic đa tầng và State Machine phức tạp:

1.  **Luồng dữ liệu dễ lỗi thời (GPS, log hành vi, lượt xem quán ăn):** Một tọa độ GPS của tài xế bị lỗi mạng rớt mất hoặc đến trễ 10 giây đã không còn giá trị hiển thị nữa. Đừng đẩy nó vào Retry Topic hay DLQ làm rác ổ cứng — cứ ghi log cảnh báo rồi bỏ qua (drop).
2.  **Hệ thống quy mô nhỏ hoặc giai đoạn MVP:** Nếu sản phẩm mới chỉ chạy vài chục đơn mỗi phút, việc vận hành 4–5 topic Retry + DLQ + công cụ Replay trên Kafka là gánh nặng dư thừa. Một bảng `background_jobs` ngay trong PostgreSQL kèm cột `run_at`, `retry_count`, `status` và câu lệnh `SELECT ... FOR UPDATE SKIP LOCKED` vừa gọn, vừa dễ truy vấn lỗi bằng SQL thuần.

---

### Lời kết

Trong thế giới hệ thống phân tán, **sự hoàn hảo của hạ tầng là một ảo tưởng**: mạng sẽ rớt, gói tin sẽ lặp, sự kiện sẽ đến sai thứ tự và dữ liệu bẩn sẽ luôn tìm được cách lọt qua cổng kiểm duyệt vào đúng lúc bạn bận rộn nhất.

Thay vì cố xây một đường ống mong manh kỳ vọng mọi bản ghi đều sạch đẹp và đi thẳng hàng, tư duy đúng của kỹ sư Backend là xây những **Consumer có sức đề kháng**: gạt nhanh lỗi bẩn ra lề để dòng chảy chính không bao giờ dừng lại, và giữ vững luật nghiệp vụ ở lớp dữ liệu bất kể tin nhắn đến từ hướng nào.