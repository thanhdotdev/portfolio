---
title: "Multi-Tenancy & Trị Bệnh \"Hàng Xóm Ồn Ào\": Khi Một Khách Enterprise Làm Tắc Cả Nền Tảng Kho Vận"
description: "Từ Silo, Bridge đến Pool, PostgreSQL RLS và Fair Queueing cho nền tảng B2B SaaS quản lý đơn hàng & kho vận đa doanh nghiệp."
date: "2026-12-14"
category: "System Design"
series: "Hệ thống B2B & Tìm kiếm"
order: 1
cover: "/blog/s1-07-database-scaling.jpg"
tags: ["System Design", "Database", "Go", "Multi-Tenancy", "PostgreSQL"]
---
Thứ Sáu đầu tháng, 10h15 sáng — khung giờ vàng chốt đơn flash sale của các chuỗi bán lẻ. Hệ thống quản lý đơn hàng & kho vận B2B SaaS của bạn bỗng nhiên báo latency tăng vọt từ 80ms lên 4.2 giây, CPU database chạm 98%, và hàng loạt shop nhỏ gọi hotline báo không tạo được vận đơn.

Mở dashboard soi query, bạn thấy thủ phạm không phải DDoS từ bên ngoài. Một khách hàng Enterprise vừa tung chiến dịch xả kho, đẩy 180.000 đơn hàng/giờ kèm hàng trăm webhook sync tồn kho liên tục vào chung cụm database và hàng đợi với hàng nghìn tenant khác.Trong hệ thống multi-tenant, kẻ thù nguy hiểm nhất không nằm ở bên ngoài tường lửa — nó ngồi ngay trong cùng một cụm tài nguyên và tên là **Noisy Neighbor** (hàng xóm ồn ào).

Nền tảng quản lý đơn hàng & kho vận B2B SaaS của chúng ta có quy mô cực kỳ lệch pha: một bên là hàng nghìn shop nhỏ vài chục đơn/ngày, bên kia là các chuỗi logistics hoặc thương hiệu lớn vài trăm nghìn đơn/ngày. Nếu thiết kế ranh giới tài nguyên lỏng lẻo, một "ông lớn" bật chế độ xả tải là đủ kéo cả chung cư sập điện.

![Minh họa: Multi-Tenancy & Trị Bệnh "Hàng Xóm Ồn Ào": Khi Một Khách Enterprise Làm Tắc Cả Nền Tảng Kho Vận](/blog/s1-07-database-scaling.jpg)

## Bản chất bài toán Multi-Tenancy: Chia chung cư hay xây nhà riêng?

Hãy tưởng tượng một khu chung cư 2.000 căn hộ. Nếu tất cả dùng chung một đường ống nước nhỏ xíu không có van khóa riêng và không có đồng hồ đo từng tầng, chỉ cần căn penthouse mở 10 vòi xả bể bơi là tầng dưới không có nước rửa mặt.

Trong kiến trúc multi-tenant, chúng ta có ba mô hình phân bổ tài nguyên kinh điển:

* **Silo Model:** Mỗi tenant có database hoặc cụm dịch vụ riêng biệt. Cô lập tài nguyên gần như tuyệt đối, dễ compliance/bảo mật, nhưng chi phí hạ tầng và vận hành nổ tung khi có hàng nghìn khách nhỏ.  
* **Pool Model:** Tất cả tenant dùng chung database, schema, bảng và worker pool, phân tách dữ liệu bằng `tenant_id`. Tiết kiệm chi phí nhất, nhưng rủi ro Noisy Neighbor và rò rỉ dữ liệu (`WHERE tenant_id` bị quên) là cao nhất.  
* **Bridge Model (Hybrid):** Dùng chung hạ tầng cơ bản cho đa số tenant, nhưng tách riêng database, queue hoặc worker pool cho nhóm VIP/Enterprise có lưu lượng lớn hoặc yêu cầu đặc thù.

Với nền tảng B2B SaaS logistics, chọn **Pool làm mặc định + Bridge cho nhóm Enterprise nặng tải** thường là điểm cân bằng thực tế nhất. Nhưng chỉ chia mô hình thôi chưa đủ — bạn cần hàng rào bảo vệ ở cả tầng dữ liệu lẫn tầng xử lý request.

## Nhóm bài toán 1: Cô lập dữ liệu ở Database bằng PostgreSQL RLS

Khi dùng chung bảng `orders` hoặc `inventory_items` cho hàng nghìn doanh nghiệp, nỗi ám ảnh lớn nhất của dev backend là một câu SQL thiếu điều kiện lọc tenant_id làm lộ dữ liệu giữa các khách hàng.

Giao việc kiểm tra `tenant_id` cho từng repository trong ứng dụng là một canh bạc phụ thuộc vào kỷ luật code. Đưa chính sách cô lập xuống tận tầng **PostgreSQL Row-Level Security (RLS)** biến database thành lớp chốt chặn cuối cùng.

