---
title: "Bảng booking_orders chạm mốc 500 triệu dòng: Khi nào thêm Read Replica, khi nào Partition, và tại sao đừng vội Sharding quá sớm?"
description: "Lộ trình mở rộng Database thực chiến cho hệ thống đặt lịch từ 10.000 đến 500 triệu bản ghi — và cái giá phải trả nếu bạn nhảy cóc sang Sharding khi chưa thực sự cần."
date: "2026-11-19"
category: "Database"
series: "Kiến trúc Backend Thực chiến"
order: 7
cover: "/blog/s1-07-database-scaling.jpg"
tags: ["Database", "System Design", "PostgreSQL", "MySQL", "Partitioning"]
---
Sau 2 năm vận hành trơn tru với đủ mọi "áo giáp" từ Locking, Idempotency, Outbox, Saga đến Redis Cache, hệ thống đặt lịch của bạn đã tăng trưởng mạnh mẽ. Bảng `booking_orders` trong PostgreSQL lúc này vừa cán mốc **500 triệu dòng**, dung lượng ổ đĩa riêng bảng này và các Index đi kèm đã vượt quá **300 GB**.

Sáng thứ Hai, đội vận hành báo cáo: màn hình xem lịch sử đơn đặt của khách hàng bỗng nhiên quay vòng vòng 4–5 giây mới tải xong, còn báo cáo doanh thu cuối tháng thì liên tục dính Timeout.

Trong cuộc họp khẩn, một bạn trong team giơ tay đề xuất: *"Bảng to quá rồi anh ơi, hay mình làm **Sharding** chia ra 16 cụm Database đi!"*

Khoan đã. Nếu bạn gật đầu với phương án Sharding ngay lúc đó, bạn vừa ký giấy tự sát cho tốc độ phát triển của cả team trong 1 năm tới. Trước khi nghĩ tới Sharding, hãy đi đúng **nấc thang mở rộng Database (Scaling Ladder)** trên Production.

---

![Minh họa: Bảng booking_orders chạm mốc 500 triệu dòng: Khi nào thêm Read Replica, khi nào Partition, và tại sao đừng vội Sharding quá sớm?](/blog/s1-07-database-scaling.jpg)

### Hình dung 4 cấp độ mở rộng qua một Thư viện khổng lồ

Hãy tưởng tượng bảng `booking_orders` là một **cuốn sổ ghi chép lịch hẹn** khổng lồ đặt trong thư viện:

1. **Indexing (Tạo mục lục):** Thay vì lật từng trang từ đầu đến cuối để tìm đơn của khách tên Nam, bạn mở trang mục lục ở đầu sách để nhảy thẳng tới đúng số trang.  
2. **Read Replicas (Photocopy thêm nhiều bản):** Có 1.000 người cùng muốn xem sổ nhưng chỉ có 1 người ghi chép. Bạn giữ bản gốc cho người ghi (Primary), và photocopy ra 3 bản sao (Replicas) đặt ở 3 bàn khác nhau cho khách đọc thoải mái.  
3. **Table Partitioning (Đóng thành từng tập theo năm/tháng):** Cuốn sổ dày 10 mét không thể bê nổi. Bạn tách nó thành 12 cuốn mỏng hơn theo từng tháng (`Tháng 01/2026`, `Tháng 02/2026`...) đặt trên **cùng một giá sách**. Ai cần xem đơn tháng này thì chỉ việc rút đúng cuốn tháng này ra.  
4. **Sharding (Chia sách ra nhiều chi nhánh thư viện khác nhau):** Một tòa nhà không còn đủ chỗ chứa giá sách nữa. Bạn buộc phải xây 4 tòa nhà ở 4 quận khác nhau: khách có ID chia hết cho 4 sang Quận 1, dư 1 sang Quận 2... Từ giờ, muốn thống kê tổng số sách của cả thành phố, bạn phải cử người chạy khắp 4 quận cộng lại.

---

### Cấp độ 1: Tối ưu Index & Nâng cấp phần cứng (Vertical Scaling)

Rất nhiều hệ thống than "DB chậm" thực chất chỉ vì đánh sai **Composite Index** hoặc dùng `OFFSET` phân trang quá sâu (`OFFSET 1000000` bắt DB đọc và vứt bỏ 1 triệu dòng vô ích).

Thay vì đánh 3 index đơn lẻ rời rạc, hãy thiết kế Composite Index tuân theo nguyên tắc **Equality -> Range/Sort** (Cột so sánh bằng đứng trước, cột sắp xếp đứng sau) kết hợp với **Keyset Pagination (Cursor-based)**:

```sql
-- Tối ưu đúng cho truy vấn: Lấy lịch sử đơn của 1 khách hàng, lọc theo trạng thái, sắp mới nhất
CREATE INDEX CONCURRENTLY idx_booking_orders_customer_status_created
ON booking_orders (customer_id, booking_status, created_at DESC);

-- Dùng Keyset Pagination (Cursor) thay vì OFFSET để tốc độ luôn ổn định O(log N) dù ở trang thứ 10.000
SELECT booking_order_id, service_package_id, total_amount_vnd, created_at
FROM booking_orders
WHERE customer_id = $1
  AND booking_status = 'COMPLETED'
  AND created_at < $2 -- Cursor: mốc thời gian của bản ghi cuối cùng ở trang trước
ORDER BY created_at DESC
LIMIT 20;
```

