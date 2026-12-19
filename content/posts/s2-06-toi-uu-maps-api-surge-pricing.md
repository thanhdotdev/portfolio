---
title: " Hóa đơn Google Maps 15.000$/tháng lúc cao điểm: Lọc thô Haversine, Cache lộ trình theo H3 và cơ chế Surge Pricing chịu tải"
description: "Cách cắt 80% chi phí gọi Routing API mà ETA vẫn chính xác, tính giá giờ cao điểm theo cung-cầu trên từng ô tổ ong H3, và sống sót khi nhà cung cấp bản đồ bất ngờ chậm 5 giây."
date: "2026-12-07"
category: "Caching"
series: "Vận hành Hệ thống Quy mô lớn"
order: 6
cover: "/blog/s2-06-toi-uu-maps-api-surge-pricing.jpg"
tags: ["Caching", "Backend", "Go", "H3", "Pricing"]
---
Hiện tại, hệ thống điều phối của bạn chạy nhanh như điện: tìm ra Top 20 tài xế trong bán kính 1km quanh khách mất chưa tới 15ms. Nhưng niềm vui chỉ kéo dài đúng hai ngày cho đến khi khách hàng bắt đầu phàn nàn.

Một bác tài đứng cách khách đúng 250m theo đường chim bay nên được chọn đầu tiên. Vấn đề là giữa hai người ngăn cách bởi **kênh Nhiêu Lộc** hoặc dải phân cách cứng trên xa lộ — bác tài phải chạy vòng 4km hết 18 phút mới quay đầu đón được khách.

Team liền xử lý theo sách giáo khoa: lấy Top 20 tài xế từ H3, gọi Google Maps Distance Matrix API để đo thời gian di chuyển thực tế (ETA) rồi mới chọn người nhanh nhất. Đón khách chuẩn xác hơn hẳn, cho tới cuối tháng chị Kế toán gửi sang hóa đơn Google Cloud: **15.400 USD chỉ riêng tiền gọi Maps API**.

Chưa kịp hoàn hồn thì chiều thứ Sáu trời đổ mưa lớn, lưu lượng đặt xe vọt lên gấp 5 lần. Maps API bắt đầu tăng độ trễ từ 150ms lên 4 giây, kéo theo màn hình báo giá của khách quay vòng tròn không ra tiền cước — còn khu vực Quận 1 thiếu xe trầm trọng nhưng giá vẫn đứng im khiến tài xế tắt app đi về hết. Gọi trực tiếp dịch vụ bản đồ bên thứ 3 cho từng cặp (tài xế, khách hàng) ở quy mô trăm nghìn đơn là cách nhanh nhất để biến doanh thu thành tiền đóng hụi cho nhà cung cấp Maps.

![Minh họa: Hóa đơn Google Maps 15.000$/tháng lúc cao điểm: Lọc thô Haversine, Cache lộ trình theo H3 và cơ chế Surge Pricing chịu tải](/blog/s2-06-toi-uu-maps-api-surge-pricing.jpg)

## Bản chất bài toán: Phễu lọc 3 tầng & Đồng hồ nhiệt cung-cầu

Để vừa không đốt tiền, vừa tính được giá cước linh hoạt theo thời tiết và kẹt xe, hãy hình dung quy trình báo giá của bạn giống như **cách một bác tài xế xe ôm công nghệ lão luyện ước lượng thời gian đi từ Quận 1 sang Quận 3**:

Bác tài không bao giờ mở ứng dụng đo từng mét đường hẻm mỗi khi có người hỏi giá. Trong đầu bác đã có sẵn **bản đồ ký ức theo khu vực và khung giờ**: *"Từ khu vực Bến Thành qua Ngã tư Hàng Xanh lúc 17h30 chiều thứ Sáu lúc nào cũng mất tầm 18–22 phút, cách nhau vài chục mét đầu hẻm chẳng làm thay đổi kết quả mấy."*

Áp dụng đúng tư duy đó vào hệ thống Backend, ta dựng lên hai trụ cột chạy thẳng trên chính lưới tổ ong **Uber H3** từ phần trước:

