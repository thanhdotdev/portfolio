---
title: "21h tối Chủ Nhật rớt Primary DB: Chống Split-brain, trị Connection Pool \"bám\" node cũ và Replay Kafka không làm nổ tổng đài"
description: "Khi Database Failover tự động xong trong 15 giây nhưng nửa cụm Backend vẫn báo lỗi ghi, dữ liệu bị ghi đè làm hai nửa, và cú bấm nút Replay Kafka vô tình gửi lại 40.000 tin nhắn trừ tiền cho khách hàng."
date: "2026-12-13"
category: "Production"
series: "Vận hành Hệ thống Quy mô lớn"
order: 10
cover: "/blog/s2-10-disaster-recovery-db-failover-event-replay.jpg"
tags: ["Production", "Database", "PostgreSQL", "Failover"]
---
21h05 tối Chủ Nhật, đúng giờ cao điểm đặt đồ ăn đêm. Cụm Availability Zone A (AZ-A) chứa con PostgreSQL Primary của nền tảng giao vận bất ngờ mất kết nối mạng chập chờn rồi sập nguồn.

Team bạn đã chuẩn bị sẵn kịch bản High Availability từ trước: hệ thống tự động bầu con Standby ở AZ-B lên làm Primary mới chỉ sau 15 giây. Mọi người thở phào, tưởng thế là êm xuôi.

Nhưng 2 phút sau, kênh Slack trực chiến bắt đầu nổ đỏ rực:

* Một nửa số Pod Golang vẫn trả về lỗi `500`: `cannot execute INSERT in a read-only transaction`.  
* Nghiêm trọng hơn, trong 10 giây mạng chập chờn lúc đầu, con Primary cũ chưa kịp tắt hẳn vẫn nhận được hơn 300 đơn hàng mới — còn con Primary mới ở AZ-B cũng đang nhận đơn song song. Hai "ông vua" cùng tồn tại, dữ liệu bị chẻ làm đôi (**Split-brain**).  
* Đến 21h30, khi DB đã ổn định trở lại, một kỹ sư quyết định **Replay (phát lại)** toàn bộ sự kiện trên Kafka từ mốc 21h00 để đồng bộ lại trạng thái đơn hàng bị hụt. 30 giây sau, tổng đài cháy máy: hàng chục nghìn khách hàng nhận lại tin nhắn SMS *"Tài xế đã nhận đơn"*, còn hệ thống kế toán thì gọi lại Webhook hoàn tiền cho những đơn đã giao xong từ nửa tiếng trước.

Khôi phục được hạ tầng chạy lại chỉ mới là một nửa của Disaster Recovery. Nửa khó hơn gấp mười lần là đảm bảo lúc chuyển giao quyền lực không đẻ ra hai sự thật song song, và lúc tua lại quá khứ không vô tình kích hoạt lại những hành động đã xảy ra ngoài đời thực.

![Minh họa: 21h tối Chủ Nhật rớt Primary DB: Chống Split-brain, trị Connection Pool "bám" node cũ và Replay Kafka không làm nổ tổng đài](/blog/s2-10-disaster-recovery-db-failover-event-replay.jpg)

## Bản chất bài toán: Ba vết nứt chết người khi hệ thống "chết đi sống lại"

Để nắm trọn bản chất của 3 sự cố trên trong 30 giây, hãy hình dung nền tảng giao vận của bạn như một **trạm điều phối taxi truyền thống**:

1. **Split-brain (Hai tổng đài trưởng cùng cầm bộ đàm):** Tổng đài trưởng A ở tầng 1 bị mất sóng với tầng 2 trong 15 giây. Tầng 2 tưởng anh A đã ngất nên bầu anh B lên làm tổng đài trưởng mới. Nhưng thực ra anh A vẫn tỉnh táo và tiếp tục điều xe cho khách gọi vào số bàn tầng 1. Kết quả: cùng một chiếc xe nhưng hai anh điều đi hai hướng khác nhau.  
2. **Connection Pool bám node cũ (Tài xế chỉ gọi đúng số máy bàn cũ):** Dù tổng đài đã chuyển sang phòng B, nhưng điện thoại của tài xế vẫn giữ nguyên cuộc gọi nối sẵn vào phòng A từ đầu ca. Anh A lúc này đã bị giáng chức xuống làm thư ký (Read-Only), nên cứ ai gọi vào hỏi đặt đơn mới là bị từ chối thẳng thừng.  
3. **Event Replay gây tác dụng phụ (Tua băng ghi âm nhưng quên tắt loa phóng thanh):** Sau sự cố, bạn muốn nghe lại băng ghi âm 30 phút trước để chép bổ sung vào sổ cái cho đủ đơn. Nhưng bạn lại quên rút dây loa phát thanh ra ngoài sân — thế là tiếng gọi tên khách và tiếng điều xe cũ lại vang lên ầm ĩ khiến cả bãi xe nháo nhào.

