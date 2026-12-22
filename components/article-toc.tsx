"use client";

import { useEffect, useRef, useState } from "react";
import type { TocItem } from "@/lib/headings";

export function ArticleToc({ items }: { items: TocItem[] }) {
  const [activeId, setActiveId] = useState<string>(items[0]?.id ?? "");
  const navRef = useRef<HTMLElement | null>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});

  useEffect(() => {
    if (items.length === 0) return;

    const getElements = () =>
      items
        .map((item) => document.getElementById(item.id))
        .filter((el): el is HTMLElement => Boolean(el));

    const onScroll = () => {
      const elements = getElements();
      if (elements.length === 0) return;

      const articleEl = document.querySelector(".article-spatial");
      const reachedArticleEnd = articleEl
        ? articleEl.getBoundingClientRect().bottom <= window.innerHeight * 0.72
        : window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;

      if (reachedArticleEnd) {
        setActiveId(elements[elements.length - 1].id);
        return;
      }

      const threshold = 132;
      let current = elements[0].id;
      for (const el of elements) {
        if (el.getBoundingClientRect().top <= threshold) {
          current = el.id;
        } else {
          break;
        }
      }
      setActiveId(current);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [items]);

  // Keep the active TOC item smoothly inside the scrollable TOC viewport
  useEffect(() => {
    const nav = navRef.current;
    const link = linkRefs.current[activeId];
    if (!nav || !link) return;

    const navRect = nav.getBoundingClientRect();
    const linkRect = link.getBoundingClientRect();
    const pad = 36;

    if (linkRect.top < navRect.top + pad || linkRect.bottom > navRect.bottom - pad) {
      const targetTop =
        link.offsetTop - nav.clientHeight * 0.42 + link.clientHeight * 0.5;
      nav.scrollTo({
        top: Math.max(0, targetTop),
        behavior: "smooth",
      });
    }
  }, [activeId]);

  if (items.length < 3) return null;

  return (
    <aside className="article-toc" aria-label="Mục lục bài viết">
      <p className="article-toc-title">Mục lục</p>
      <nav ref={navRef} className="article-toc-nav">
        <div className="article-toc-inner">
          <ul className="article-toc-list">
            {items.map((item) => (
              <li key={item.id} className={item.depth === 1 ? "is-sub" : undefined}>
                <a
                  ref={(el) => {
                    linkRefs.current[item.id] = el;
                  }}
                  href={`#${item.id}`}
                  className="article-toc-link"
                  aria-current={activeId === item.id ? "location" : undefined}
                >
                  {item.text}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </nav>
    </aside>
  );
}
