// Verified production facts from the owner's CVs and confirmed GitLab repositories; zero fabricated metrics.

export type SkillItem = {
  name: string;
  context: string;
};

export type SkillGroup = {
  id: string;
  title: string;
  items: SkillItem[];
};

export type ProjectHighlight = {
  label: string;
  detail: string;
};

export type Project = {
  id: string;
  title: string;
  category: string;
  role: string;
  summary: string;
  tags: string[];
  highlights: ProjectHighlight[];
};

export const profile = {
  name: "Võ Trung Thành",
  initials: "thành",
  role: "Golang Backend Engineer",
  intro:
    "Phát triển và vận hành hệ thống backend Go cho các ứng dụng đặt dịch vụ và đặt xe — tập trung vào điều phối, thanh toán, xử lý đồng thời và tích hợp đối tác.",
  email: "thanhvotrung16@gmail.com",
  phone: "036 774 5845",
  github: "",
  linkedin: "https://www.linkedin.com/in/thanh-vo-trung-a30b73266",
  resume: "/cv/VoTrungThanh_Golang_Backend_Engineer.pdf",
  location: "TP. Hồ Chí Minh, Việt Nam",
  about: [
    "Mình là Backend Engineer với hơn 2 năm kinh nghiệm phát triển và vận hành dịch vụ Go cho các sản phẩm đặt dịch vụ gia đình, đặt tài xế và giao vận. Phần lớn công việc của mình gắn với luồng đơn hàng, điều phối thời gian thực, thanh toán và kết nối với hệ thống đối tác.",
    "Trọng tâm của mình là hệ sinh thái Go (Gin, GORM, gRPC, WebSocket, PostgreSQL, MySQL, Redis) — từ phụ trách chính mảng backend xây mới cho Giúp Việc Nhanh đến tham gia chuyển đổi hệ thống cũ từ Java Spring sang Go và tích hợp đối tác vận tải trên BUTL & Bship.",
  ],
  experience: {
    company: "Fclick Solutions",
    role: "Backend Engineer",
    period: "04/2024 — hiện tại",
    responsibilities: [
      "Phụ trách chính mảng backend Go xây mới, kiểm thử tự động và vận hành triển khai cho nền tảng Giúp Việc Nhanh.",
      "Cùng team chuyển đổi hệ thống BUTL & Bship từ Java Spring sang các dịch vụ Go qua gRPC và xây dựng luồng tích hợp đối tác Green SM.",
    ],
  },
  education: {
    school: "FPT Polytechnic College",
    program: "Phát triển phần mềm",
    period: "2021 — 2023",
  },
  languages: "Tiếng Anh: đọc hiểu tài liệu kỹ thuật.",
};

export const skillGroups: SkillGroup[] = [
  {
    id: "core",
    title: "Ngôn ngữ & Framework",
    items: [
      { name: "Go (Golang)", context: "Ngôn ngữ chính để xây dịch vụ backend, API, worker và công cụ vận hành" },
      { name: "Gin & GORM", context: "Phát triển REST API và làm việc với cơ sở dữ liệu quan hệ" },
      { name: "Google Wire & Clean Architecture", context: "Tổ chức cấu trúc code rõ ràng, dễ bảo trì và viết test" },
      { name: "Unit & Integration Testing", context: "Viết test tự động cho xác thực, trạng thái đơn, điều phối, thanh toán và webhook" },
    ],
  },
  {
    id: "architecture",
    title: "Kiến trúc & Giao tiếp",
    items: [
      { name: "Microservices & gRPC", context: "Tách dịch vụ theo nghiệp vụ và quản lý hợp đồng giao tiếp bằng Protobuf" },
      { name: "WebSocket", context: "Cập nhật trạng thái đơn hàng và vị trí theo thời gian thực" },
      { name: "Partner APIs & Transactional Outbox", context: "Thiết kế API đối tác theo cơ chế Idempotency và gửi lại webhook an toàn khi gián đoạn" },
      { name: "LLM Tool-Calling (Go)", context: "Xây trợ lý điều phối nội bộ áp dụng multi-step tool calling, query planning và evals" },
    ],
  },
  {
    id: "data",
    title: "Dữ liệu & Xử lý đồng thời",
    items: [
      { name: "PostgreSQL & MySQL", context: "Đảm bảo toàn vẹn giao dịch và giữ tương thích dữ liệu khi chuyển đổi hệ thống cũ" },
      { name: "Redis", context: "Tìm kiếm theo vị trí, lưu phiên đăng nhập, giới hạn tốc độ và điều phối khóa" },
      { name: "State Machine & Distributed Locking", context: "Quản lý vòng đời ghép đơn và khóa đồng thời để tránh đặt trùng lịch, gửi trùng đơn" },
      { name: "Bảo mật & Distributed Rate Limiting", context: "Đăng nhập OTP/PIN theo thiết bị tin cậy, chặn spam OTP trên nhiều server, JWT và Passkey" },
    ],
  },
  {
    id: "ops",
    title: "Vận hành, CI/CD & Tích hợp",
    items: [
      { name: "Linux & Công cụ vận hành", context: "Làm công cụ nội bộ quản lý dịch vụ, xem log trực tiếp và theo dõi tài nguyên server" },
      { name: "GitLab CI/CD", context: "Tự động hóa quy trình build, kiểm tra tính toàn vẹn bản phát hành và rollback nhanh" },
      { name: "ZaloPay & Green SM", context: "Tích hợp thanh toán, đối soát hoàn tiền và đồng bộ chuyến đi hai chiều" },
      { name: "FCM, Zalo OA, Zalo OTP, S3 & Maps", context: "Gửi thông báo đa kênh, lưu trữ tệp và hỗ trợ định vị" },
    ],
  },
];

