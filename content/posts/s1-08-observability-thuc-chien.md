---
title: "2 giờ sáng báo động đỏ: Request đặt lịch chậm 5 giây, nhưng nó đang tắc ở service nào?"
description: "Mổ xẻ bộ ba trụ cột Observability (Metrics, Structured Logging và Distributed Tracing với OpenTelemetry) — cách nhìn xuyên thấu hệ thống Microservices lúc nửa đêm thay vì mò kim đáy bể trong hàng triệu dòng log."
date: "2026-11-22"
category: "Production"
series: "Kiến trúc Backend Thực chiến"
order: 8
cover: "/blog/s1-03-transactional-outbox-pattern.jpg"
tags: ["Production", "Backend", "Go", "OpenTelemetry", "Observability"]
---
2 giờ 15 phút sáng Chủ Nhật. Điện thoại đổ chuông liên hồi từ PagerDuty: tỷ lệ phản hồi chậm (P99 Latency) của API tạo lịch hẹn `POST /api/v1/bookings` vừa nhảy vọt từ 180ms lên 5.2 giây.

Bạn lồm cồm bò dậy mở laptop. Hệ thống đặt lịch lúc này đã tách ra 5 service (`ApiGateway`, `BookingService`, `PaymentService`, `WorkerScheduleService`, `NotificationService`), đi qua cả Redis, PostgreSQL lẫn Kafka.

Bạn bắt đầu SSH vào từng pod, gõ `grep "error"` trong tuyệt vọng. Log của `BookingService` trôi vùn vụt hàng nghìn dòng mỗi giây nhưng chẳng ghi rõ dòng nào thuộc về request nào. Mất đúng 45 phút đoán mò trong mù mờ, bạn mới phát hiện ra thủ phạm: một câu query kiểm tra lịch rảnh bên `WorkerScheduleService` vừa bị mất Index sau đợt deploy tối qua.

Khi hệ thống còn là một khối Monolith, `fmt.Println` hay xem log file cục bộ có thể cứu bạn. Nhưng bước sang Microservices, thiếu **Observability (Khả năng quan sát)** chẳng khác nào lái xe tốc độ 120 km/h trong đêm mà không bật đèn pha.

---

![Minh họa: 2 giờ sáng báo động đỏ: Request đặt lịch chậm 5 giây, nhưng nó đang tắc ở service nào?](/blog/s1-03-transactional-outbox-pattern.jpg)

### Bộ ba trụ cột Observability qua hình ảnh một ca cấp cứu bệnh viện

Nhiều team hay đánh đồng Monitoring (Giám sát) với việc gắn mỗi cái Grafana xem CPU/RAM hoặc đổ toàn bộ log ra Kibana. Trên thực tế, để chẩn đoán bệnh trong 2 phút lúc nửa đêm, bạn cần kết hợp đủ 3 công cụ khác nhau:

1. **Metrics (Nhịp tim & Huyết áp trên màn hình Monitor):** Những con số tổng hợp theo thời gian thực (Request/giây, Tỷ lệ lỗi 5xx, P99 Latency). Metrics giúp bạn biết **hệ thống ĐANG có vấn đề** và bắn cảnh báo sớm, nhưng nó không chỉ ra được nguyên nhân cụ thể ở đơn hàng nào.  
2. **Distributed Tracing (Phim chụp X-quang đường đi của request):** Gắn một mã định danh duy nhất (**Trace ID**) vào request ngay khi nó chạm cửa API Gateway và truyền xuyên suốt qua mọi lời gọi HTTP, SQL, Redis, Kafka. Nhìn vào biểu đồ thác nước (Waterfall) của một Trace, bạn thấy ngay lập tức: *Request tốn 5.2 giây -> 4.9 giây nằm chết dí ở `WorkerScheduleService` dòng query SQL.*  
3. **Structured Logging (Hồ sơ bệnh án chi tiết):** Khi Trace đã khoanh vùng được đúng service và hàm bị chậm, bạn dùng chính `trace_id` đó lọc ra vài dòng log JSON có cấu trúc để đọc chi tiết ngữ cảnh nghiệp vụ (ví dụ `booking_order_id`, `worker_id`, mã lỗi cụ thể từ đối tác).