Để sống sót qua đêm sự cố mà sáng hôm sau sổ cái không lệch một đồng, chúng ta cần khóa chặt cả 3 mắt xích này.

## Bài toán 1: DB Failover & Chống Split-brain bằng Quorum + Fencing

Sai lầm phổ biến nhất khi dựng High Availability (HA) cho PostgreSQL là chỉ dùng 2 node (1 Primary + 1 Standby) và cho Standby tự kiểm tra nhịp tim (Heartbeat) của Primary.

Nếu đường truyền mạng giữa 2 node bị đứt (Network Partition), cả hai đều còn sống nhưng không nhìn thấy nhau. Standby tưởng Primary chết nên tự phong mình lên làm Primary — thế là Split-brain xảy ra ngay lập tức.

Giải pháp chuẩn Production bắt buộc phải có đủ 2 lớp bảo vệ:

* **Đồng thuận theo số lẻ (Quorum / Consensus):** Dùng công cụ điều phối như **Patroni** kết hợp với cụm **etcd** (hoặc Raft/ZooKeeper) gồm tối thiểu **3 node** đặt ở 3 AZ khác nhau. Một node chỉ được phép giữ vai trò Primary nếu nó gia hạn được **Leader Lock** với quá bán số node (2/3) trong cụm etcd. Nếu Primary cũ bị cô lập mạng, nó không gia hạn được lock và buộc phải tự hạ cấp xuống Read-Only (Demote).  
* **Cơ chế cô lập cưỡng bức (Fencing / STONITH — Shoot The Other Node In The Head):** Trong trường hợp cực đoan (như Primary cũ bị treo Kernel hoặc GC pause lâu đến mức không kịp tự hạ cấp), tầng điều phối hoặc hạ tầng Cloud phải cắt thẳng quyền truy cập mạng/ổ đĩa của node cũ trước khi cấp quyền ghi cho node mới.

Ở mức cấu hình PostgreSQL, bạn còn phải chọn giữa **Async Replication** (mặc định, nhanh nhưng mất vài trăm mili-giây dữ liệu mới nhất khi Primary chết đột ngột — `RPO > 0`) và **Sync Replication** (`synchronous_commit = on`, đảm bảo `RPO = 0` nhưng mọi lệnh `COMMIT` phải chờ ít nhất 1 Standby xác nhận ghi xuống WAL).

Với nền tảng giao vận, chiến lược thực chiến nhất là **bật Sync Replication cho cụm Ledger/Payment DB** (nơi mất 1 dòng là mất tiền thật), còn các cụm nặng ghi như lịch sử hành trình hay log thì giữ Async để không bóp nghẹt Latency.

## Bài toán 2: Trị dứt điểm Connection Pool "bám" node cũ trong Golang

Ngay cả khi Patroni và etcd đã hoàn thành Failover sạch sẽ trong 10 giây, ứng dụng Golang của bạn vẫn có thể chết đứng thêm 10 phút nữa vì chính **Connection Pool**.

Tại sao? Vì database/sql hay pgxpool giữ sẵn hàng chục kết nối TCP mở liên tục (Keep-alive) tới IP/DNS cũ. Khi DNS đã trỏ sang Primary mới, những kết nối **đã mở từ trước** vẫn cứ bám chặt vào node cũ.

Hai kịch bản oái oăm sẽ xảy ra:

* **Node cũ chết hẳn (rút điện):** Kết nối TCP rơi vào trạng thái *Half-open* (nửa mở). OS chờ gói tin ACK mãi mà không thấy, làm goroutine treo cứng từ 2 đến 15 phút tùy cấu hình `tcp_retries2` của Linux.  
* **Node cũ sống lại nhưng đã bị hạ cấp thành Read-Only Replica:** Kết nối TCP vẫn thông suốt, `Ping()` vẫn trả về `OK`, nhưng hễ code chạy `INSERT/UPDATE` là PostgreSQL ném ra lỗi mã **`25006` (`read_only_sql_transaction`)**.

