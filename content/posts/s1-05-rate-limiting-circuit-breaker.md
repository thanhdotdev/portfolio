---
title: "Một đối tác thanh toán chậm 10 giây, sao cả hệ thống Microservices của bạn lại sập theo?"
description: "Giải mã hiệu ứng Domino (Cascading Failure) trên Production và cách dựng \"lá chắn kép\" bằng Rate Limiting + Circuit Breaker để bảo vệ hệ thống đặt lịch."
date: "2026-11-13"
category: "Production"
series: "Kiến trúc Backend Thực chiến"
order: 5
cover: "/blog/s1-01-khoa-dong-thoi-concurrency-control-locking.jpg"
tags: ["Production", "Backend", "Caching", "Go", "Rate Limiting"]
---
8 giờ tối thứ Sáu, giờ vàng đặt lịch cuối tuần. Đột nhiên, hệ thống cảnh báo trên Slack nổ liên hồi: tỷ lệ lỗi `502 Bad Gateway` vọt lên 80%, khách hàng không thể mở nổi trang danh sách dịch vụ hay xem lịch sử đặt hẹn.

Điều kỳ lạ là Database của bạn CPU chỉ mới 15%, Redis vẫn chạy phà phà. Thủ phạm thực sự lại nằm ở một chỗ chẳng ai ngờ tới: **API của cổng thanh toán đối tác (Partner Payment Gateway)** đang bị chậm, thay vì phản hồi trong 200ms thì nay mất tới 15 giây mới trả lời.

Mỗi request thanh toán bay tới `PaymentService` đều ôm khư khư một Goroutine/Thread và một kết nối HTTP chờ đối tác suốt 15 giây. Chỉ trong 1 phút, hàng nghìn request dồn ứ làm cạn sạch Worker Pool, nghẽn cổ chai ở API Gateway, và kéo sập luôn cả những tính năng chẳng liên quan gì đến thanh toán. Đó chính là **Cascading Failure (Sập dây chuyền)**.

---

![Minh họa: Một đối tác thanh toán chậm 10 giây, sao cả hệ thống Microservices của bạn lại sập theo?](/blog/s1-01-khoa-dong-thoi-concurrency-control-locking.jpg)

### Bản chất của lá chắn kép: Bảo vệ ở cửa vào và Cầu dao ở cửa ra

Để một mắt xích bên ngoài không thể kéo chết toàn bộ hệ thống của bạn, bạn cần dựng hai lớp phòng thủ ở hai đầu:

* **Rate Limiting (Cửa vào — Bảo vệ bạn khỏi bão traffic từ Client):** Hãy hình dung như anh bảo vệ đứng trước cửa quán cà phê. Quán chỉ có 50 chỗ ngồi; nếu 500 người cùng ùa vào một lúc, nhân viên sẽ quá tải và chẳng ai có nước uống. Anh bảo vệ sẽ chặn lại từ cửa, chỉ cho vào đúng 50 người, số còn lại mời đứng đợi hoặc quay lại sau (`429 Too Many Requests`).  
* **Circuit Breaker (Cửa ra — Bảo vệ bạn khỏi đối tác đang hấp hối):** Giống hệt chiếc **cầu dao điện (Aptomat)** trong nhà. Khi máy lạnh bị chập mạch, cầu dao tự động ngắt điện nhánh đó ngay lập tức để không cháy lan sang cả hệ thống điện trong nhà. Sau vài phút, bạn gạt cầu dao thử lại; nếu hết chập thì chạy tiếp, còn không thì lại ngắt.

---

### Kiến trúc thực chiến: Tách bạch hoàn toàn khỏi Business Logic

Trên Production, tuyệt đối không nhồi logic đếm Rate Limit hay kiểm tra trạng thái cầu dao vào bên trong hàm xử lý nghiệp vụ `ChargeCustomerCard`. Cách làm chuẩn là:

1. **Tầng HTTP Middleware** lo phần **Rate Limiting** (chặn bão request ngay từ cửa ngõ).  
2. **Tầng HTTP Client Wrapper** lo phần **Circuit Breaker + Timeout** (ngắt kết nối sớm khi gọi ra đối tác).

#### 1. Tầng HTTP Middleware: Rate Limiting bằng Redis (Token Bucket / Sliding Window)

