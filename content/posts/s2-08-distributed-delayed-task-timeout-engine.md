---
title: "Đừng dùng Cronjob quét DB mỗi phút nữa: Xây dựng Distributed Delayed Task quy mô lớn không bóp nghẹt Database"
description: "Cách hẹn giờ thu hồi cuốc xe sau 30 giây và tự hủy hàng trăm nghìn đơn hàng sau 15 phút mà không làm CPU PostgreSQL dựng đứng 100%."
date: "2026-12-11"
category: "System Design"
series: "Vận hành Hệ thống Quy mô lớn"
order: 8
cover: "/blog/s2-08-distributed-delayed-task-timeout-engine.jpg"
tags: ["System Design", "Caching", "Go", "Redis", "Scheduler"]
---
19h00 tối thứ Bảy, chiến dịch siêu sale Freeship đẩy lượng đơn đặt đồ ăn trên nền tảng giao vận chạm mốc 120.000 đơn đang hoạt động song song. Trong hệ thống lúc này có hai bộ đếm ngược sống còn chạy ngầm liên tục:

*   Nếu tài xế không bấm nhận cuốc trong **30 giây**, hệ thống phải lập tức thu hồi lời mời và điều phối sang tài xế khác.
*   Nếu sau **15 phút** vẫn không tìm được xe, hệ thống phải tự động hủy đơn và kích hoạt hoàn tiền ví cho khách.

Thời gian đầu mới chạy sản phẩm, team viết gọn một Cronjob chạy mỗi 5 giây để quét bảng `orders`: tìm tất cả đơn có trạng thái `SEARCHING` đã quá 15 phút rồi cập nhật thành `CANCELLED`.

Khi bảng `orders` phình lên 50 triệu dòng và cụm Backend scale ra 4 Pod cùng chạy lịch quét đó, thảm họa ập tới. CPU của PostgreSQL nhảy dựng lên 100% vì liên tục quét và tranh chấp khóa, còn khách hàng thì hoảng hốt khi thấy cùng một đơn hàng nhận tới hai thông báo hủy và hai lệnh hoàn tiền trùng nhau.

> Dùng Cronjob quét Database theo chu kỳ không xấu — nó chỉ bắt đầu trở thành kẻ phá hoại khi bạn bắt ổ cứng gánh bài toán đếm thời gian cho hàng trăm nghìn sự kiện ngắn hạn.

---

![Minh họa: Đừng dùng Cronjob quét DB mỗi phút nữa: Xây dựng Distributed Delayed Task quy mô lớn không bóp nghẹt Database](/blog/s2-08-distributed-delayed-task-timeout-engine.jpg)

### Từ lễ tân gõ cửa từng phòng sang bảng đồng hồ báo thức

Để thấy rõ sự lãng phí của Polling Cronjob, hãy hình dung một khách sạn có 1.000 phòng.

Kiểu làm bằng Cronjob giống như một nhân viên lễ tân cứ **5 giây lại chạy dọc hành lang gõ cửa toàn bộ 1.000 phòng** để hỏi: *"Anh chị tới giờ trả phòng chưa?"*. Dù thực tế chỉ có 2 phòng sắp hết giờ, cả tòa nhà vẫn rối loạn và nhân viên kiệt sức chỉ vì việc đi hỏi dò.

Ngược lại, kiến trúc **Distributed Delayed Task** hoạt động như một **tủ đồng hồ báo thức xếp theo mốc thời gian**: khách nhận phòng lúc 19h00 và hẹn trả sau 15 phút thì lễ tân chỉ việc bỏ phiếu phòng đó vào đúng ngăn `19h15`. Đúng giây `19h15`, lễ tân mở duy nhất ngăn đó ra xử lý — không hề làm phiền 998 phòng còn lại.

---

### Bài toán 1: Chọn vũ khí nào cho Timeout Engine?

Khi bỏ Cronjob quét bảng chính, kỹ sư Backend thường đứng trước 3 lựa chọn quen thuộc để xây bộ máy hẹn giờ phân tán:

