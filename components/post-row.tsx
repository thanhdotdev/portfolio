import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Post } from "@/lib/posts";

type PostRowData = Pick<Post, "slug" | "title" | "description" | "category" | "readingMinutes" | "demo">;

export function PostRow({ post, showDescription = false }: { post: PostRowData; showDescription?: boolean }) {
  return (
    <article className="post-row">
      <Link href={`/blog/${post.slug}`} className="post-row-link">
        <div>
          <h3 className="post-row-title">{post.title}</h3>
          {showDescription && <p className="post-row-description">{post.description}</p>}
          <p className="post-row-meta">{post.category} · {post.readingMinutes} phút đọc{post.demo ? " · Bài mẫu" : ""}</p>
        </div>
        <ArrowUpRight className="post-row-arrow" size={19} aria-hidden="true" />
      </Link>
    </article>
  );
}