---

### Kiến trúc thực chiến: Gắn OpenTelemetry sạch sẽ ở tầng Middleware & Context

Trên Production, tuyệt đối không rải code khởi tạo Span hay ghi Metrics lộn xộn vào từng dòng của tầng Business Logic. Cách tổ chức chuẩn là dùng chuẩn mở **OpenTelemetry (OTel)** — giúp bạn thoải mái đổi backend lưu trữ (Jaeger, Grafana Tempo, Datadog) mà không cần sửa lại một dòng code nghiệp vụ nào.

Toàn bộ cơ chế đo lường được tách gọn thành 2 lớp:

* **HTTP Tracing & Metrics Middleware:** Tự động trích xuất/khởi tạo `TraceID`, đo thời gian xử lý (RED Metrics: Rate, Errors, Duration) và gắn sẵn `trace_id` vào `context.Context`.  
* **Context-aware Structured Logger:** Mọi dòng log trong service tự động móc `trace_id` từ `ctx` ra để in dưới dạng JSON, nối liền mạch giữa Trace và Log.

Dưới đây là phần lõi kiến trúc bằng **Golang** (dùng `log/slog` chuẩn của Go kết hợp OpenTelemetry):

```go
// 1. Tầng HTTP Middleware: Tự động tạo Root Span và đo Latency/Error cho mọi Endpoint
func ObservabilityMiddleware(serviceTracer trace.Tracer, requestLatencyHistogram metric.Float64Histogram) gin.HandlerFunc {
	return func(c *gin.Context) {
		requestStartTime := time.Now()
		routePattern := c.FullPath() // QUAN TRỌNG: Dùng pattern "/bookings/:id", TUYỆT ĐỐI KHÔNG dùng URL thật "/bookings/12345"

		// Trích xuất Trace Context từ HTTP Header (chuẩn W3C traceparent) nếu có service khác gọi tới
		extractedCtx := otel.GetTextMapPropagator().Extract(c.Request.Context(), propagation.HeaderCarrier(c.Request.Header))
		tracedCtx, span := serviceTracer.Start(extractedCtx, fmt.Sprintf("%s %s", c.Request.Method, routePattern))
		defer span.End()

		// Gắn trace_id vào Response Header để Frontend/Mobile báo lỗi kèm mã này cho Backend tra cứu trong 5 giây
		traceID := span.SpanContext().TraceID().String()
		c.Header("X-Trace-ID", traceID)
		c.Request = c.Request.WithContext(tracedCtx)

		c.Next()

		// Ghi nhận Metrics theo bộ nhãn (Labels) có kiểm soát
		elapsedSeconds := time.Since(requestStartTime).Seconds()
		httpStatusCode := c.Writer.Status()

		if httpStatusCode >= http.StatusInternalServerError {
			span.SetStatus(codes.Error, "internal server error")
		}

		requestLatencyHistogram.Record(tracedCtx, elapsedSeconds, metric.WithAttributes(
			attribute.String("http.route", routePattern),
			attribute.String("http.method", c.Request.Method),
			attribute.Int("http.status_code", httpStatusCode),
		))
	}
}
```

Còn ở tầng Business Service, developer chỉ cần truyền `ctx` đi tiếp và gọi một hàm Logger có ngữ cảnh. Dữ liệu log in ra tự động đính kèm `trace_id` và `span_id`:

