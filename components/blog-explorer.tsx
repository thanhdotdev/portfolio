"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { normalizeVietnamese } from "@/lib/headings";
import type { Post } from "@/lib/posts";

export type BlogSummary = Omit<Post, "content"> & {
  formattedDate: string;
};

export function BlogExplorer({ posts }: { posts: BlogSummary[] }) {
  const [query, setQuery] = useState("");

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
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm bài viết (vd: outbox, redis, go...)"
            autoComplete="off"
          />
          {hasQuery && (
            <button
              type="button"
              onClick={() => setQuery("")}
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
            onClick={() => setQuery("")}
          >
            Xem lại tất cả bài viết
          </button>
        </div>
      ) : (
        <section className="blog-grid" aria-label="Danh sách bài viết">
          {filteredPosts.map((post, index) => (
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
      )}
    </div>
  );
}