Cách giải quyết triệt để trên Production là kết hợp **Proxy tầng giữa** (như PgBouncer / HAProxy check endpoint `/primary` của Patroni) **CỘNG VỚI** cấu hình Connection Pool thông minh ngay trong Golang:

```go
package database

import (
	"context"
	"errors"
	"fmt"
	"net"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

const pgErrReadOnlyTransaction = "25006"

// NewFailoverAwarePool khởi tạo pgxpool biết tự động né node Read-Only và dứt kết nối treo khi Failover.
func NewFailoverAwarePool(ctx context.Context, dsn string) (*pgxpool.Pool, error) {
	// Mẹo quan trọng: luôn gắn target_session_attrs=read-write trong DSN (hỗ trợ multi-host: host1,host2)
	// Driver sẽ tự kiểm tra quyền ghi ngay lúc handshake, từ chối nối vào Standby.
	cfg, err := pgxpool.ParseConfig(dsn)
	if err != nil {
		return nil, fmt.Errorf("parse dsn failed: %w", err)
	}

	// 1. Chống TCP Half-open: ép timeout kết nối ngắn và bật TCP KeepAlive gắt hơn mặc định Linux
	cfg.ConnConfig.ConnectTimeout = 3 * time.Second
	cfg.ConnConfig.DialFunc = (&net.Dialer{
		Timeout:   3 * time.Second,
		KeepAlive: 10 * time.Second,
	}).DialContext

	// 2. Giới hạn vòng đời kết nối (kèm Jitter) để pool tự xoay vòng và nhận DNS mới
	cfg.MaxConnLifetime = 5 * time.Minute
	cfg.MaxConnLifetimeJitter = 30 * time.Second
	cfg.MaxConnIdleTime = 1 * time.Minute
	cfg.HealthCheckPeriod = 15 * time.Second

	// 3. BeforeAcquire chạy trước khi cấp conn từ pool cho request.
	// Không query DB ở mỗi request (tốn RTT), chỉ kiểm tra khi conn đã rảnh quá lâu
	// hoặc có cờ đánh dấu cụm vừa xảy ra lỗi read-only.
	cfg.BeforeAcquire = func(ctx context.Context, conn *pgx.Conn) bool {
		if conn.IsClosed() {
			return false
		}
		return true
	}

	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		return nil, fmt.Errorf("create pool failed: %w", err)
	}
	return pool, nil
}

// ExecWriteWithFailoverGuard bọc lệnh ghi: nếu bắt trúng lỗi 25006 (node cũ vừa bị hạ cấp Read-Only),
// lập tức đóng kết nối đó thay vì trả lại vào pool để tránh làm hỏng request tiếp theo.
func ExecWriteWithFailoverGuard(ctx context.Context, pool *pgxpool.Pool, sql string, args ...any) error {
	conn, err := pool.Acquire(ctx)
	if err != nil {
		return err
	}

	_, execErr := conn.Exec(ctx, sql, args...)
	if execErr != nil {
		var pgErr *pgconn.PgError
		if errors.As(execErr, &pgErr) && pgErr.Code == pgErrReadOnlyTransaction {
			// Cắt đứt ngay kết nối bám vào node Read-Only cũ, không để pool tái sử dụng
			_ = conn.Conn().Close(ctx)
			conn.Release()
			return fmt.Errorf("primary stepped down (read-only), evicted stale conn: %w", execErr)
		}
		conn.Release()
		return execErr
	}

	conn.Release()
	return nil
}
```

Điểm ăn tiền ở đây nằm ở hai chỗ:

1. `target_session_attrs=read-write` (hỗ trợ chuẩn bởi `libpq` và `pgx`): khi bạn truyền chuỗi kết nối đa host `postgres://user:pass@db-az1:5432,db-az2:5432/app?target_session_attrs=read-write`, driver sẽ tự hỏi `SHOW transaction_read_only` ngay lúc bắt tay. Nếu node đang là Standby, nó tự động trượt sang host tiếp theo mà không cần chờ DNS TTL hết hạn.  
2. Chủ động `Close()` những kết nối ném ra mã lỗi `25006`: thay vì trả kết nối "bẩn" đó về lại pool khiến hàng trăm request kế tiếp dính chung cái chết, ta tiêu hủy nó ngay lập tức để pool mở kết nối mới sang Primary mới.

