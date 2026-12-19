---
title: "Khi 100.000 tài xế cùng gửi GPS mỗi 3 giây: Xử lý Reconnect Storm, Fan-out và Stateful WebSocket không sập RAM"
description: "Đừng đổ tọa độ thẳng vào PostgreSQL — góc nhìn thiết kế đường ống thời gian thực cho tính năng theo dõi trực tiếp và điều phối cuốc xe."
date: "2026-12-03"
category: "Backend"
series: "Vận hành Hệ thống Quy mô lớn"
order: 4
cover: "/blog/s2-04-stateful-websocket-reconnect-storm.jpg"
tags: ["Backend", "System Design", "Go", "WebSocket", "Redis Pub/Sub"]
---
18h00 thứ Sáu, giờ tan tầm Sài Gòn bắt đầu lất phất mưa. Trên hệ thống giao vận, khoảng 100.000 tài xế đang bật ứng dụng chạy ngoài đường, mỗi thiết bị gửi tọa độ GPS về máy chủ mỗi 3 giây — tương đương hơn **33.000 gói tin mỗi giây** đổ dồn về Backend.

Ban đầu, đội phát triển thiết kế đơn giản: nhận gói tin GPS qua API rồi chạy lệnh `UPDATE driver_locations` thẳng vào PostgreSQL. Chưa tới giờ cao điểm, CPU của Database đã chạm ngưỡng 95%, dung lượng ghi WAL tăng vọt và Read Replica trễ gần 2 phút.

Chưa dừng lại ở đó, khi một node WebSocket Gateway bất ngờ bị restart do lỗi bộ nhớ, 25.000 tài xế mất kết nối đồng loạt bấm kết nối lại trong cùng một giây. Cơn bão **Reconnect Storm** lập tức đánh sập cụm dịch vụ xác thực JWT và kéo theo toàn bộ bản đồ trên app khách hàng đứng yên tại chỗ.

> Hệ thống Stateless dễ mở rộng bao nhiêu thì hệ thống Stateful lại đỏng đảnh bấy nhiêu. Khi giữ hàng trăm nghìn đường ống mở cùng lúc, chỉ một nút thắt nhỏ ở tầng mạng hoặc Database cũng đủ biến lưu lượng bình thường thành một đợt tự DDoS.

---

![Minh họa: Khi 100.000 tài xế cùng gửi GPS mỗi 3 giây: Xử lý Reconnect Storm, Fan-out và Stateful WebSocket không sập RAM](/blog/s2-04-stateful-websocket-reconnect-storm.jpg)

### Từ cuộc gọi tổng đài sang đường dây bộ đàm

Với các REST API thông thường ở các bài trước, giao tiếp giữa ứng dụng và máy chủ giống như **gọi điện thoại lên tổng đài**: khách hỏi một câu, tổng đài viên trả lời xong là cúp máy. Lần sau gọi lại, khách gặp tổng đài viên nào cũng được vì mọi thông tin đều nằm ở Database phía sau (**Stateless**).

Ngược lại, tính năng theo dõi hành trình trực tiếp giống như **giữ kênh bộ đàm mở liên tục**: mỗi tài xế và mỗi khách hàng đang đặt xe đều ôm chặt một kết nối TCP riêng trên RAM của một máy chủ cụ thể (**Stateful**).

Từ đặc thù này, bài toán đường ống thời gian thực nảy sinh 3 nút thắt sống còn:

1. **Định tuyến chéo node (Cross-node Fan-out):** Khách hàng đang kết nối vào Gateway Pod A, tài xế lại nối vào Gateway Pod B, còn dịch vụ xử lý đơn hàng (Order Service) là Stateless. Làm sao Order Service bắn được tin nhắn tới đúng màn hình của khách?
2. **Áp lực ghi dữ liệu dày đặc:** 33.000 điểm GPS mỗi giây không thể ghi trực tiếp vào Database quan hệ.
3. **Bão kết nối lại (Reconnect Storm):** Khi một Gateway Pod tắt đi, hàng chục nghìn thiết bị cùng lao vào bắt tay lại (handshake) trong tích tắc.

---

### Bài toán 1: Tách Stateful Gateway & Định tuyến chéo node qua Pub/Sub

