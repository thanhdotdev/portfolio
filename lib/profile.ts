// Verified production facts from the owner's CVs and confirmed GitLab repositories; zero fabricated metrics.

export type SkillGroup = {
  id: string;
  title: string;
  items: string[];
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
  period: string;
  summary: string;
  tags: string[];
  highlights: ProjectHighlight[];
};

export const profile = {
  name: "Võ Trung Thành",
  initials: "thành",
  role: "Golang Backend Engineer",
  intro:
    "Backend Engineer với gần 3 năm kinh nghiệm làm hệ thống Go cho các ứng dụng gọi xe và đặt dịch vụ gia đình.",
  email: "thanhvotrung16@gmail.com",
  phone: "036 774 5845",
  github: "",
  linkedin: "https://www.linkedin.com/in/thanh-vo-trung-a30b73266",
  resume: "/cv/VoTrungThanh_Golang_Backend_Engineer.pdf",
  location: "TP. Hồ Chí Minh, Việt Nam",
  about: [
    "Mình ưu tiên thiết kế hệ thống rõ ràng, dữ liệu nhất quán khi xử lý đồng thời và giữ tương thích ngược an toàn mỗi khi chuyển đổi dịch vụ đang chạy thực tế.",
    "Ngoài code tính năng, mình thường chủ động viết kiểm thử tự động cho các luồng quan trọng (xác thực, đơn hàng, thanh toán) và làm công cụ vận hành nội bộ để việc phát hành, theo dõi log và rollback luôn nhẹ nhàng.",
  ],
  experience: {
    company: "Fclick Solutions",
    role: "Backend Engineer",
    period: "04/2024 — hiện tại",
    responsibilities: [
      "Phụ trách chính mảng backend Go cho Giúp Việc Nhanh — từ thiết kế, viết test đến triển khai và vận hành.",
      "Cùng team chuyển đổi dần hệ thống BUTL & Bship từ Java sang Go qua gRPC và viết lại tích hợp đối tác Green SM.",
    ],
  },
  education: {
    school: "FPT Polytechnic College",
    program: "Phát triển phần mềm",
    period: "2021 — 2023",
  },
  languages: "Tiếng Anh: đọc hiểu & viết tài liệu kỹ thuật.",
};

export const skillGroups: SkillGroup[] = [
  {
    id: "languages",
    title: "Ngôn ngữ & Framework",
    items: ["Go", "Gin", "GORM", "Google Wire"],
  },
  {
    id: "architecture",
    title: "Kiến trúc & API",
    items: ["Microservices", "Clean Architecture", "RESTful API", "gRPC", "Protobuf", "WebSocket"],
  },
  {
    id: "data",
    title: "Dữ liệu & Lưu trữ",
    items: ["PostgreSQL", "MySQL", "Redis (Geospatial, Pub/Sub, Leases, Sessions)", "Amazon S3"],
  },
  {
    id: "reliability",
    title: "Độ tin cậy & Xử lý đồng thời",
    items: ["State Machine", "Distributed Locking", "Idempotency", "Transactional Outbox", "ACID Transactions", "Rate Limiting"],
  },
  {
    id: "integrations",
    title: "Tích hợp",
    items: ["ZaloPay", "Green SM", "FCM", "Zalo OA / Mini App", "Passkey", "LLM Tool-Calling (Go)"],
  },
  {
    id: "tooling",
    title: "Kiểm thử & Công cụ",
    items: ["GitLab CI/CD", "Unit & Integration Testing", "Linux"],
  },
];