## Bài toán 3: Replay Kafka sau sự cố mà không gây tác dụng phụ (Side Effects)

DB đã lên lại, Connection Pool đã sạch. Giờ đến bước khôi phục dữ liệu bị hụt trong 15 phút sự cố bằng cách **Replay (tua lại offset)** các sự kiện trên Kafka.

Đây là lúc rất nhiều đội kỹ thuật gây ra thảm họa thứ hai còn nặng hơn cả lúc sập DB.

Một sự kiện `ORDER_COMPLETED` trên Kafka thường được nhiều Consumer Group khác nhau lắng nghe:

* **State / Projection Consumer:** Cập nhật bảng `orders`, ghi sổ cái `ledger_entries`, cập nhật số liệu báo cáo. Nhóm này **BẮT BUỘC** phải chạy lại khi Replay — và phải đảm bảo **Idempotent** (đã ghi `event_id` này rồi thì bỏ qua, không cộng tiền đúp).  
* **External Side-Effect Consumer:** Gửi SMS/Push Notification cho khách hàng, gọi Webhook đối tác thanh toán, cộng điểm khuyến mãi qua dịch vụ bên thứ 3. Nhóm này **TUYỆT ĐỐI KHÔNG ĐƯỢC** chạy mù quáng khi Replay dữ liệu quá khứ!

Nguyên tắc vàng của Event Replay: **Tách rời hoàn toàn việc dựng lại trạng thái nội bộ (Pure State Mutation) khỏi việc tương tác với thế giới bên ngoài (External Side Effects).**

Trên Production, cách làm an toàn nhất gồm 3 lớp khiên:

1. **Dùng Consumer Group riêng cho Replay:** Không bao giờ reset offset trực tiếp trên Consumer Group đang chạy live (ví dụ `order-service-prod`), vì bạn sẽ làm dừng xử lý các đơn hàng thời gian thực đang chảy vào. Hãy dựng một group tạm `order-service-replay-20261214`, chỉ đọc trong khoảng thời gian sự cố (`from_timestamp` -> `to_timestamp`) rồi tắt đi.  
2. **Đánh dấu chế độ Replay rõ ràng (Header / Config Mode):** Phân biệt sự kiện đang chạy Live hay đang chạy Replay thông qua Header `x-replay-mode: true` (khi đẩy từ DLQ/Backup) hoặc cờ `RunMode = REPLAY` của chính Replay Worker.  
3. **Chốt chặn Time-Horizon & Side-Effect Guard ngay trong Handler:**

```go
package consumer

import (
	"context"
	"encoding/json"
	"log/slog"
	"time"
)

type RunMode string

const (
	ModeLive   RunMode = "LIVE"
	ModeReplay RunMode = "REPLAY"
)

type OrderCompletedEvent struct {
	EventID     string    `json:"event_id"`
	OrderID     string    `json:"order_id"`
	CustomerID  string    `json:"customer_id"`
	TotalVND    int64     `json:"total_vnd"`
	OccurredAt  time.Time `json:"occurred_at"`
}

type OrderEventHandler struct {
	mode          RunMode
	maxLiveAge    time.Duration // Ví dụ: 15 phút — event cũ hơn ngưỡng này coi như quá hạn gửi thông báo
	ledgerService LedgerService
	notifier      NotificationClient
	logger        *slog.Logger
}

func (h *OrderEventHandler) Handle(ctx context.Context, headers map[string]string, payload []byte) error {
	var evt OrderCompletedEvent
	if err := json.Unmarshal(payload, &evt); err != nil {
		// Poison Pill -> đẩy thẳng DLQ, không retry
		return ErrPermanentMalformedEvent
	}

	isReplay := h.mode == ModeReplay || headers["x-replay-mode"] == "true"
|---|
	// 1. PURE STATE MUTATION: Ghi sổ cái & cập nhật trạng thái đơn hàng.
	// Bắt buộc chạy cả ở Live lẫn Replay, được bảo vệ bằng Idempotency Key (event_id) dưới DB.
	alreadyProcessed, err := h.ledgerService.RecordOrderSettlementIdempotent(ctx, evt.EventID, evt.OrderID, evt.TotalVND)
	if err != nil {
		return err // Lỗi tạm thời -> cho phép retry
	}
	if alreadyProcessed {
		h.logger.InfoContext(ctx, "skip duplicate event during replay", "event_id", evt.EventID)
		return nil
	}

	// 2. EXTERNAL SIDE EFFECTS GUARD: Chặn tuyệt đối gửi SMS/Push/Webhook khi đang Replay
	// hoặc khi sự kiện đã quá cũ (tránh làm phiền khách lúc 2 giờ sáng).
	eventAge := time.Since(evt.OccurredAt)
	if isReplay || eventAge > h.maxLiveAge {
		h.logger.InfoContext(ctx, "suppressed external side effects",
			"event_id", evt.EventID,
			"is_replay", isReplay,
			"event_age", eventAge.String(),
		)
		return nil
	}

	// Chỉ chạy ở chế độ LIVE cho sự kiện mới phát sinh
	if err := h.notifier.SendOrderReceiptPush(ctx, evt.CustomerID, evt.OrderID); err != nil {
		// Notification lỗi không được phép làm rollback sổ cái tiền đã ghi ở bước 1
		h.logger.WarnContext(ctx, "push notification failed, ignoring to protect consumer progress",
			"order_id", evt.OrderID, "err", err)
	}

	return nil
}
```