Sai lầm phổ biến nhất khi mới làm WebSocket là nhét thẳng logic nghiệp vụ (tính giá cước, tìm tài xế, cập nhật trạng thái đơn) vào ngay bên trong dịch vụ giữ kết nối. Làm vậy khiến mỗi lần sửa một dòng code nghiệp vụ, bạn lại phải restart toàn bộ cụm WebSocket và làm đứt kết nối của hàng trăm nghìn người dùng.

Kiến trúc chuẩn thực chiến luôn tách đôi thành hai lớp rõ rệt:

*   **Connection Gateway (Stateful):** Cực kỳ mỏng và ít thay đổi code. Nhiệm vụ duy nhất của nó là giữ socket TCP, kiểm tra quyền lúc bắt tay và chuyển tiếp byte qua lại.
*   **Business Services (Stateless):** Order Service, Dispatch Service, Location Service... thoải mái deploy và scale độc lập.

Để giải quyết bài toán định tuyến chéo node, mỗi Gateway Pod khi nhận kết nối thành công của `user_id` sẽ đăng ký lắng nghe một kênh định danh (ví dụ `ws:user:{user_id}`) trên **Redis Pub/Sub** hoặc **NATS**.

Khi Order Service cần báo cho khách hàng biết tài xế đã tới điểm đón, nó không cần quan tâm khách đang nối vào Pod nào — chỉ cần publish sự kiện vào kênh `ws:user:{customer_id}`. Đúng Gateway Pod đang giữ socket của khách sẽ nhận được tin nhắn và đẩy xuống thiết bị.

*(Ghi chú phạm vi: Dữ liệu tọa độ GPS sau khi đi qua Gateway cũng được đẩy vào một luồng tiêu thụ riêng để dịch vụ tìm kiếm không gian như Redis GEO đọc và phục vụ bài toán quét tài xế quanh điểm đón.)*

---

### Bài toán 2: Write Coalescing — Gom dữ liệu trước khi chạm xuống kho lưu trữ

Dữ liệu tọa độ GPS của một chiếc xe chạy ngoài đường có hai tính chất rất đặc biệt:

*   **Giá trị giảm cực nhanh theo thời gian:** Tọa độ của tài xế cách đây 9 giây gần như không còn ý nghĩa gì đối với việc vẽ vị trí xe trực tiếp trên bản đồ của khách.
*   **Chấp nhận mất mát nhẹ (Best-effort):** Nếu mạng chập chờn làm rớt 1 gói tin tọa độ ở giây thứ 3, gói tin ở giây thứ 6 sẽ tự động bù đắp.

Thay vì xả 33.000 lệnh ghi/giây thẳng xuống ổ cứng PostgreSQL, ta tách dòng chảy GPS làm hai nhánh:

1. **Nhánh nóng (Live Tracking):** Cập nhật đè trực tiếp tọa độ mới nhất vào RAM / Redis (kèm TTL ngắn khoảng 60 giây) và bắn thẳng qua Pub/Sub cho khách hàng đang theo dõi chuyến đi đó.
2. **Nhánh nguội (Write Coalescing):** Gom (coalesce) tọa độ trên RAM của Gateway theo từng cửa sổ thời gian (ví dụ mỗi 5 giây). Nếu trong 5 giây một tài xế gửi 2 gói tin, bộ đệm chỉ giữ lại **tọa độ mới nhất** của tài xế đó, sau đó đóng gói thành một lô (batch) hàng nghìn bản ghi để đẩy một lần sang Kafka hoặc kho lưu trữ lịch sử hành trình (TimescaleDB / ClickHouse).

Nhờ kỹ thuật **Write Coalescing** này, áp lực I/O ghi xuống hệ thống lưu trữ phía sau thường giảm từ 5 đến 10 lần mà độ mượt trên bản đồ khách hàng không hề suy giảm.

---

### Bài toán 3: Trị Reconnect Storm bằng Exponential Backoff + Full Jitter

Khi một Gateway Pod dừng hoạt động (kể cả khi áp dụng Graceful Shutdown), hàng chục nghìn ứng dụng mobile sẽ nhận sự kiện ngắt kết nối gần như cùng một mili-giây.