Thay vì đếm trên RAM của từng server (dễ lệch khi chạy nhiều pod), ta dùng Redis kèm Lua Script để đảm bảo tính nguyên tử (Atomic):

```go
type RedisRateLimiterMiddleware struct {
	redisClient         *redis.Client
	maxRequestsPerMin   int
	windowDuration      time.Duration
}

// EnforcePerCustomerLimit chặn spam theo từng customerID ngay tại tầng Middleware
func (m *RedisRateLimiterMiddleware) EnforcePerCustomerLimit() gin.HandlerFunc {
	return func(c *gin.Context) {
		customerID := c.GetString("authenticated_customer_id")
		rateLimitKey := fmt.Sprintf("ratelimit:booking_payment:%s", customerID)

		// Tăng bộ đếm và gắn TTL trong 1 pipeline/Lua script nguyên tử
		currentCount, err := m.incrementWithWindow(c.Request.Context(), rateLimitKey, m.windowDuration)
		if err != nil {
			// Chiến lược Fail-Open: Nếu Redis Rate Limit gặp sự cố, vẫn cho khách đặt lịch thay vì chặn oan
			log.Warnf("lỗi kết nối redis rate limit cho customer %s: %v", customerID, err)
			c.Next()
			return
		}

		if currentCount > int64(m.maxRequestsPerMin) {
			c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{
				"error": "Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút",
			})
			return
		}

		c.Next()
	}
}
```

#### 2. Tầng HTTP Client Wrapper: Circuit Breaker + Strict Timeout

Một chiếc Circuit Breaker luôn xoay quanh 3 trạng thái: **Closed** (bình thường, cho request đi qua) -> **Open** (ngắt mạch, từ chối ngay lập tức trong 0ms không gọi sang đối tác nữa) -> **Half-Open** (cho lọt 1 vài request thăm dò xem đối tác đã sống lại chưa).

```go
type ResilientPaymentGatewayClient struct {
	httpClient     *http.Client
	circuitBreaker *gobreaker.CircuitBreaker // Dùng thư viện chuẩn sony/gobreaker
	gatewayBaseURL string
}

func NewResilientPaymentGatewayClient(baseURL string) *ResilientPaymentGatewayClient {
	breakerSettings := gobreaker.Settings{
		Name:        "partner_payment_gateway",
		MaxRequests: 3,                // Ở trạng thái Half-Open, cho 3 request thăm dò thành công liên tiếp thì đóng mạch lại
		Interval:    30 * time.Second, // Chu kỳ reset bộ đếm lỗi ở trạng thái Closed
		Timeout:     15 * time.Second, // Thời gian giữ trạng thái Open trước khi chuyển sang Half-Open
		ReadyToTrip: func(counts gobreaker.Counts) bool {
			// Mở cầu dao ngay nếu có ít nhất 10 request và tỷ lệ lỗi/timeout vượt quá 50%
			failureRatio := float64(counts.TotalFailures) / float64(counts.Requests)
			return counts.Requests >= 10 && failureRatio >= 0.5
		},
	}

	return &ResilientPaymentGatewayClient{
		// BẮT BUỘC đặt Timeout cứng cho HTTP Client, không bao giờ dùng http.DefaultClient (vốn không có timeout!)
		httpClient:     &http.Client{Timeout: 3 * time.Second},
		circuitBreaker: gobreaker.NewCircuitBreaker(breakerSettings),
		gatewayBaseURL: baseURL,
	}
}

func (c *ResilientPaymentGatewayClient) ChargeCustomerCard(ctx context.Context, bookingOrderID string, amountVND int64) (*GatewayChargeResult, error) {
	rawResult, err := c.circuitBreaker.Execute(func() (interface{}, error) {
		return c.sendChargeHTTPRequest(ctx, bookingOrderID, amountVND)
	})
	if err != nil {
		if errors.Is(err, gobreaker.ErrOpenState) {
			// Fail-fast: Trả lỗi ngay trong 0ms, trả lại tài nguyên cho hệ thống và gợi ý khách đổi phương thức thanh toán
			return nil, ErrPaymentGatewayTemporarilyUnavailable
		}
		return nil, err
	}

	return rawResult.(*GatewayChargeResult), nil
}
```

---

### Đặt lên bàn cân: Đánh đổi thực tế trên Production (Trade-offs)