| Giải pháp | Điểm mạnh cốt lõi | Điểm yếu chết người trên Production |
|---|---|---|
| **Message Queue Delay** *(RabbitMQ DLX, Kafka Retry)* | Độ bền vững cao, dễ tách luồng consumer. | Cực kỳ khó **hủy ngang (Cancel)** timer khi tài xế đã bấm nhận cuốc ở giây thứ 5; thường bị bó hẹp ở vài mốc delay cố định. |
| **Hashed Timing Wheel** *(Bánh xe thời gian trên RAM)* | Độ phức tạp `O(1)` cho cả thêm và xóa, xử lý cực mượt hàng triệu timer ngắn hạn. | Chạy trên bộ nhớ cục bộ của từng Pod; nếu Pod restart hoặc OOMKill sẽ mất trạng thái nếu không tự dựng cơ chế đồng bộ & nạp lại. |
| **Redis Sorted Set (`ZSET`)** | Lưu `score = execute_at_ms`, độ trễ tùy biến tự do, hủy ngang trong `O(log N)`, nhiều Pod chia việc tự nhiên. | Dữ liệu nằm trên RAM nên cần thiết kế lớp chống mất điện và chia bucket tránh Hot Key. |

Với hệ thống giao vận, đặc thù lớn nhất là **hơn 85% số timer sẽ bị hủy giữa chừng** (vì tài xế bấm nhận cuốc chỉ sau 4–10 giây, không bao giờ đợi hết 30 giây hay 15 phút).

Do đó, **Redis Sorted Set kết hợp Atomic Lua Script và Database Guard** là điểm cân bằng thực chiến nhất: vừa hỗ trợ `Cancel` tức thì, vừa chia tải mượt mà giữa nhiều Worker Pod mà không phải tự viết một hệ thống điều phối Timing Wheel phân tán quá phức tạp.

---

### Bài toán 2: Tránh chạy trùng và chống mất đơn khi Worker sập giữa chừng

Sai lầm kinh điển khi anh em tự viết Delayed Queue trên Redis là tách làm 2 lệnh rời nhau từ phía Golang:

1. Gọi `ZRANGEBYSCORE` lấy ra 50 đơn hàng đã quá hạn.
2. Gọi `ZREM` để xóa 50 đơn hàng đó rồi bắt đầu chạy logic hủy đơn.

Cách làm này dính trọn hai lỗ hổng chí mạng:

*   **Race Condition giữa các Pod:** Pod A và Pod B cùng gọi `ZRANGEBYSCORE` tại cùng một mili-giây, cả hai bốc trúng đúng một đơn hàng rồi cùng bắn lệnh hủy và hoàn tiền.
*   **Mất tác vụ khi Pod chết ngang:** Nếu bạn dùng `ZPOPMIN` xóa ngay đơn hàng khỏi Redis trước khi xử lý xong, rồi đúng mili-giây sau Pod dính OOMKill hoặc deploy tắt ngang, đơn hàng đó sẽ nằm chết dí ở trạng thái `SEARCHING` mãi mãi.

Cách giải quyết chuẩn mực trên Production là mẫu thiết kế **Atomic Lease (Cấp quyền thuê tạm thời)** viết bằng Lua Script chạy trực tiếp bên trong Redis:

1. Lua script lấy tối đa `N` tác vụ có `score` nhỏ hơn hoặc bằng thời điểm hiện tại (lấy trực tiếp từ đồng hồ của Redis).
2. Thay vì xóa ngay khỏi `ZSET`, Lua script **cộng thêm thời gian Lease (ví dụ +30 giây)** vào chính `score` của các tác vụ vừa bốc ra.
3. Worker nào bốc được sẽ có độc quyền 30 giây để xử lý. Làm xong xuôi trong PostgreSQL thì gọi `ZREM` (Ack) để xóa hẳn. Nếu Worker đó chết đột ngột giữa chừng, 30 giây sau tác vụ tự động nổi lên lại và một Worker Pod khác sẽ tiếp quản xử lý nốt.

Và lớp khiên cuối cùng luôn nằm ở **PostgreSQL**: câu lệnh hủy đơn phải có điều kiện trạng thái nguyên tử (`WHERE id = $1 AND status = 'SEARCHING'`). Nếu tài xế bấm nhận cuốc ở giây thứ 29.999 trùng khít lúc timer nổ, câu `UPDATE` trả về `0 rows affected` — Worker hiểu ngay đơn đã có người nhận và kết thúc êm đẹp.

---

### Code minh họa bằng Golang và Redis Lua chuẩn thực chiến

Đoạn code dưới đây đóng gói hoàn chỉnh một `DelayQueue` phân tán với cơ chế Atomic Lease và vòng lặp Worker hỗ trợ Graceful Shutdown (nối tiếp trực tiếp tư duy của phần đầu tiên).