Bên cạnh đó, đừng ngại **Scale-up (nâng RAM/CPU/IOPS)** cho con Primary Database. Một con server 64 vCPU, 256 GB RAM chạy ổ NVMe trên Cloud ngày nay có thể gánh nhẹ nhàng hàng chục nghìn QPS — rẻ hơn rất nhiều so với tiền lương trả cho 3 kỹ sư đi duy trì kiến trúc Sharding phức tạp.

---

### Cấp độ 2: Read Replicas — Tách luồng Đọc và Ghi

Khi lượng truy cập đọc (xem lịch sử, tìm kiếm, xuất báo cáo cho đội CSKH) chiếm 80–90% tổng tải và làm nghẽn CPU của Primary, đây là lúc gắn thêm **Read Replicas**.

Trên Production, bạn không nên để tầng Business Service tự quyết định gọi kết nối DB nào. Hãy tách bạch bằng một lớp **Database Router** (hoặc tách riêng `BookingWriteRepository` và `BookingReadRepository`):

```go
type BookingDatabaseRouter struct {
	primaryDB *sql.DB
	replicaDB *sql.DB
}

// GetCustomerBookingHistory định tuyến luồng đọc nặng sang Read Replica để giải phóng Primary
func (r *BookingDatabaseRouter) GetCustomerBookingHistory(ctx context.Context, customerID string, cursorTime time.Time) ([]BookingSummary, error) {
	// Luồng đọc lịch sử chấp nhận độ trễ đồng bộ vài trăm mili-giây -> Đọc từ Replica
	return r.queryBookingHistory(ctx, r.replicaDB, customerID, cursorTime)
}

// GetBookingDetailForCheckout bắt buộc đọc từ Primary để tránh Replication Lag ngay sau khi vừa tạo đơn
func (r *BookingDatabaseRouter) GetBookingDetailForCheckout(ctx context.Context, bookingOrderID string) (*BookingDetail, error) {
	return r.queryBookingByID(ctx, r.primaryDB, bookingOrderID)
}
```

---

### Cấp độ 3: Table Partitioning — Cắt nhỏ bảng 500 triệu dòng trên cùng 1 Server

Khi bảng `booking_orders` phình lên hàng trăm GB, toàn bộ cây B-Tree Index không còn nằm gọn trong RAM (Buffer Pool) nữa. Mỗi lần `INSERT` hay `SELECT` đều phải đọc/ghi trực tiếp xuống ổ đĩa (Disk I/O), khiến hiệu năng tụt dốc không phanh.

Với dữ liệu có tính chất thời gian như đơn đặt lịch (95% khách chỉ xem đơn trong 3 tháng gần nhất), **Declarative Range Partitioning** trong PostgreSQL là cứu cánh tuyệt vời:

```sql
CREATE TABLE booking_orders (
    booking_order_id   UUID NOT NULL,
    customer_id        UUID NOT NULL,
    booking_status     VARCHAR(32) NOT NULL,
    total_amount_vnd   BIGINT NOT NULL,
    created_at         TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (booking_order_id, created_at) -- Bắt buộc chứa Partition Key
) PARTITION BY RANGE (created_at);

-- Tạo phân vùng riêng cho từng tháng: Index của tháng hiện tại luôn nhỏ gọn và nằm trọn trong RAM
CREATE TABLE booking_orders_2026_11 PARTITION OF booking_orders
    FOR VALUES FROM ('2026-11-01') TO ('2026-12-01');

CREATE TABLE booking_orders_2026_12 PARTITION OF booking_orders
    FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');
```

Lợi ích kép của Partitioning:

* **Partition Pruning:** Khi query kèm điều kiện `created_at >= '2026-12-01'`, PostgreSQL tự động bỏ qua toàn bộ 23 tháng cũ và chỉ quét đúng bảng con tháng 12.  
* **Dọn dẹp dữ liệu trong 1 mili-giây:** Các đơn hàng cũ hơn 2 năm có thể `DETACH PARTITION` đẩy sang kho lưu trữ lạnh (Cold Storage / S3) mà không gây khóa bảng hay sinh rác Autovacuum.

---

### Cấp độ 4: Sharding — Vũ khí hạt nhân chỉ dùng khi hết đường lùi

Bạn chỉ thực sự cần **Sharding** (chia ngang dữ liệu ra nhiều cụm Database vật lý độc lập) khi **tốc độ GHI (Write Throughput)** hoặc **dung lượng ổ đĩa** đã vượt quá giới hạn phần cứng lớn nhất mà một máy chủ đơn lẻ có thể gánh nổi.