Nếu ứng dụng mobile được lập trình theo kiểu *"mất mạng thì chờ 1 giây rồi kết nối lại"*, toàn bộ 25.000 thiết bị sẽ đồng loạt gửi HTTP Upgrade request + xác thực JWT vào đúng giây thứ 1. CPU của Auth Service và các Gateway Pod còn lại sẽ dựng đứng 100%, khiến các kết nối mới tiếp tục timeout và tạo ra một vòng lặp bão kết nối không hồi kết.

Cách hóa giải bắt buộc phải phối hợp cả hai đầu:

*   **Phía Mobile Client:** Áp dụng công thức **Exponential Backoff kèm Full Jitter**:
    $$\text{delay} = \text{random}\Big(0,\ \min(\text{cap},\ \text{base} \times 2^{\text{attempt}})\Big)$$
    Thay vì 25.000 máy cùng gọi lại ở giây thứ 1, thuật toán này trải đều lưu lượng kết nối lại thành một dải mượt mà trong khoảng 10–30 giây.
*   **Phía Server Gateway:** Gắn bộ giới hạn tốc độ mở kết nối mới (**Handshake Rate Limiter**) ở cửa vào và dùng JWT có chữ ký bất đối xứng (verify tại chỗ trên RAM của Gateway, không gọi sang Auth Service hay DB cho mỗi lần handshake).

---

### Code minh họa bằng Golang chuẩn thực chiến

Đoạn code dưới đây mô phỏng hai thành phần cốt lõi trong một node Gateway viết bằng Go: quản lý kết nối chống nghẽn từng client (`Hub`) và bộ gom tọa độ GPS theo lô (`GPSCoalescer`).

```go
package gateway

import (
	"context"
	"log/slog"
	"sync"
	"time"
)

type LocationPoint struct {
	DriverID  string  `json:"driver_id"`
	Lat       float64 `json:"lat"`
	Lng       float64 `json:"lng"`
	Timestamp int64   `json:"ts"`
}

// ClientConn đại diện cho một kết nối WebSocket của tài xế hoặc khách hàng.
type ClientConn struct {
	UserID string
	// Buffered channel riêng cho từng kết nối để cô lập client mạng yếu
	send chan []byte
}

// Hub quản lý tập trung các kết nối đang mở trên một Pod Gateway.
type Hub struct {
	mu      sync.RWMutex
	clients map[string]*ClientConn
	logger  *slog.Logger
}

func NewHub(logger *slog.Logger) *Hub {
	return &Hub{
		clients: make(map[string]*ClientConn),
		logger:  logger,
	}
}

func (h *Hub) Register(c *ClientConn) {
	h.mu.Lock()
	defer h.mu.Unlock()
	// Nếu user mở kết nối mới, đóng kết nối cũ (nếu còn treo) để tránh rò rỉ
	if old, exists := h.clients[c.UserID]; exists {
		close(old.send)
	}
	h.clients[c.UserID] = c
}

// SendToUser đẩy tin nhắn xuống một user cụ thể mà không bao giờ làm treo Hub.
func (h *Hub) SendToUser(userID string, payload []byte) bool {
	h.mu.RLock()
	client, ok := h.clients[userID]
	h.mu.RUnlock()

	if !ok {
		return false
	}

	// Non-blocking send: nếu client rớt mạng/sóng 3G quá yếu làm đầy buffer,
	// chủ động drop gói tin thay vì giữ lock hoặc chặn goroutine điều phối.
	select {
	case client.send <- payload:
		return true
	default:
		h.logger.Warn("Client buffer đầy (slow consumer), bỏ qua gói tin", "user_id", userID)
		return false
	}
}

// GPSCoalescer thực hiện kỹ thuật Write Coalescing:
// Gom các bản cập nhật GPS dày đặc trên RAM và chỉ giữ điểm mới nhất của mỗi tài xế
// trước khi đẩy theo lô xuống Redis / Kafka.
type GPSCoalescer struct {
	mu            sync.Mutex
	latestByDrive map[string]LocationPoint
	flushInterval time.Duration
	batchSink     func(ctx context.Context, batch []LocationPoint) error
	logger        *slog.Logger
}

func NewGPSCoalescer(
	interval time.Duration,
	sink func(ctx context.Context, batch []LocationPoint) error,
	logger *slog.Logger,
) *GPSCoalescer {
	return &GPSCoalescer{
		latestByDrive: make(map[string]LocationPoint, 10000),
		flushInterval: interval,
		batchSink:     sink,
		logger:        logger,
	}
}

// Ingest nhận tọa độ từ goroutine đọc WebSocket của tài xế.
// Thao tác ghi đè vào map diễn ra trong vài nano-giây, không chạm I/O mạng.
func (c *GPSCoalescer) Ingest(pt LocationPoint) {
	c.mu.Lock()
	// Chỉ giữ lại điểm mới hơn nếu gói tin đến lệch nhịp
	if existing, ok := c.latestByDrive[pt.DriverID]; !ok || pt.Timestamp >= existing.Timestamp {
		c.latestByDrive[pt.DriverID] = pt
	}
	c.mu.Unlock()
}

// Run chạy vòng lặp định kỳ để xả lô dữ liệu đã gom xuống tầng lưu trữ.
func (c *GPSCoalescer) Run(ctx context.Context) {
	ticker := time.NewTicker(c.flushInterval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			// Xả nốt phần dữ liệu cuối cùng trên RAM trước khi tắt server
			c.flush(context.Background())
			return
		case <-ticker.C:
			c.flush(ctx)
		}
	}
}

func (c *GPSCoalescer) flush(ctx context.Context) {
	c.mu.Lock()
	if len(c.latestByDrive) == 0 {
		c.mu.Unlock()
		return
	}
	// Kỹ thuật Pointer Swap: tráo đổi map mới ngay lập tức để giải phóng lock cực nhanh,
	// việc đóng gói slice và đẩy qua mạng diễn ra hoàn toàn ngoài vùng khóa.
	snapshot := c.latestByDrive
	c.latestByDrive = make(map[string]LocationPoint, len(snapshot))
	c.mu.Unlock()

	batch := make([]LocationPoint, 0, len(snapshot))
	for _, pt := range snapshot {
		batch = append(batch, pt)
	}

	flushCtx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()

	if err := c.batchSink(flushCtx, batch); err != nil {
		c.logger.Error("Lỗi đẩy batch GPS xuống tầng lưu trữ", "count", len(batch), "err", err)
	}
}
```