```go
package scheduler

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"log/slog"
	"time"

	"github.com/redis/go-redis/v9"
)

// claimDueTasksLua đảm bảo bốc tác vụ đến hạn một cách nguyên tử (atomic) trên Redis.
// Thay vì xóa ngay (dễ mất việc khi worker crash), script đẩy score tiến thêm leaseMs
// để tạo cơ chế Visibility Timeout / Lease.
const claimDueTasksLua = `
local key = KEYS[1]
local limit = tonumber(ARGV[1])
local lease_ms = tonumber(ARGV[2])

-- Lấy thời gian trực tiếp từ Redis Server để tránh lệch đồng hồ (Clock Skew) giữa các Pod Go
local t = redis.call('TIME')
local now_ms = tonumber(t[1]) * 1000 + math.floor(tonumber(t[2]) / 1000)

local tasks = redis.call('ZRANGEBYSCORE', key, '-inf', now_ms, 'LIMIT', 0, limit)
if #tasks == 0 then
    return {}
end

local next_visible_ms = now_ms + lease_ms
for i, task_id in ipairs(tasks) do
    redis.call('ZADD', key, next_visible_ms, task_id)
end

return tasks
`

type DelayQueue struct {
	rdb         *redis.Client
	key         string
	claimScript *redis.Script
}

func NewDelayQueue(rdb *redis.Client, queueKey string) *DelayQueue {
	return &DelayQueue{
		rdb:         rdb,
		key:         queueKey,
		claimScript: redis.NewScript(claimDueTasksLua),
	}
}

// Schedule hẹn giờ một tác vụ (ví dụ: order_id tự hủy sau 15 phút).
func (q *DelayQueue) Schedule(ctx context.Context, taskID string, delay time.Duration) error {
	executeAtMs := time.Now().Add(delay).UnixMilli()
	return q.rdb.ZAdd(ctx, q.key, redis.Z{
		Score:  float64(executeAtMs),
		Member: taskID,
	}).Err()
}

// Cancel hủy timer ngay lập tức khi tài xế đã bấm nhận cuốc trước hạn.
func (q *DelayQueue) Cancel(ctx context.Context, taskID string) error {
	return q.rdb.ZRem(ctx, q.key, taskID).Err()
}

// Ack xóa hẳn tác vụ khỏi ZSET sau khi đã xử lý xong an toàn ở Database.
func (q *DelayQueue) Ack(ctx context.Context, taskID string) error {
	return q.rdb.ZRem(ctx, q.key, taskID).Err()
}

// ClaimDueTasks lấy một lô tác vụ đến hạn và giữ quyền xử lý độc quyền trong khoảng lease.
func (q *DelayQueue) ClaimDueTasks(ctx context.Context, batchSize int, lease time.Duration) ([]string, error) {
	res, err := q.claimScript.Run(ctx, q.rdb, []string{q.key}, batchSize, lease.Milliseconds()).StringSlice()
	if errors.Is(err, redis.Nil) {
		return nil, nil
	}
	return res, err
}

// TimeoutWorker chạy nền để xử lý các đơn hàng quá hạn 15 phút không có tài xế.
type TimeoutWorker struct {
	queue  *DelayQueue
	db     *sql.DB
	logger *slog.Logger
}

func (w *TimeoutWorker) Run(ctx context.Context) {
	// Quét Redis mỗi 500ms: đủ nhanh cho độ chính xác dưới 1 giây mà tải CPU cực thấp
	ticker := time.NewTicker(500 * time.Millisecond)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			w.logger.Info("TimeoutWorker nhận tín hiệu dừng, thoát vòng lặp an toàn")
			return
		case <-ticker.C:
			w.drainBatch(ctx)
		}
	}
}

func (w *TimeoutWorker) drainBatch(ctx context.Context) {
	// Cấp quyền xử lý (Lease) 30 giây cho mỗi lô 50 đơn hàng
	orderIDs, err := w.queue.ClaimDueTasks(ctx, 50, 30*time.Second)
	if err != nil {
		w.logger.Error("Lỗi bốc tác vụ đến hạn từ Redis", "err", err)
		return
	}

	for _, orderID := range orderIDs {
		if err := w.cancelOrderIfExpired(ctx, orderID); err != nil {
			// Không gọi Ack: sau 30 giây hết hạn Lease, Pod khác sẽ tự động bốc lại xử lý
			w.logger.Error("Hủy đơn quá hạn thất bại, chờ hết Lease để thử lại", "order_id", orderID, "err", err)
			continue
		}

		// Xử lý xong hoặc đơn đã có tài xế nhận -> Xóa sạch khỏi Redis
		if err := w.queue.Ack(ctx, orderID); err != nil {
			w.logger.Warn("Đã hủy đơn nhưng lỗi Ack Redis (sẽ tự bỏ qua nhờ DB Guard ở lần sau)", "order_id", orderID, "err", err)
		}
	}
}

// cancelOrderIfExpired áp dụng Idempotent Guard trực tiếp trên PostgreSQL.
func (w *TimeoutWorker) cancelOrderIfExpired(ctx context.Context, orderID string) error {
	taskCtx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()

	// Chỉ hủy nếu đơn VẪN đang ở trạng thái SEARCHING
	const query = `
		UPDATE orders
		SET status = 'CANCELLED', cancel_reason = 'NO_DRIVER_TIMEOUT', updated_at = NOW()
		WHERE id = $1 AND status = 'SEARCHING'`

	res, err := w.db.ExecContext(taskCtx, query, orderID)
	if err != nil {
		return fmt.Errorf("update order timeout: %w", err)
	}

	affected, err := res.RowsAffected()
	if err != nil {
		return err
	}

	if affected == 0 {
		// Tài xế đã kịp nhận đơn hoặc khách đã tự hủy trước đó -> Hoàn toàn hợp lệ, bỏ qua êm đẹp
		w.logger.Info("Bỏ qua timeout vì đơn không còn ở trạng thái SEARCHING", "order_id", orderID)
		return nil
	}

	w.logger.Info("Đã tự động hủy đơn quá hạn 15 phút", "order_id", orderID)
	return nil
}
```

