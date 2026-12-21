"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { useTheme } from "next-themes";
import { ArrowUpRight, Menu, Moon, Sun } from "lucide-react";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { runCircularViewTransition } from "@/lib/view-transition";

const navLinks = [
  { href: "/", label: "Trang chủ" },
  { href: "/#projects", label: "Dự án" },
  { href: "/#craft", label: "Kinh nghiệm" },
  { href: "/blog", label: "Blog" },
] as const;

const subscribe = () => () => {};

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const dark = mounted && resolvedTheme === "dark";

  const [scrollSection, setScrollSection] = useState<string>("top");
  const [hoveredHref, setHoveredHref] = useState<string | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useEffect(() => {
    if (pathname !== "/") return;

    const sectionIds = ["projects", "craft", "skills", "writing", "contact"];
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    const onScroll = () => {
      if (window.scrollY < 240) {
        setScrollSection("top");
        return;
      }
      let current = "top";
      for (const el of elements) {
        if (el.getBoundingClientRect().top <= window.innerHeight * 0.42) {
          current = el.id;
        }
      }
      setScrollSection(current);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  const activeHref =
    hoveredHref ??
    (pathname === "/blog" || pathname.startsWith("/blog/")
      ? "/blog"
      : scrollSection === "projects"
        ? "/#projects"
        : scrollSection === "craft" || scrollSection === "skills" || scrollSection === "contact"
          ? "/#craft"
          : scrollSection === "writing"
            ? "/blog"
            : "/");

  useEffect(() => {
    const navEl = navRef.current;
    const targetEl = linkRefs.current[activeHref];
    if (!navEl || !targetEl) return;

    const updateIndicator = () => {
      const navRect = navEl.getBoundingClientRect();
      const targetRect = targetEl.getBoundingClientRect();
      if (targetRect.width <= 0) return;
      setIndicator({
        left: targetRect.left - navRect.left,
        width: targetRect.width,
        ready: true,
      });
    };

    updateIndicator();
    window.addEventListener("resize", updateIndicator);
    return () => window.removeEventListener("resize", updateIndicator);
  }, [activeHref, pathname]);

  const handleToggleTheme = (event: ReactMouseEvent<HTMLButtonElement>) => {
    runCircularViewTransition(() => setTheme(dark ? "light" : "dark"), event);
  };

  return (
    <header className="floating-nav-shell">
      <div className="floating-pill">
        <Link href="/" className="pill-brand" aria-label="Trang chủ Võ Trung Thành">
          {/*<span className="pill-dot" aria-hidden="true" />*/}
          <span>thành.</span>
        </Link>

        <nav
          ref={navRef}
          className="pill-links"
          aria-label="Điều hướng chính"
          onMouseLeave={() => setHoveredHref(null)}
        >
          {indicator.ready && (
            <span
              className="pill-sliding-bg"
              aria-hidden="true"
              style={{
                width: `${indicator.width}px`,
                transform: `translate3d(${indicator.left}px, 0, 0)`,
              }}
            />
          )}

          {navLinks.map((link) => {
            const isActive = activeHref === link.href;

            return (
              <Link
                key={link.href}
                href={link.href}
                ref={(el) => {
                  linkRefs.current[link.href] = el;
                }}
                onMouseEnter={() => setHoveredHref(link.href)}
                onFocus={() => setHoveredHref(link.href)}
                onBlur={() => setHoveredHref(null)}
                className={isActive ? "active" : undefined}
              >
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
            onClick={handleToggleTheme}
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