Điểm đáng giá nhất trong `GPSCoalescer` nằm ở kỹ thuật **Pointer Swap** trong hàm `flush`: thay vì giữ `c.mu.Lock()` suốt quá trình lặp qua 10.000 tài xế và gọi mạng đẩy sang Redis/Kafka, ta chỉ tráo đổi con trỏ map trong chưa tới 1 micro-giây rồi mở khóa ngay. Nhờ vậy, luồng nhận GPS từ hàng chục nghìn tài xế không bao giờ bị khựng lại mỗi nhịp flush.

---

### 3 Cạm bẫy chết người & Trade-off trên Production

#### Cạm bẫy 1: Slow Consumer làm nghẽn cả cụm Hub
Khi một tài xế chạy vào vùng sóng 3G chập chờn, gói tin TCP gửi xuống điện thoại họ không nhận được ACK nên cửa sổ gửi (TCP Send Buffer) của hệ điều hành đầy cứng. Nếu bạn gọi `conn.WriteMessage()` trực tiếp trong luồng phân phối chung hoặc dùng channel không có bộ đệm, goroutine điều phối sẽ bị treo cứng chờ một mình tài xế đó, làm trễ tin nhắn của hàng nghìn người dùng khác. Luôn cấp cho mỗi kết nối một `send chan []byte` riêng và dùng nhánh `default` để từ bỏ hoặc ngắt kết nối nếu client tiêu thụ quá chậm.

#### Cạm bẫy 2: "Kết nối ma" (Zombie Connections) ngốn cạn RAM
Khi tài xế tắt ngang ứng dụng, hết pin hoặc rớt vào vùng mất sóng hoàn toàn, thiết bị không kịp gửi gói tin đóng kết nối (`TCP FIN`). Phía server vẫn giữ socket ở trạng thái mở, ôm nguyên bộ đệm đọc/ghi trên RAM và tưởng tài xế vẫn đang trực tuyến để bắn đơn vào.