Để ý cách script Lua xử lý hai chi tiết nhỏ nhưng rất đắt giá: nó dùng `redis.call('TIME')` thay vì tin vào thời gian truyền từ server Go, và nó chỉ gọi `ZREM` sau khi câu lệnh SQL thực sự thành công. Kể cả khi bước `Ack` bị rớt mạng ngay sau khi hủy đơn xong, lần chạy lại sau 30 giây vẫn đi qua `affected == 0` rồi tự dọn sạch mà không gây ra tác dụng phụ nào.

---

### 3 Cạm bẫy chết người & Trade-off trên Production

#### Cạm bẫy 1: Nhồi triệu timer vào duy nhất 1 Key gây Hot Key trên Redis Cluster
Khi lưu lượng tăng mạnh vào giờ cao điểm, nếu toàn bộ 1 triệu đơn hàng và lời mời tài xế đều đổ vào đúng một key `delayed:order_timeouts`, chỉ duy nhất 1 shard trong cụm Redis Cluster phải gánh 100% tải đọc/ghi. Tệ hơn, kích thước `ZSET` quá lớn làm thao tác `ZADD` và Lua script chậm dần, kéo nghẽn luôn cả các truy vấn cache khác trên cùng shard đó.

*   **Cách hóa giải:** Chia cứng thành **16 hoặc 32 bucket** (`delayed:order_timeouts:{0}` đến `delayed:order_timeouts:{15}`) theo hàm băm `hash(order_id) % 16`. Các Worker Pod sẽ phân tán đều ra từng bucket để bốc việc song song.

#### Cạm bẫy 2: Lệch đồng hồ (Clock Skew) giữa các máy chủ
Nếu bạn truyền `time.Now().UnixMilli()` từ ứng dụng Go vào Lua script để làm mốc so sánh, chuyện máy chủ Pod A chạy nhanh hơn Pod B khoảng 2–3 giây trên môi trường Cloud xảy ra rất thường xuyên. Với các tác vụ đếm ngược sát nút như 30 giây chờ tài xế nhận cuốc, sự chênh lệch này khiến ứng dụng trên điện thoại báo còn 3 giây nhưng hệ thống đã thu hồi đơn. Lấy trực tiếp `redis.call('TIME')` trong Lua giúp toàn cụm Worker quy chiếu về một chiếc đồng hồ duy nhất.

