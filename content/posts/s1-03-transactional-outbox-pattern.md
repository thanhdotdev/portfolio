---
title: "Trừ tiền xong nhưng Kafka sập: Cứu hệ thống khỏi \"lời nguyền Dual-Write\" bằng Transactional Outbox Pattern"
description: "Làm sao để tiền vừa trừ trong Database thì chắc chắn sự kiện xác nhận lịch hẹn và gửi thông báo sẽ tới tay các service khác — kể cả khi Message Broker mất kết nối ngay lúc đó."
date: "2026-11-07"
category: "System Design"
series: "Kiến trúc Backend Thực chiến"
order: 3
cover: "/blog/s1-03-transactional-outbox-pattern.jpg"
tags: ["System Design", "Database", "Go", "Outbox", "Microservices"]
---
Sau khi khóa chặt luồng đặt lịch và chặn đứng lỗi trừ tiền hai lần bằng Idempotency Key, hệ thống của bạn chạy êm ru được vài tuần. Cho đến một tối thứ Bảy, cụm Kafka (hoặc RabbitMQ) bất ngờ gặp sự cố mạng và chập chờn mất 30 giây.

Sáng hôm sau, khách hàng gọi lên tổng đài phàn nàn: *"Ví của tôi đã bị trừ 500.000đ tối qua rồi, nhưng vào lịch sử đặt lịch thì đơn vẫn treo ở trạng thái Chờ thanh toán, cũng chẳng thấy email xác nhận đâu!"*

Bạn mở log của `PaymentService` ra kiểm tra và thấy đoạn code quen thuộc mà hầu như backend dev nào cũng từng viết ít nhất một lần:

```go
// Đoạn code "nhìn thì có vẻ ổn" nhưng là ổ bug trên Production
if err := paymentRepo.MarkOrderPaid(ctx, bookingOrderID); err != nil {
    return err
}
// Nếu Kafka sập hoặc pod bị OOMKill đúng dòng này -> Tiền đã trừ, nhưng không ai biết!
if err := kafkaProducer.PublishPaymentSucceeded(ctx, bookingOrderID); err != nil {
    log.Errorf("gửi event thất bại: %v", err)
}
```

Đây chính là bài toán kinh điển mang tên **Dual-Write Problem (Ghi kép)**: bạn đang cố gắng cập nhật trạng thái trên **hai hệ thống độc lập** (PostgreSQL và Kafka) mà không có một Transaction chung nào bọc cả hai lại.

Dù bạn có đảo thứ tự (đẩy lên Kafka trước rồi mới commit DB), rủi ro chỉ đổi chiều: gửi event xác nhận cho khách rồi nhưng DB lại Rollback vì lỗi, khách được dùng dịch vụ miễn phí.

---

![Minh họa: Trừ tiền xong nhưng Kafka sập: Cứu hệ thống khỏi "lời nguyền Dual-Write" bằng Transactional Outbox Pattern](/blog/s1-03-transactional-outbox-pattern.jpg)

### Bản chất của Transactional Outbox: Hòm thư đi trên bàn làm việc

Hãy hình dung bạn đang làm kế toán thanh toán tại một công ty. Khi nhận tiền của khách, bạn phải làm 2 việc: ghi sổ kế toán (Database) và chạy ra bưu điện gửi giấy xác nhận cho bộ phận giao hàng (Kafka).

Nếu bạn tự chạy ra bưu điện ngay lúc đó mà bưu điện đóng cửa (Kafka sập), mọi thứ bị kẹt cứng hoặc quên luôn không gửi nữa.

Giải pháp **Transactional Outbox Pattern** cực kỳ đơn giản: **Đừng tự chạy ra bưu điện.** Khi ghi sổ kế toán, bạn tiện tay viết luôn một tờ giấy nhớ *"Đơn #1024 đã thanh toán"* rồi bỏ vào **hộp thư đi (Outbox)** đặt ngay trên bàn làm việc của mình.

Cuối cùng, có một anh nhân viên giao liên (Relay Worker) cứ vài trăm mili-giây lại đi qua bàn, gom giấy trong hộp thư đi ra bưu điện gửi. Bưu điện đóng cửa thì anh ấy quay lại gửi sau — miễn là tờ giấy đã nằm trong hộp thư, tin nhắn chắc chắn sẽ đến nơi.

---

### Kiến trúc thực chiến: Tách bạch Ghi nghiệp vụ và Đẩy sự kiện

Trong kỹ thuật, "hộp thư đi" chính là một bảng `outbox_events` nằm trong **cùng một cơ sở dữ liệu** với bảng `wallet_transactions`.

Nhờ nằm chung một Database, thao tác trừ tiền ví và thao tác lưu sự kiện vào bảng `outbox_events` được bọc trong **cùng một ACID Transaction**. Hoặc cả hai cùng thành công, hoặc cả hai cùng Rollback — xóa sổ hoàn toàn trạng thái nửa vời.

#### 1. Thiết kế bảng `outbox_events` (PostgreSQL)