export const projects: Project[] = [
  {
    id: "giup-viec-nhanh",
    title: "Giúp Việc Nhanh",
    category: "Dịch vụ gia đình theo yêu cầu",
    role: "Backend Engineer",
    summary:
      "Phụ trách chính mảng backend Go xây mới từ đầu cho nền tảng đặt dịch vụ gia đình, kết nối khách hàng, nhân sự và đối tác.",
    tags: ["Go", "Gin", "PostgreSQL", "Redis", "gRPC", "WebSocket", "GitLab CI"],
    highlights: [
      {
        label: "Hệ thống 6 dịch vụ Go",
        detail:
          "Xây dựng 6 dịch vụ backend (ứng dụng, thanh toán, thời gian thực, nhắn tin, thông báo Firebase/Zalo OA, tải tệp) cùng bộ thư viện dùng chung để thống nhất ghi log, cấu hình và giao tiếp gRPC.",
      },
      {
        label: "Điều phối & Tránh đặt trùng",
        detail:
          "Xây cơ chế tìm và xếp hạng nhân sự theo khoảng cách, lịch rảnh và khối lượng việc; dùng State Machine quản lý vòng đời ghép đơn (tránh chuyển trạng thái sai) kết hợp Distributed Locking ở tầng cache và database để tránh đặt trùng lịch và gửi trùng đơn.",
      },
      {
        label: "Giao tiếp & Thời gian thực",
        detail:
          "Xây dựng hệ thống nhắn tin đa phương tiện (văn bản, thoại, hình ảnh) và luồng gọi điện trong ứng dụng (đổ chuông, nghe máy, từ chối/hủy, tính thời lượng) theo quyền đơn hàng, kết hợp WebSocket cập nhật vị trí và thời gian hoạt động của nhân sự theo thời gian thực.",
      },
      {
        label: "Thanh toán & Đối soát",
        detail:
          "Xây dựng luồng thanh toán và quản lý ví (liên kết ví Token, Gateway và QR nhân sự) trong ACID transactions, kèm xác thực chữ ký callback, nhật ký giao dịch và đối soát hoàn tiền đang chờ để giữ chính xác số dư ví và tránh xử lý trùng giao dịch.",
      },
      {
        label: "Partner API & Webhook",
        detail:
          "Xây API cho đối tác với xác thực API key, bảng giá riêng, kiểm tra voucher và tạo đơn theo cơ chế Idempotency; áp dụng mẫu Transactional Outbox để gửi lại webhook có chữ ký xác thực và lưu nhật ký đối soát khi phía đối tác gặp gián đoạn.",
      },
      {
        label: "Bảo mật & Đăng nhập",
        detail:
          "Thiết kế luồng đăng nhập kết hợp OTP và mã PIN theo thiết bị tin cậy (thiết bị mới xác thực OTP, thiết bị đã xác thực đăng nhập nhanh bằng PIN; sai PIN quá giới hạn sẽ khóa và yêu cầu khôi phục qua OTP), hỗ trợ quản lý và thu hồi thiết bị, Distributed Rate Limiting chặn spam OTP trên nhiều server, đăng nhập Passkey và Zalo Mini App.",
      },
      {
        label: "AI hỗ trợ điều phối nội bộ",
        detail:
          "Phát triển trợ lý AI nội bộ bằng Go áp dụng multi-step tool calling, lập kế hoạch truy vấn dữ liệu (query planning), quản lý cửa sổ hội thoại theo ngân sách token, ràng buộc cấu trúc đầu ra, lọc dữ liệu nhạy cảm và bộ test đánh giá tự động để đội vận hành hỏi gợi ý và chạy thử phương án điều phối.",
      },
      {
        label: "Kiểm thử tự động & CI/CD",
        detail:
          "Viết unit test và integration test cho các luồng xác thực OTP/PIN, chuyển trạng thái đơn, điều phối, thanh toán và gửi webhook, kết hợp GitLab CI kiểm tra tính toàn vẹn bản phát hành và hỗ trợ rollback nhanh.",
      },
      {
        label: "Công cụ vận hành nội bộ",
        detail:
          "Làm công cụ vận hành nội bộ để quản lý dịch vụ, xem log trực tiếp và theo dõi tài nguyên Go runtime (goroutines, bộ nhớ heap).",
      },
    ],
  },
  {
    id: "butl-bship",
    title: "BUTL & Bship",
    category: "Nền tảng đặt tài xế & giao vận",
    role: "Backend Engineer",
    summary:
      "Cùng team chuyển đổi dần hệ sinh thái đặt tài xế lái hộ và giao vận từ Java Spring sang các dịch vụ Go và kết nối đối tác vận tải thời gian thực.",
    tags: ["Go", "Gin", "Protobuf", "gRPC", "MySQL", "Redis", "WebSocket"],
    highlights: [
      {
        label: "API Gateway & Luồng chuyến đi",
        detail:
          "Xây dựng cổng API theo Clean Architecture, chuyển các luồng xử lý cũ từ Java sang Go và xử lý khóa đồng thời cho các thao tác nhận, hủy, hoàn tất chuyến của tài xế.",
      },
      {
        label: "Hợp đồng gRPC cho Go và Java",
        detail:
          "Cùng team quản lý bộ hợp đồng Protobuf tập trung với CI tự sinh thư viện cho Go và Java, giúp dịch vụ cũ và mới giao tiếp ổn định trong giai đoạn chuyển đổi.",
      },
      {
        label: "Các dịch vụ nghiệp vụ cốt lõi",
        detail:
          "Phát triển các dịch vụ nghiệp vụ trên nền MySQL hiện có mà không ảnh hưởng app đang chạy: quản lý ví & điểm thưởng có nhật ký đối soát trước–sau, gửi thông báo đa nhóm người dùng (khách hàng, tài xế, đối tác) theo template động & lịch hẹn, và theo dõi phiên đăng nhập cùng trạng thái chuyến đang chạy trên Redis.",
      },
      {
        label: "Tích hợp đối tác Green SM",
        detail:
          "Viết lại luồng đặt chuyến xe máy và giao hàng kết nối Green SM bằng Go với cơ chế điều hướng request sang Go và chuyển ngược (fallback) về dịch vụ Java cũ khi có lỗi mà vẫn tương thích ngược; đồng bộ trạng thái hai chiều, khóa theo đơn và đọc lại trạng thái mới nhất trước khi cập nhật để tránh ghi đè khi khách hủy đơn cùng lúc tài xế thao tác, giữ đúng trạng thái chuyến và luồng hoàn tiền tài xế.",
      },
      {
        label: "Tra cứu phạt nguội",
        detail:
          "Xây dựng dịch vụ tra cứu phạt nguội cho ứng dụng khách hàng theo Strategy Pattern để tách biệt từng nguồn dữ liệu bên thứ ba và dễ mở rộng nhà cung cấp mới mà không sửa logic lõi.",
      },
      {
        label: "Thư viện nền & Giám sát server",
        detail:
          "Đóng góp vào bộ thư viện dùng chung cho các dịch vụ Go và công cụ theo dõi tình trạng server nội bộ.",
      },
    ],
  },
];