Nhìn kỹ bước 1 và bước 2: nhờ khóa chặt Idempotency bằng event_id ở tầng Database (INSERT INTO processed_events ... ON CONFLICT DO NOTHING chung Transaction với bảng Ledger), bạn có Replay lại đúng đoạn Kafka đó 5 lần liên tiếp thì số dư ví của khách và tài xế vẫn khớp từng đồng, còn điện thoại khách hàng thì tuyệt đối im ắng.

## Đặt lên bàn cân: Trade-offs

Thiết kế Disaster Recovery không bao giờ là câu chuyện "càng an toàn càng tốt", mà là bài toán cân tiền và độ trễ với mức độ rủi ro mà doanh nghiệp chấp nhận được:

* **Synchronous Replication (`RPO = 0`) vs. Write Latency:** Bật đồng bộ đồng thời giúp bạn không bao giờ mất 1 đơn hàng nào khi Primary nổ ổ cứng. Cái giá phải trả là mỗi lệnh `COMMIT` phải cộng thêm 1 vòng RTT mạng liên AZ (từ `2ms` lên `8–15ms`), và nếu Standby chết mà bạn không cấu hình `synchronous_standby_names` khéo (dạng `ANY 1 (standby1, standby2)`), toàn bộ lệnh ghi vào Primary sẽ bị treo cứng.  
* **Tự động Failover (Auto-Failover) vs. Failover bán tự động:** Auto-Failover giúp rút ngắn thời gian sập hệ thống (**RTO**) xuống dưới 30 giây, cực kỳ cần thiết cho app giao vận chạy 24/7. Nhưng đổi lại, cấu hình ngưỡng timeout quá nhạy (ví dụ 3 giây) dễ gây ra **Flapping** — mạng chỉ rung lắc nhẹ 4 giây mà hệ thống đã vội đảo Primary qua lại, làm gián đoạn hàng chục nghìn giao dịch đang chạy.  
* **Replay tốc độ cao vs. Áp lực lên Production DB:** Replay 5 triệu message Kafka bằng 20 worker song song sẽ hồi phục dữ liệu rất nhanh, nhưng lượng `INSERT/UPDATE` ồ ạt đó có thể đánh sập chính con Primary mới vừa lên sóng (khi cache RAM của nó vẫn còn đang lạnh toát — Cold Buffer Pool). Thực chiến luôn phải gắn **Rate Limiter** cho Replay Consumer để bơm từ từ.

## 3 Cạm bẫy chết người (Pitfalls)

## 1. Bẫy "Cold Cache" sau Failover làm sập luôn Primary mới

Con Primary cũ trước khi chết đã có 64GB RAM chứa đầy dữ liệu nóng (shared_buffers & OS Page Cache). Con Standby mới được bầu lên làm Primary thường chỉ phục vụ ít truy vấn hoặc chạy báo cáo khác, nên bộ nhớ đệm của nó gần như trống rỗng với luồng đặt đơn hiện tại.

Ngay khoảnh khắc 100% traffic đổ ập sang Primary mới, mọi câu query đều phải đọc thẳng từ ổ đĩa (Disk Read), đẩy IOPS chạm trần và đánh sập luôn con DB cuối cùng.

