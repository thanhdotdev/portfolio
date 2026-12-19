---
title: "Khách bấm thanh toán 5 lần lúc mạng lag, làm sao để ví chỉ trừ tiền đúng 1 lần?"
description: "Từ những cú double-tap trong thang máy đến thiết kế Idempotency Key thực chiến với Redis và PostgreSQL để bảo vệ dòng tiền trên Production."
date: "2026-11-04"
category: "Backend"
series: "Kiến trúc Backend Thực chiến"
order: 2
cover: "/blog/s1-02-tinh-luy-dang-idempotency-key.jpg"
tags: ["Backend", "System Design", "Go", "Payment", "Idempotency"]
---
Thứ Sáu cuối tháng, 5 giờ chiều. Một khách hàng đứng trong thang máy, sóng 4G chỉ còn một vạch chập chờn. Họ mở app đặt lịch vừa làm ở phần trước, bấm nút **"Thanh toán 500.000đ"**.

Vòng xoay loading quay mãi 5 giây rồi báo *"Request Timeout"*. Sốt ruột, khách bấm thêm 4 lần nữa cho đến khi thang máy mở cửa và thấy thông báo trừ tiền thành công. Vấn đề là: **tài khoản ngân hàng của họ bị trừ tới 2.500.000đ cho duy nhất một đơn hàng.**

Trên thực tế, Request đầu tiên không hề chết. Nó đã chạm tới Server của bạn, trừ tiền thành công trong Database, nhưng gói tin phản hồi (Response) bị rớt trên đường quay về điện thoại khách hàng. Khi Client tự động Retry hoặc người dùng bấm lại, hệ thống của bạn ngây thơ coi đó là 4 giao dịch hoàn toàn mới.

Để sống sót qua những kịch bản mạng rớt gói tin như vậy, mọi API liên quan đến dòng tiền đều bắt buộc phải có tính chất **Idempotency (Tính lũy đẳng)**.

---

![Minh họa: Khách bấm thanh toán 5 lần lúc mạng lag, làm sao để ví chỉ trừ tiền đúng 1 lần?](/blog/s1-02-tinh-luy-dang-idempotency-key.jpg)

### Bản chất của Idempotency: Chiếc vé gửi xe có mã vạch

Trong toán học, một phép toán lũy đẳng là phép toán mà dù bạn thực hiện 1 lần hay 100 lần thì kết quả vẫn không đổi (ví dụ: nhân một số với 1).

Ngoài đời thực, hãy hình dung **Idempotency Key** giống như **mã vạch trên chiếc vé gửi xe điện tử** khi bạn ra khỏi hầm chung cư. Khi bạn quẹt thẻ lần đầu, barie mở lên và hệ thống ghi nhận vé này đã thanh toán 5.000đ. Nếu 2 giây sau bạn lỡ tay quẹt lại đúng chiếc thẻ đó, máy quét sẽ nhận ra mã vạch quen thuộc và trả về kết quả *"Vé đã thanh toán rồi, mời qua"*, chứ không bao giờ trừ thêm 5.000đ nữa.

Trong thiết kế API, Client (Mobile App/Web) sẽ sinh ra một chuỗi định danh duy nhất (thường là UUID v4) cho mỗi **ý định thanh toán** của người dùng, và gửi kèm qua HTTP Header:

```text
POST /api/v1/payments
Idempotency-Key: 9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d
Content-Type: application/json
```

Nếu mạng lag và Client gửi lại request này 5 lần, cả 5 lần đều mang chung một `Idempotency-Key`. Server chỉ thực thi logic trừ tiền ở lần đầu tiên, lưu lại kết quả, và ở 4 lần sau chỉ việc lấy đúng kết quả cũ trả về.

---

### Kiến trúc thực chiến: Kết hợp Redis (Chặn đồng thời) và PostgreSQL (Lưu bền vững)