| Quyết định thiết kế | Phương án A | Phương án B | Góc nhìn Production |
| :---- | :---- | :---- | :---- |
| **Khi Redis Rate Limit bị sập** | **Fail-Open** (Cho request đi qua) | **Fail-Closed** (Chặn toàn bộ) | API đặt lịch/thanh toán thường chọn **Fail-Open** để không mất doanh thu; API nhạy cảm bảo mật (đăng nhập, OTP) chọn **Fail-Closed**. |
| **Thuật toán Rate Limit** | **Fixed Window** (Đếm theo phút chẵn) | **Sliding Window / Token Bucket** | Fixed Window dễ bị **lỗi biên (Burst traffic)** gấp đôi tải ở giây thứ 59 và giây thứ 01; Production nên dùng Token Bucket hoặc Sliding Window Log. |
| **Xử lý khi Circuit Open** | **Trả lỗi 503 ngay lập tức** | **Fallback** (Chuyển sang cổng thanh toán dự phòng / Ví nội bộ) | Fallback giúp giữ chân khách hàng, nhưng tăng độ phức tạp đối soát giữa nhiều đối tác. |

---

### 2 Cạm bẫy chết người (Pitfalls) khi cấu hình

1. **Tự bắn vào chân bằng Retry Storm (Bão thử lại):** Rất nhiều team gắn cả **Retry** lẫn **Circuit Breaker** nhưng lại quên tính toán thứ tự và thời gian. Nếu đối tác đang quá tải, mỗi request của bạn lại retry 3 lần không có độ trễ ngẫu nhiên (Jitter), bạn vừa vô tình nhân 3 lượng traffic tấn công DDoS ngược lại chính đối tác đang hấp hối của mình.

   * **Cách trị:** Luôn bọc **Circuit Breaker bên ngoài Retry**, và chỉ Retry với **Exponential Backoff + Jitter** cho các lỗi tạm thời. Khi Circuit đã chuyển sang `Open`, tuyệt đối không Retry nữa.  
2. **Tính cả lỗi nghiệp vụ `4xx` vào tỷ lệ mở cầu dao:** Nếu một loạt khách hàng nhập sai số thẻ hoặc thẻ hết tiền (đối tác trả về HTTP `400 Bad Request` hoặc `402 Payment Required`), đó là lỗi từ phía người dùng, **không phải** đối tác bị sập. Nếu bạn cấu hình `CircuitBreaker` đếm luôn lỗi `4xx` vào `TotalFailures`, cầu dao sẽ tự ngắt oan và chặn sạch cả những khách hàng hợp lệ khác.

   * **Cách trị:** Chỉ coi các lỗi kết nối mạng, Timeout, và HTTP `5xx` là lỗi hệ thống (Failure) để kích hoạt Circuit Breaker.

> *"Trong hệ thống phân tán, một phản hồi lỗi trong 10 mili-giây luôn tốt hơn gấp ngàn lần một sự im lặng kéo dài 15 giây. Thất bại nhanh (Fail-fast) là cách duy nhất để giữ cho phần còn lại của hệ thống tiếp tục sống."*

---

### Khi nào KHÔNG nên dùng Circuit Breaker?

* **Giao tiếp bất đồng bộ qua Message Queue (Kafka/RabbitMQ):** Nếu Service A chỉ đẩy tin nhắn vào Queue rồi thôi, Queue đã tự đóng vai trò bộ đệm (Buffer) hấp thụ sự chậm trễ của Service B. Lúc này bạn cần cơ chế kiểm soát tốc độ đọc (Consumer Concurrency / Backpressure) và Dead Letter Queue thay vì Circuit Breaker kiểu HTTP đồng bộ.  
* **Các tác vụ nội bộ không có đường lùi (Core Database):** Ngắt cầu dao với chính Primary Database của hệ thống thường không mang lại nhiều giá trị nếu toàn bộ ứng dụng không thể hoạt động thiếu nó — lúc này thứ bạn cần là tối ưu Connection Pool, Read Replicas và cơ chế Shed Load (xả tải) từ API Gateway.

---

Một hệ thống trưởng thành không phải là hệ thống không bao giờ gặp đối tác chậm hay traffic tăng đột biến. Nó là hệ thống biết **tự khoanh vùng tổn thương**: chấp nhận tạm ngưng một nhánh thanh toán thẻ trong 30 giây để toàn bộ ứng dụng đặt lịch và thanh toán ví vẫn phục vụ hàng vạn khách hàng khác một cách mượt mà.