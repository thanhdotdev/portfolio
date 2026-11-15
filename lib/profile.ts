// Professional facts transcribed from the owner's supplied CV; no inferred metrics.
export const profile = {
  name: "Võ Trung Thành",
  initials: "thành",
  role: "Golang Backend Engineer",
  intro: "Mình xây backend Go cho những luồng nghiệp vụ phức tạp: từ đặt dịch vụ, điều phối nhân sự đến thanh toán và giao tiếp thời gian thực.",
  email: "thanhvotrung16@gmail.com",
  github: "",
  linkedin: "https://www.linkedin.com/in/thanh-vo-trung-a30b73266",
  resume: "/cv/VoTrungThanh_Golang_Backend_Engineer.pdf",
  location: "TP. Hồ Chí Minh, Việt Nam",
  about: [
    "Mình là Backend Software Engineer với hơn 2 năm kinh nghiệm, tập trung vào Go và các hệ thống có luồng nghiệp vụ phức tạp. Mình làm việc với REST, gRPC, PostgreSQL và Redis để xây các dịch vụ từ quản lý đơn hàng, thanh toán đến thông báo và giao tiếp thời gian thực.",
    "Từ nền tảng PHP/Laravel, mình chuyển sang phát triển Go, đồng thời tham gia chuyển đổi ứng dụng Java Spring sang các dịch vụ Go. Công việc của mình trải dài từ đọc hiểu nghiệp vụ và thiết kế API đến triển khai, vận hành và xử lý sự cố trên Linux.",
  ],
  experience: {
    company: "Fclick Solutions",
    role: "Backend Software Engineer",
    period: "04/2024 — hiện tại",
    responsibilities: [
      "Thiết kế, phát triển và duy trì các dịch vụ Go cho nền tảng dịch vụ gia đình theo yêu cầu.",
      "Xây REST/gRPC API và các luồng quản lý đơn hàng, thanh toán, thông báo, giao tiếp thời gian thực.",
      "Tham gia phát triển backend và chuyển đổi hệ thống cũ cho nền tảng đặt tài xế cùng các dự án khách hàng.",
      "Triển khai, vận hành dịch vụ trên Linux; xử lý lỗi ứng dụng, cơ sở dữ liệu và tích hợp.",
      "Trước đó phát triển CMS và hệ thống quản trị nội bộ bằng PHP/Laravel.",
    ],
  },
  education: { school: "FPT Polytechnic", program: "Phát triển phần mềm", period: "2021 — 2023" },
  languages: "Tiếng Anh: đọc hiểu tài liệu kỹ thuật.",
};

export const skillGroups = [
  { title: "Ngôn ngữ & framework", skills: ["Go", "PHP", "Gin", "GORM", "Laravel", "Google Wire"] },
  { title: "API & kiến trúc", skills: ["RESTful API", "gRPC", "WebSocket", "JWT", "Microservices", "Layered Architecture"] },
  { title: "Dữ liệu & vận hành", skills: ["PostgreSQL", "MySQL", "Redis", "Linux", "Git"] },
  { title: "Tích hợp", skills: ["ZaloPay", "FCM", "Zalo OTP", "SMS Gateway", "Maps & Geolocation API"] },
];

export const projects = [
  {
    slug: "giup-viec-nhanh",
    title: "Giúp Việc Nhanh",
    category: "DỊCH VỤ GIA ĐÌNH THEO YÊU CẦU",
    label: "GO BACKEND · 6 DỊCH VỤ",
    description: "Backend cho nền tảng đặt dịch vụ gia đình: đặt lịch, gợi ý nhân sự, điều phối, thanh toán và kết nối đối tác.",
    tags: ["Go", "Gin", "PostgreSQL", "Redis", "gRPC", "WebSocket"],
    visual: "services" as const,
    role: "Thiết kế và phát triển 6 dịch vụ backend Go",
    problem: "Xử lý trọn vẹn vòng đời đơn dịch vụ, từ đặt lịch và ghép nhân sự đến hủy đơn, thanh toán, hoàn tiền, cập nhật ví và gửi thông báo. Hệ thống còn cần hỗ trợ đối tác tạo đơn và đồng bộ trạng thái thanh toán.",
    approach: "Thiết kế cơ chế gợi ý và điều phối nhân sự theo điều kiện dịch vụ, thời gian rảnh, xung đột lịch, khoảng cách di chuyển, khối lượng công việc và điểm có trọng số. Xây Partner API với API key, giá riêng cho đối tác, kiểm tra voucher và tạo đơn idempotent.",
    delivery: "Triển khai outbound webhook bằng transactional outbox, chữ ký HMAC-SHA256, chính sách retry và nhật ký gửi. Tích hợp thanh toán/hoàn tiền ZaloPay, xử lý callback, xác thực chữ ký, đối soát hoàn tiền và ghi nhận giao dịch.",
    contributions: [
      "Phát triển 6 dịch vụ: nghiệp vụ ứng dụng, thanh toán, thông báo, nhắn tin, tải tệp và giao tiếp thời gian thực.",
      "Triển khai luồng đặt lịch, ghép và phân công nhân sự, chuyển trạng thái, hủy đơn, thanh toán, hoàn tiền và cập nhật ví.",
      "Xây cơ chế điều phối và gợi ý nhân sự theo nhiều tiêu chí cùng điểm có trọng số.",
      "Xây Partner API, webhook có retry và tích hợp ZaloPay.",
    ],
    note: "Sơ đồ minh họa các nhóm chức năng được mô tả trong CV; không phải ảnh chụp sản phẩm hay sơ đồ triển khai nội bộ.",
  },
  {
    slug: "butl",
    title: "BUTL",
    category: "NỀN TẢNG ĐẶT TÀI XẾ",
    label: "JAVA SPRING → GO",
    description: "Tham gia chuyển đổi monolith Java Spring sang microservices Go, duy trì tương thích với dữ liệu MySQL và ứng dụng khách hiện có.",
    tags: ["Go", "Microservices", "MySQL", "Legacy Migration"],
    visual: "migration" as const,
    role: "Tham gia phát triển backend và chuyển đổi hệ thống",
    problem: "Chuyển đổi hệ thống Java Spring sang các dịch vụ Go trong khi vẫn giữ logic nghiệp vụ, cơ sở dữ liệu MySQL và tích hợp của các ứng dụng khách hiện có.",
    approach: "Phân tích API và nghiệp vụ trong mã Java hiện tại để triển khai lại bằng Go. Tham gia tách các chức năng thanh toán, thông báo, người dùng và chuyến đi thành các dịch vụ độc lập, cùng cơ chế giao tiếp giữa dịch vụ.",
    delivery: "Hỗ trợ kiểm thử tích hợp, triển khai và xử lý sự cố production trong quá trình chuyển đổi. Vai trò tập trung vào đóng góp backend và đảm bảo tính tương thích của các phần được triển khai lại.",
    contributions: [
      "Tham gia chuyển monolith Java Spring sang microservices Go.",
      "Đọc hiểu API và logic Java, triển khai lại trong Go với dữ liệu MySQL hiện có.",
      "Đóng góp vào việc tách các dịch vụ thanh toán, thông báo, người dùng và chuyến đi.",
      "Hỗ trợ kiểm thử tích hợp, triển khai và xử lý sự cố production.",
    ],
    note: "Sơ đồ khái quát hướng chuyển đổi được mô tả trong CV; không thể hiện chi tiết hạ tầng nội bộ hay khẳng định quyền sở hữu toàn bộ hệ thống.",
  },
];