Một sai lầm phổ biến của nhiều anh em khi mới làm Idempotency là chỉ dùng mỗi Redis với `SETNX` để lưu key trong 24 giờ. Cách này chạy ổn cho đến một ngày cụm Redis bị đầy bộ nhớ và tự động xóa bớt key cũ (Eviction), hoặc gặp sự cố mất dữ liệu — lúc đó giao dịch cũ bị gửi lại vẫn sẽ trừ tiền lần hai.

Ngược lại, nếu chỉ dùng mỗi Database truyền thống để kiểm tra thì khi 5 request dội tới cùng một mili-giây, cả 5 đều vượt qua bước `SELECT` trước khi kịp `INSERT` (lại dính Race Condition).

Giải pháp chuẩn mực trên Production là kết hợp cả hai tầng:

* **Redis:** Làm chốt chặn tốc độ cao để xử lý các request đến **đồng thời (Concurrent)** mang cùng một key.  
* **PostgreSQL:** Làm nguồn sự thật duy nhất (Source of Truth) với ràng buộc `UNIQUE` và ACID Transaction để đảm bảo lịch sử giao dịch không bao giờ thất thoát.

Dưới đây là luồng xử lý hoàn chỉnh bằng **Golang**:

```go
type IdempotencyRecord struct {
	Key          string
	Status       string // "PROCESSING", "COMPLETED", "FAILED"
	ResponseCode int
	ResponseBody []byte
}

func (s *PaymentService) ProcessPayment(ctx context.Context, idempotencyKey string, req PaymentRequest) (int, []byte, error) {
	// 1. Dùng Redis làm khóa tạm thời chống 2 request cùng key lao vào DB cùng lúc
	lockKey := fmt.Sprintf("idem:lock:%s", idempotencyKey)
	acquired, err := s.redis.SetNX(ctx, lockKey, "1", 10*time.Second).Result()
	if err != nil {
		return 0, nil, fmt.Errorf("lỗi hệ thống cache: %w", err)
	}
	if !acquired {
		// Request trước đó với cùng key đang chạy chưa xong -> báo Client đợi
		return http.StatusConflict, []byte(`{"error": "Giao dịch đang được xử lý, vui lòng đợi"}`), nil
	}
	defer s.redis.Del(context.Background(), lockKey)

	// 2. Kiểm tra trong Database xem key này đã từng hoàn tất trước đó chưa
	existing, err := s.repo.GetIdempotencyRecord(ctx, idempotencyKey)
	if err == nil && existing != nil {
		if existing.Status == "COMPLETED" {
			// Trả về y nguyên kết quả của lần chạy thành công đầu tiên
			return existing.ResponseCode, existing.ResponseBody, nil
		}
	}

	// 3. Bắt đầu Transaction trừ tiền ví và lưu kết quả Idempotency cùng lúc
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return 0, nil, err
	}
	defer tx.Rollback()

	// Thực hiện trừ số dư ví (có kiểm tra số dư >= amount)
	if err := s.deductWalletBalance(ctx, tx, req.UserID, req.Amount); err != nil {
		return http.StatusBadRequest, []byte(`{"error": "Số dư không đủ"}`), nil
	}

	respBody := []byte(`{"status": "success", "transaction_id": "TXN_998877"}`)

	// Lưu bản ghi Idempotency trong CÙNG Transaction với lệnh trừ tiền
	err = s.repo.SaveIdempotencyRecord(ctx, tx, IdempotencyRecord{
		Key:          idempotencyKey,
		Status:       "COMPLETED",
		ResponseCode: http.StatusOK,
		ResponseBody: respBody,
	})
	if err != nil {
		return 0, nil, err
	}

	if err := tx.Commit(); err != nil {
		return 0, nil, err
	}

	return http.StatusOK, respBody, nil
}
```

Điểm đắt giá nhất ở đoạn code trên nằm ở bước số 3: **Lệnh trừ tiền ví và lệnh lưu `IdempotencyRecord` nằm trong cùng một Database Transaction.** Nếu trừ tiền thành công mà lưu key thất bại, toàn bộ giao dịch sẽ Rollback — không bao giờ xảy ra trạng thái tiền đã trừ nhưng hệ thống quên lưu dấu vết.

