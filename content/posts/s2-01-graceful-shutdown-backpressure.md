---
title: "Mỗi lần deploy là khách kêu mất đơn: Graceful Shutdown và Backpressure để server không \"chết chùm\" lúc cao điểm"
description: "Khi Rate Limiter ngoài cổng không cứu nổi server bị OOMKill vì mưa giông Sài Gòn, và cách ngắt kết nối an toàn trong 25 giây mà không làm rơi một đồng thanh toán nào."
date: "2026-11-25"
category: "Production"
series: "Vận hành Hệ thống Quy mô lớn"
order: 1
cover: "/blog/s2-08-distributed-delayed-task-timeout-engine.jpg"
tags: ["Production", "Backend", "Go", "Graceful Shutdown"]
---
17h30 chiều thứ Sáu, Sài Gòn bất ngờ đổ mưa lớn. Trên dashboard của nền tảng giao vận, lượng request đặt xe và giao đồ ăn tăng vọt gấp 5 lần chỉ trong vòng 3 phút.

Cùng lúc đó, team vừa phát hiện một lỗi tính phí khuyến mãi và quyết định đẩy gấp một bản hotfix lên Production. Lệnh deploy vừa chạy được 10 giây, kênh Slack báo lỗi nổ đỏ rực.

Hàng loạt API trả về `502 Bad Gateway`. Khách hàng báo bị trừ tiền ví điện tử nhưng trên app không hề có đơn hàng, còn những pod còn lại bắt đầu lăn ra chết dây chuyền vì **OOMKill** (Out of Memory).

> Ở Series 1, chúng ta đã dựng cổng Rate Limiter bên ngoài để chặn spam. Nhưng khi lưu lượng hợp lệ của người dùng thật ập đến vượt quá sức chịu đựng của phần cứng, chính sự "nhiệt tình" ôm đồm của server mới là thứ giết chết hệ thống.

---

![Minh họa: Mỗi lần deploy là khách kêu mất đơn: Graceful Shutdown và Backpressure để server không "chết chùm" lúc cao điểm](/blog/s2-08-distributed-delayed-task-timeout-engine.jpg)

### Tại sao Rate Limiter ngoài cổng vẫn không cứu được server?

Nhiều anh em nghĩ đã cấu hình Rate Limit ở API Gateway (như Kong hay Nginx) là kê cao gối ngủ. Thực tế, Rate Limiter ở cổng chỉ chặn được từng user spam, chứ không biết được bên trong Backend của bạn đang nghẽn tới mức nào.

Khi trời mưa, 50.000 người dùng thật cùng mở app đặt xe một lúc. Mỗi người chỉ bấm đúng 1 lần nên hoàn toàn hợp lệ qua cổng Gateway.

Lúc này, Database bắt đầu phản hồi chậm lại từ `20ms` lên `800ms` vì tranh chấp khóa. Ở phía Golang, `net/http` mặc định cứ có một kết nối tới là đẻ ra một goroutine mới để phục vụ.

Request cũ chưa xử lý xong vì kẹt chờ DB, request mới lại ùn ùn kéo tới. Hàng trăm nghìn goroutine nằm chờ trên RAM, ôm theo cả đống struct payload, buffer JSON và connection context.

Chỉ sau chưa đầy một phút, mức tiêu thụ RAM chạm trần giới hạn của container (cgroup limit). Kubernetes lập tức rút phích cắm bằng tín hiệu `SIGKILL` (OOMKill).

Pod này chết, toàn bộ lượng traffic đang treo trên đó dồn sang các pod bên cạnh. Những pod còn lại cũng quá tải và nổ tung theo đúng hiệu ứng domino.

---

### Bài toán 1: Backpressure & Load Shedding — Học cách từ chối để sống sót

Để hiểu cách bảo vệ server lúc quá tải, hãy hình dung một quán phở chỉ có 10 cái bàn và 3 đầu bếp.

Giờ cao điểm có 200 khách kéo tới. Nếu bảo vệ cứ mở toang cửa cho cả 200 người tràn vào đứng chật cứng cả khu bếp, đầu bếp không còn chỗ xoay người, chẳng bát phở nào ra được và cả quán vỡ trận.

Một người bảo vệ khôn ngoan sẽ làm hai việc:

1. **Backpressure (Áp lực ngược):** Đủ 10 bàn là chốt cửa, từ chối nhận thêm khách ngay từ ngoài sân để bên trong nấu cho xong lứa hiện tại.
2. **Load Shedding (Xả tải có chọn lọc):** Nếu chỉ còn 1 bàn trống, quán sẽ ưu tiên khách gọi phở đặc biệt (luồng tạo đơn, thanh toán) và từ chối khéo những khách chỉ vào xin trà đá miễn phí (luồng xem lịch sử đơn cũ, gợi ý món).

