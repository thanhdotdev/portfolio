"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  CreditCard,
  Database,
  GitBranch,
  Layers,
  Radio,
  Server,
  ShieldCheck,
  Workflow,
} from "lucide-react";
import { projects } from "@/lib/profile";

type PipelineStep = {
  id: string;
  name: string;
  meta: string;
  detail: string;
  icon: typeof Layers;
};

const projectPipelines: Record<string, { header: string; status: string; steps: PipelineStep[] }> = {
  "giup-viec-nhanh": {
    header: "giup-viec-nhanh / runtime-flow",
    status: "6 Go Services",
    steps: [
      {
        id: "matching",
        name: "Đặt lịch & Điều phối nhân sự",
        meta: "Weighted Score · Schedule Conflict",
        detail:
          "Gợi ý và phân công nhân sự theo điều kiện dịch vụ, thời gian rảnh, xung đột lịch, khoảng cách di chuyển, khối lượng công việc và điểm có trọng số.",
        icon: Workflow,
      },
      {
        id: "partner",
        name: "Partner API & Idempotency",
        meta: "API Key · Custom Pricing · Voucher",
        detail:
          "Cho phép đối tác tạo đơn qua API key, áp dụng bảng giá riêng, kiểm tra voucher và đảm bảo tạo đơn idempotent an toàn khi retry.",
        icon: ShieldCheck,
      },
      {
        id: "payment",
        name: "Thanh toán ZaloPay & Ví",
        meta: "Callback · Refund · Wallet Sync",
        detail:
          "Xử lý thanh toán và hoàn tiền ZaloPay, xác thực chữ ký callback, đối soát hoàn tiền và ghi nhận biến động số dư ví.",
        icon: CreditCard,
      },
      {
        id: "outbox",
        name: "Transactional Outbox & Realtime",
        meta: "HMAC-SHA256 · gRPC · WebSocket",
        detail:
          "Gửi outbound webhook bằng transactional outbox có chữ ký HMAC-SHA256, chính sách retry, nhật ký gửi, kèm nhắn tin và thông báo thời gian thực.",
        icon: Radio,
      },
    ],
  },
  butl: {
    header: "butl / migration-flow",
    status: "Spring → Go",
    steps: [
      {
        id: "analysis",
        name: "Phân tích Java Spring Monolith",
        meta: "API Contract · Business Logic",
        detail:
          "Đọc hiểu mã nguồn Java Spring hiện có để ánh xạ chính xác các luồng nghiệp vụ và hợp đồng API trước khi viết lại bằng Go.",
        icon: Layers,
      },
      {
        id: "decompose",
        name: "Tách dịch vụ Go độc lập",
        meta: "Thanh toán · Thông báo · Người dùng · Chuyến đi",
        detail:
          "Đóng góp vào việc tách 4 nhóm nghiệp vụ cốt lõi thành các microservices Go độc lập và xây dựng giao tiếp giữa dịch vụ.",
        icon: GitBranch,
      },
      {
        id: "mysql",
        name: "Tương thích dữ liệu MySQL",
        meta: "Shared Schema · Zero Client Breakage",
        detail:
          "Duy trì tương thích với cơ sở dữ liệu MySQL hiện tại và các ứng dụng khách đang hoạt động trong suốt quá trình chuyển đổi.",
        icon: Database,
      },
      {
        id: "ops",
        name: "Kiểm thử & Vận hành Production",
        meta: "Integration · Linux Deployment",
        detail:
          "Hỗ trợ kiểm thử tích hợp, triển khai dịch vụ trên Linux và xử lý sự cố production phát sinh trong quá trình chuyển đổi.",
        icon: Server,
      },
    ],
  },
};

export function ProjectShowcase() {
  const [activeSlug, setActiveSlug] = useState(projects[0].slug);
  const [selectedStepId, setSelectedStepId] = useState(projectPipelines[projects[0].slug].steps[0].id);

  const project = projects.find((item) => item.slug === activeSlug) ?? projects[0];
  const pipeline = projectPipelines[project.slug];
  const activeStep = pipeline.steps.find((step) => step.id === selectedStepId) ?? pipeline.steps[0];

  const handleProjectChange = (slug: string) => {
    setActiveSlug(slug);
    setSelectedStepId(projectPipelines[slug].steps[0].id);
  };

  return (
    <div className="showcase-shell">
      <div className="showcase-switcher" role="tablist" aria-label="Chọn dự án tiêu biểu">
        {projects.map((item) => {
          const isActive = item.slug === project.slug;
          return (
            <button
              key={item.slug}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-active={isActive}
              className="showcase-tab"
              onClick={() => handleProjectChange(item.slug)}
            >
              <span>{item.title}</span>
              <span className="showcase-tab-badge">{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="showcase-stage">
        <div>
          <h3 className="showcase-title">{project.title}</h3>
          <p className="showcase-role">{project.role}</p>
          <p className="showcase-desc">{project.description}</p>

          <ul className="showcase-highlights">
            {project.contributions.slice(0, 3).map((item) => (
              <li key={item}>
                <Check size={16} aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <ul className="showcase-tags" aria-label={`Công nghệ dùng trong ${project.title}`}>
            {project.tags.map((tag) => (
              <li key={tag}>{tag}</li>
            ))}
          </ul>

          <div className="showcase-actions">
            <Link href={`/projects/${project.slug}`} className="spatial-btn-primary">
              Đọc case study chi tiết <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="pipeline-panel" aria-label={`Luồng kiến trúc ${project.title}`}>
          <div className="pipeline-top">
            <span>{pipeline.header}</span>
            <span className="pipeline-status">
              <span className="spatial-live-dot" aria-hidden="true" />
              {pipeline.status}
            </span>
          </div>

          <div className="pipeline-steps">
            {pipeline.steps.map((step) => {
              const Icon = step.icon;
              const isSelected = step.id === activeStep.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  className="pipeline-step"
                  data-selected={isSelected}
                  onClick={() => setSelectedStepId(step.id)}
                >
                  <span className="pipeline-step-icon" aria-hidden="true">
                    <Icon size={17} />
                  </span>
                  <span>
                    <span className="block pipeline-step-name">{step.name}</span>
                    <span className="block pipeline-step-meta">{step.meta}</span>
                  </span>
                  <ChevronRight
                    size={16}
                    aria-hidden="true"
                    className={isSelected ? "text-foreground" : "text-muted-foreground"}
                  />
                </button>
              );
            })}
          </div>

          <div className="pipeline-detail" aria-live="polite">
            <strong>{activeStep.name}</strong>
            {activeStep.detail}
          </div>
        </div>
      </div>
    </div>
  );
}