---

### 3 Cạm bẫy chết người (Pitfalls) trên Production

Triển khai được khung sườn chưa đủ, khi chạy thực tế bạn rất dễ sập bẫy ở 3 chi tiết sau:

1. **Client tái sử dụng `Idempotency-Key` cho một payload khác:** Giả sử lần 1 khách gửi key `ABC` để thanh toán 500.000đ. Lần 2 họ đổi ý mua thêm dịch vụ, sửa số tiền thành 1.000.000đ nhưng phía Frontend lại lỡ giữ nguyên key `ABC` cũ. Nếu Server không kiểm tra, hệ thống sẽ trả về kết quả thành công của đơn 500.000đ trong khi khách nghĩ mình đã trả 1.000.000đ.  
   1. **Cách trị:** Hash toàn bộ Request Body (ví dụ dùng SHA-256) và lưu kèm với `Idempotency-Key`. Nếu nhận thấy trùng key nhưng khác mã Hash, lập tức trả về lỗi `422 Unprocessable Entity`.  
2. **Xử lý sai các lỗi thất bại (5xx vs 4xx):** Nếu lần 1 giao dịch thất bại do **lỗi hệ thống tạm thời** (như ngân hàng đối tác bị Timeout — lỗi `502/504`), bạn **không nên** lưu cứng kết quả lỗi này vào bảng Idempotency, vì mục đích của Retry là để vượt qua các lỗi tạm thời đó. Ngược lại, nếu thất bại do **lỗi nghiệp vụ** (như thẻ bị khóa, sai mã PIN — lỗi `4xx`), bạn nên lưu lại để tránh khách spam vô ích.  
3. **Bảng `idempotency_keys` phình to hàng trăm triệu dòng:** Sau vài tháng vận hành, bảng lưu lịch sử key sẽ nặng hàng chục GB, làm chậm chỉ mục `UNIQUE` mỗi lần ghi đơn mới.  
   1. **Cách trị:** Xác định rõ vòng đời của một giao dịch (ví dụ 24h hoặc 7 ngày). Phân vùng bảng theo thời gian (**Table Partitioning** theo ngày/tuần trong PostgreSQL) để có thể `DROP PARTITION` cũ trong vài mili-giây mà không gây khóa bảng như lệnh `DELETE` thông thường.

> *"Trong hệ thống phân tán, mạng lưới luôn không đáng tin cậy. Một API thanh toán không có Idempotency giống như một chiếc xe đua không có phanh: chạy rất nhanh lúc đường vắng, nhưng chắc chắn gây tai nạn ngay khúc cua đầu tiên."*

---

### Khi nào KHÔNG cần tự xây dựng cơ chế Idempotency phức tạp?

Không phải mọi endpoint trong hệ thống đều cần đến kiến trúc này:

* **Các phương thức HTTP vốn đã lũy đẳng tự nhiên:** `GET`, `PUT` (ghi đè toàn bộ tài nguyên theo ID cụ thể), hoặc `DELETE` bản chất đã an toàn khi gọi lại nhiều lần. Bạn chỉ cần tập trung bảo vệ các phương thức tạo mới hoặc thay đổi trạng thái tương đối như `POST` và `PATCH`.  
* **Các thao tác đọc hoặc ghi log không ảnh hưởng nghiệp vụ:** Việc đếm lượt xem bài viết hay ghi nhận hành vi người dùng có thể chấp nhận sai số nhỏ (Eventual Consistency) thay vì phải gánh chi phí kiểm tra Transaction đắt đỏ cho từng request.

Sự khác biệt giữa một hệ thống chạy được ở đồ án và một hệ thống chịu tải ngoài đời thực không nằm ở lúc mọi thứ suôn sẻ, mà ở cách nó phản ứng khi mạng đứt, server treo và người dùng mất kiên nhẫn.