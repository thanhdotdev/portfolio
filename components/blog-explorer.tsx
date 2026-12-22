"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { ChevronDown, Search, X } from "lucide-react";
import { normalizeVietnamese } from "@/lib/headings";
import type { Post } from "@/lib/posts";

const INITIAL_COUNT = 15;
const LOAD_STEP = 15;

export type BlogSummary = Omit<Post, "content"> & {
  formattedDate: string;
};

function BlogExplorerInner({ posts, urlQuery }: { posts: BlogSummary[]; urlQuery: string }) {
  const [override, setOverride] = useState<{ base: string; value: string } | null>(null);
  const [visibleCount, setVisibleCount] = useState(INITIAL_COUNT);
  const query = override && override.base === urlQuery ? override.value : urlQuery;

  const updateQuery = (next: string) => {
    setOverride({ base: urlQuery, value: next });
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (next.trim()) {
        url.searchParams.set("q", next);
      } else {
        url.searchParams.delete("q");
      }
      window.history.replaceState(null, "", `${url.pathname}${url.search}`);
    }
  };

  const filteredPosts = useMemo(() => {
    const q = normalizeVietnamese(query.trim());
    if (!q) return posts;

    const terms = q.split(/\s+/).filter(Boolean);
    return posts.filter((post) => {
      const haystack = normalizeVietnamese(
        [post.title, post.description, post.category, post.series ?? "", ...post.tags].join(" ")
      );
      return terms.every((term) => haystack.includes(term));
    });
  }, [posts, query]);

  if (!posts.length) {
    return (
      <div className="blog-empty">
        <h3>Chưa có bài viết</h3>
        <p>Các bài viết kỹ thuật sẽ sớm được cập nhật tại đây.</p>
      </div>
    );
  }

  const hasQuery = query.trim().length > 0;
  const visiblePosts = hasQuery ? filteredPosts : filteredPosts.slice(0, visibleCount);
  const remaining = hasQuery ? 0 : Math.max(0, filteredPosts.length - visiblePosts.length);

  return (
    <div className="blog-catalog">
      <div className="blog-bar">
        <div className="blog-bar-meta">
          <span>BÀI VIẾT</span>
          <span className="blog-bar-dot" aria-hidden="true">·</span>
          <span className="tabular">
            {hasQuery ? `${filteredPosts.length} / ${posts.length} bài viết` : `${posts.length} bài viết`}
          </span>
        </div>

        <label className="blog-search" aria-label="Tìm kiếm bài viết">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => updateQuery(e.target.value)}
            placeholder="Tìm bài viết (vd: outbox, redis, go...)"
            autoComplete="off"
          />
          {hasQuery && (
            <button
              type="button"
              onClick={() => updateQuery("")}
              aria-label="Xóa từ khóa tìm kiếm"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </label>
      </div>

      {filteredPosts.length === 0 ? (
        <div className="blog-empty">
          <h3>Không tìm thấy bài viết phù hợp</h3>
          <p>Không có kết quả cho &ldquo;{query.trim()}&rdquo;. Thử từ khóa khác ngắn gọn hơn.</p>
          <button
            type="button"
            className="spatial-btn-secondary"
            onClick={() => updateQuery("")}
          >
            Xem lại tất cả bài viết
          </button>
        </div>
      ) : (
        <>
          <section className="blog-grid" aria-label="Danh sách bài viết">
            {visiblePosts.map((post, index) => (
              <Link key={post.slug} href={`/blog/${post.slug}`} className="blog-card">
                <div className="blog-media blog-media-card">
                  {post.cover && (
                    <Image
                      src={post.cover}
                      alt={post.title}
                      fill
                      priority={index < 3}
                      sizes="(max-width: 767px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    />
                  )}
                </div>
                <div className="blog-card-body">
                  <h3>{post.title}</h3>
                  <div className="blog-card-meta tabular">
                    <time dateTime={post.date}>{post.formattedDate}</time>
                    <span>·</span>
                    <span>{post.readingMinutes} phút đọc</span>
                  </div>
                </div>
              </Link>
            ))}
          </section>

          {remaining > 0 && (
            <div className="blog-load-more">
              <button
                type="button"
                className="spatial-btn-secondary blog-load-more-btn"
                onClick={() => setVisibleCount((prev) => prev + LOAD_STEP)}
              >
                <span>Xem thêm</span>
                <ChevronDown size={15} aria-hidden="true" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function BlogExplorerWithParams({ posts }: { posts: BlogSummary[] }) {
  const searchParams = useSearchParams();
  return <BlogExplorerInner posts={posts} urlQuery={searchParams.get("q") ?? ""} />;
}

export function BlogExplorer({ posts }: { posts: BlogSummary[] }) {
  return (
    <Suspense fallback={<BlogExplorerInner posts={posts} urlQuery="" />}>
      <BlogExplorerWithParams posts={posts} />
    </Suspense>
  );
}
