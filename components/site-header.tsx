"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { ArrowUpRight, Menu, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger, SheetDescription, SheetClose } from "@/components/ui/sheet";

const links = [{ href: "/", label: "Trang chủ" }, { href: "/#projects", label: "Dự án" }, { href: "/#about", label: "Về mình" }, { href: "/blog", label: "Blog", dot: true }];
const subscribe = () => () => {};

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const dark = mounted && resolvedTheme === "dark";
  return <header className="site-header"><div className="container header-inner">
    <Link href="/" className="wordmark" aria-label="Trang chủ portfolio">thành<span className="accent">.</span><span className="wordmark-sub">/ portfolio</span></Link>
    <nav className="desktop-nav" aria-label="Điều hướng chính">{links.map((link) => <Link key={link.href} href={link.href} className={pathname === link.href || (link.href === "/blog" && pathname.startsWith("/blog/")) ? "active" : ""}>{link.label}{link.dot && <span className="nav-dot" />}</Link>)}</nav>
    <div className="header-actions"><Button variant="ghost" size="icon" onClick={() => setTheme(dark ? "light" : "dark")} aria-label={dark ? "Bật giao diện sáng" : "Bật giao diện tối"}>{dark ? <Sun /> : <Moon />}</Button><Button variant="outline" className="desktop-contact" asChild><Link href="/#contact">Kết nối <ArrowUpRight size={14} /></Link></Button>
    <Sheet open={open} onOpenChange={setOpen}><SheetTrigger asChild><Button variant="ghost" size="icon" className="mobile-menu" aria-label="Mở menu"><Menu /></Button></SheetTrigger><SheetContent><SheetTitle className="mt-8 px-6">Khám phá không gian</SheetTitle><SheetDescription className="px-6">Dự án, kinh nghiệm và bài viết công nghệ.</SheetDescription><nav aria-label="Điều hướng di động" className="mobile-nav">{[...links, { href: "/#contact", label: "Kết nối" }].map((link) => <SheetClose key={link.href} asChild><Link href={link.href}>{link.label}<ArrowUpRight size={16} /></Link></SheetClose>)}</nav></SheetContent></Sheet>
    </div>
  </div></header>;
}
