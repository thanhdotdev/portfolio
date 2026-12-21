"use client";

import { useEffect, useState } from "react";
import type { TocItem } from "@/lib/headings";

export function ArticleToc({ items }: { items: TocItem[] }) {
  const [activeId, setActiveId] = useState<string>(items[0]?.id ?? "");

  useEffect(() => {
    if (items.length === 0) return;

    const getElements = () =>
      items
        .map((item) => document.getElementById(item.id))
        .filter((el): el is HTMLElement => Boolean(el));

    const onScroll = () => {
      const elements = getElements();
      if (elements.length === 0) return;

      // If near the very bottom of the page, highlight the last heading
      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
      if (atBottom) {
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

  if (items.length < 3) return null;

  return (
    <aside className="article-toc" aria-label="Mục lục bài viết">
      <div className="article-toc-inner">
        <p className="article-toc-title">Mục lục</p>
        <nav>
          <ul className="article-toc-list">
            {items.map((item) => (
              <li key={item.id} className={item.depth === 1 ? "is-sub" : undefined}>
                <a
                  href={`#${item.id}`}
                  className="article-toc-link"
                  aria-current={activeId === item.id ? "location" : undefined}
                >
                  {item.text}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </aside>
  );
}