1. **Phễu cắt 80% chi phí Maps API (Funnel + Spatial-Temporal Cache):**  
   * **Tầng 1 (Miễn phí 0đ — Lọc thô Haversine):** Từ 30 ứng viên H3, dùng công thức lượng giác đường chim bay (chạy thuần CPU trong vài nano-giây) để gọt xuống còn đúng **Top 5 ứng viên** gần nhất.  
   * **Tầng 2 (Siêu rẻ — Spatial-Temporal Cache trên Redis):** Thay vì cache theo tọa độ lẻ 6 chữ số thập phân `(10.776889, 106.700806)` (tỷ lệ Cache Hit gần như bằng 0%), ta làm tròn cả điểm đón lẫn điểm đến về **mã ô H3 Resolution 8** (cạnh \~460m) kèm khung giờ 15 phút (`time_bucket`). Khóa cache sẽ là: `eta:h3:{origin_h3}:{dest_h3}:{bucket_15m}` với TTL 10 phút. Hai khách đứng trong cùng cụm tòa nhà đặt xe đi cùng khu vực sẽ dùng chung đúng 1 kết quả ETA vừa gọi!  
   * **Tầng 3 (Trả phí — Routing API + Circuit Breaker + Fallback):** Chỉ khi Cache Miss mới gọi ra Google Maps / OSRM, bọc thêm `singleflight` chống Stampede. Nếu Maps API chậm quá 800ms hoặc báo lỗi, hệ thống lập tức rơi về **Fallback**: lấy `Haversine * hệ số uốn lượn đường phố (Circuity Factor ~ 1.35)` chia cho vận tốc trung bình của khung giờ đó để khách vẫn đặt được xe bình thường.  
2. **Dynamic Surge Pricing (Tính giá cao điểm trên ô H3):**  
   * Mỗi khi khách mở màn hình xem giá tại ô H3 (Res 8), ta tăng bộ đếm **Nhu cầu (Demand)** của ô đó trong cửa sổ trượt 5 phút gần nhất.  
   * Số lượng **Nguồn cung (Supply)** thì ta đã có sẵn từ phần trước (`ZCOUNT geo:h3:{cell}` các tài xế rảnh có nhịp tim GPS trong 15 giây gần nhất).  
   * Khi tỷ lệ `Demand / Supply` vượt ngưỡng (ví dụ > 2.5), hệ số nhân giá (Surge Multiplier: `1.2x`, `1.5x`, tối đa `2.0x`) được kích hoạt tự động để điều tiết bớt đơn ảo và kéo tài xế từ các quận lân cận chạy về khu vực đang thiếu xe.

## Bài toán ứng dụng & Code Golang thực chiến

Dưới đây là 2 khối code cốt lõi cho tầng **Pricing & Routing Service**: một khối lo tính ETA với bộ đệm H3 + Fallback chống sập, và một khối lo tính hệ số Surge Pricing có làm mượt biên giới giữa các ô lục giác.

## 1. Spatial-Temporal ETA Cache + Singleflight + Fallback

