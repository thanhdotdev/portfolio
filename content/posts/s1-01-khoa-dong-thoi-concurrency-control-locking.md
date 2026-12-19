---
title: "Tại sao SELECT ... FOR UPDATE cứu hệ thống đặt lịch của bạn lúc 100 CCU, nhưng lại \"bóp cổ\" Database ở 10.000 CCU?"
description: "Hành trình tiến hóa kiến trúc chống Double-booking: Từ khóa bi quan dưới Database đến Distributed Lock trên Redis và những đánh đổi thực tế trên Production."
date: "2026-11-01"
category: "System Design"
series: "Kiến trúc Backend Thực chiến"
order: 1
cover: "/blog/s1-01-khoa-dong-thoi-concurrency-control-locking.jpg"
tags: ["System Design", "Database", "Caching", "Go", "Distributed Lock"]
---
9 giờ sáng thứ Hai, nhóm vận hành nhắn vào kênh chung một câu nghe lạnh cả sống lưng: *"Anh ơi, sao cùng một khung giờ 8h sáng ngày mai mà có tới hai khách đặt trùng một nhân viên thế này?"*

Ở môi trường Staging, luồng xử lý của bạn chạy mượt như nhung. Logic vô cùng đơn giản: kiểm tra xem khung giờ đó có trống không, nếu trống thì tạo đơn đặt lịch mới. Một, hai người bấm test tuần tự chẳng bao giờ có chuyện gì xảy ra.

Nhưng khi đưa lên Production với lượng truy cập đồng thời tăng vọt, mọi thứ bắt đầu đổ vỡ. Hai request đến từ hai khách hàng khác nhau chỉ cách nhau vài mili-giây, cùng đi qua bước kiểm tra "còn trống" trước khi request đầu tiên kịp ghi dữ liệu xuống Database. Hệ quả là cả hai đều tạo đơn thành công — một lỗi **Race Condition** kinh điển.

Nếu bạn đang xây dựng một hệ thống đặt lịch, đặt vé hay điều phối tài nguyên giới hạn (Booking System), việc xử lý tranh chấp dữ liệu đồng thời (Concurrency) là bài toán sống còn. Hãy cùng mổ xẻ 3 cấp độ giải quyết vấn đề này theo từng nấc thang chịu tải thực tế.

---

![Minh họa: Tại sao SELECT ... FOR UPDATE cứu hệ thống đặt lịch của bạn lúc 100 CCU, nhưng lại "bóp cổ" Database ở 10.000 CCU?](/blog/s1-01-khoa-dong-thoi-concurrency-control-locking.jpg)

### Bản chất của Locking: Chiếc biển báo trước cửa phòng

Trước khi lao vào viết code, hãy hình dung Race Condition giống như việc hai người cùng bước vào quán cà phê, cùng nhìn thấy một chiếc ghế trống duy nhất ở góc phòng và cùng lao tới ngồi. Nếu không có quy tắc phân xử, cả hai sẽ va vào nhau.

Các cơ chế Locking trong hệ thống phân tán thực chất chỉ là cách bạn treo một chiếc biển báo *"Đang có người sử dụng"* trước cửa phòng. Ai đến trước thì lấy chìa khóa và treo biển lên; người đến sau nhìn thấy biển thì phải đứng đợi hoặc quay về.

Vấn đề nằm ở chỗ: **bạn chọn treo chiếc biển báo đó ở đâu**, và cái giá phải trả khi hàng nghìn người cùng đứng đợi trước cửa là gì.

---

### Cấp độ 1: Optimistic Locking — Nhẹ nhàng nhưng dễ "hụt hơi" lúc cao điểm

Ở giai đoạn đầu, nhiều team chọn **Optimistic Locking** (Khóa lạc quan) vì nó không khóa cứng dữ liệu dưới Database. Cách làm rất quen thuộc: thêm một cột `version` vào bảng quản lý khung giờ (slot) của nhân viên hoặc tài nguyên.

