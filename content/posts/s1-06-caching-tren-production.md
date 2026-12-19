---
title: "Tại sao đã gắn Redis Cache rồi mà Database vẫn sập đúng 0h00 Flash Sale?"
description: "Giải mã bộ ba sát thủ Cache Stampede, Cache Penetration và Cache Avalanche trên Production — cùng cách dựng tầng Cache-Aside chuẩn thực chiến bằng Golang và Redis."
date: "2026-11-16"
category: "Caching"
series: "Kiến trúc Backend Thực chiến"
order: 6
cover: "/blog/s1-06-caching-tren-production.jpg"
tags: ["Caching", "Production", "Go", "Redis", "Singleflight"]
---
0 giờ 00 phút ngày 12/12. Hệ thống đặt lịch của bạn vừa tung gói ưu đãi *"Tổng vệ sinh cuối năm giảm 50%"*. Trước giờ G, team bạn đã cẩn thận gắn Redis Cache cho API xem chi tiết gói dịch vụ và danh sách khung giờ trống, tự tin rằng 99% lượng đọc sẽ được Redis gánh hết.

Vậy mà đúng 0h00 phút 05 giây, đồ thị CPU của PostgreSQL dựng đứng lên 100%, Connection Pool chạm trần và toàn bộ hệ thống treo cứng. Mở dashboard Redis lên xem, bạn sững người: Redis vẫn khỏe re, nhưng tỷ lệ **Cache Miss** vừa vọt lên đột biến trong đúng 1 giây.

Gắn Redis vào hệ thống chỉ mất 15 phút. Nhưng để tầng Cache không phản chủ đúng lúc traffic đông nhất, bạn bắt buộc phải trị dứt điểm **bộ ba sát thủ** sau đây.

---

![Minh họa: Tại sao đã gắn Redis Cache rồi mà Database vẫn sập đúng 0h00 Flash Sale?](/blog/s1-06-caching-tren-production.jpg)

### Điểm mặt bộ ba sát thủ qua hình ảnh quán phở giờ cao điểm

Hãy hình dung PostgreSQL là **anh đầu bếp** nấu từng tô phở, còn Redis là **quầy giữ nóng** bày sẵn các tô đã nấu để phục vụ nhanh trong 1 giây.

1. **Cache Stampede (Thundering Herd — Đàn trâu giẫm đạp):** Đúng 12h trưa, tô phở bò tái nạm bán chạy nhất (Hot Key) trên quầy giữ nóng vừa hết hạn (TTL expire). Ngay khoảnh khắc đó, 5.000 thực khách cùng bước vào gọi đúng món đó. Tất cả cùng thấy quầy trống và cùng lao thẳng xuống bếp hét vào mặt anh đầu bếp bắt nấu 5.000 tô cùng lúc. Anh đầu bếp ngất tại chỗ.

2. **Cache Penetration (Đâm xuyên tầng đệm):** Một nhóm đối thủ (hoặc crawler lỗi) liên tục gửi hàng vạn request đòi xem các gói dịch vụ **không hề tồn tại** (ví dụ `package_id = -999` hoặc UUID ngẫu nhiên). Quầy giữ nóng không có, nên mọi request đều đâm thẳng xuống bếp. Anh đầu bếp lục tung kho lên rồi báo "không có", nhưng chẳng ai ghi nhớ điều đó nên 1 giây sau lại bị hỏi tiếp.

3. **Cache Avalanche (Tuyết lở):** Tối hôm trước, bạn chạy một job warm-up đẩy toàn bộ 10.000 gói dịch vụ lên Redis và đặt chung một mức `TTL = 24 giờ`. Đúng 0h00 hôm sau, cả 10.000 key **cùng hết hạn trong đúng một tích tắc**. Cả quầy giữ nóng trống trơn cùng lúc, đẩy toàn bộ lưu lượng truy cập đổ ập xuống Database như một trận tuyết lở.

---

### Kiến trúc thực chiến: Dựng tầng Cached Repository (Decorator Pattern)

Trên Production, tuyệt đối đừng nhồi code `redis.Get` / `redis.Set` lộn xộn vào tầng Service nghiệp vụ. Cách tổ chức sạch sẽ nhất là dùng **Decorator Pattern**: tạo một `CachedCatalogRepository` bọc bên ngoài `PostgresCatalogRepository`. Tầng Business Service chỉ gọi qua Interface và không cần biết dữ liệu đến từ DB hay Redis.

Để trị gọn cả 3 sát thủ trên trong một luồng đọc duy nhất, ta kết hợp 3 kỹ thuật:

* **Singleflight** (trong cùng 1 instance) để gộp hàng nghìn request cùng đọc 1 Hot Key thành duy nhất 1 câu query xuống DB (**Chống Stampede**).  
* **Null Object Caching** (lưu một giá trị đánh dấu `NULL_SENTINEL` với TTL ngắn) khi DB báo không tìm thấy (**Chống Penetration**).  
* **TTL Jitter** (cộng thêm khoảng thời gian ngẫu nhiên vào TTL gốc) để các key hết hạn rải rác (**Chống Avalanche**).

Dưới đây là phần lõi của `CachedCatalogRepository` bằng **Golang**:

```go
const nullPackageSentinel = "__NOT_FOUND__"

type CachedCatalogRepository struct {
	postgresRepo  CatalogRepository
	redisClient   *redis.Client
	flightGroup   singleflight.Group // Gộp các request đọc cùng 1 key trong cùng 1 pod
	baseCacheTTL  time.Duration
}

func (r *CachedCatalogRepository) GetServicePackageByID(ctx context.Context, servicePackageID string) (*ServicePackage, error) {
	catalogCacheKey := fmt.Sprintf("booking:catalog:package:%s", servicePackageID)

	// 1. Thử đọc từ Redis trước (Fast Path)
	cachedPayload, err := r.redisClient.Get(ctx, catalogCacheKey).Result()
	if err == nil {
		if cachedPayload == nullPackageSentinel {
			// Chặn đứng Cache Penetration: ID không tồn tại đã được cache lại
			return nil, ErrServicePackageNotFound
		}
		return unmarshalServicePackage(cachedPayload)
	}

	// 2. Cache Miss -> Dùng Singleflight để chỉ 1 goroutine duy nhất được phép query xuống DB
	rawResult, err, _ := r.flightGroup.Do(catalogCacheKey, func() (interface{}, error) {
		// Tách context độc lập có timeout ngắn để 1 client hủy request không làm hỏng kết quả của 999 client đang chờ ké
		dbQueryCtx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()

		servicePackage, dbErr := r.postgresRepo.GetServicePackageByID(dbQueryCtx, servicePackageID)
		if errors.Is(dbErr, ErrServicePackageNotFound) {
			// Cache giá trị rỗng với TTL ngắn (ví dụ 60 giây) để chống spam ID rác
			_ = r.redisClient.Set(dbQueryCtx, catalogCacheKey, nullPackageSentinel, 60*time.Second).Err()
			return nil, ErrServicePackageNotFound
		}
		if dbErr != nil {
			return nil, dbErr
		}

		// Cộng thêm Jitter ngẫu nhiên (0 -> 20% TTL gốc) để chống Cache Avalanche
		jitteredTTL := r.calculateTTLWithJitter(r.baseCacheTTL)
		if serialized, marshalErr := json.Marshal(servicePackage); marshalErr == nil {
			_ = r.redisClient.Set(dbQueryCtx, catalogCacheKey, serialized, jitteredTTL).Err()
		}

		return servicePackage, nil
	})

	if err != nil {
		return nil, err
	}
	return rawResult.(*ServicePackage), nil
}

func (r *CachedCatalogRepository) calculateTTLWithJitter(baseTTL time.Duration) time.Duration {
	maxJitterMs := int64(baseTTL.Milliseconds() / 5) // Tối đa 20% TTL gốc
	if maxJitterMs <= 0 {
		return baseTTL
	}
	randomOffset := time.Duration(rand.Int63n(maxJitterMs)) * time.Millisecond
	return baseTTL + randomOffset
}
```

Để ý một chi tiết cực kỳ thực chiến ở bước 2: khi chạy bên trong `flightGroup.Do`, chúng ta **không truyền trực tiếp `ctx` của request đầu tiên** xuống DB. Nếu khách hàng đầu tiên vừa bấm mở app xong tắt ngay (khiến `ctx` bị hủy), 999 khách hàng khác đang chờ ké kết quả từ `singleflight` sẽ không bị vạ lây chết theo.

---

### Đặt lên bàn cân: Trade-offs khi nâng cấp giải pháp