```go
package routing

import (
	"context"
	"encoding/json"
	"fmt"
	"math"
	"time"

	"github.com/redis/go-redis/v9"
	"github.com/uber/h3-go/v4"
	"golang.org/x/sync/singleflight"
)

const (
	etaH3Resolution   = 8                // Cạnh ~460m: đủ gọn để tăng Cache Hit lên >80%
	etaCacheTTL       = 10 * time.Minute // Giao thông đổi theo từng nhịp 10-15 phút
	mapsTimeout       = 800 * time.Millisecond
	circuityFactor    = 1.35 // Đường phố thực tế dài hơn đường chim bay trung bình 35%
	fallbackSpeedKmh  = 22.0 // Vận tốc xe máy trung bình nội đô giờ thường
)

type RouteEstimate struct {
	DistanceMeters int  `json:"distance_meters"`
	DurationSecs   int  `json:"duration_secs"`
	IsFallback     bool `json:"is_fallback"`
}

type MapsProvider interface {
	GetRoute(ctx context.Context, oLat, oLng, dLat, dLng float64) (RouteEstimate, error)
}

type ETAService struct {
	rdb      *redis.Client
	provider MapsProvider // Đã bọc Circuit Breaker (gobreaker) ở tầng client
	sfGroup  singleflight.Group
}

func (s *ETAService) EstimateRoute(ctx context.Context, oLat, oLng, dLat, dLng float64) RouteEstimate {
	originCell := h3.LatLngToCell(h3.NewLatLng(oLat, oLng), etaH3Resolution).String()
	destCell := h3.LatLngToCell(h3.NewLatLng(dLat, dLng), etaH3Resolution).String()

	// Chia thời gian thành các block 15 phút để tự động tách giao thông giờ thường vs giờ cao điểm
	timeBucket := time.Now().Unix() / 900
	cacheKey := fmt.Sprintf("eta:h3:%s:%s:%d", originCell, destCell, timeBucket)

	// 1. Fast Path: Đọc từ Redis Cache
	if raw, err := s.rdb.Get(ctx, cacheKey).Bytes(); err == nil {
		var cached RouteEstimate
		if json.Unmarshal(raw, &cached) == nil {
			return cached
		}
	}

	// 2. Cache Miss: Dùng Singleflight gộp 100 request cùng tuyến trong cùng 1 giây thành 1 lệnh gọi Maps API
	val, err, _ := s.sfGroup.Do(cacheKey, func() (any, error) {
		apiCtx, cancel := context.WithTimeout(context.Background(), mapsTimeout)
		defer cancel()

		est, apiErr := s.provider.GetRoute(apiCtx, oLat, oLng, dLat, dLng)
		if apiErr != nil {
			return RouteEstimate{}, apiErr
		}

		if payload, mErr := json.Marshal(est); mErr == nil {
			_ = s.rdb.Set(apiCtx, cacheKey, payload, etaCacheTTL).Err()
		}
		return est, nil
	})

	if err == nil {
		return val.(RouteEstimate)
	}

	// 3. Degradation Path: Maps API lỗi hoặc quá 800ms -> Tự ước lượng bằng Haversine
	// Tuyệt đối không trả 500 làm đứt luồng đặt xe của khách!
	return s.fallbackEstimate(oLat, oLng, dLat, dLng)
}

func (s *ETAService) fallbackEstimate(oLat, oLng, dLat, dLng float64) RouteEstimate {
	straightMeters := haversineMeters(oLat, oLng, dLat, dLng)
	estMeters := int(straightMeters * circuityFactor)
	speedMetersPerSec := (fallbackSpeedKmh * 1000) / 3600
	estSecs := int(math.Max(60, float64(estMeters)/speedMetersPerSec))

	return RouteEstimate{
		DistanceMeters: estMeters,
		DurationSecs:   estSecs,
		IsFallback:     true,
	}
}

func haversineMeters(lat1, lng1, lat2, lng2 float64) float64 {
	const earthRadiusM = 6371000.0
	dLat := (lat2 - lat1) * math.Pi / 180
	dLng := (lng2 - lng1) * math.Pi / 180
	a := math.Sin(dLat/2)*math.Sin(dLat/2) +
		math.Cos(lat1*math.Pi/180)*math.Cos(lat2*math.Pi/180)*
			math.Sin(dLng/2)*math.Sin(dLng/2)
	return 2 * earthRadiusM * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
}
```

## 2. Dynamic Surge Pricing với làm mượt không gian (Spatial Smoothing)

Một lỗi kinh điển khi tính Surge theo từng ô độc lập là **hiệu ứng vách đá giá (Price Cliff)**: khách đứng ở mép ô A thấy giá x1.8, đi bộ sang bên kia đường (cách 10m, sang ô B) giá tụt cái rụp xuống `x1.0`. Để trị bệnh này, ta tính trung bình có trọng số giữa ô hiện tại và 6 ô hàng xóm xung quanh (GridDisk(cell, 1)).

