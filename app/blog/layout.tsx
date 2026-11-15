import type { ReactNode } from "react";
import "./blog.css";

export default function BlogLayout({ children }: { children: ReactNode }) {
  return <div className="container portfolio-frame">{children}</div>;
}