export const projects: Project[] = [
  {
    id: "giup-viec-nhanh",
    title: "Giúp Việc Nhanh",
    category: "Dịch vụ gia đình & văn phòng",
    role: "Primary Backend Engineer",
    period: "10/2025 — hiện tại",
    summary:
      "Nền tảng đặt dịch vụ vệ sinh gia đình và văn phòng, gồm app khách hàng, app nhân sự và cổng đối tác.",
    tags: ["Go", "Gin", "PostgreSQL", "Redis", "gRPC", "WebSocket", "GitLab CI"],
    highlights: [
      {
        label: "Kiến trúc 6 service Go",
        detail:
          "Phụ trách thiết kế và vận hành 6 microservices Go. Chốt contract REST/gRPC với team Mobile, Frontend và chuẩn hóa logging, config, graceful shutdown qua các package dùng chung.",
      },
      {
        label: "Điều phối nhân sự theo vị trí",
        detail:
          "Làm logic ghép nhân sự theo khoảng cách, lịch rảnh và lượng việc hiện tại; dùng state machine kết hợp khóa trên Redis/PostgreSQL để tránh đặt trùng lịch và gửi trùng đơn.",
      },
      {
        label: "WebSocket thời gian thực",
        detail:
          "Xây WebSocket hub chạy trên Redis Pub/Sub để cập nhật vị trí và trạng thái online của nhân sự, đồng thời ngắt ngay các kết nối cũ khi phiên đăng nhập bị thu hồi.",
      },
      {
        label: "Thanh toán ZaloPay & ví",
        detail:
          "Làm luồng thanh toán qua ZaloPay và ví nội bộ trong ACID transaction, có kiểm tra chữ ký callback, lưu lịch sử giao dịch và tự động đối soát hoàn tiền để giữ đúng số dư, tránh trừ tiền hai lần.",
      },
      {
        label: "Partner API & Webhook",
        detail:
          "Xây API cho đối tác B2B có API key riêng, bảng giá riêng và hỗ trợ idempotency; dùng transactional outbox kèm cơ chế retry webhook có chữ ký để không bị trùng đơn hay mất callback khi phía đối tác lỗi.",
      },
      {
        label: "Bảo mật & đăng nhập",
        detail:
          "Thiết kế luồng OTP/PIN theo thiết bị tin cậy, thu hồi thiết bị ngay khi cần và giới hạn tần suất (distributed rate limiting) trên các kênh đăng nhập mobile, Passkey và Zalo Mini App.",
      },
      {
        label: "Trợ lý AI nội bộ",
        detail:
          "Làm công cụ AI bằng Go giúp admin tra cứu dữ liệu, xem báo cáo và gợi ý gán đơn qua multi-step LLM tool-calling; có kiểm soát token, che thông tin nhạy cảm (PII) và test mô phỏng tự động.",
      },
      {
        label: "Test, CI/CD & theo dõi runtime",
        detail:
          "Viết unit/integration test cho các luồng chính, dựng bước kiểm tra và rollback trên GitLab CI, và làm trang nội bộ xem log trực tiếp cùng thông số goroutines, bộ nhớ heap.",
      },
    ],
  },
  {
    id: "butl-bship",
    title: "BUTL & Bship",
    category: "Đặt tài xế, gọi xe & giao vận",
    role: "Backend Engineer",
    period: "04/2024 — 09/2025",
    summary:
      "Nền tảng đặt tài xế lái hộ, gọi xe và giao hàng phục vụ hàng trăm nghìn người dùng và hàng nghìn tài xế.",
    tags: ["Go", "gRPC", "Protobuf", "MySQL", "Redis"],
    highlights: [
      {
        label: "Tách API chuyến đi sang Go",
        detail:
          "Chuyển dần các API chuyến đi chính từ hệ thống Java cũ sang Go API gateway, thêm khóa đồng thời để tránh xung đột khi tài xế nhận, hủy hoặc cập nhật chuyến.",
      },
      {
        label: "Tích hợp Green SM",
        detail:
          "Viết lại luồng gọi xe và giao hàng Green SM bằng Go, có cơ chế fallback tự động về service Java cũ khi gặp lỗi để giữ đúng trạng thái chuyến hai chiều và hoàn tiền.",
      },
      {
        label: "Protobuf dùng chung cho Go & Java",
        detail:
          "Cùng team quản lý bộ file Protobuf tập trung và tự động sinh code qua CI cho cả Go lẫn Java, tránh lệch interface khi service cũ và mới chạy song song.",
      },
      {
        label: "Service gRPC tương thích ngược",
        detail:
          "Làm các service gRPC bằng Go chạy chung database MySQL và Redis cho phần ví (có log đối soát) và theo dõi chuyến đang chạy, đảm bảo app đang dùng không bị ảnh hưởng trong lúc chuyển đổi.",
      },
    ],
  },
];