```sql
CREATE TABLE outbox_events (
    event_id        UUID PRIMARY KEY,
    aggregate_type  VARCHAR(64) NOT NULL,  -- Ví dụ: 'BOOKING_PAYMENT'
    aggregate_id    VARCHAR(64) NOT NULL,  -- Ví dụ: bookingOrderID (dùng làm Kafka Partition Key)
    event_type      VARCHAR(64) NOT NULL,  -- Ví dụ: 'PAYMENT_SUCCEEDED'
    payload         JSONB NOT NULL,
    status          VARCHAR(16) NOT NULL DEFAULT 'PENDING', -- PENDING, PUBLISHED
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    published_at    TIMESTAMPTZ
);

-- Index cục bộ (Partial Index) giúp Worker quét cực nhanh các event chưa gửi
CREATE INDEX idx_outbox_pending_events ON outbox_events (created_at) WHERE status = 'PENDING';
```

#### 2. Tầng Business Service: Ghi nghiệp vụ + Outbox trong 1 Transaction

Ở đây, `PaymentService` hoàn toàn **không biết gì về Kafka hay RabbitMQ**. Nhiệm vụ duy nhất của nó là đảm bảo tính nhất quán dữ liệu trong phạm vi Database của chính mình.

```go
type PaymentSucceededPayload struct {
	BookingOrderID string `json:"booking_order_id"`
	CustomerID     string `json:"customer_id"`
	PaidAmountVND  int64  `json:"paid_amount_vnd"`
}

func (s *WalletPaymentService) ConfirmBookingPayment(ctx context.Context, bookingOrderID, customerID string, amountVND int64) error {
	walletPaymentTx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer walletPaymentTx.Rollback()

	// 1. Nghiệp vụ cốt lõi: Trừ số dư ví khách hàng
	if err := s.walletRepo.DeductBalanceTx(ctx, walletPaymentTx, customerID, amountVND); err != nil {
		return fmt.Errorf("không thể trừ số dư ví: %w", err)
	}

	// 2. Đóng gói sự kiện và lưu vào bảng outbox_events trong CÙNG Transaction
	eventPayloadBytes, err := json.Marshal(PaymentSucceededPayload{
		BookingOrderID: bookingOrderID,
		CustomerID:     customerID,
		PaidAmountVND:  amountVND,
	})
	if err != nil {
		return err
	}

	outboxEvent := OutboxEvent{
		EventID:       uuid.New(),
		AggregateType: "BOOKING_PAYMENT",
		AggregateID:   bookingOrderID,
		EventType:     "PAYMENT_SUCCEEDED",
		Payload:       eventPayloadBytes,
		Status:        "PENDING",
	}

	if err := s.outboxRepo.InsertEventTx(ctx, walletPaymentTx, outboxEvent); err != nil {
		return fmt.Errorf("không thể ghi outbox event: %w", err)
	}

	// 3. Commit nguyên tử: Tiền trừ và Event được lưu đồng thời
	return walletPaymentTx.Commit()
}
```

#### 3. Tầng Outbox Relay Worker: Đọc và đẩy lên Message Broker

Một tiến trình nền (Background Worker) chạy tách biệt hoàn toàn sẽ định kỳ gom các bản ghi `PENDING` đẩy lên Kafka. Điểm sống còn ở đây là dùng `FOR UPDATE SKIP LOCKED` để có thể chạy nhiều instance Worker song song mà không giẫm chân nhau.

```go
func (w *OutboxRelayWorker) PublishPendingBatch(ctx context.Context, batchSize int) error {
	relayTx, err := w.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer relayTx.Rollback()

	// SKIP LOCKED cho phép nhiều worker chạy song song, tự động bỏ qua dòng đang bị worker khác xử lý
	pendingEvents, err := w.outboxRepo.FetchPendingForUpdateSkipLocked(ctx, relayTx, batchSize)
	if err != nil || len(pendingEvents) == 0 {
		return err
	}

	publishedEventIDs := make([]uuid.UUID, 0, len(pendingEvents))

	for _, event := range pendingEvents {
		// Dùng AggregateID (bookingOrderID) làm Partition Key để đảm bảo đúng thứ tự sự kiện của cùng 1 đơn
		err := w.kafkaPublisher.Publish(ctx, KafkaMessage{
			Topic: event.AggregateType,
			Key:   event.AggregateID,
			Value: event.Payload,
			Headers: map[string]string{
				"event_id":   event.EventID.String(),
				"event_type": event.EventType,
			},
		})
		if err != nil {
			// Kafka đang sập? Dừng vòng lặp, những event đã gửi thành công vẫn được đánh dấu bên dưới
			log.Warnf("tạm dừng relay do lỗi kafka ở event %s: %v", event.EventID, err)
			break
		}
		publishedEventIDs = append(publishedEventIDs, event.EventID)
	}

	if len(publishedEventIDs) > 0 {
		if err := w.outboxRepo.MarkEventsAsPublishedTx(ctx, relayTx, publishedEventIDs); err != nil {
			return err
		}
	}

	return relayTx.Commit()
}
```