```go
// 2. Helper tạo Logger tự động trích xuất TraceID từ context (đặt ở pkg/observability)
func LoggerFromContext(ctx context.Context, baseLogger *slog.Logger) *slog.Logger {
	spanCtx := trace.SpanContextFromContext(ctx)
	if !spanCtx.IsValid() {
		return baseLogger
	}
	return baseLogger.With(
		slog.String("trace_id", spanCtx.TraceID().String()),
		slog.String("span_id", spanCtx.SpanID().String()),
	)
}

// 3. Tầng Business Service hoàn toàn sạch sẽ, chỉ tập trung ghi log có cấu trúc khi có sự kiện quan trọng
func (s *BookingOrderService) ConfirmSlotReservation(ctx context.Context, bookingOrderID, workerID string) error {
	ctxLogger := LoggerFromContext(ctx, s.logger)

	if err := s.scheduleClient.ReserveWorkerSlot(ctx, bookingOrderID, workerID); err != nil {
		ctxLogger.Error("không thể giữ khung giờ của nhân viên",
			slog.String("booking_order_id", bookingOrderID),
			slog.String("worker_id", workerID),
			slog.String("error_detail", err.Error()),
		)
		return err
	}
	return nil
}
```

Khi `BookingService` gọi sang `WorkerScheduleService` qua HTTP (dùng `otelhttp.NewTransport`) hoặc bắn sự kiện qua Kafka (tiêm `traceparent` vào Kafka Message Headers), toàn bộ hành trình của một đơn đặt lịch sẽ tự động nối thành một chuỗi Trace liền mạch duy nhất.

---

### Đặt lên bàn cân: Chiến lược Lấy mẫu Trace (Sampling Trade-offs)

Ở hệ thống nhỏ (100 RPS), bạn có thể lưu 100% Trace. Nhưng khi hệ thống đạt 10.000 RPS, lưu toàn bộ Trace sẽ khiến hóa đơn Cloud (Datadog/New Relic hoặc cụm lưu trữ Elastic/Tempo) đắt ngang tiền thuê cả hệ thống server chạy app. Bạn buộc phải chọn chiến lược **Sampling (Lấy mẫu)**:

| Chiến lược Sampling | Cách hoạt động | Ưu điểm | Đánh đổi (Trade-off) |
| :---- | :---- | :---- | :---- |
| **Head-based Sampling** (Tại điểm đầu) | Quyết định ngay tại API Gateway (ví dụ chỉ giữ lại ngẫu nhiên 5% request) | Cực nhẹ, tiết kiệm băng thông và CPU ngay từ đầu | Dễ **bỏ sót đúng request bị lỗi 500** hoặc bị chậm 5 giây vì lúc vào cửa chưa biết nó sẽ lỗi! |
| **Tail-based Sampling** (Tại điểm cuối) | OpenTelemetry Collector gom toàn bộ span xong mới quyết định: giữ 100% Trace có lỗi/chậm > 2s, chỉ giữ 1% Trace bình thường | Không bao giờ bỏ lỡ sự cố thực tế trên Production | Tốn RAM/CPU ở tầng Collector để đệm toàn bộ Span chờ hoàn tất trước khi lọc |

---

### 3 Cạm bẫy chết người (Pitfalls) đốt sạch ngân sách và làm sập hệ thống

1. **Bẫy High Cardinality Metrics (Làm nổ tung Prometheus/Grafana):** Một lỗi kinh điển của anh em mới làm Metrics là gắn `customer_id`, `booking_order_id` hoặc URL chứa ID thật (`/api/v1/bookings/9b1deb4d...`) làm **Label (Tag)** cho Prometheus Metric. Mỗi giá trị Label mới sẽ tạo ra một chuỗi thời gian (Time Series) mới trên RAM. Nếu hệ thống có 1 triệu khách hàng, Prometheus của bạn sẽ lập tức dính lỗi **OOMKill** và sập toàn bộ hệ thống cảnh báo.

   * **Cách trị:** Nhãn của Metrics chỉ được phép chứa các giá trị hữu hạn, đếm được trên đầu ngón tay (như `http.route` dạng pattern `/bookings/:id`, `http.status_code`, `payment_method`). Các ID cụ thể như `booking_order_id` chỉ được phép đưa vào **Log** và **Span Attribute của Trace**.  
