"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import type { Post } from "@/lib/posts";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PostRow } from "@/components/post-row";

type Summary = Omit<Post, "content" | "date">;

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLocaleLowerCase("vi");

export function BlogExplorer({ posts }: { posts: Summary[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const categories = [...new Set(posts.map((post) => post.category))];

  const filtered = useMemo(
    () =>
      posts.filter(
        (post) =>
          (category === "all" || post.category === category) &&
          normalize(`${post.title} ${post.description} ${post.category} ${post.tags.join(" ")}`).includes(
            normalize(query.trim())
          )
      ),
    [posts, category, query]
  );

  return (
    <Tabs className="blog-explorer" value={category} onValueChange={setCategory}>
      <div className="blog-toolbar">
        <TabsList aria-label="Chủ đề bài viết">
          <TabsTrigger value="all">Tất cả</TabsTrigger>
          {categories.map((item) => (
            <TabsTrigger key={item} value={item}>
              {item}
            </TabsTrigger>
          ))}
        </TabsList>

        <div className="blog-search">
          <Search size={16} aria-hidden="true" />
          <Input
            aria-label="Tìm bài viết"
            placeholder="Tìm bài viết…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query && (
            <button type="button" aria-label="Xóa tìm kiếm" onClick={() => setQuery("")}>
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="blog-count">
        <span>BÀI VIẾT</span>
        <span className="tabular" aria-live="polite">
          {filtered.length} bài viết
        </span>
      </div>

      <TabsContent value={category} aria-label="Bài viết theo chủ đề">
        {filtered.length ? (
          <div className="spatial-post-list">
            {filtered.map((post) => (
              <PostRow key={post.slug} post={post} showDescription />
            ))}
          </div>
        ) : (
          <div className="blog-empty">
            <h3>Chưa tìm thấy bài viết</h3>
            <p>Thử từ khóa khác hoặc đặt lại bộ lọc để xem toàn bộ bài viết.</p>
            <button
              type="button"
              className="spatial-btn-secondary"
              onClick={() => {
                setQuery("");
                setCategory("all");
              }}
            >
              Xem tất cả bài viết
            </button>
          </div>
        )}
      </TabsContent>
    </Tabs>
  );
}
