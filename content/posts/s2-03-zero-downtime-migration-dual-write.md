---
title: "Chạy một lệnh ALTER TABLE làm treo hệ thống 15 phút: Zero-Downtime Migration và Dual-Write trên bảng 50 triệu dòng"
description: "Khi Database không còn nằm im cho bạn sửa cấu trúc, và cách thay đổi schema giữa giờ cao điểm mà không cần treo biển \"Bảo trì hệ thống\"."
date: "2026-12-01"
category: "Database"
series: "Vận hành Hệ thống Quy mô lớn"
order: 3
cover: "/blog/s2-03-zero-downtime-migration-dual-write.jpg"
tags: ["Database", "Production", "Go", "Migration", "Dual-Write"]
---
11h45 trưa thứ Tư, bảng `orders` của nền tảng giao vận vừa cán mốc 52 triệu dòng và đang gánh khoảng 1.800 giao dịch mỗi giây. Team Product cần ra mắt gói giao hàng đa điểm, yêu cầu tách cột tổng tiền `total_amount` sang cấu trúc lưu trữ chi tiết từng loại phí (`base_fare_cents`, `surge_fee_cents`) với kiểu `BIGINT` để tránh tràn số.

Một kỹ sư trong team tự tin gộp câu lệnh `ALTER TABLE orders ALTER COLUMN total_amount TYPE BIGINT` vào pipeline deploy tự động. Lệnh vừa chạy được 5 giây, toàn bộ app khách hàng lẫn app tài xế đồng loạt quay vòng tròn và báo lỗi `504 Gateway Timeout`.

Mở màn hình giám sát PostgreSQL lên, hàng nghìn kết nối đang xếp hàng chờ ở trạng thái `waiting for lock`. Chỉ một câu lệnh sửa cột tưởng chừng vô hại đã khóa treo toàn bộ đường ống đặt đơn suốt 15 phút cho tới khi đội vận hành buộc phải kill session khẩn cấp.

> Trên môi trường local chỉ có 50 dòng dữ liệu test, mọi lệnh `ALTER TABLE` đều chạy xong trong chớp mắt. Nhưng khi bảng đã phình lên hàng chục triệu dòng, thay đổi schema trực tiếp chẳng khác nào tháo bánh xe khi đang lao 100 km/h trên cao tốc.

---

![Minh họa: Chạy một lệnh ALTER TABLE làm treo hệ thống 15 phút: Zero-Downtime Migration và Dual-Write trên bảng 50 triệu dòng](/blog/s2-03-zero-downtime-migration-dual-write.jpg)

### Tại sao một lệnh ALTER TABLE lại chặn đứng cả hệ thống?

Nhiều anh em nghĩ rằng khi chạy `ALTER TABLE`, hệ thống chỉ chậm đi một chút vì tốn I/O để viết lại dữ liệu. Thủ phạm thực sự làm sập hệ thống trong 15 giây đầu tiên lại nằm ở cơ chế khóa của Database: **Metadata Lock** (trong PostgreSQL là khóa mức cao nhất: `ACCESS EXCLUSIVE`).

Hãy hình dung bảng `orders` như một ngã tư đông đúc lúc tan tầm. Hàng nghìn luồng đọc (`SELECT`) và ghi (`INSERT`/`UPDATE`) đang lưu thông qua ngã tư này theo cơ chế khóa nhẹ không chặn nhau.

Khi lệnh `ALTER TABLE` xuất hiện, nó yêu cầu **phong tỏa toàn bộ ngã tư** để kẻ lại vạch sơn. Nhưng luật của PostgreSQL rất công bằng: `ALTER TABLE` phải đứng chờ cho những xe đang kẹt giữa ngã tư đi qua hết — ví dụ một câu truy vấn báo cáo chậm của bộ phận kế toán đang chạy dở mất 4 phút.

Oái oăm ở chỗ: trong 4 phút `ALTER TABLE` đứng chờ đó, **tất cả các câu `INSERT` và `UPDATE` đơn hàng mới đến sau đều phải xếp hàng chờ phía sau `ALTER TABLE`**. Chỉ sau 10 giây, hàng nghìn goroutine trong Backend bị treo cứng, cạn sạch connection pool và kéo sập toàn bộ cụm API.

Muốn sửa đường ống nước chính của một chung cư 40 tầng lúc 7 giờ tối mà không cắt nước của cư dân, người thợ sẽ lắp một đường ống mới chạy song song, mở nước thử nghiệm rồi mới âm thầm khóa đường ống cũ. Trong kỹ thuật dữ liệu, chiến lược đó gọi là **Expand & Contract Pattern**.

---

### Kiến trúc 4 pha của Expand & Contract + Dual-Write

