import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export default function NotFound() {
  return (
    <div className="spatial-wrap spatial-not-found">
      <h1>404</h1>
      <p>Đường dẫn bạn đang tìm không tồn tại hoặc đã thay đổi. Quay về trang chủ để tiếp tục.</p>
      <Link href="/" className="spatial-btn-primary">
        Về trang chủ <ArrowUpRight size={16} aria-hidden="true" />
      </Link>
    </div>
  );
}
