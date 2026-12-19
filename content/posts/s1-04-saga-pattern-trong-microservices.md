---
title: "Tiền đã trừ ở PaymentService, nhưng BookingService lại báo lỗi: Khi tx.Rollback() không còn cứu được bạn"
description: "Giải bài toán giao dịch phân tán (Distributed Transaction) trong Microservices bằng Saga Pattern: Chọn Choreography hay Orchestration và cách xử lý khi cả bước hoàn tiền cũng gặp lỗi."
date: "2026-11-10"
category: "System Design"
series: "Kiến trúc Backend Thực chiến"
order: 4
cover: "/blog/s2-04-stateful-websocket-reconnect-storm.jpg"
tags: ["System Design", "Backend", "Go", "Saga", "Microservices"]
---
Ở phần trước, chúng ta đã dùng Transactional Outbox Pattern để đảm bảo tiền vừa trừ trong `PaymentService` thì sự kiện `PAYMENT_SUCCEEDED` chắc chắn sẽ bay tới `BookingService` dù Kafka có sập. Mọi thứ tưởng chừng đã bất khả xâm phạm.

Nhưng 10 giờ sáng thứ Tư, một sự cố oái oăm lại xuất hiện. Khách hàng thanh toán xong 500.000đ ở `PaymentService`, tiền đã trừ, sự kiện đã bắn qua Kafka thành công. Đúng mili-giây đó, nhân viên được chỉ định ở `BookingService` vừa bấm nút **"Báo nghỉ đột xuất"** trên app nội bộ.

`BookingService` không thể xác nhận lịch hẹn được nữa. Lúc này, bạn không thể gọi `tx.Rollback()` để hoàn tác lệnh trừ tiền ở `PaymentService`, bởi hai dịch vụ đang chạy trên **hai Database hoàn toàn tách biệt**.

Tiền thì đã mất, lịch hẹn thì không có. Để giải quyết bài toán giao dịch trải dài qua nhiều Microservices mà không dùng khóa phân tán 2PC (Two-Phase Commit) vốn cực kỳ chậm và dễ treo hệ thống, chúng ta cần đến **Saga Pattern**.

---

![Minh họa: Tiền đã trừ ở PaymentService, nhưng BookingService lại báo lỗi: Khi tx.Rollback() không còn cứu được bạn](/blog/s2-04-stateful-websocket-reconnect-storm.jpg)

### Bản chất của Saga: Chuyến đi du lịch tự túc bị hủy giờ chót

Trong Database đơn lẻ, ACID cho phép bạn bấm "Ctrl + Z" (Rollback) để quay ngược thời gian như chưa từng có chuyện gì xảy ra. Nhưng trong thế giới phân tán, thời gian chỉ đi một chiều.

Hãy hình dung bạn tự đặt một chuyến du lịch gồm 3 bước: đặt vé máy bay, đặt phòng khách sạn, và đặt tour lặn biển. Bạn đã thanh toán xong vé máy bay và khách sạn. Tới bước 3, bên tour báo hết chỗ và bạn quyết định hủy cả chuyến đi.

Bạn không thể làm cho giao dịch mua vé máy bay biến mất khỏi lịch sử ngân hàng. Thứ duy nhất bạn có thể làm là thực hiện các **hành động bù trừ (Compensating Transactions)** theo chiều ngược lại: gọi khách sạn yêu cầu hủy phòng, rồi gọi hãng bay yêu cầu hoàn tiền vé.

**Saga Pattern** chính là như vậy: một giao dịch lớn được bẻ nhỏ thành chuỗi các Local Transaction kế tiếp nhau. Nếu bước thứ $N$ thất bại, hệ thống sẽ tự động kích hoạt chuỗi hành động bù trừ từ bước $N-1$ ngược về bước đầu tiên để đưa toàn bộ dữ liệu về trạng thái nhất quán cuối cùng (Eventual Consistency).

---

### Hai trường phái triển khai: Vũ điệu tự phát vs Nhạc trưởng điều phối

Khi thiết kế luồng Saga cho hệ thống đặt lịch (Tạo đơn -> Trừ tiền ví -> Giữ lịch nhân viên -> Gửi thông báo), bạn sẽ đứng trước 2 lựa chọn kiến trúc:

#### 1. Choreography (Biên đạo — Không có trung tâm điều phối)

Mỗi service tự lắng nghe Event trên Kafka, làm xong việc của mình thì bắn ra Event tiếp theo:

* `OrderService` bắn `ORDER_CREATED` -> `PaymentService` nghe thấy, trừ tiền rồi bắn `PAYMENT_SUCCEEDED` -> `BookingService` nghe thấy, kiểm tra thấy nhân viên nghỉ phép nên bắn ngược lại `SLOT_RESERVATION_FAILED` -> `PaymentService` nghe thấy liền hoàn tiền ví.  
* **Điểm mạnh:** Các service tách rời (Loosely coupled), không có điểm nghẽn trung tâm, triển khai rất nhanh khi luồng chỉ có 2–3 bước.  
* **Điểm gãy:** Khi luồng phình lên 6–7 bước (thêm Voucher, Tích điểm, Gửi hóa đơn...), chẳng ai còn nhìn ra bức tranh toàn cảnh một đơn hàng đang kẹt ở đâu. Bạn dễ rơi vào **"Event Pinball"** — các service bắn event qua lại chằng chịt, khó debug và rất dễ tạo vòng lặp vô tận (Cyclic Dependency).

