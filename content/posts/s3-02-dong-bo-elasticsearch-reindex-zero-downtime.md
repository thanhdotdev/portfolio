---
title: "Đồng Bộ Elasticsearch Không Lệch Dữ Liệu & Re-Index 50 Triệu Bản Ghi Zero-Downtime"
description: "Từ luồng CDC chống mất/đảo thứ tự sự kiện đến Dual-Index + Alias khi nâng cấp mapping 50 triệu vận đơn trên nền tảng B2B SaaS kho vận."
date: "2026-12-15"
category: "Database"
series: "Hệ thống B2B & Tìm kiếm"
order: 2
cover: "/blog/s2-03-zero-downtime-migration-dual-write.jpg"
tags: ["Database", "Production", "Go", "Elasticsearch", "CDC"]
---
8h30 sáng thứ Hai, bộ phận CSKH của nền tảng quản lý đơn hàng & kho vận đa doanh nghiệp nổ điện thoại: khách hàng tìm mã vận đơn vừa cập nhật trạng thái "Đã giao thành công" thì màn hình vẫn hiện "Đang giao", còn một số đơn mới tạo 5 phút trước thì tìm hoài không thấy trên thanh search.

Tệ hơn, chiều hôm trước team Search vừa sửa mapping cho trường recipient_phone và warehouse_code để hỗ trợ tìm kiếm theo prefix và lọc đa kho, chạy lệnh re-index thẳng vào index đang live. Kết quả là search chập chờn suốt 40 phút, nhiều filter trả về thiếu dữ liệu, và hàng loạt đơn hàng phát sinh trong lúc re-index bị ghi đè mất dấu vết.Trong hệ thống tìm kiếm quy mô lớn, dữ liệu trên Elasticsearch không bao giờ là "nguồn chân lý" — nó chỉ là bản chiếu (projection) của Database, và mọi bản chiếu đều có thể lệch pha nếu ống dẫn sự kiện không được thiết kế chặt chẽ.

Trên nền tảng B2B SaaS quản lý đơn hàng & kho vận, bảng `orders` có thể phình lên hàng chục, hàng trăm triệu dòng, kèm theo hàng nghìn tenant tra cứu liên tục theo mã đơn, số điện thoại người nhận, trạng thái, kho xuất và mốc thời gian. Nếu đồng bộ theo kiểu "ghi DB xong gọi thẳng Elasticsearch" và re-index kiểu "xóa đi làm lại", hệ thống sẽ sớm trả giá bằng dữ liệu lệch và downtime lúc cao điểm.

![Minh họa: Đồng Bộ Elasticsearch Không Lệch Dữ Liệu & Re-Index 50 Triệu Bản Ghi Zero-Downtime](/blog/s2-03-zero-downtime-migration-dual-write.jpg)

## Bản chất bài toán: Tại sao đồng bộ DB sang Elasticsearch dễ lệch & Re-index dễ gãy?

Hãy hình dung một bảng LED lớn ở ga tàu hiển thị giờ khởi hành, lấy dữ liệu từ phòng điều độ trung tâm. Nếu nhân viên trực ga vừa chép tay vừa tự xóa bảng để vẽ lại khung kẻ mới ngay lúc hành khách đang nhìn lên bảng, chắc chắn sẽ có người lỡ chuyến vì thông tin sai hoặc biến mất tạm thời.

Với Elasticsearch, hai nỗi đau lớn nhất trên Production là:

* **Lệch dữ liệu khi đồng bộ realtime:** Ghi DB thành công nhưng gọi Elasticsearch fail, hai worker cập nhật cùng một đơn hàng chạy lệch thứ tự (`event` cũ đến sau `event` mới), hoặc xóa đơn/cập nhật trạng thái bị nuốt mất khi retry.  
* **Re-index 50 triệu bản ghi gây downtime/nghẽn cụm:** Sửa analyzer, đổi kiểu field (ví dụ từ `keyword` sang `text` + `keyword` subfield) bắt buộc phải tạo index mới. Nếu backfill 50 triệu document mà không kiểm soát tốc độ và không bắt kịp thay đổi mới, cụm search sẽ nghẽn I/O và lệch dữ liệu sau khi cắt traffic.

## Nhóm bài toán 1: Đồng bộ DB sang Elasticsearch chống lệch dữ liệu bằng CDC + Version Guard