```go
package pricing

import (
	"context"
	"fmt"
	"math"
	"time"

	"github.com/redis/go-redis/v9"
	"github.com/uber/h3-go/v4"
)

const (
	surgeH3Res      = 8
	demandWindowSec = 300 // Cửa sổ trượt 5 phút
	maxSurgeCap     = 2.0 // Trần giá tối đa để tránh phản ứng dữ dội từ khách
)

type SurgeEngine struct {
	rdb *redis.Client
}

// RecordDemand ghi nhận 1 lượt khách xem giá / đặt xe vào ZSET của ô H3
func (e *SurgeEngine) RecordDemand(ctx context.Context, lat, lng float64, reqID string) {
	cell := h3.LatLngToCell(h3.NewLatLng(lat, lng), surgeH3Res).String()
	key := fmt.Sprintf("surge:demand:%s", cell)
	now := float64(time.Now().Unix())

	pipe := e.rdb.Pipeline()
	pipe.ZAdd(ctx, key, redis.Z{Score: now, Member: reqID})
	pipe.Expire(ctx, key, 10*time.Minute)
	_, _ = pipe.Exec(ctx)
}

// GetSurgeMultiplier tính hệ số nhân giá có làm mượt với 6 ô hàng xóm (k=1)
func (e *SurgeEngine) GetSurgeMultiplier(ctx context.Context, lat, lng float64) float64 {
	origin := h3.LatLngToCell(h3.NewLatLng(lat, lng), surgeH3Res)
	neighbors := h3.GridDisk(origin, 1) // 1 ô tâm + 6 ô lân cận = 7 ô

	now := time.Now().Unix()
	demandMin := fmt.Sprintf("%d", now-demandWindowSec)
	supplyMin := fmt.Sprintf("%d", now-15) // Tài xế có GPS trong 15s gần nhất

	pipe := e.rdb.Pipeline()
	demandCmds := make([]*redis.IntCmd, len(neighbors))
	supplyCmds := make([]*redis.IntCmd, len(neighbors))

	for i, c := range neighbors {
		cid := c.String()
		demandCmds[i] = pipe.ZCount(ctx, fmt.Sprintf("surge:demand:%s", cid), demandMin, "+inf")
		supplyCmds[i] = pipe.ZCount(ctx, fmt.Sprintf("geo:h3:res8:%s", cid), supplyMin, "+inf")
	}

	if _, err := pipe.Exec(ctx); err != nil {
		// Fail-open: Redis lỗi thì thu giá chuẩn 1.0x chứ không chặn khách đặt xe
		return 1.0
	}

	// Trọng số: ô tâm chiếm 50%, 6 ô hàng xóm chia nhau 50% còn lại để xóa "vách đá giá"
	var weightedDemand, weightedSupply float64
	for i, c := range neighbors {
		w := 0.5 / 6.0
		if c == origin {
			w = 0.5
		}
		weightedDemand += float64(demandCmds[i].Val()) * w
		weightedSupply += float64(supplyCmds[i].Val()) * w
	}

	// Chống chia cho 0 và nhiễu khi vùng quá ít xe (ví dụ 2 khách vs 0 xe ở ngoại ô)
	if weightedDemand < 5 {
		return 1.0
	}
	ratio := weightedDemand / math.Max(1.0, weightedSupply)

	if ratio <= 1.5 {
		return 1.0
	}

	// Tăng dần theo bậc 0.1x (ví dụ 1.2x, 1.3x...) và khóa trần ở 2.0x
	rawMult := 1.0 + (ratio-1.5)*0.25
	capped := math.Min(maxSurgeCap, rawMult)
	return math.Round(capped*10) / 10
}
```

## Đặt lên bàn cân: Trade-offs

Khi quyết định đưa **H3 Cache** và **Fallback** vào giữa hệ thống định tuyến, bạn đang đánh đổi trực tiếp những yếu tố sau:

| Quyết định kiến trúc | Cái bạn ĐƯỢC | Cái bạn PHẢI MẤT |
| :---- | :---- | :---- |
| **Cache lộ trình theo cặp H3 Res 8 (\~460m)** | Cắt giảm **70–85%** hóa đơn Maps API; độ trễ báo giá tụt từ \~200ms xuống \<5ms. | **Sai số khoảng cách ngắn:** Với những cuốc siêu ngắn (\<1km), sai lệch tâm ô lục giác \~200m có thể làm lệch giá cước vài nghìn đồng. |
| **Tự dựng OSRM / Valhalla thay Google Maps** | Chi phí gần như cố định theo tiền thuê server RAM (\~300\$/tháng cho cả Việt Nam), không lo vỡ bill khi scale. | **Thiếu dữ liệu kẹt xe thời gian thực:** OpenStreetMap chỉ biết đường một chiều/hẻm cụt, không biết ngã tư đang ngập nước hay tai nạn trừ khi bạn tự lấy GPS tài xế nạp ngược lại làm Speed Profile. |
| **Làm mượt Surge (Spatial Smoothing k=1)** | Trải nghiệm khách hàng mượt mà, không còn cảnh đi bộ 10m mà giá nhảy gần gấp đôi. | **Độ nhạy cục bộ giảm nhẹ:** Một điểm nóng cục bộ (như cổng sân vận động vừa tan trận) sẽ tăng giá chậm hơn một chút do bị kéo trung bình bởi 6 ô vắng xung quanh. |

Trong hệ thống báo giá giao vận, **sự ổn định và có thể dự đoán** quan trọng hơn độ chính xác tới từng mét. Khách hàng sẵn sàng chấp nhận ETA lệch 2 phút, nhưng sẽ xóa app ngay nếu màn hình báo giá xoay vòng tròn 5 giây rồi báo lỗi.

## 3 Cạm bẫy chết người (Pitfalls)

## 1. Bẫy "Khóa giá" (Price Lock) — Báo khách 45k, bấm đặt nhảy lên 68k

Hệ số Surge thay đổi liên tục mỗi 30 giây. Khách mở màn hình lúc 17h29 thấy giá 45.000đ, loay hoay chọn mã giảm giá hết 40 giây rồi bấm nút "Đặt xe". Nếu API POST /orders tính lại Surge ngay lúc đó và nhảy lên 68.000đ, bạn sẽ dính cơn bão khiếu nại "treo đầu dê bán thịt chó".