---

### 2 cách triển khai Relay Worker & Đánh đổi thực tế (Trade-offs)

Đoạn code trên sử dụng cơ chế **Polling Publisher** (Worker định kỳ query DB). Trên Production quy mô lớn, bạn còn một lựa chọn nâng cao hơn là **Transaction Log Tailing (CDC — Change Data Capture)** dùng công cụ như **Debezium** đọc thẳng từ WAL (Write-Ahead Log) của PostgreSQL.

&nbsp;

| Tiêu chí | Polling Publisher (Worker Query DB) | CDC / Log Tailing (Debezium + Kafka Connect) |
| :---- | :---- | :---- |
| **Độ trễ (Latency)** | Phụ thuộc chu kỳ quét (thường 200ms – 1s) | Gần như thời gian thực (vài chục mili-giây) |
| **Áp lực lên Database** | Tốn thêm IOPS/CPU để query liên tục lúc rảnh | Gần như bằng 0 (chỉ đọc tuần tự log WAL) |
| **Độ phức tạp hạ tầng** | Rất thấp (chỉ là một goroutine/cron trong codebase) | Cao (phải vận hành thêm cụm Kafka Connect, Debezium, cấu hình Replication Slot) |
| **Phù hợp khi nào** | Lưu lượng vừa và nhỏ (\< 1.000 events/giây), team muốn đi nhanh | Hệ thống tải cực lớn, yêu cầu độ trễ cực thấp và có team Infra/DevOps vững |

---

### 2 Cạm bẫy thực tế (Pitfalls) bạn chắc chắn sẽ đụng phải

1. **Outbox chỉ đảm bảo *At-Least-Once*, KHÔNG phải *Exactly-Once*:** Hãy nhìn kỹ hàm `PublishPendingBatch` ở trên: điều gì xảy ra nếu Worker đẩy thành công event lên Kafka, nhưng ngay trước dòng `relayTx.Commit()` thì pod bị restart? Lần sau chạy lại, event đó vẫn đang là `PENDING` và sẽ bị đẩy lên Kafka **lần thứ hai**.  
   * **Cách trị:** Phía nhận (Consumer — ví dụ `BookingService` hay `NotificationService`) **bắt buộc phải thiết kế theo kiểu Idempotent Consumer**. Consumer lưu `event_id` vào bảng `processed_events` trong cùng transaction xử lý nghiệp vụ để tự động bỏ qua nếu nhận trùng tin nhắn.  
2. **Bảng `outbox_events` phình to và làm phình bộ nhớ (Table Bloat):** Nếu bạn chỉ đánh dấu `status = 'PUBLISHED'` mà không dọn dẹp, bảng này sẽ nhanh chóng chạm mốc hàng chục triệu dòng. Với PostgreSQL, việc `UPDATE` trạng thái liên tục còn sinh ra rất nhiều Dead Tuples gây áp lực cho Autovacuum.  
   * **Cách trị:** Tương tự bảng `idempotency_keys`, hãy thiết kế **Table Partitioning theo ngày** để `DROP` các partition cũ sau 3–7 ngày, hoặc xóa cứng bản ghi ngay sau khi publish nếu bạn không cần giữ lại để đối soát/audit.

> *"Trong hệ thống phân tán, đừng bao giờ tin vào việc hai hệ thống khác nhau sẽ cùng sống và cùng chết trong một mili-giây. Nếu dữ liệu cần đi qua ranh giới mạng, hãy ghi nó xuống đĩa an toàn trước đã."*

---

### Khi nào KHÔNG nên dùng Transactional Outbox Pattern?

Pattern này rất mạnh, nhưng đừng mang dao mổ trâu đi giết gà trong 2 trường hợp sau:

* **Dữ liệu không mang tính sống còn (Best-effort Events):** Các sự kiện như ghi log hành vi người dùng (click tracking), cập nhật số lượt xem bài viết, hoặc bắn cảnh báo nội bộ không quan trọng. Nếu lỡ rớt 0.01% số lượng event lúc mạng chập chờn cũng chẳng ảnh hưởng đến doanh thu, cứ bắn trực tiếp (Fire-and-forget) cho nhẹ hệ thống.  
* **Hệ thống Monolith thuần túy:** Nếu toàn bộ module Thanh toán, Đặt lịch và Thông báo đang nằm chung một ứng dụng và dùng chung một Database duy nhất, bạn chỉ cần cập nhật thẳng các bảng liên quan trong **một Local Database Transaction** là xong — không cần vẽ thêm Message Broker hay Outbox làm gì cho phức tạp.

Transactional Outbox không giúp hệ thống của bạn miễn nhiễm với lỗi mạng hay sập Broker. Thứ nó mang lại là sự **tự tin**: bạn có thể yên tâm ngủ ngon dù Kafka có chập chờn lúc nửa đêm, vì mọi sự kiện quan trọng đã nằm gọn trong hộp thư đi và sẽ tự động được gửi lại ngay khi hạ tầng hồi phục.