Luồng chạy sẽ như sau:

1. Đọc bản ghi slot hiện tại, lấy ra `version = 1` và `status = 'AVAILABLE'`.  
2. Thực hiện cập nhật trạng thái kèm điều kiện kiểm tra version:

```go
UPDATE worker_slots
SET status = 'BOOKED', version = version + 1
WHERE id = 101 AND version = 1 AND status = 'AVAILABLE';
```

Nếu câu lệnh trả về `rows_affected = 1`, bạn đặt lịch thành công. Nếu trả về `0`, nghĩa là đã có người nhanh tay hơn cập nhật `version` lên `2`, bạn báo lỗi để client thử lại.

* **Điểm cộng:** Không giữ lock dưới Database, thông lượng (Throughput) rất cao nếu tỷ lệ xung đột thấp (ví dụ 100 khách đặt 100 khung giờ khác nhau).  
* **Điểm gãy:** Khi vào khung giờ vàng hoặc chạy chương trình khuyến mãi, hàng trăm người cùng tranh nhau một slot đẹp. Lúc này, 99% request sẽ thất bại và rơi vào vòng lặp Retry liên tục, đốt CPU vô ích và khiến trải nghiệm người dùng giật cục.

---

### Cấp độ 2: Pessimistic Locking (`SELECT ... FOR UPDATE`) — Chắc chắn nhưng dễ gây nghẽn cổ chai

Khi tỷ lệ xung đột tăng cao và bạn muốn đảm bảo tính nhất quán tuyệt đối ngay từ đầu, **Pessimistic Locking** (Khóa bi quan) dưới Database là lựa chọn tiếp theo. Thay vì hy vọng không ai đụng vào dữ liệu của mình, bạn khóa cứng dòng dữ liệu đó ngay lúc đọc bên trong một Transaction.

Dưới đây là cách triển khai điển hình trong **Golang** kết hợp với PostgreSQL:

```go
func (s *BookingService) BookSlotPessimistic(ctx context.Context, slotID, customerID string) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	var status string
	// Khóa cứng dòng dữ liệu này. Các transaction khác đọc vào đây sẽ phải xếp hàng chờ.
	query := `SELECT status FROM worker_slots WHERE id = $1 FOR UPDATE`
	if err := tx.QueryRowContext(ctx, query, slotID).Scan(&status); err != nil {
		return err
	}

	if status != "AVAILABLE" {
		return errors.New("khung giờ này vừa có người đặt mất rồi")
	}

	// Cập nhật trạng thái và tạo đơn đặt lịch
	if _, err := tx.ExecContext(ctx, `UPDATE worker_slots SET status = 'BOOKED' WHERE id = $1`, slotID); err != nil {
		return err
	}

	if _, err := tx.ExecContext(ctx, `INSERT INTO bookings (slot_id, customer_id) VALUES ($1, $2)`, slotID, customerID); err != nil {
		return err
	}

	return tx.Commit()
}
```

Cách này giải quyết triệt để lỗi trùng đơn ở mức vài trăm CCU. Nhưng khi lưu lượng vọt lên hàng nghìn CCU, Database bắt đầu bị "bóp cổ" bởi hai cạm bẫy chết người:

1. **Cạn kiệt Connection Pool:** Mỗi request đang đứng xếp hàng chờ `FOR UPDATE` đều chiếm giữ một kết nối tới Database. Khi số lượng request chờ vượt quá giới hạn `max_open_conns`, toàn bộ các API khác trong hệ thống — kể cả những API chỉ đọc dữ liệu đơn thuần — cũng bị treo theo.  
2. **Gọi API bên thứ 3 bên trong Transaction:** Một lỗi cực kỳ phổ biến là developer tiện tay nhét luôn bước gọi cổng thanh toán hoặc bắn thông báo Firebase vào giữa `BeginTx` và `Commit`. Chỉ cần dịch vụ bên ngoài phản hồi chậm 3 giây, dòng dữ liệu bị khóa suốt 3 giây đó và kéo sập hiệu năng cả cụm Database.