Thay vì ép Database biến hình chỉ trong một lần deploy, chúng ta chia quá trình tiến hóa schema thành 4 bước nhỏ tương thích ngược hoàn toàn với cả phiên bản code cũ lẫn code mới:

1. **Pha 1 — Expand (Mở rộng cấu trúc mới):** Thêm các cột mới ở trạng thái cho phép `NULL`, tuyệt đối không sửa hay xóa cột cũ. Trong PostgreSQL (từ bản 11 trở lên), thêm cột `NULL` hoặc có giá trị mặc định hằng số diễn ra gần như tức thì vì chỉ cập nhật metadata chứ không viết lại toàn bộ bảng.
2. **Pha 2 — Dual-Write & Chunked Backfill (Ghi song song & Đổ bù theo lô):** Deploy bản code mới ghi dữ liệu vào **cả cột cũ lẫn cột mới** trong cùng một transaction, trong khi luồng đọc vẫn lấy từ cột cũ. Song song đó, chạy một worker ngầm copy dữ liệu lịch sử của 50 triệu dòng cũ sang cột mới theo từng lô nhỏ.
3. **Pha 3 — Shadow Read & Cutover (Đọc đối chiếu ngầm & Chuyển mạch):** Đọc dữ liệu từ cả hai nơi để âm thầm so sánh xem có sai lệch hay không. Khi tỷ lệ khớp đạt ngưỡng an toàn, bật Feature Flag chuyển luồng đọc chính thức sang cột mới.
4. **Pha 4 — Contract (Siết ràng buộc & Dọn dẹp):** Khóa ràng buộc `NOT NULL` lên cột mới, gỡ bỏ code ghi vào cột cũ, và cuối cùng mới xóa cột cũ ở một đợt deploy nhẹ nhàng sau đó vài ngày.

---

### Triển khai thực chiến bằng SQL và Golang

#### Bước 1: Migration SQL an toàn trên PostgreSQL

Kể cả khi câu lệnh `ADD COLUMN` chỉ giữ khóa `ACCESS EXCLUSIVE` trong vài mili-giây, bạn vẫn bắt buộc phải đặt `lock_timeout` để tránh rơi vào bẫy xếp hàng sau một query báo cáo chạy chậm.

```sql
-- File: 001_expand_orders_fare.sql
-- Chặn đứng nguy cơ treo hàng đợi lock nếu bảng đang có transaction dài
SET lock_timeout = '2s';
SET statement_timeout = '5s';

-- Mở rộng thêm cột mới ở trạng thái NULL, không đụng chạm cột cũ
ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS base_fare_cents BIGINT,
    ADD COLUMN IF NOT EXISTS surge_fee_cents BIGINT;
```

Nếu cần đánh index cho cột mới, hãy tách thành một file riêng không bọc trong `BEGIN ... COMMIT` và dùng từ khóa `CONCURRENTLY` để PostgreSQL dựng index ở chế độ nền mà không chặn lệnh ghi đơn hàng:

```sql
-- File: 002_create_index_concurrently.sql (Tắt transaction mode trong migration tool)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_base_fare
    ON orders (base_fare_cents)
    WHERE base_fare_cents IS NOT NULL;
```

#### Bước 2: Dual-Write & Shadow Read ở tầng Repository (Golang)

Trong giai đoạn Rolling Deploy trên Kubernetes, các pod chạy code cũ và pod chạy code mới sẽ cùng tồn tại song song trong vài phút. Code mới phải tự chịu trách nhiệm giữ cho cả hai thế giới đồng bộ.