* **Cách trị:** Dùng công cụ như `pg_prewarm` (kết hợp đồng bộ luồng đọc nhẹ lên Standby trước sự cố) và kích hoạt **Load Shedding** cắt tạm các API không thiết yếu trong 5 phút đầu sau Failover để Primary mới kịp làm nóng bộ nhớ.

## 2. Bẫy DNS Caching ở tầng JVM / Go / Kubernetes CoreDNS

Bạn đổi bản ghi CNAME của `db-primary.internal` sang IP của node mới với `TTL = 5s`, nhưng 10 phút sau ứng dụng vẫn gọi vào IP cũ. Lý do: một số tầng trung gian (hoặc thư viện mạng tự cache DNS vô thời hạn) bỏ qua TTL của DNS.

* **Cách trị:** Không dựa hoàn toàn vào DNS để Failover. Hãy đặt một tầng **TCP Proxy / Load Balancer** (như HAProxy, PgBouncer, hoặc AWS RDS Proxy) làm điểm cuối cố định cho ứng dụng, hoặc dùng chuỗi kết nối đa host với `target_session_attrs=read-write` để driver tự dò Primary thật.

## 3. Bẫy "Giấy khám sức khỏe nằm trong ngăn kéo" (DR chưa bao giờ diễn tập)

90% các bản kế hoạch Disaster Recovery viết rất đẹp trên Confluence đều thất bại ngay lần đầu tiên xảy ra sự cố thật: bản backup bị hỏng file, quyền IAM của script Replay bị thu hồi từ 6 tháng trước, hoặc bảng processed_events đã bị dọn dẹp theo chính sách Retention 7 ngày nên khi Replay dữ liệu cũ hơn bị trừ tiền đúp.

* **Cách trị:** Định kỳ mỗi quý tổ chức **Game Day (Chaos Engineering)** trên môi trường Staging giống Production (và sau đó là trên Production vào khung giờ thấp điểm 3h sáng): chủ động rút phích Primary DB, bấm giờ đo RTO/RPO thật và chạy thử quy trình Replay để vá mọi lỗ hổng trước khi sự cố thật gõ cửa.

## Khi nào KHÔNG nên dùng?

Không phải hệ thống nào cũng cần dựng Patroni 3 AZ, Fencing phức tạp và kiến trúc Event Replay đa tầng:

* **Hệ thống nội bộ, phần mềm quản trị (Backoffice / ERP) chấp nhận Downtime 15–30 phút:** Đừng tự đày đọa team đi vận hành cụm HA Auto-Failover phức tạp (rất dễ dính bug cấu hình hơn cả lỗi phần cứng thật). Một bản backup tự động hàng ngày kèm **Point-in-Time Recovery (PITR)** và quy trình Failover thủ công (Manual Promotion) là quá đủ, rẻ và ít rủi ro Split-brain hơn nhiều.  
* **Sản phẩm giai đoạn đầu (\< 500 QPS) đã chạy trên Managed Database:** Nếu bạn đang dùng AWS Aurora, Cloud SQL HA hay RDS Multi-AZ, đừng tự dựng Patroni + etcd trên EC2. Hãy trả tiền cho Cloud lo phần Quorum và Fencing, còn sức kỹ sư tập trung vào phần **Connection Pool** và **Idempotent Replay** ở tầng ứng dụng.  
* **Dữ liệu có thể tính lại hoặc chỉ có giá trị tức thời:** Ví dụ tọa độ GPS tài xế mỗi 3 giây hay hệ số Surge Pricing. Khi DB/Redis gặp sự cố, tuyệt đối không Replay lại 15 phút dữ liệu GPS cũ — cứ bỏ qua quá khứ và để dữ liệu thời gian thực mới tự lấp đầy sau 10 giây.

Trong kỹ thuật vận hành hệ thống phân tán, có một câu nói cũ nhưng chưa bao giờ sai: *"Một bản sao lưu chưa từng được khôi phục thử thì coi như chưa hề tồn tại."*

Sự cố phần cứng hay rớt mạng không phải là câu hỏi "liệu có xảy ra không", mà là *"khi nào nó xảy ra"*. Hệ thống trưởng thành không phải là hệ thống không bao giờ chết — mà là hệ thống khi chết đột ngột lúc 21h tối Chủ Nhật, bạn có thể bấm nút hồi phục mà không phải nín thở cầu nguyện xem tiền của khách có bị lệch hay không.