---

### Cấp độ 3: Distributed Lock với Redis — Chặn bão ngay từ cửa ngõ

Để bảo vệ Database không bị đè bẹp bởi hàng nghìn kết nối xếp hàng, bạn cần đẩy tầng kiểm soát tranh chấp lên bộ nhớ đệm (In-memory) như **Redis** trước khi chạm xuống ổ đĩa Database.

Nguyên lý cốt lõi là tận dụng tính chất đơn luồng (Single-threaded) và câu lệnh nguyên tử `SET resource_key owner_token NX PX ttl` của Redis. Chỉ có duy nhất một request tạo được key thành công; toàn bộ các request còn lại bị từ chối ngay lập tức trong chưa đầy 1 mili-giây mà không tốn một kết nối Database nào.

Một đoạn triển khai an toàn bằng **Golang** (sử dụng Lua Script để đảm bảo chỉ chủ sở hữu mới được quyền mở khóa):

```go
const unlockScript = `
if redis.call("get", KEYS[1]) == ARGV[1] then
    return redis.call("del", KEYS[1])
else
    return 0
end
`

func (s *BookingService) BookSlotWithRedisLock(ctx context.Context, slotID, customerID string) error {
	lockKey := fmt.Sprintf("lock:slot:%s", slotID)
	ownerToken := uuid.NewString() // Định danh duy nhất cho request hiện tại
	ttl := 5 * time.Second

	// 1. Thử chiếm khóa trên Redis (NX: chỉ set nếu chưa tồn tại)
	acquired, err := s.redis.SetNX(ctx, lockKey, ownerToken, ttl).Result()
	if err != nil {
		return fmt.Errorf("lỗi kết nối redis: %w", err)
	}
	if !acquired {
		// Từ chối nhanh (Fail-fast) thay vì bắt DB xếp hàng
		return errors.New("hệ thống đang xử lý giao dịch cho khung giờ này, vui lòng thử lại")
	}

	// 2. Luôn giải phóng khóa khi xử lý xong bằng Lua script để tránh xóa nhầm khóa của người khác
	defer func() {
		_ = s.redis.Eval(context.Background(), unlockScript, []string{lockKey}, ownerToken).Err()
	}()

	// 3. Thực hiện logic kiểm tra và ghi dữ liệu xuống Database một cách an toàn
	return s.createBookingInDB(ctx, slotID, customerID)
}
```

---

### Đặt lên bàn cân: Đánh đổi thực tế trên Production

Không có giải pháp nào thắng tuyệt đối trong mọi hoàn cảnh. Dưới đây là bức tranh đánh đổi khi vận hành thực tế:

| Tiêu chí | Optimistic Locking | Pessimistic Locking (DB) | Distributed Lock (Redis) |
| :---- | :---- | :---- | :---- |
| **Tính nhất quán (Consistency)** | Cao (nếu kiểm soát tốt version) | Rất cao (được đảm bảo bởi ACID của DB) | Cao (nhưng phụ thuộc vào độ ổn định của Redis & TTL) |
| **Hiệu năng khi ít xung đột** | Rất tốt | Khá (tốn chi phí tạo Lock trong DB) | Rất tốt (độ trễ dưới 1ms) |
| **Hiệu năng khi xung đột cao** | Kém (tốn tài nguyên Retry) | Rất kém (nghẽn Connection Pool, dễ Deadlock) | Tốt (Fail-fast ngay tầng ứng dụng, bảo vệ được DB) |
| **Độ phức tạp vận hành** | Thấp (chỉ cần thêm cột version) | Thấp (tận dụng sẵn Database hiện có) | Trung bình - Cao (phải vận hành thêm cụm Redis HA, xử lý hết hạn TTL) |

&nbsp;