2. **Đứt gãy Trace khi đi qua ranh giới bất đồng bộ (Outbox & Kafka):** Ở phần trước, chúng ta lưu sự kiện vào bảng `outbox_events` rồi để Relay Worker đẩy lên Kafka. Nếu bạn quên lưu kèm cột `trace_context` (chuỗi `traceparent`) vào bảng `outbox_events` rồi nhét nó vào Kafka Header lúc publish, toàn bộ sợi dây Trace sẽ bị **cắt đứt đôi** ngay tại bước ghi DB. Lúc điều tra lỗi, bạn chỉ thấy Trace dừng lại ở `PaymentService` mà không lần ra được Consumer nào phía sau đã xử lý nó.

3. **Log rác & Rò rỉ dữ liệu nhạy cảm (PII Leakage):** In log mức `INFO` bên trong vòng lặp `for` chạy 10.000 phần tử không chỉ đốt sạch tiền lưu trữ mà còn làm nghẽn Disk I/O và CPU của chính ứng dụng. Nguy hiểm hơn, nhiều dev có thói quen dump nguyên struct `PaymentRequest` ra log, vô tình đẩy luôn số thẻ tín dụng, mật khẩu hoặc số điện thoại khách hàng lên hệ thống log tập trung.

   * **Cách trị:** Đặt chuẩn Masking/Redaction ngay ở tầng Logger hoặc struct marshaler; tuyệt đối không log ở mức `DEBUG` trên Production trừ khi bật cờ động (Dynamic Log Level) để debug ngắn hạn.

> *"Đừng đánh giá một hệ thống qua việc nó có bao nhiêu biểu đồ đẹp mắt trên màn hình TV văn phòng. Hãy đánh giá nó qua một chỉ số duy nhất: lúc 2 giờ sáng hệ thống gặp sự cố, một kỹ sư mới vào team mất bao lâu để khoanh vùng đúng dòng code gây lỗi?"*

---

### Khi nào KHÔNG nên tự dựng cả cụm Observability phức tạp?

* **Giai đoạn MVP / Startup vài nghìn user chạy 1–2 service:** Đừng tốn 3 tuần để dựng nguyên cụm Prometheus + Thanos + Grafana Tempo + Loki + OpenTelemetry Collector tự quản lý. Bạn sẽ tốn nhiều thời gian đi sửa hệ thống giám sát hơn cả thời gian viết tính năng cho khách hàng.  
* **Lựa chọn thực dụng:** Hãy bắt đầu bằng **Structured JSON Logging** (có gắn `X-Request-ID`) kết hợp với các dịch vụ quản lý sẵn (như CloudWatch, GCP Cloud Logging, hoặc gói miễn phí/cơ bản của Sentry + Grafana Cloud). Chỉ đầu tư hạ tầng Distributed Tracing đầy đủ khi kiến trúc thực sự tách từ 3–4 Microservices trở lên và luồng gọi chéo nhau bắt đầu khó lần vết bằng mắt thường.

---

Khép lại 8 bài viết trong series System Design thực chiến từ một hệ thống đặt lịch đơn giản: chúng ta đã đi qua **Khóa đồng thời**, **Idempotency**, **Transactional Outbox**, **Saga Pattern**, **Rate Limiting & Circuit Breaker**, **Caching**, **Database Scaling** và cuối cùng là **Observability**.

Công nghệ và công cụ sẽ còn thay đổi sau mỗi 3–5 năm, nhưng tư duy đằng sau 8 bài viết này sẽ đi cùng bạn suốt sự nghiệp làm Backend: **luôn giả định mạng sẽ đứt, đối tác sẽ chậm, dữ liệu sẽ phình to, và thiết kế hệ thống sao cho bạn luôn nhìn thấy rõ chuyện gì đang xảy ra khi sự cố ập tới.**