```sql
-- Bật RLS trên bảng đơn hàng dùng chung nhiều tenant
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
-- Bắt buộc áp dụng RLS kể cả với table owner (tránh lách luật vô tình)
ALTER TABLE orders FORCE ROW LEVEL SECURITY;

-- Policy cô lập đọc/ghi theo tenant_id lấy từ session setting hiện tại
CREATE POLICY tenant_isolation_policy ON orders
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
```

Điểm sống còn khi dùng RLS với connection pool (như `pgxpool` hoặc PgBouncer transaction pooling) là **phải dùng `SET LOCAL` bên trong transaction**, tuyệt đối không dùng `SET` ở session level. Nếu dùng `SET` ở session level, request của Tenant A xong trả connection về pool, request tiếp theo của Tenant B có thể kế thừa nhầm ngữ cảnh nếu quên reset.

```go
package repository

import (
	"context"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type OrderRepo struct {
	pool *pgxpool.Pool
}

// WithTenantTx mở transaction và gắn tenant_id scoped trong phạm vi transaction đó.
func (r *OrderRepo) WithTenantTx(ctx context.Context, tenantID uuid.UUID, fn func(pgx.Tx) error) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin tx: %w", err)
	}
	defer func() {
		_ = tx.Rollback(ctx)
	}()

	// SET LOCAL chỉ có hiệu lực đến khi COMMIT hoặc ROLLBACK transaction hiện tại.
	if _, err := tx.Exec(ctx, `SELECT set_config('app.current_tenant_id', $1, true)`, tenantID.String()); err != nil {
		return fmt.Errorf("set tenant context: %w", err)
	}

	if err := fn(tx); err != nil {
		return err
	}

	return tx.Commit(ctx)
}
```

Bảo mật đa tenant tốt nhất không nằm ở việc dặn dev "nhớ viết `WHERE tenant_id = ?`", mà ở việc khiến câu truy vấn sai không thể trả về dữ liệu của tenant khác ngay cả khi code ứng dụng có bug.

## Nhóm bài toán 2: Chống nghẽn luồng xử lý bằng Per-Tenant Rate Limit & Fair Queueing

Giả sử database đã an toàn nhờ RLS, nhưng API tạo đơn hoặc worker đồng bộ tồn kho vẫn có thể bị một tenant dội bão request. Nếu dùng một rate limiter toàn cục hay một hàng đợi FIFO chung, một doanh nghiệp gửi 50.000 request/phút sẽ chiếm hết quota và đẩy hàng nghìn shop nhỏ vào trạng thái timeout.

Chúng ta cần kết hợp hai lớp phòng thủ ở tầng ứng dụng:

* **Per-Tenant Rate Limit (Token Bucket):** Mỗi tenant có hạn mức request/giây riêng theo gói cước (Starter, Growth, Enterprise), giúp một tenant không thể tự ăn hết băng thông của toàn hệ thống.  
* **Fair Queueing / Deficit Round-Robin (DRR):** Khi nhiều tenant cùng có tác vụ tồn đọng trong worker queue, bộ điều phối lần lượt bốc việc theo vòng quay có bù trừ phần dư thay vì dồn hết worker cho một queue đang phình to.

```go
package fairqueue

import (
	"container/list"
	"sync"
)

type Job struct {
	ID       string
	TenantID string
	Cost     int // Trọng số tác vụ (ví dụ: batch 100 SKU có cost cao hơn đơn lẻ)
}

type tenantBucket struct {
	tenantID string
	deficit  int
	queue    *list.List
}

// FairScheduler điều phối job theo Deficit Round-Robin để tránh một tenant chiếm trọn worker.
type FairScheduler struct {
	mu      sync.Mutex
	quantum int
	order   *list.List
	buckets map[string]*tenantBucket
}

func NewFairScheduler(quantum int) *FairScheduler {
	return &FairScheduler{
		quantum: quantum,
		order:   list.New(),
		buckets: make(map[string]*tenantBucket),
	}
}

func (s *FairScheduler) Enqueue(job Job) {
	s.mu.Lock()
	defer s.mu.Unlock()

	if job.Cost <= 0 {
		job.Cost = 1
	}
	b, ok := s.buckets[job.TenantID]
	if !ok {
		b = &tenantBucket{
			tenantID: job.TenantID,
			queue:    list.New(),
		}
		s.buckets[job.TenantID] = b
		s.order.PushBack(b)
	}
	b.queue.PushBack(job)
}

// Dequeue trả về job tiếp theo một cách công bằng giữa các tenant đang có hàng đợi.
func (s *FairScheduler) Dequeue() (Job, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()

	if s.order.Len() == 0 {
		return Job{}, false
	}

	// Quét tối đa qua các tenant đang có việc để tìm bucket đủ deficit cho job đầu hàng.
	checked := 0
	total := s.order.Len()
	for checked < total*2 {
		elem := s.order.Front()
		b := elem.Value.(*tenantBucket)
		s.order.MoveToBack(elem)

		if b.queue.Len() == 0 {
			s.order.Remove(elem)
			delete(s.buckets, b.tenantID)
			total = s.order.Len()
			if total == 0 {
				return Job{}, false
			}
			continue
		}

		b.deficit += s.quantum
		headElem := b.queue.Front()
		job := headElem.Value.(Job)

		if b.deficit >= job.Cost {
			b.deficit -= job.Cost
			b.queue.Remove(headElem)
			if b.queue.Len() == 0 {
				s.order.Remove(elem)
				delete(s.buckets, b.tenantID)
			}
			return job, true
		}
		checked++
	}

	return Job{}, false
}
```

