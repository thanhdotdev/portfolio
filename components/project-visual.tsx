import { ArrowDown, ArrowRight, Database, FileUp, MessageSquare, Radio, Bell, CreditCard, LayoutGrid } from "lucide-react";

const services = [
  { label: "Ứng dụng", icon: LayoutGrid }, { label: "Thanh toán", icon: CreditCard },
  { label: "Thông báo", icon: Bell }, { label: "Nhắn tin", icon: MessageSquare },
  { label: "Tải tệp", icon: FileUp }, { label: "Thời gian thực", icon: Radio },
];

export function ProjectVisual({ variant }: { variant: "services" | "migration" }) {
  return <div className={`project-visual visual-${variant}`} aria-hidden="true">
    {variant === "services" ? <div className="service-map">
      <div className="diagram-caption">GIÚP VIỆC NHANH / GO BACKEND</div>
      <div className="service-grid">{services.map(({ label, icon: Icon }) => <div key={label}><Icon size={18} /><span>{label}</span></div>)}</div>
      <div className="diagram-base"><Database size={13} /> PostgreSQL <span>·</span> Redis <span>·</span> gRPC / WebSocket</div>
    </div> : <div className="migration-map">
      <div className="diagram-caption">BUTL / LEGACY MIGRATION</div>
      <div className="migration-flow"><div className="migration-node"><small>HỆ THỐNG CŨ</small><strong>Java Spring</strong><span>Monolith</span></div><ArrowRight className="migration-arrow" size={25} /><div className="migration-node go-node"><small>DỊCH VỤ ĐỘC LẬP</small><strong>Go</strong><span>Microservices</span></div></div>
      <div className="migration-domains"><span>Thanh toán</span><span>Thông báo</span><span>Người dùng</span><span>Chuyến đi</span></div>
      <div className="diagram-base"><ArrowDown size={12} /><Database size={13} /> MySQL · Giữ tương thích dữ liệu & ứng dụng khách</div>
    </div>}
  </div>;
}
