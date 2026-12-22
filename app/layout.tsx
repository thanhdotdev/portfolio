import type { Metadata } from "next";
import { MotionEnhancer } from "@/components/motion-enhancer";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";
import "./spatial.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://thanhvotrung.vercel.app"),
  title: { default: "Võ Trung Thành — Golang Backend Engineer", template: "%s | Võ Trung Thành" },
  description: "Portfolio của Võ Trung Thành, Golang Backend Engineer tại TP. Hồ Chí Minh. Dự án Go, hệ thống thanh toán, microservices và ghi chép công nghệ.",
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: "Võ Trung Thành",
    title: "Võ Trung Thành — Golang Backend Engineer",
    description: "Backend Engineer chuyên hệ thống Go, microservices, thanh toán & xử lý đồng thời.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Võ Trung Thành — Golang Backend Engineer",
    description: "Backend Engineer chuyên hệ thống Go, microservices, thanh toán & xử lý đồng thời.",
  },
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body id="top">
        <ThemeProvider>
          <MotionEnhancer />
          <a href="#main-content" className="skip-link">Chuyển đến nội dung</a>
          <SiteHeader />
          <main id="main-content">{children}</main>
          <SiteFooter />
        </ThemeProvider>
      </body>
    </html>
  );
}