Trong Golang, chúng ta không nên để `http.Server` nhận vô hạn request đồng thời. Thay vào đó, hãy dùng **Bounded Concurrency** bằng buffered channel đóng vai trò như một chiếc Semaphore, kết hợp cơ chế **Fail-fast** (từ chối ngay lập tức thay vì bắt request xếp hàng chờ trên RAM).

```go
package middleware

import (
	"net/http"
)

// ConcurrencyLimiter giới hạn số lượng request xử lý đồng thời trên một instance.
type ConcurrencyLimiter struct {
	sem chan struct{}
}

func NewConcurrencyLimiter(maxConcurrent int) *ConcurrencyLimiter {
	return &ConcurrencyLimiter{
		sem: make(chan struct{}, maxConcurrent),
	}
}

// Limit áp dụng cơ chế Fail-fast Backpressure.
// Nếu hết slot xử lý, trả về 503 ngay lập tức thay vì ôm vào RAM chờ đợi.
func (l *ConcurrencyLimiter) Limit(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		select {
		case l.sem <- struct{}{}:
			// Chiếm được 1 slot, đảm bảo luôn trả lại slot kể cả khi handler bị panic
			defer func() { <-l.sem }()
			next.ServeHTTP(w, r)

		default:
			// Hệ thống đã chạm ngưỡng chịu tải -> Xả tải ngay từ vòng ngoài
			w.Header().Set("Retry-After", "3")
			http.Error(w, "Hệ thống đang quá tải, vui lòng thử lại sau vài giây", http.StatusServiceUnavailable)
		}
	})
}
```

Điểm ăn tiền nằm ở nhánh `default` trong câu lệnh `select`. Nó giúp server từ chối một request dư thừa chỉ trong vài micro-giây với chi phí RAM gần như bằng 0.

Khi áp dụng vào hệ thống giao vận thực tế, bạn nên chia sức chứa của server thành 2 tầng riêng biệt:

*   **Critical Pool (chiếm 80% sức chứa):** Dành riêng cho `POST /api/v1/orders` (tạo đơn) và `POST /api/v1/drivers/accept` (tài xế nhận cuốc).
*   **Best-Effort Pool (chiếm 20% sức chứa):** Dành cho `GET /api/v1/orders/history` (xem lịch sử) hoặc các API thống kê cá nhân.

Khi trời mưa giông, tầng Best-Effort sẽ chạm ngưỡng trước và chủ động trả `503` để nhường toàn bộ CPU và DB connection cho khách đặt xe. Người dùng có thể không xem được lịch sử chuyến đi hôm qua, nhưng họ vẫn đặt được xe để về nhà.

> Đừng bao giờ để những tính năng phụ kéo sập tính năng kiếm ra tiền. Một hệ thống trưởng thành là hệ thống biết hy sinh một phần trải nghiệm phụ để bảo toàn luồng nghiệp vụ cốt lõi.

---

### Bài toán 2: Graceful Shutdown — Đóng cửa siêu thị đúng cách

Giải quyết xong chuyện quá tải, ta quay lại nỗi đau thứ hai ở đầu bài: **tại sao cứ deploy là rớt đơn và lệch tiền ví?**

Khi bạn deploy bản mới trên Kubernetes hoặc Docker, hệ thống sẽ gửi tín hiệu `SIGTERM` cho container cũ để yêu cầu nó dừng hoạt động.

Nếu trong file `main.go`, bạn chỉ gọi vỏn vẹn `http.ListenAndServe(":8080", mux)`, chương trình sẽ tắt phụt ngay tại micro-giây nhận tín hiệu.

Mọi thứ đang chạy dở đều bị chặt ngang cổ: request đã gọi sang cổng thanh toán ví thành công nhưng chưa kịp chạy câu lệnh `INSERT` đơn hàng xuống PostgreSQL.

Hãy hình dung việc đóng cửa một siêu thị lúc 22h đêm. Bảo vệ sẽ kéo cửa cuốn xuống một nửa để **không cho khách mới đi vào**, nhưng bên trong vẫn bật đèn và mở quầy thu ngân thêm 15 phút để **khách đã chọn xong đồ được thanh toán trọn vẹn** rồi mới tắt cầu dao tổng.

Một quy trình **Graceful Shutdown** chuẩn mực trong Golang phải tuân thủ nghiêm ngặt 3 bước theo thứ tự:

1. Ngừng nhận kết nối HTTP mới, nhưng kiên nhẫn chờ toàn bộ các request đang chạy dở (in-flight requests) hoàn tất.
2. Chờ các tác vụ chạy ngầm (background workers) giải quyết nốt việc đang làm.
3. Đóng lần lượt các kết nối hạ tầng (Kafka Producer, Redis, Database Pool) sau cùng.

Dưới đây là khung xương chuẩn thực chiến cho `main.go` mà bạn có thể bê thẳng vào dự án:

```go
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"sync"
	"syscall"
	"time"
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))

	// 1. Lắng nghe tín hiệu tắt từ OS / Kubernetes (SIGINT, SIGTERM)
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	// WaitGroup quản lý các tác vụ chạy ngầm tách rời khỏi HTTP lifecycle
	var bgWorkers sync.WaitGroup

	mux := http.NewServeMux()
	mux.HandleFunc("POST /orders", createOrderHandler(&bgWorkers))

	// Luôn cấu hình Timeout rõ ràng để chống Slowloris và treo kết nối
	srv := &http.Server{
		Addr:              ":8080",
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	// Chạy HTTP Server trên một goroutine riêng
	go func() {
		logger.Info("Server đang khởi chạy", "addr", srv.Addr)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			logger.Error("Lỗi khởi chạy HTTP server", "err", err)
			os.Exit(1)
		}
	}()

	// 2. Block tại đây cho đến khi nhận tín hiệu dừng
	<-ctx.Done()
	logger.Info("Nhận tín hiệu SIGTERM, bắt đầu quy trình Graceful Shutdown...")

	// Thiết lập trần thời gian dọn dẹp (phải NHỎ HƠN terminationGracePeriodSeconds của K8s)
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 25*time.Second)
	defer cancel()

	// Bước A: Ngừng nhận request mới & chờ in-flight HTTP request chạy xong
	if err := srv.Shutdown(shutdownCtx); err != nil {
		logger.Error("HTTP server shutdown bị quá giờ", "err", err)
	}

	// Bước B: Chờ các background goroutine hoàn tất công việc
	workerDone := make(chan struct{})
	go func() {
		bgWorkers.Wait()
		close(workerDone)
	}()

	select {
	case <-workerDone:
		logger.Info("Toàn bộ background worker đã hoàn tất an toàn")
	case <-shutdownCtx.Done():
		logger.Warn("Hết thời gian chờ background worker, buộc phải đóng hạ tầng")
	}

	// Bước C: Đóng kết nối DB / Redis / Message Queue ở bước cuối cùng
	closeDatabaseAndCache(logger)
	logger.Info("Server đã tắt hoàn toàn sạch sẽ")
}

func createOrderHandler(wg *sync.WaitGroup) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Giả lập xử lý tạo đơn chính trong 200ms
		time.Sleep(200 * time.Millisecond)

		// Bắn tác vụ phụ chạy ngầm (ví dụ: gửi notification tìm tài xế)
		// CẠM BẪY: Tuyệt đối không truyền trực tiếp r.Context() vào goroutine chạy ngầm!
		detachedCtx := context.WithoutCancel(r.Context())

		wg.Add(1)
		go func(ctx context.Context) {
			defer wg.Done()
			bgCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
			defer cancel()

			dispatchDriverNotification(bgCtx)
		}(detachedCtx)

		w.WriteHeader(http.StatusCreated)
		_, _ = w.Write([]byte(`{"status":"created"}`))
	}
}

func dispatchDriverNotification(ctx context.Context) {
	// Gọi service điều phối tài xế...
	time.Sleep(500 * time.Millisecond)
}

func closeDatabaseAndCache(logger *slog.Logger) {
	// db.Close(), redisClient.Close()...
	logger.Info("Đã đóng toàn bộ kết nối Database và Redis")
}
```

---

### 3 Cạm bẫy chết người & Trade-off trên Production

Viết đúng code ở trên mới chỉ đi được 70% chặng đường. Khi chạy thực tế ở tải cao, có 3 cái bẫy rất dễ khiến mọi công sức của bạn đổ sông đổ bể:

#### Cạm bẫy 1: Truyền `r.Context()` vào goroutine chạy ngầm
Trong đoạn code mẫu phía trên, hãy để ý dòng `context.WithoutCancel(r.Context())` (có sẵn từ Go 1.21). 

Tài xế hoặc khách đặt xe thường xuyên di chuyển vào thang máy hoặc hầm giữ xe khiến kết nối mạng bị đứt đột ngột. Ngay giây phút client rớt mạng, Go sẽ tự động hủy `r.Context()`. Nếu bạn truyền thẳng `r.Context()` vào tác vụ trừ tiền hoặc bắn sự kiện điều phối chạy ngầm, tác vụ đó sẽ chết ngay lập tức dù HTTP handler đã trả về thành công.