```go
package repository

import (
	"context"
	"database/sql"
	"log/slog"
)

type Order struct {
	ID            string
	TotalAmount   int64 // Cột cũ (sẽ khai tử ở Pha 4)
	BaseFareCents int64 // Cột mới 1
	SurgeFeeCents int64 // Cột mới 2
}

type FeatureFlags interface {
	UseNewFareColumns() bool
	EnableShadowRead() bool
}

type OrderRepository struct {
	db     *sql.DB
	flags  FeatureFlags
	logger *slog.Logger
}

// CreateOrder thực hiện Dual-Write: ghi đồng thời cả schema cũ và mới
// trong cùng một local transaction để đảm bảo tính nguyên tử.
func (r *OrderRepository) CreateOrder(ctx context.Context, o Order) error {
	// Nếu chỉ ghi cột mới (giai đoạn sau Cutover)
	if r.flags.UseNewFareColumns() && !r.flags.EnableShadowRead() {
		const query = `
			INSERT INTO orders (id, base_fare_cents, surge_fee_cents)
			VALUES ($1, $2, $3)`
		_, err := r.db.ExecContext(ctx, query, o.ID, o.BaseFareCents, o.SurgeFeeCents)
		return err
	}

	// Giai đoạn Dual-Write: giữ cả 2 thế giới luôn khớp nhau
	legacyTotal := o.BaseFareCents + o.SurgeFeeCents
	const dualQuery = `
		INSERT INTO orders (id, total_amount, base_fare_cents, surge_fee_cents)
		VALUES ($1, $2, $3, $4)`

	_, err := r.db.ExecContext(ctx, dualQuery, o.ID, legacyTotal, o.BaseFareCents, o.SurgeFeeCents)
	return err
}

// GetOrder triển khai Shadow Read: đọc ngầm cột mới để đối chiếu với cột cũ
// mà không làm ảnh hưởng kết quả trả về cho người dùng nếu dữ liệu backfill chưa xong.
func (r *OrderRepository) GetOrder(ctx context.Context, id string) (Order, error) {
	const query = `
		SELECT id, total_amount, base_fare_cents, surge_fee_cents
		FROM orders
		WHERE id = $1`

	var (
		o         Order
		baseFare  sql.NullInt64
		surgeFee  sql.NullInt64
	)

	err := r.db.QueryRowContext(ctx, query, id).Scan(&o.ID, &o.TotalAmount, &baseFare, &surgeFee)
	if err != nil {
		return Order{}, err
	}

	if baseFare.Valid {
		o.BaseFareCents = baseFare.Int64
	}
	if surgeFee.Valid {
		o.SurgeFeeCents = surgeFee.Int64
	}

	// Chế độ Shadow Read: đối chiếu âm thầm và bắn log/metric nếu lệch
	if r.flags.EnableShadowRead() {
		newTotal := o.BaseFareCents + o.SurgeFeeCents
		if !baseFare.Valid || newTotal != o.TotalAmount {
			r.logger.Warn("Phát hiện lệch dữ liệu khi Shadow Read",
				"order_id", o.ID,
				"legacy_total", o.TotalAmount,
				"new_total", newTotal,
				"has_backfilled", baseFare.Valid,
			)
		}
	}

	// Chuyển mạch đọc chính thức khi Feature Flag bật
	if r.flags.UseNewFareColumns() && baseFare.Valid {
		o.TotalAmount = o.BaseFareCents + o.SurgeFeeCents
	}

	return o, nil
}
```

#### Bước 3: Siết ràng buộc NOT NULL không khóa bảng ở Pha Contract

Sau khi worker Backfill đã đổ đầy dữ liệu cho toàn bộ 50 triệu dòng cũ và Shadow Read báo cáo tỷ lệ khớp ổn định, đừng vội chạy `ALTER TABLE orders ALTER COLUMN base_fare_cents SET NOT NULL` — câu lệnh này buộc PostgreSQL phải quét toàn bộ 50 triệu dòng dưới khóa độc quyền.

Thay vào đó, hãy dùng mẹo chia đôi bước kiểm tra của PostgreSQL:

```sql
-- 1. Thêm CHECK constraint với NOT VALID: chỉ áp dụng cho dòng mới ghi vào,
-- không quét dữ liệu cũ nên giữ lock chưa tới 5ms.
ALTER TABLE orders
    ADD CONSTRAINT chk_orders_base_fare_not_null
    CHECK (base_fare_cents IS NOT NULL) NOT VALID;

-- 2. Quét xác thực 50 triệu dòng cũ dưới khóa nhẹ (SHARE UPDATE EXCLUSIVE),
-- hoàn toàn không chặn SELECT, INSERT, UPDATE của ứng dụng.
ALTER TABLE orders
    VALIDATE CONSTRAINT chk_orders_base_fare_not_null;

-- 3. Từ PostgreSQL 12+, khi đã có CHECK constraint hợp lệ, lệnh SET NOT NULL
-- sẽ nhận diện ngay và bỏ qua bước quét toàn bảng!
ALTER TABLE orders
    ALTER COLUMN base_fare_cents SET NOT NULL;
```

---

### 3 Cạm bẫy chết người & Trade-off trên Production

#### Cạm bẫy 1: Đổ bù dữ liệu bằng một câu `UPDATE` duy nhất
Chạy `UPDATE orders SET base_fare_cents = total_amount, surge_fee_cents = 0 WHERE base_fare_cents IS NULL` trên bảng 50 triệu dòng là hành động tự sát.

Theo cơ chế MVCC của PostgreSQL, mỗi dòng được `UPDATE` thực chất là tạo ra một bản ghi mới và đánh dấu bản ghi cũ là rác (dead tuple). Một lệnh cập nhật 50 triệu dòng cùng lúc sẽ làm kích thước bảng phình gấp đôi chỉ trong vài phút, đẩy dung lượng ghi WAL tăng vọt khiến Read Replica trễ hàng chục phút và kích hoạt Autovacuum ngốn sạch CPU.