* **Cách trị:** Khi trả báo giá (`GET /quote`), sinh ra một `quote_id` ký bằng HMAC (hoặc lưu Redis TTL **3 phút**) khóa cứng `surge_multiplier` và `estimated_fare`. Lúc khách bấm đặt, chỉ cần gửi kèm `quote_id` còn hạn là áp đúng giá đã hứa.

## 2. Nhiễu "Cầu ảo" (Fake Demand) tự kích nổ Surge Pricing

Khách thấy trời mưa giá cao quá (`x1.5`) nên không đặt, nhưng cứ 30 giây lại bấm kéo bản đồ xem thử xem giá đã hạ chưa. Một người bấm 10 lần khiến hệ thống ghi nhận thành 10 lượt Demand trong cửa sổ 5 phút — tự đẩy giá vọt lên `x2.0` dù thực tế chẳng có ai đặt xe cả!

* **Cách trị:** Tuyệt đối dùng **`user_id`** làm `Member` trong `ZSET` của `RecordDemand` (thay vì `reqID` ngẫu nhiên). Khi cùng một khách bấm kiểm tra giá 10 lần trong 5 phút, `ZADD` chỉ cập nhật lại timestamp của đúng 1 thành viên `user_id` đó, giữ tổng Demand phản ánh đúng số người thật.

## 3. Bẫy "Sông ngòi & Đường cao tốc" của H3 Cache + Haversine

Cơ chế Cache theo cặp `(origin_h3, dest_h3)` chạy cực chuẩn ở các tuyến đường dài trên 2km, nhưng có thể phản chủ nếu một ô H3 Res 8 nằm **vắt ngang qua một con sông** (như sông Sài Gòn nối Quận 1 với Thủ Thiêm) hoặc đường cao tốc có dải phân cách. Hai điểm nằm chung 1 ô H3 nhưng đi đường bộ phải vòng qua cầu mất 15 phút.

* **Cách trị:** Với những cuốc có khoảng cách Haversine dưới 1.5km hoặc nằm trong danh sách các ô H3 "bị cắt bởi sông/cầu" (pre-computed bằng dữ liệu địa lý tĩnh), **hạ độ phân giải cache xuống Res 9** (\~174m) hoặc ưu tiên gọi thẳng OSRM nội bộ thay vì dùng chung cache ô lớn.

## Khi nào KHÔNG nên dùng kiến trúc này?

* **Dịch vụ giao hàng liên tỉnh / vận tải xe tải (Logistics B2B):** Số lượng tuyến ít nhưng mỗi chuyến hàng trị giá hàng triệu đồng, đòi hỏi tính chính xác cấm giờ tải, chiều cao gầm cầu, trạm thu phí. Đừng dùng H3 Cache hay Haversine ước lượng — cứ gọi trực tiếp Routing API chuyên dụng (HERE Maps, Google Routes) cho từng chuyến.  
* **Lúc chưa vượt mốc 200.000 lượt gọi Maps/tháng:** Hóa đơn Maps lúc này chỉ vài trăm USD. Việc bỏ 2 tuần kỹ sư đi dựng OSRM, tinh chỉnh H3 Cache và xử lý sai số biên giới là tối ưu hóa quá sớm (Premature Optimization). Hãy bắt đầu bằng một lớp **Cache đơn giản theo làm tròn tọa độ 3 chữ số thập phân** (\~110m) rồi mới tiến hóa lên H3 khi bill thực sự cắn vào lợi nhuận.

Chi phí hạ tầng và chi phí API bên thứ 3 là bài toán kỹ thuật chứ không chỉ là việc của phòng tài chính. Một vài dòng code gom ô H3 và một chiếc singleflight đúng chỗ đôi khi tiết kiệm cho công ty cả trăm nghìn USD mỗi năm mà khách hàng chẳng hề thấy trải nghiệm bị giảm đi một ly nào.

Lúc này, chúng ta đã có trọn bộ: **tọa độ GPS thời gian thực**, **khóa đúng bác tài gần nhất**, và **chốt xong thời gian đón + giá cước chuẩn xác**.

Bước tiếp theo tưởng chừng đơn giản nhất: **bắn một cái thông báo (Push Notification) về điện thoại bác tài để bác bấm nhận cuốc**. Nhưng đúng lúc đó, team Marketing lại bấm nút gửi 500.000 tin khuyến mãi *"Freeship 0Đ"* làm toàn bộ thông báo cuốc mới bị tắc cứng 3 phút phía sau. Làm sao tách làn ưu tiên, dọn sạch token chết và fallback sang SMS khi Push trượt? Chúng ta sẽ xử lý ở phần sau.