Dùng `context.WithoutCancel` giúp giữ lại các giá trị Tracing/Metadata trong context (như `trace_id` của OpenTelemetry) nhưng cắt đứt tín hiệu hủy từ phía client, sau đó bọc bằng một timeout độc lập.

#### Cạm bẫy 2: Lệch nhịp giữa Go và Kubernetes / Load Balancer
Khi Kubernetes gửi `SIGTERM` cho Pod, quá trình gỡ IP của Pod đó khỏi danh sách định tuyến của Load Balancer (Ingress/ALB) diễn ra bất đồng bộ và thường mất từ **2 đến 5 giây**.

Nếu Go nhận `SIGTERM` và gọi `srv.Shutdown()` ngay lập tức, Load Balancer vẫn có thể đẩy nhầm traffic vào Pod đang đóng cửa, gây ra lỗi `Connection Refused` lẻ tẻ mỗi lần deploy.

*   **Cách xử lý chuẩn:** Cấu hình `preStop` lifecycle hook trong Kubernetes (`sleep 5`) trước khi gửi `SIGTERM` cho Go, đồng thời đảm bảo `terminationGracePeriodSeconds` (ví dụ `35s`) luôn lớn hơn tổng thời gian `preStop` (`5s`) + `shutdownCtx` trong Go (`25s`).

#### Cạm bẫy 3: Dùng `defer db.Close()` sai vị trí
Nhiều anh em có thói quen mở DB ở đầu hàm `main()` và viết ngay `defer db.Close()` bên dưới, nhưng lại quên không chặn luồng `main()` chờ `srv.Shutdown()` hoàn tất. Kết quả là DB bị đóng trước khi các request cuối cùng kịp ghi dữ liệu, tạo ra hàng loạt lỗi `sql: database is closed`.

#### Trade-off (Sự đánh đổi phải chấp nhận)
*   **Fail-fast 503 vs Giữ request trên RAM:** Bạn chấp nhận từ chối sớm một tỷ lệ nhỏ request lúc đỉnh điểm (và để app mobile tự động retry nhẹ nhàng sau 3 giây) để đổi lấy việc **100% cụm server sống khỏe**, không bị OOMKill mất trắng toàn bộ traffic trong vài phút khởi động lại.
*   **Thời gian Drain dài vs Tốc độ Rollback:** Đặt `shutdownCtx` lên tới 60 giây giúp các tác vụ nặng có đủ thời gian hoàn tất, nhưng nếu bản deploy đó đang có bug nghiêm trọng, quá trình rollback toàn cụm sẽ bị kéo dài thêm cả phút. Với các API giao vận thông thường, mức `15s - 25s` là điểm cân bằng hợp lý nhất.

---

### Khi nào KHÔNG nên áp dụng?

Không phải service nào cũng cần dựng hệ thống Bounded Concurrency phân tầng hay cơ chế Graceful Shutdown phức tạp:

1.  **Đừng biến API Server thành một cái Message Queue mini:** Có bạn thấy dùng channel hay quá liền tạo `make(chan Order, 50000)` ngay trên RAM của API pod để hứng đơn hàng từ từ xử lý. Đây là sai lầm nghiêm trọng: nếu máy chủ mất điện hoặc kernel panic, toàn bộ 50.000 đơn nằm trên RAM sẽ bốc hơi không dấu vết. Tác vụ cần độ bền vững dữ liệu bắt buộc phải đẩy qua Kafka/RabbitMQ hoặc Transactional Outbox.
2.  **Các dịch vụ nội bộ ít traffic (Internal Admin / Back-office):** Với những công cụ nội bộ chỉ có vài chục nhân viên vận hành sử dụng mỗi ngày, việc chia pool Critical/Best-effort là dư thừa (over-engineering). Bạn chỉ cần cấu hình đúng các thông số Timeout của `http.Server` và `srv.Shutdown()` cơ bản là quá đủ.

---

### Lời kết

Một hệ thống chịu tải tốt không phải là hệ thống không bao giờ chạm trần giới hạn phần cứng — vì tài nguyên máy chủ luôn hữu hạn, còn hành vi người dùng thì luôn biến động khó lường.

Sự khác biệt giữa một hệ thống nghiệp dư và một hệ thống chuẩn Production nằm ở cách nó **biết điểm dừng**: biết từ chối đúng lúc khi quá sức, và biết thu dọn chiến trường gọn gàng trước khi rời đi.