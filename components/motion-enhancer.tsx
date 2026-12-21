"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowUp } from "lucide-react";

const REVEAL_SELECTOR = ".spatial-section, .spatial-outro, .blog-hero";

export function MotionEnhancer() {
  const pathname = usePathname();
  const barRef = useRef<HTMLDivElement | null>(null);
  const [showTop, setShowTop] = useState(false);

  // 2px top monochrome scroll progress bar + floating back-to-top visibility
  useEffect(() => {
    const updateScroll = () => {
      const y = window.scrollY;
      const bar = barRef.current;
      if (bar) {
        const maxScroll = Math.max(
          1,
          document.documentElement.scrollHeight - window.innerHeight
        );
        const ratio = Math.min(1, Math.max(0, y / maxScroll));
        bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }
      setShowTop(y > 420);
    };

    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });
    window.addEventListener("resize", updateScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateScroll);
      window.removeEventListener("resize", updateScroll);
    };
  }, [pathname]);

  // Blur-to-sharp scroll reveal
  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const elements = Array.from(document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR));

    if (reduceMotion) {
      for (const el of elements) el.dataset.reveal = "visible";
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            (entry.target as HTMLElement).dataset.reveal = "visible";
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.04 }
    );

    for (const el of elements) {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.92) {
        el.dataset.reveal = "visible";
      } else {
        el.dataset.reveal = "hidden";
        observer.observe(el);
      }
    }

    return () => observer.disconnect();
  }, [pathname]);

  const scrollToTop = () => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  };

  return (
    <>
      <div className="scroll-progress-track" aria-hidden="true">
        <div ref={barRef} className="scroll-progress-bar" />
      </div>

      <button
        type="button"
        className="back-to-top-btn"
        data-visible={showTop ? "true" : "false"}
        tabIndex={showTop ? 0 : -1}
        aria-hidden={!showTop}
        aria-label="Lên đầu trang"
        title="Lên đầu trang"
        onClick={scrollToTop}
      >
        <ArrowUp size={17} aria-hidden="true" />
      </button>
    </>
  );
}