Cách làm "ghi DB xong `esClient.Index(...)` ngay trong request handler" nhìn thì đơn giản, nhưng trên thực tế dễ gãy ở ít nhất ba chỗ: network timeout sau khi DB đã commit, race condition giữa các event cập nhật cùng `order_id`, và out-of-order delivery qua message broker.

Giải pháp chuẩn hơn cho luồng ghi là dùng Change Data Capture (CDC) (ví dụ Debezium đọc WAL của PostgreSQL đẩy vào Kafka/Redpanda), kết hợp **monotonically increasing version / updated_at** (hoặc LSN/sequence) ở tầng consumer để đảm bảo sự kiện cũ không bao giờ ghi đè lên bản ghi mới hơn trên Elasticsearch.

```go
-- Bảng orders lưu version tăng dần mỗi lần cập nhật để chống out-of-order khi sync sang ES
ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS sync_version BIGINT NOT NULL DEFAULT 1;

-- Trigger tự tăng sync_version khi update đơn hàng (hoặc quản lý tường minh trong domain logic)
CREATE OR REPLACE FUNCTION bump_order_sync_version()
RETURNS TRIGGER AS $$
BEGIN
    NEW.sync_version := COALESCE(OLD.sync_version, 0) + 1;
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_orders_bump_version ON orders;
CREATE TRIGGER trg_orders_bump_version
BEFORE UPDATE ON orders
FOR EACH ROW
EXECUTE FUNCTION bump_order_sync_version();
```

Khi consumer của Elasticsearch nhận message CDC từ Kafka (chứa `order_id`, `tenant_id`, `sync_version`, payload và thao tác upsert/delete), nó dùng cơ chế external versioning của Elasticsearch (`version_type=external` hoặc `version_type=external_gte`) để chỉ áp dụng document nếu `sync_version` lớn hơn phiên bản hiện có trên index.

```go
package essync

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"time"
)

type OrderCDCEvent struct {
	OrderID     string          `json:"order_id"`
	TenantID    string          `json:"tenant_id"`
	SyncVersion int64           `json:"sync_version"`
	Deleted     bool            `json:"deleted"`
	Document    json.RawMessage `json:"document,omitempty"`
}

type Indexer struct {
	baseURL    string
	httpClient *http.Client
}

func NewIndexer(baseURL string) *Indexer {
	return &Indexer{
		baseURL: baseURL,
		httpClient: &http.Client{
			Timeout: 5 * time.Second,
		},
	}
}

// UpsertWithExternalVersion chỉ ghi đè khi SyncVersion mới hơn version hiện tại trên Elasticsearch.
func (ix *Indexer) UpsertWithExternalVersion(ctx context.Context, alias string, ev OrderCDCEvent) error {

	if ev.OrderID == "" || ev.SyncVersion <= 0 {
|---|
	}

	url := fmt.Sprintf("%s/%s/_doc/%s?version=%d&version_type=external",
		ix.baseURL, alias, ev.OrderID, ev.SyncVersion)

	req, err := http.NewRequestWithContext(ctx, http.MethodPut, url, bytes.NewReader(ev.Document))
	if err != nil {
		return fmt.Errorf("build es request: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := ix.httpClient.Do(req)
	if err != nil {
		return fmt.Errorf("es request failed: %w", err)
	}
	defer resp.Body.Close()

	// HTTP 409 Conflict khi ES đã có document với version >= ev.SyncVersion (event cũ đến muộn).
	if resp.StatusCode == http.StatusConflict {
		return nil
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("unexpected es status %d for order %s", resp.StatusCode, ev.OrderID)
	}

	return nil
}
```

Đừng tin vào thứ tự message trên mạng khi có retry và nhiều worker — hãy để mỗi bản ghi tự mang theo **version tăng dần** để đích đến tự quyết định có nên nhận hay bỏ qua.

## Nhóm bài toán 2: Re-index 50 triệu bản ghi Zero-Downtime bằng Dual-Index + Alias

Khi cần nâng cấp mapping cho 50 triệu đơn hàng, bạn không bao giờ sửa trực tiếp index đang phục vụ search. Thay vào đó, ứng dụng luôn trỏ tới một Index Alias (ví dụ orders_search_read / orders_search_write), và bạn thực hiện quy trình **Dual-Index + Alias** qua các bước sau:

1. Tạo index mới `orders_v2` với mapping tối ưu mới, tạm tắt `refresh_interval` (`-1`) và tăng `number_of_replicas` lên `0` trong lúc nạp dữ liệu thô để giảm chi phí segment/replication.  
2. Chạy job backfill theo **keyset pagination** (`WHERE id > last_id ORDER BY id LIMIT batch_size`), gửi bulk request có giới hạn concurrency và backoff khi gặp `429` (`TOO_MANY_REQUESTS` / thread pool rejection).  
3. Bật **dual-write** (hoặc cho CDC/consumer ghi đồng thời cả `orders_v1` và `orders_v2`) để bắt kịp các đơn hàng tạo/sửa mới trong suốt quá trình backfill 50 triệu dòng.  
4. Khi backfill xong và kiểm đếm/so khớp mẫu dữ liệu đạt chuẩn, bật lại `refresh_interval` (`1s`), khôi phục `replicas`, rồi chuyển atomic **Alias** từ `orders_v1` sang `orders_v2` trong một API call duy nhất.

```go
package reindex

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

type OrderRow struct {
	ID          string `json:"id"`
	TenantID    string `json:"tenant_id"`
	TrackingNo  string `json:"tracking_no"`
	Status      string `json:"status"`
	SyncVersion int64  `json:"sync_version"`
}

type Backfiller struct {
	db         *pgxpool.Pool
	esBaseURL  string
	httpClient *http.Client
}

// FetchBatch đọc từng lô theo keyset id để không bị chậm OFFSET trên bảng 50 triệu dòng.
func (b *Backfiller) FetchBatch(ctx context.Context, afterID string, limit int) ([]OrderRow, string, error) {
	rows, err := b.db.Query(ctx, `
		SELECT id::text, tenant_id::text, tracking_no, status, sync_version
		FROM orders
		WHERE id > $1::uuid
		ORDER BY id ASC
		LIMIT $2
	`, afterID, limit)
	if err != nil {
		return nil, "", fmt.Errorf("query orders batch: %w", err)
	}
	defer rows.Close()

	var batch []OrderRow
	var lastID string
	for rows.Next() {
		var r OrderRow
		if err := rows.Scan(&r.ID, &r.TenantID, &r.TrackingNo, &r.Status, &r.SyncVersion); err != nil {
			return nil, "", fmt.Errorf("scan order row: %w", err)
		}
		batch = append(batch, r)
		lastID = r.ID
	}
	if err := rows.Err(); err != nil {
		return nil, "", fmt.Errorf("iterate rows: %w", err)
	}

	return batch, lastID, nil
}

// BulkIndexTarget ghi một batch vào targetIndex (ví dụ: "orders_v2") kèm external version.
func (b *Backfiller) BulkIndexTarget(ctx context.Context, targetIndex string, batch []OrderRow) error {
	if len(batch) == 0 {
		return nil
	}

	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	for _, item := range batch {
		meta := map[string]any{
			"index": map[string]any{
				"_index":       targetIndex,
				"_id":          item.ID,
				"version":      item.SyncVersion,
				"version_type": "external",
			},
		}
		if err := enc.Encode(meta); err != nil {
			return fmt.Errorf("encode bulk action: %w", err)
		}
		if err := enc.Encode(item); err != nil {
			return fmt.Errorf("encode bulk doc: %w", err)
		}
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, b.esBaseURL+"/_bulk", &buf)
	if err != nil {
		return fmt.Errorf("create bulk request: %w", err)
	}
	req.Header.Set("Content-Type", "application/x-ndjson")

	resp, err := b.httpClient.Do(req)
	if err != nil {
		return fmt.Errorf("execute bulk request: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("bulk http status %d", resp.StatusCode)
	}

	// Kiểm tra từng item trong bulk response để bắt lỗi riêng lẻ hoặc throttling.
	var bulkRes struct {
		Errors bool `json:"errors"`
		Items  []struct {
			Index struct {
				Status int `json:"status"`
			} `json:"index"`
		} `json:"items"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&bulkRes); err != nil {
		return fmt.Errorf("decode bulk response: %w", err)
	}
	if bulkRes.Errors {
		var failedCount int
		for _, it := range bulkRes.Items {
			if it.Index.Status >= 300 && it.Index.Status != http.StatusConflict {
				failedCount++
			}
		}
		if failedCount > 0 {
			return fmt.Errorf("bulk had %d failed items on %s", failedCount, strings.TrimSpace(targetIndex))
		}
	}

	return nil
}
```

## Đặt lên bàn cân: Trade-offs

Thiết kế pipeline đồng bộ và re-index không downtime luôn buộc bạn đánh đổi giữa độ tươi của dữ liệu, chi phí tài nguyên và độ phức tạp hệ thống:

* **CDC bất đồng bộ tăng độ bền nhưng tạo độ trễ nhất quán (eventual consistency):** Dữ liệu search không còn khớp tức thì từng mili-giây với DB giao dịch, nên UI/API cần chấp nhận độ trễ vài trăm mili-giây đến vài giây lúc tải cao — hoặc đọc thẳng DB khi cần kiểm tra trạng thái tức thời ngay sau thao tác quan trọng.  
* **Dual-Index + Alias đảm bảo zero-downtime nhưng tốn gấp đôi dung lượng lưu trữ tạm thời:** Trong suốt thời gian backfill và chờ verify `orders_v2`, bạn phải gánh đồng thời hai index lớn cùng với chi phí I/O và heap/file-system cache cho cả hai.  
* **Tinh chỉnh `refresh_interval` khi backfill tăng tốc nạp nhưng làm chậm độ tươi của search trên index mới:** Tắt refresh giúp gom segment hiệu quả hơn, nhưng trước khi cắt alias bạn bắt buộc phải bật lại và đợi segment ổn định để tránh giật latency đột ngột.

## 3 Cạm bẫy chết người (Pitfalls)

1. **Dùng `OFFSET` truyền thống để backfill 50 triệu dòng:** Chạy `OFFSET 30000000 LIMIT 1000` khiến PostgreSQL phải quét và vứt bỏ hàng chục triệu dòng ở mỗi bước, vừa chậm vừa làm phình I/O đọc của DB chính. Hãy luôn dùng **keyset pagination** theo cột có index duy nhất (như `id > $last_id ORDER BY id ASC`) hoặc chia dải partition/key.  
2. **Bắn `_bulk` không giới hạn concurrency và không xử lý `429`:** Khi backfill 50 triệu document, bulk quá lớn (hàng chục MB/request) hoặc chạy quá nhiều goroutine đồng thời sẽ làm Elasticsearch reject request (`es_rejected_execution_exception`), tạo retry storm và đánh sập node. Cần giới hạn worker pool, giữ kích thước batch vừa phải (ví dụ 500–2.000 doc tùy độ lớn document) và backoff theo từng item lỗi `429`.  
3. **Không có cơ chế rà soát định kỳ (Reconciliation / Repair Job):** Trong thực tế vận hành, message có thể rớt ở bước chuyển đổi, lỗi parse schema hoặc gặp sự cố hiếm gặp khi deploy. Nếu chỉ dựa vào CDC realtime mà không có job đối soát mẫu/toàn phần theo `tenant_id` và mốc thời gian, dữ liệu giữa DB và Elasticsearch sẽ lệch dần theo thời gian mà không ai hay biết.

## Khi nào KHÔNG nên dùng

Đừng bê nguyên bộ khung CDC + Dual-Index + Alias nặng đô nếu bài toán của bạn chưa chạm ngưỡng phức tạp này:

* **Bảng dữ liệu nhỏ và ít biến động (dưới vài trăm nghìn bản ghi):** Với quy mô nhỏ, việc re-index thường chỉ mất vài giây đến vài phút; cầu kỳ dựng CDC và dual-write phức tạp dễ khiến chi phí bảo trì vượt xa lợi ích.  
* **Bài toán search không chịu được eventual consistency:** Nếu nghiệp vụ yêu cầu tìm kiếm phải phản ánh đúng 100% trạng thái ngay lập tức trong cùng transaction (ví dụ kiểm tra khóa tài nguyên tức thời), Elasticsearch không phải lựa chọn phù hợp — hãy truy vấn trực tiếp database có index chuẩn.  
* **Đội ngũ chưa đủ năng lực vận hành hạ tầng CDC/cluster:** Tự vận hành pipeline CDC + message queue + cụm search đa node mà thiếu monitoring, alerting và runbook xử lý lag sẽ biến "giải pháp chống lệch dữ liệu" thành một điểm lỗi mới khó chẩn đoán.

Elasticsearch chỉ làm tốt một việc: **tìm kiếm và lọc nhanh trên dữ liệu đã được cấu trúc đúng** — còn việc giữ cho bản sao đó trung thành với thực tế là trách nhiệm kỷ luật của kiến trúc dữ liệu phía sau.