Một khi đã bấm nút Sharding (ví dụ chia theo `hash(customer_id) % N`), bạn phải đánh đổi bằng những nỗi đau cực lớn:

* **Mất khả năng `JOIN` và `ACID Transaction` xuyên Shard:** Muốn join bảng `booking_orders` (shard theo `customer_id`) với bảng `worker_schedules` (shard theo `worker_id`) là một cơn ác mộng.  
* **Ác mộng Rebalancing (Thêm Shard mới):** Khi tăng từ 4 Shard lên 8 Shard, bạn phải di chuyển hàng terabyte dữ liệu đang chạy live giữa các máy chủ (thường phải dùng Consistent Hashing hoặc công cụ trung gian như **Vitess / Citus**).

---

### Bảng so sánh & Đánh đổi thực tế (Trade-offs)

| Kỹ thuật | Giải quyết nút thắt nào? | Độ phức tạp triển khai | Rủi ro / Cạm bẫy lớn nhất |
| :---- | :---- | :---- | :---- |
| **Composite Index + Cursor** | Query chậm do Full Table Scan | Rất thấp | Tạo quá nhiều Index làm chậm tốc độ `INSERT/UPDATE` |
| **Read Replicas** | Nghẽn CPU/IOPS do lưu lượng Đọc quá lớn | Thấp | **Replication Lag** gây lỗi đọc thấy dữ liệu cũ |
| **Table Partitioning** | Bảng quá lớn, Index tràn RAM, khó dọn data cũ | Trung bình | Query thiếu Partition Key sẽ quét toàn bộ các phân vùng (Scatter-Gather) |
| **Sharding** | Nghẽn giới hạn Ghi (Write) & dung lượng 1 máy chủ | Rất cao | Mất Cross-shard JOIN, mất ACID, dính **Hot Shard** |

---

### 2 Cạm bẫy chết người (Pitfalls) trên Production

1. **Bẫy Replication Lag ("Khách vừa đặt đơn xong nhưng bấm F5 không thấy đơn đâu"):** Khách hàng vừa thanh toán thành công trên Primary DB. Ngay 50ms sau, app tự động chuyển sang trang chi tiết đơn hàng và gọi API đọc từ Read Replica. Nhưng do mạng bận, dữ liệu từ Primary mất 300ms mới đồng bộ xong sang Replica -> Khách nhận ngay màn hình *"Không tìm thấy đơn hàng"*!

   * **Cách trị:** Áp dụng chiến lược **Read-Your-Own-Writes**: với các màn hình ngay sau thao tác ghi (hoặc trong vòng 3 giây sau khi user vừa ghi, đánh dấu bằng một key ngắn trên Redis), ép luồng đọc đi thẳng vào **Primary DB**.  
2. **Bẫy Hot Shard (Celebrity Problem) khi Sharding:** Nếu bạn chọn sai Shard Key (ví dụ shard theo `city_id`), toàn bộ 80% đơn hàng ở TP.HCM và Hà Nội sẽ dồn hết vào Shard 1 và Shard 2 làm sập hai node này, trong khi 14 Shard chứa các tỉnh nhỏ hơn ngồi chơi không.

   * **Cách trị:** Luôn chọn Shard Key có độ phân tán cao (High Cardinality) và gắn chặt với mẫu truy vấn phổ biến nhất (như `customer_id` hoặc `tenant_id`).

> *"Trong thiết kế hệ thống, Sharding không phải là huy chương để khoe trong CV. Nó là khoản nợ kỹ thuật khổng lồ mà bạn chỉ nên vay khi mọi cách tối ưu trên một máy chủ đơn lẻ đã thực sự chạm trần."*

---

### Khi nào KHÔNG nên vội làm Partitioning hay Sharding?

* **Dưới 50–100 triệu dòng (hoặc bảng dưới 50 GB):** Một con PostgreSQL được đánh Index chuẩn, dọn dẹp Vacuum tốt và có đủ RAM để giữ Index trong bộ nhớ hoàn toàn xử lý mượt mà trong vài mili-giây mà chẳng cần Partition hay Shard.  
* **Khi chưa có đội ngũ DBA/Infra đủ vững:** Tự viết logic Sharding thủ công ở tầng ứng dụng là con đường nhanh nhất dẫn tới hỏng dữ liệu. Nếu thực sự chạm ngưỡng hàng trăm nghìn Write/giây, hãy cân nhắc chuyển sang các hệ quản trị phân tán sinh ra để làm việc đó ngay từ đầu (như **CockroachDB, TiDB**, hoặc **PostgreSQL + Citus**).

---

Mở rộng cơ sở dữ liệu là nghệ thuật của sự **trì hoãn có chủ đích**: luôn vắt kiệt sức mạnh của giải pháp đơn giản nhất trước khi bước lên nấc thang phức tạp hơn. Một câu query được đánh Index chuẩn và một chiến lược lưu trữ lạnh (Archive) hợp lý thường cứu hệ thống của bạn đi xa hơn gấp nhiều lần so với một kiến trúc Sharding vẽ vội trên bảng trắng.