import type { Metadata } from "next";
import { ThemeProvider } from "@/components/theme-provider";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import "./globals.css";
import "./portfolio.css";
import "./scroll-ruler.css";

export const metadata: Metadata = {
  title: { default: "Võ Trung Thành — Golang Backend Engineer", template: "%s | Võ Trung Thành" },
  description: "Portfolio của Võ Trung Thành, Golang Backend Engineer tại TP. Hồ Chí Minh. Dự án Go, hệ thống thanh toán, microservices và ghi chép công nghệ.",
  robots: { index: false, follow: false }, // Keep the local preview out of search indexes until deployment.
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="vi" data-scroll-behavior="smooth" suppressHydrationWarning><body id="top"><ThemeProvider><a href="#main-content" className="skip-link">Chuyển đến nội dung</a><SiteHeader /><main id="main-content">{children}</main><SiteFooter /></ThemeProvider></body></html>;
}