*   **Cách xử lý chuẩn:** Thiết lập chu kỳ `Ping/Pong` ở tầng WebSocket (ví dụ ping mỗi 25 giây) kết hợp `conn.SetReadDeadline(time.Now().Add(60 * time.Second))`. Quá 60 giây không nhận được phản hồi Pong hoặc dữ liệu mới, server chủ động đóng socket và giải phóng tài nguyên.

#### Cạm bẫy 3: Chạm trần `ulimit -n` của Linux trước khi chạm trần RAM
Trên nhiều bản phân phối Linux, giới hạn số lượng File Descriptor mặc định cho mỗi tiến trình chỉ là `1.024`. Trong Linux, mỗi kết nối TCP là một file descriptor. Nếu quên tinh chỉnh cấu hình container/OS, server của bạn sẽ văng lỗi `accept: too many open files` ngay ở tài xế thứ 1.025 dù RAM vẫn còn trống tới 90%. Hãy nâng `ulimit -n` (ví dụ lên `1.048.576`) và kiểm tra thông số `net.core.somaxconn` trước khi chạy tải lớn.

#### Trade-off (Sự đánh đổi phải chấp nhận)
*   **Tần suất gửi GPS (1s vs 3s–5s) vs Chi phí hạ tầng & Pin thiết bị:** Bắn tọa độ mỗi 1 giây giúp icon xe chạy mượt như game, nhưng làm tăng gấp 3–5 lần lưu lượng mạng, chi phí CPU parse JSON và khiến điện thoại tài xế nóng ran, sụt pin nhanh. Mức **3–5 giây/lần** kết hợp thuật toán nội suy chuyển động (client-side interpolation) trên bản đồ app khách là điểm cân bằng thực tế nhất.
*   **Best-effort (Tọa độ GPS) vs Guaranteed Delivery (Lời mời nhận cuốc):** Tọa độ GPS được phép drop khi nghẽn mạng. Nhưng tin nhắn *"Bạn có cuốc xe mới"* bắn qua WebSocket bắt buộc phải đi kèm cơ chế xác nhận (**Application-level ACK**): nếu sau 2 giây app tài xế không gửi ACK phản hồi qua socket, hệ thống lập tức bắn dự phòng qua Push Notification (FCM / APNs) để đánh thức ứng dụng.

---

### Khi nào KHÔNG nên dùng WebSocket?

WebSocket rất mạnh nhưng kéo theo chi phí vận hành Stateful tốn kém (sticky session, quản lý vòng đời socket, giám sát kết nối mở). Đừng lạm dụng nó trong hai trường hợp sau:

1.  **Chỉ cần đẩy dữ liệu một chiều từ Server xuống Client:** Với màn hình theo dõi trạng thái đơn hàng (`Nhà hàng đang làm món` → `Tài xế đã lấy hàng` → `Sắp tới nơi`) hay bảng giá biến động, bạn không cần giao tiếp hai chiều. Hãy dùng **Server-Sent Events (SSE)** — chạy trên HTTP tiêu chuẩn, đi xuyên qua mọi Load Balancer dễ dàng và trình duyệt/thư viện client tự động hỗ trợ reconnect sẵn.
2.  **Tần suất cập nhật thưa hoặc giai đoạn mới ra mắt sản phẩm:** Nếu dữ liệu chỉ cần làm mới mỗi 15–30 giây một lần, một API REST kết hợp HTTP Polling đơn giản hoặc Push Notification là quá đủ gọn nhẹ và dễ debug hơn gấp nhiều lần.

---

### Biết buông bỏ đúng lúc để giữ nhịp dòng chảy

Khi hệ thống phải duy trì hàng trăm nghìn kết nối sống cùng lúc, nỗ lực giữ toàn vẹn 100% mọi gói tin bằng mọi giá lại chính là con đường ngắn nhất dẫn đến sập dây chuyền.

Bản lĩnh của một kiến trúc sư thời gian thực nằm ở khả năng **phân hạng dữ liệu ngay tại cửa ngõ**: cho phép những dữ liệu trôi qua nhanh như tọa độ GPS được phép bỏ qua khi nghẽn, gom nhỏ thành từng nhịp để bảo vệ ổ cứng, và dồn toàn bộ sự chắc chắn cho những tín hiệu mang tính quyết định như lời mời nhận cuốc.