#### Cạm bẫy 3: Redis mất điện bay sạch Timer — Đơn hàng bị "treo vĩnh viễn"
Redis vốn là kho lưu trữ trên RAM. Ngay cả khi bạn bật cơ chế ghi nhật ký `AOF` (`appendfsync everysec`), một sự cố phần cứng đột ngột hoặc failover chậm vẫn có thể làm mất vài giây dữ liệu timer vừa nạp vào. Những đơn hàng rơi vào khoảng trống đó sẽ không bao giờ có tiếng chuông báo thức vang lên và nằm treo vô thời hạn.

*   **Cách hóa giải:** Đừng tin tuyệt đối vào Redis làm nguồn dữ liệu duy nhất. Hãy giữ lại một **Safety-net Sweeper (Lưới quét dự phòng)** chạy thật thưa (ví dụ 5 phút/lần trên Read Replica hoặc dựa vào một Partial Index nhỏ) chỉ để vớt những đơn quá hạn sâu (ví dụ quá 18 phút mà vẫn đang `SEARCHING`) đẩy ngược lại vào luồng hủy.

#### Trade-off (Sự đánh đổi phải chấp nhận)
*   **Độ chính xác thời gian vs Tần suất hỏi Redis:** Chỉnh chu kỳ `ticker` xuống `100ms` giúp bộ đếm 30 giây gọi tài xế nổ cực sát (sai số dưới 0.2 giây), nhưng nhân lên 10 lần lượng QPS hỏi Redis từ mỗi Worker Pod. Bạn nên tách riêng hai tốc độ: `200ms` cho timer siêu ngắn (30 giây mời tài xế) và `1s - 2s` cho timer dài (15 phút hủy đơn).
*   **At-least-once (Lease) vs At-most-once (`ZPOPMIN`):** Dùng Lease chấp nhận xác suất nhỏ một đơn hàng bị bốc chạy lại lần thứ 2 khi mạng lag quá 30 giây, đổi lấy việc **không bao giờ bỏ quên đơn hàng nào**. Do đó, mọi hành động kích hoạt bởi Timeout Engine (như hủy đơn hay bắn sự kiện hoàn tiền) bắt buộc phải thiết kế theo chuẩn Idempotent (như Series 1 đã mổ xẻ).

---

### Khi nào KHÔNG nên áp dụng?

Đừng mang Redis Sorted Set đi thay thế mọi thứ liên quan tới thời gian trong hệ thống của bạn:

1.  **Các tác vụ chạy theo lịch cố định (Batch / Cron truyền thống):** Gửi báo cáo doanh thu 0h00 mỗi đêm, chốt bảng công tài xế cuối tuần, dọn dẹp file tạm — cứ dùng Kubernetes CronJob hoặc một scheduler đơn giản, đừng biến chúng thành Delayed Task một cách gượng ép.
2.  **Hệ thống quy mô vừa và nhỏ (dưới vài nghìn đơn đang chờ cùng lúc):** Nếu thực sự số lượng đơn ở trạng thái `SEARCHING` tại một thời điểm chỉ dao động vài trăm đến vài nghìn dòng, bạn hoàn toàn chưa cần kéo thêm Redis vào đường dẫn này. Chỉ cần tạo một **Partial Index** ngay trên PostgreSQL:
    `CREATE INDEX CONCURRENTLY idx_orders_searching_exp ON orders (created_at) WHERE status = 'SEARCHING';`
    Index này chỉ lưu đúng vài nghìn đơn đang hoạt động (thay vì 50 triệu dòng lịch sử), kết hợp với câu lệnh `SELECT id FROM orders WHERE status = 'SEARCHING' AND created_at ... FOR UPDATE SKIP LOCKED LIMIT 50` là đủ chạy mượt dưới 5ms và đảm bảo độ bền vững ACID tuyệt đối.

---

### Đừng dùng sức mạnh của Database để làm đồng hồ bấm giờ

Database quan hệ sinh ra để bảo toàn sự thật của dữ liệu qua các giao dịch ACID, không phải để bạn gõ cửa hỏi thăm mỗi giây xem đồng hồ đã điểm hay chưa.

Tách bạch **tầng đếm giờ (Redis / Timing Wheel)** ra khỏi **tầng chốt trạng thái (PostgreSQL)** giúp mỗi công cụ làm đúng sở trường của nó: một bên nhẹ nhàng, linh hoạt để quản lý hàng trăm nghìn tiếng chuông hẹn giờ; bên còn lại vững chãi, chặt chẽ để chốt kết quả cuối cùng không bao giờ sai lệch.