*   **Cách làm đúng:** Chạy worker Backfill chia từng lô nhỏ `1.000 - 2.000` dòng dựa theo khóa chính (`WHERE id > $last_id ORDER BY id LIMIT 1000`), nghỉ `50ms - 100ms` giữa mỗi nhịp và theo dõi sát chỉ số Replication Lag.

#### Cạm bẫy 2: Quên dữ liệu bị sửa đổi trong lúc Backfill đang chạy
Giả sử worker Backfill vừa điền xong cho đơn hàng `ID = 100` lúc 10h00 sáng. Đến 10h05, khách hàng đổi điểm đến khiến đơn `ID = 100` cập nhật lại giá tiền. Nếu lúc này vẫn còn một pod cũ chưa tắt chạy đè vào chỉ cột `total_amount` mà không cập nhật `base_fare_cents`, dữ liệu cột mới sẽ bị cũ (stale).

Đó là lý do **Pha 2 phải deploy xong 100% pod chạy Dual-Write trước khi bấm nút chạy worker Backfill**, đồng thời trong câu SQL của Backfill luôn thêm điều kiện `WHERE base_fare_cents IS NULL` để không bao giờ ghi đè lên những dòng đã được code mới cập nhật.

#### Cạm bẫy 3: Xóa cột cũ trong code và xóa cột trong DB cùng một đợt deploy
Nếu bạn gộp việc gỡ `total_amount` khỏi câu lệnh SQL trong Go và chạy `DROP COLUMN total_amount` trong cùng một pipeline deploy, những pod cũ đang trong quá trình Graceful Shutdown vài giây cuối cùng sẽ bắn lỗi `column "total_amount" of relation "orders" does not exist`. Luôn gỡ code đọc/ghi cột cũ ở đợt deploy trước, đợi ổn định rồi mới `DROP COLUMN` ở đợt tiếp theo.

#### Trade-off (Sự đánh đổi phải chấp nhận)
*   **Tốc độ phát triển ngắn hạn vs Độ an toàn vận hành:** Một thay đổi schema lẽ ra làm trong 15 phút giờ phải chia thành 3–4 đợt deploy rải rác trong 2–3 ngày, kèm theo một ít code tạm thời (Dual-Write, Shadow Read) cần dọn dẹp sau đó. Đổi lại, hệ thống giữ được sự thông suốt giữa giờ cao điểm và có thể rollback chỉ bằng một cú gạt Feature Flag nếu phát hiện tính toán sai.
*   **Dung lượng lưu trữ & IOPS tạm thời:** Trong giai đoạn chuyển tiếp, bảng tốn thêm dung lượng lưu cả hai bộ cột và tăng nhẹ tải ghi WAL. Cần kiểm tra trước dung lượng ổ cứng trống (thường nên dư ít nhất 25–30%) trước khi chạy Backfill bảng lớn.

---

### Khi nào KHÔNG nên áp dụng?

Không phải bảng nào cũng xứng đáng để bạn trải qua quy trình 4 pha rườm rà này:

1.  **Bảng nhỏ hoặc ít ghi (dưới vài trăm nghìn dòng):** Với những bảng cấu hình, danh mục khu vực, loại xe hay bảng mới ra mắt chưa phình to, một lệnh `ALTER TABLE` kèm `lock_timeout` thường chạy xong trong vài chục mili-giây. Áp dụng Dual-Write ở đây là tự làm phức tạp hóa hệ thống không cần thiết.
2.  **Hệ thống có khung giờ chết rõ ràng và chấp nhận bảo trì:** Nếu nền tảng của bạn phục vụ doanh nghiệp B2B chỉ hoạt động giờ hành chính, việc treo thông báo bảo trì 5 phút lúc 2 giờ sáng Chủ Nhật đơn giản, ít rủi ro và tiết kiệm công sức kỹ sư hơn gấp nhiều lần so với việc duy trì hai luồng dữ liệu song song.

---

### Thay đổi hạ tầng đang chạy sống

Khi hệ thống đã có người dùng thật trả tiền từng giây, khái niệm "triển khai tính năng mới" không còn chỉ là đẩy một tệp nhị phân lên server nữa. Nó là nghệ thuật **điều phối sự tương thích giữa quá khứ và hiện tại** của dữ liệu.

Một kỹ sư Backend trưởng thành không bao giờ đặt cược sự sống còn của Production vào việc một câu lệnh DDL sẽ chạy nhanh. Họ luôn thiết kế sẵn một cây cầu tạm đủ vững chãi để dòng xe cứ thế đi qua trong lúc đang xây cây cầu mới bên cạnh.