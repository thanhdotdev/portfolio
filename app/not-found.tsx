import Link from "next/link";
import { Button } from "@/components/ui/button";
export default function NotFound() {
  return <div className="container empty-state not-found"><p className="eyebrow">404</p><h1>Không tìm thấy trang</h1><p>Đường dẫn có thể đã thay đổi. Về trang chủ và thử khám phá tiếp nhé.</p><Button asChild><Link href="/">Về trang chủ ↗</Link></Button></div>;
}