| Bài toán | Giải pháp nhẹ (Ưu tiên dùng trước) | Giải pháp nặng (Khi tải cực lớn) | Đánh đổi (Trade-off) |
| :---- | :---- | :---- | :---- |
| **Chống Stampede** | **Singleflight** trên từng Pod ứng dụng | **Distributed Lock** trên Redis hoặc **Logical Expiration** (trả data cũ + refresh ngầm) | Singleflight cực dễ làm, nhưng nếu chạy 50 Pod thì vẫn có tối đa 50 query xuống DB (thường vẫn hoàn toàn chịu được). |
| **Chống Penetration** | **Cache Null Value** với TTL ngắn (30–60s) | **Bloom Filter** đứng trước Redis | Cache Null Value rất đơn giản nhưng tốn RAM Redis nếu kẻ tấn công tạo hàng triệu ID ngẫu nhiên khác nhau; Bloom Filter tiết kiệm RAM cực tốt nhưng phức tạp khi xóa dữ liệu. |
| **Chống Avalanche** | **TTL Jitter** (hết hạn ngẫu nhiên) | **Multi-level Cache** (Local In-memory L1 + Redis L2) | L1 Cache (như Ristretto/BigCache) cứu hệ thống kể cả khi Redis sập hoàn toàn, nhưng đánh đổi bằng dữ liệu cũ (Stale Data) giữa các Pod. |

---

### 2 Cạm bẫy kinh điển khi vận hành Cache (Pitfalls)

1. **Cơn ác mộng Cache Invalidation (Xóa Cache trước hay Update DB trước?):** Khi admin sửa giá gói dịch vụ từ 500.000đ lên 600.000đ, nhiều người hay viết: *Xóa Cache trước -> Update DB sau*. Đây là bẫy chết người: giữa lúc bạn vừa xóa Cache và chưa kịp Update DB, một request đọc bay vào thấy Cache Miss, đọc giá cũ 500.000đ từ DB rồi ghi ngược lại vào Redis. Thế là Redis giữ mãi giá sai cho đến khi hết TTL!

   * **Cách trị:** Luôn **Update DB trước -> Xóa Cache (Delete, không phải Update) sau**. Để an toàn hơn nữa trước các sự cố mạng, dùng cơ chế **Cache-Aside + TTL hợp lý**, hoặc xóa Cache bất đồng bộ qua CDC (Debezium đọc WAL từ PostgreSQL).  
2. **Bẫy Hot Key làm nghẽn một Shard duy nhất trong Redis Cluster:** Dù bạn có mở rộng Redis Cluster lên 20 node, nhưng key `booking:catalog:package:flash_sale_12_12` chỉ nằm cố định trên **đúng 1 node (1 shard)**. Nếu 100.000 CCU cùng đọc đúng 1 key đó, node chứa key đó sẽ nghẽn băng thông mạng và CPU 100% trong khi 19 node còn lại ngồi chơi.

   * **Cách trị:** Bổ sung thêm một lớp **Local In-memory Cache (L1)** ngay trên RAM của từng Pod ứng dụng với TTL cực ngắn (ví dụ 3–5 giây) riêng cho các Hot Key. Lúc này 99% traffic được phục vụ ngay tại RAM nội bộ của ứng dụng mà không cần chạm tới mạng Redis.

> *"Trong khoa học máy tính chỉ có hai việc khó: đặt tên biến và làm mới bộ nhớ đệm (Cache Invalidation). Đừng bao giờ cache một dữ liệu nếu bạn chưa có phương án chấp nhận việc nó bị cũ đi vài giây."*

---

### Khi nào KHÔNG nên dùng Redis Cache?

* **Dữ liệu đòi hỏi tính nhất quán tuyệt đối (Strong Consistency):** Số dư ví điện tử, trạng thái còn trống của slot nhân viên ngay tại bước chốt đơn. Đừng bao giờ đọc số dư ví từ Cache để quyết định cho phép trừ tiền hay không — mọi thao tác ghi tài chính bắt buộc phải kiểm tra trực tiếp trên Primary Database.  
* **Tỷ lệ ghi cao hơn đọc (Write-heavy) hoặc dữ liệu ít được đọc lại:** Nếu một bản ghi vừa ghi vào Cache đã bị cập nhật lại ngay sau 1 giây, hoặc mỗi người dùng chỉ xem đúng 1 lần rồi thôi, tầng Cache không những không giúp nhanh hơn mà còn tốn thêm chi phí mạng (Network Hop) và làm tăng độ phức tạp đồng bộ.

---

Cache không phải là "liều thuốc tiên" để che giấu những câu SQL thiếu Index hay kiến trúc Database yếu kém. Trước khi nghĩ tới Redis Cluster hay Multi-level Cache, hãy chắc chắn rằng tầng Database của bạn đã được tối ưu gọn gàng — và luôn thiết kế hệ thống với tâm thế: *"Nếu Redis sập ngay bây giờ, Database có đủ sức chịu tải hoặc xả tải an toàn không?"*