> *"Trong thiết kế hệ thống, không có loại Lock nào là hoàn hảo. Bạn chỉ đang chọn xem mình muốn hệ thống chậm đi một chút vì xếp hàng, hay muốn thức dậy lúc 3 giờ sáng để đi sửa dữ liệu bị trùng."*

---

### Cạm bẫy chết người (Pitfalls) trên Production

1. **Giữ Database Lock trong lúc gọi API bên ngoài (HTTP/gRPC):** Sai lầm phổ biến nhất là mở `tx.Begin()`, chạy `SELECT ... FOR UPDATE`, rồi **giữa Transaction lại gọi HTTP sang cổng thanh toán đối tác** mất 5 giây. Trong suốt 5 giây đó, dòng dữ liệu bị khóa cứng, Connection Pool bị ôm chặt; chỉ cần 50 khách đặt cùng lúc là toàn bộ Database treo cứng.  
   * **Cách trị:** Giữ Database Transaction ngắn nhất có thể (tính bằng mili-giây). Tuyệt đối không thực hiện Network I/O bên ngoài trong lúc đang giữ Lock DB.  
2. **Bẫy Deadlock khi khóa nhiều dòng cùng lúc:** Giả sử khách đặt gói combo cần khóa 2 nhân viên: Request 1 khóa Nhân viên A rồi xin khóa Nhân viên B; Request 2 khóa Nhân viên B rồi xin khóa Nhân viên A. Hai bên ôm nhau chờ mãi mãi cho đến khi PostgreSQL phải giết một Transaction.  
   * **Cách trị:** Luôn **sắp xếp ID theo thứ tự tăng dần** (`ORDER BY worker_id ASC`) trước khi chạy `SELECT ... FOR UPDATE` để mọi Transaction đều xin khóa theo cùng một chiều.

> *"Đừng bao giờ tin vào câu `if` trong code ứng dụng để bảo vệ tính duy nhất của dữ liệu. Khi hai request đến cùng lúc, chỉ có Database Lock và Unique Constraint mới là chân lý."*

---

### Khi nào KHÔNG nên dùng Distributed Lock?

Nhiều anh em mới tìm hiểu System Design thường có xu hướng mang Redis Lock vào mọi dự án ngay từ ngày đầu tiên. Thực tế, có hai trường hợp bạn nên tránh xa nó:

1. **Hệ thống quy mô nhỏ và vừa (dưới vài trăm request/phút):** Nếu mọi dịch vụ của bạn đang chạy chung một Database duy nhất và chưa hề chạm ngưỡng giới hạn Connection Pool, việc dựng thêm cụm Redis chỉ để làm Lock là **Over-engineering**. Bạn tự rước thêm một điểm chết (Single Point of Failure) và tốn công duy trì hạ tầng không cần thiết.  
2. **Nghiệp vụ cho phép xử lý bất đồng bộ (Asynchronous):** Với các hệ thống bán vé sự kiện lớn hoặc đặt chỗ quy mô cực đại, thay vì để hàng vạn request cùng lao vào tranh khóa trực tiếp, kiến trúc tối ưu hơn là đẩy toàn bộ yêu cầu vào một **Message Queue** (như Kafka hoặc RabbitMQ) được phân vùng (Partition) theo chính `slot_id`. Khi đó, mỗi partition chỉ có một worker đọc tuần tự từng tin nhắn — bạn xử lý xong hoàn toàn bài toán tranh chấp mà không cần đến bất kỳ cơ chế Lock phức tạp nào.

Kiến trúc hệ thống tốt không phải là cố nhồi nhét những công nghệ hào nhoáng nhất ngay từ vạch xuất phát. Nó nằm ở việc bạn hiểu rõ **điểm gãy (Bottleneck)** của giải pháp hiện tại đang ở đâu, chấp nhận những đánh đổi có tính toán, và chỉ nâng cấp kiến trúc khi dữ liệu thực tế trên Production lên tiếng.