#### 2. Orchestration (Nhạc trưởng — Điều phối tập trung)

Bạn dựng một thành phần trung tâm gọi là **Saga Orchestrator** (hoạt động như một State Machine). Orchestrator ra lệnh rõ ràng cho từng service làm việc gì tiếp theo và tự lưu lại trạng thái hiện tại của cả quy trình vào Database riêng của nó.

Dưới đây là cấu trúc cốt lõi của một `BookingSagaOrchestrator` bằng **Golang**, tách bạch rõ ràng giữa tầng điều phối State Machine và các lời gọi ra từng service:

```go
type BookingSagaStatus string

const (
	SagaStatusStarted            BookingSagaStatus = "STARTED"
	SagaStatusPaymentDeducted    BookingSagaStatus = "PAYMENT_DEDUCTED"
	SagaStatusCompensatingRefund BookingSagaStatus = "COMPENSATING_REFUND"
	SagaStatusCompleted          BookingSagaStatus = "COMPLETED"
	SagaStatusAborted            BookingSagaStatus = "ABORTED"
)

type BookingSagaInstance struct {
	SagaID         string
	BookingOrderID string
	CustomerID     string
	WorkerID       string
	AmountVND      int64
	CurrentStatus  BookingSagaStatus
}

// ExecuteBookingSaga điều phối tuần tự từng bước và chủ động kích hoạt bù trừ khi có lỗi
func (o *BookingSagaOrchestrator) ExecuteBookingSaga(ctx context.Context, sagaInstance *BookingSagaInstance) error {
	// Bước 1: Ghi nhận trạng thái khởi tạo vào bảng saga_instances
	if err := o.sagaRepo.CreateInstance(ctx, sagaInstance); err != nil {
		return fmt.Errorf("không thể khởi tạo saga %s: %w", sagaInstance.SagaID, err)
	}

	// Bước 2: Gọi PaymentService trừ tiền (kèm IdempotencyKey = sagaID + ":deduct")
	deductCmd := DeductWalletCommand{
		IdempotencyKey: sagaInstance.SagaID + ":deduct",
		CustomerID:     sagaInstance.CustomerID,
		AmountVND:      sagaInstance.AmountVND,
	}
	if err := o.paymentClient.DeductCustomerWallet(ctx, deductCmd); err != nil {
		// Trừ tiền thất bại ngay từ đầu -> Chưa cần hoàn tiền, kết thúc Saga
		return o.sagaRepo.UpdateStatus(ctx, sagaInstance.SagaID, SagaStatusAborted)
	}
	_ = o.sagaRepo.UpdateStatus(ctx, sagaInstance.SagaID, SagaStatusPaymentDeducted)

	// Bước 3: Gọi BookingService giữ khung giờ của nhân viên
	reserveCmd := ReserveWorkerSlotCommand{
		BookingOrderID: sagaInstance.BookingOrderID,
		WorkerID:       sagaInstance.WorkerID,
	}
	if err := o.bookingClient.ReserveWorkerSlot(ctx, reserveCmd); err != nil {
		// Nhân viên vừa báo nghỉ! Kích hoạt nhánh Compensating Transaction
		return o.compensateWalletRefund(ctx, sagaInstance, err)
	}

	// Bước 4: Hoàn tất toàn bộ quy trình
	return o.sagaRepo.UpdateStatus(ctx, sagaInstance.SagaID, SagaStatusCompleted)
}

func (o *BookingSagaOrchestrator) compensateWalletRefund(ctx context.Context, sagaInstance *BookingSagaInstance, rootCause error) error {
	_ = o.sagaRepo.UpdateStatus(ctx, sagaInstance.SagaID, SagaStatusCompensatingRefund)

	// Lệnh hoàn tiền BẮT BUỘC có IdempotencyKey riêng và chạy qua cơ chế Retry/Outbox
	refundCmd := RefundWalletCommand{
		IdempotencyKey: sagaInstance.SagaID + ":refund",
		CustomerID:     sagaInstance.CustomerID,
		AmountVND:      sagaInstance.AmountVND,
		Reason:         fmt.Sprintf("hoàn tiền do giữ lịch thất bại: %v", rootCause),
	}

	if err := o.refundCommandPublisher.PublishWithOutbox(ctx, refundCmd); err != nil {
		// Không đổi sang ABORTED nếu chưa đẩy được lệnh hoàn tiền -> Worker đối soát sẽ quét lại
		return fmt.Errorf("lỗi khi đẩy lệnh hoàn tiền cho saga %s: %w", sagaInstance.SagaID, err)
	}

	return o.sagaRepo.UpdateStatus(ctx, sagaInstance.SagaID, SagaStatusAborted)
}
```

