"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { ArrowUpRight, Menu, Moon, Sun } from "lucide-react";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const navLinks = [
  { href: "/", label: "Trang chủ" },
  { href: "/#projects", label: "Dự án" },
  { href: "/#craft", label: "Kinh nghiệm" },
  { href: "/blog", label: "Blog" },
];

const subscribe = () => () => {};

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const dark = mounted && resolvedTheme === "dark";

  return (
    <header className="floating-nav-shell">
      <div className="floating-pill">
        <Link href="/" className="pill-brand" aria-label="Trang chủ Võ Trung Thành">
          <span className="pill-dot" aria-hidden="true" />
          <span>thành.</span>
        </Link>

        <nav className="pill-links" aria-label="Điều hướng chính">
          {navLinks.map((link) => {
            const isActive =
              link.href === "/"
                ? pathname === "/"
                : link.href === "/blog"
                  ? pathname === "/blog" || pathname.startsWith("/blog/")
                  : false;

            return (
              <Link key={link.href} href={link.href} className={isActive ? "active" : undefined}>
                {link.label}
              </Link>
            );
          })}
        </nav>

        <span className="pill-divider" aria-hidden="true" />

        <div className="flex items-center gap-1">
          <button
            type="button"
            className="pill-icon-btn"
            onClick={() => setTheme(dark ? "light" : "dark")}
            aria-label={dark ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
          >
            {dark ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
          </button>

          <Link href="/#contact" className="pill-cta">
            Liên hệ <ArrowUpRight size={14} aria-hidden="true" />
          </Link>

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                className="pill-icon-btn pill-mobile-btn"
                aria-label="Mở menu điều hướng"
              >
                <Menu size={18} aria-hidden="true" />
              </button>
            </SheetTrigger>
            <SheetContent className="mobile-sheet">
              <SheetTitle className="mt-8 px-6 text-lg font-semibold">Võ Trung Thành</SheetTitle>
              <SheetDescription className="px-6">
                Golang Backend Engineer · Dự án, kinh nghiệm và blog công nghệ.
              </SheetDescription>
              <nav aria-label="Điều hướng di động" className="mobile-sheet-nav">
                {[...navLinks, { href: "/#contact", label: "Liên hệ" }].map((link) => (
                  <SheetClose key={link.href} asChild>
                    <Link href={link.href}>
                      {link.label}
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </Link>
                  </SheetClose>
                ))}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
