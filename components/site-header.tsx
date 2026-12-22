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
  { href: "/#projects", label: "Kinh nghiệm" },
  { href: "/#skills", label: "Kỹ năng" },
  { href: "/blog", label: "Blog" },
] as const;

const subscribe = () => () => {};

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { theme, resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const currentTheme: "dark" | "light" | "paper" = !mounted
    ? "dark"
    : theme === "paper"
      ? "paper"
      : resolvedTheme === "dark"
        ? "dark"
        : "light";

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
      : scrollSection === "projects" || scrollSection === "craft"
        ? "/#projects"
        : scrollSection === "skills" || scrollSection === "contact"
          ? "/#skills"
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
    const nextTheme =
      currentTheme === "dark" ? "light" : currentTheme === "light" ? "paper" : "dark";
    runCircularViewTransition(() => setTheme(nextTheme), event);
  };

  const themeLabel =
    currentTheme === "dark"
      ? "Giao diện tối — bấm để chuyển sang sáng"
      : currentTheme === "light"
        ? "Giao diện sáng — bấm để chuyển sang Night Shift"
        : "Chế độ Night Shift — bấm để chuyển sang tối";

  const handleNavClick = (href: string, event: ReactMouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const behavior: ScrollBehavior = reduceMotion ? "auto" : "smooth";

    if (href === "/" && pathname === "/") {
      event.preventDefault();
      if (window.location.hash) {
        window.history.replaceState(null, "", "/");
      }
      window.scrollTo({ top: 0, behavior });
      setHoveredHref(null);
      return;
    }

    if (href.startsWith("/#") && pathname === "/") {
      const id = href.slice(2);
      const target = document.getElementById(id);
      if (target) {
        event.preventDefault();
        if (window.location.hash !== `#${id}`) {
          window.history.replaceState(null, "", `/#${id}`);
        }
        target.scrollIntoView({ behavior, block: "start" });
        setHoveredHref(null);
      }
      return;
    }

    if (href === "/blog" && pathname === "/blog" && !window.location.search) {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior });
      setHoveredHref(null);
    }
  };

  return (
    <header className="floating-nav-shell">
      <div className="floating-pill">
        <Link
          href="/"
          className="pill-brand"
          aria-label="Trang chủ Võ Trung Thành"
          onClick={(e) => handleNavClick("/", e)}
        >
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
                onClick={(e) => handleNavClick(link.href, e)}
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
            aria-label={themeLabel}
            title={themeLabel}
          >
            {currentTheme === "dark" ? (
              <Moon size={16} aria-hidden="true" />
            ) : currentTheme === "light" ? (
              <Sun size={17} aria-hidden="true" />
            ) : (
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="4" />
                <path
                  d="M12.4 8.5a3.5 3.5 0 1 0 3.1 5.1 2.7 2.7 0 0 1-3.1-5.1Z"
                  fill="currentColor"
                  stroke="none"
                />
                <path d="M12 2v2" />
                <path d="M12 20v2" />
                <path d="m4.93 4.93 1.41 1.41" />
                <path d="m17.66 17.66 1.41 1.41" />
                <path d="M2 12h2" />
                <path d="M20 12h2" />
                <path d="m6.34 17.66-1.41 1.41" />
                <path d="m19.07 4.93-1.41 1.41" />
              </svg>
            )}
          </button>

          <Link
            href="/#contact"
            className="pill-cta"
            onClick={(e) => handleNavClick("/#contact", e)}
          >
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
                    <Link href={link.href} onClick={(e) => handleNavClick(link.href, e)}>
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