Điểm mấu chốt trong thiết kế trên là: **Lệnh hoàn tiền (`refundCmd`) không gọi HTTP trực tiếp kiểu may rủi**, mà được đẩy qua Outbox/Queue để đảm bảo nếu `PaymentService` đang chập chờn thì lệnh hoàn tiền vẫn sẽ được thử lại cho đến khi thành công.

---

### Đặt lên bàn cân: Chọn Choreography hay Orchestration?

| Tiêu chí | Choreography (Event-driven) | Orchestration (State Machine) |
| :---- | :---- | :---- |
| **Độ rõ ràng của luồng nghiệp vụ** | Thấp (logic nằm rải rác ở code của nhiều service) | Rất cao (nhìn vào 1 file Orchestrator là hiểu toàn bộ quy trình) |
| **Mức độ phụ thuộc (Coupling)** | Thấp (service chỉ biết Event, không biết ai gọi mình) | Trung bình (Orchestrator phải biết rõ các service thành phần) |
| **Khả năng giám sát & Debug** | Khó (phải ghép Distributed Tracing qua nhiều log) | Dễ (chỉ cần query bảng `saga_instances` là biết đơn đang kẹt ở bước nào) |
| **Rủi ro kiến trúc** | Dễ thành mớ hỗn độn "Event Spaghetti" khi scale | Dễ biến Orchestrator thành "God Service" ôm đồm cả logic nghiệp vụ |
| **Phù hợp nhất khi** | Luồng đơn giản (2–3 bước), ít thay đổi | Luồng phức tạp (từ 4 bước trở lên), liên quan chặt chẽ đến tiền bạc |

---

### 2 Cạm bẫy thực tế (Pitfalls) khi chạy Saga trên Production

1. **Thiếu tính cô lập (Lack of Isolation — Lỗi đọc dữ liệu lơ lửng):** Giữa bước 2 (đã trừ tiền) và bước 3 (đang chờ xác nhận nhân viên), giao dịch ở `PaymentService` đã commit xong. Nếu đúng lúc này khách hàng mở app lên xem, họ thấy tiền đã bị trừ nhưng đơn vẫn chưa được xác nhận — hoặc tệ hơn, họ bấm hủy đơn ngay lúc Saga đang chạy dở dang.

   * **Cách trị:** Dùng **Semantic Lock (Khóa ngữ nghĩa)**. Thay vì chuyển thẳng trạng thái sang `PAID` hay `CONFIRMED`, hãy giữ đơn ở trạng thái trung gian như `PAYMENT_PENDING_CONFIRMATION` (hoặc giữ tiền ở dạng `HOLD_BALANCE`). Trong lúc trạng thái đang là `PENDING`, mọi thao tác sửa đổi hoặc hủy đơn từ bên ngoài đều bị chặn lại cho đến khi Saga kết thúc.  
2. **Bản thân Compensating Transaction cũng có thể thất bại:** Điều gì xảy ra nếu bước bù trừ `RefundCustomerWallet` bị lỗi vì DB của `PaymentService` gặp sự cố? Bạn không thể "bù trừ của bù trừ" mãi được.

   * **Cách trị:** Trong Saga, các bước bù trừ thuộc nhóm **Retriable Transactions** — chúng được thiết kế để **bắt buộc phải thành công** thông qua cơ chế Retry với Exponential Backoff và Idempotency Key. Nếu quá số lần Retry tối đa, tin nhắn phải rơi vào **Dead Letter Queue (DLQ)** và bắn cảnh báo đỏ (Alert) cho đội vận hành vào xử lý thủ công.

> *"Saga không biến hệ thống phân tán thành một khối ACID hoàn hảo. Nó buộc bạn phải đối mặt với sự thật trần trụi: thất bại giữa chừng là chuyện bình thường, và thiết kế cách 'lùi xe an toàn' quan trọng ngang ngửa thiết kế cách 'tiến lên'."*

---

### Khi nào KHÔNG nên dùng Saga Pattern?

* **Hệ thống còn đang ở dạng Modular Monolith (dùng chung 1 Database):** Đừng tự làm khổ mình bằng Saga. Hãy tận dụng tối đa Local ACID Transaction của PostgreSQL/MySQL; nó nhanh hơn, đơn giản hơn và ít bug hơn gấp chục lần.  
* **Các bước không có khả năng hoàn tác (Non-compensatable Actions):** Bạn có thể hoàn tiền ví điện tử, nhưng không thể "thu hồi" một tin nhắn SMS đã bắn tới điện thoại khách hàng hay một kiện hàng đã giao cho shipper. Nguyên tắc vàng là: luôn đẩy các hành động không thể hoàn tác ra **bước cuối cùng** (sau Pivot Transaction — điểm không thể quay đầu của Saga).

---

Từ khóa bi quan, Idempotency, Outbox cho đến Saga — bạn có thể thấy tất cả đều xoay quanh một triết lý duy nhất: **hệ thống phân tán không được xây dựng dựa trên giả định mọi thứ sẽ chạy đúng, mà dựa trên phương án dự phòng khi từng mảnh ghép lần lượt gãy đổ.**