## Đặt lên bàn cân: Trade-offs

Áp dụng multi-tenancy có kiểm soát tài nguyên luôn là bài toán đánh đổi giữa chi phí, độ phức tạp và mức độ cô lập:

* **Pool tiết kiệm chi phí nhưng tăng rủi ro cộng hưởng:** Dùng chung DB và worker giúp tối ưu chi phí cho hàng nghìn khách nhỏ, nhưng đổi lại bạn phải đầu tư mạnh cho rate limit, fair scheduling, observability theo `tenant_id` và kiểm thử tải đa tenant.  
* **Tách Silo/Bridge cho Enterprise giảm ồn nhưng tăng độ phức tạp vận hành:** Cô lập riêng khách hàng lớn giúp bảo vệ phần còn lại của nền tảng, nhưng kéo theo nhiều database/pool/worker group hơn, migration khó hơn và dễ phát sinh lãng phí tài nguyên lúc khách vắng đơn.  
* **PostgreSQL RLS tăng an toàn dữ liệu nhưng có chi phí query plan:** Đánh giá policy trên từng dòng có thể làm query planner kém tối ưu hơn nếu index không đi kèm `tenant_id` hoặc `current_setting` bị gọi thiếu khéo léo.

## 3 Cạm bẫy chết người (Pitfalls)

1. **Rò rỉ ngữ cảnh tenant qua connection pool hoặc goroutine:** Quên `SET LOCAL` trong transaction, hoặc truyền `context` của request này sang goroutine xử lý bất đồng bộ của tenant khác mà không gắn chặt `tenant_id`. Khi chạy tải cao, dữ liệu có thể ghi nhầm hoặc đọc nhầm tenant. Cần ép mọi truy cập DB bắt buộc đi qua hàm nhận `tenantID` tường minh và test đồng thời nhiều tenant (`go test -race`).  
2. **Đánh index thiếu `tenant_id` dẫn đến quét thừa hàng triệu dòng:** Trong bảng multi-tenant lớn, index chỉ có `(status, created_at)` sẽ buộc DB lọc `tenant_id` sau hoặc quét rộng trên dữ liệu của mọi khách hàng. Luôn đặt `tenant_id` ở vị trí chiến lược trong composite index (tùy theo selectivity và pattern truy vấn) và đo bằng `EXPLAIN (ANALYZE, BUFFERS)` với dữ liệu giả lập nhiều tenant.  
3. **Dùng một hàng đợi chung không giới hạn độ sâu cho mọi tenant:** Khi một khách hàng lớn đẩy hàng trăm nghìn job đồng bộ tồn kho hoặc import excel, queue chung phình to làm trễ đơn hàng của toàn bộ các shop khác. Cần tách queue/rate-limit theo tier hoặc dùng fair queueing kết hợp cơ chế từ chối/làm chậm có báo hiệu rõ ràng (`429 Too Many Requests` kèm `Retry-After`).

## Khi nào KHÔNG nên dùng

Đừng cố nhồi tất cả vào một mô hình Pool đa tenant chung nếu hệ thống của bạn rơi vào các trường hợp sau:

* **Khách hàng có ràng buộc pháp lý/hợp đồng nghiêm ngặt:** Yêu cầu bắt buộc tách biệt vật lý database, khóa mã hóa riêng hoặc vùng lưu trữ riêng theo quốc gia/tổ chức thì hãy dùng Silo cho nhóm khách đó ngay từ đầu.  
* **Quy mô chỉ vài khách hàng lớn rất đồng đều:** Nếu nền tảng chỉ phục vụ 5–10 doanh nghiệp lớn với tải tương đương nhau, việc duy trì Silo hoặc tách riêng từng môi trường thường đơn giản và ít rủi ro nhiễu chéo hơn là thiết kế cơ chế chia sẻ phức tạp.  
* **Workload có đặc tính xung đột cực đoan:** Nếu một số tenant chạy các tác vụ phân tích nặng hoặc batch dữ liệu khổng lồ làm khóa bảng hay cạn IOPS của DB giao dịch, hãy tách riêng tầng xử lý hoặc đưa sang cụm độc lập thay vì gồng gánh chung.

Kiến trúc đa tenant không nhằm triệt tiêu hoàn toàn sự chênh lệch giữa các khách hàng — vì bản chất kinh doanh luôn có khách nhỏ và khách lớn. Mục tiêu thực sự của kỹ sư hệ thống là giới hạn bán kính ảnh hưởng (blast radius) sao cho một cơn bão của một khách hàng chỉ làm chậm chính họ, chứ không đánh sập cả tòa nhà.