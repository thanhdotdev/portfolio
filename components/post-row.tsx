import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { formatDate, type Post } from "@/lib/posts";

type PostRowData = Pick<Post, "slug" | "title" | "description" | "date" | "readingMinutes" | "demo">;

export function PostRow({ post, showDescription = false }: { post: PostRowData; showDescription?: boolean }) {
  return (
    <article className="spatial-post-row">
      <Link href={`/blog/${post.slug}`} className="spatial-post-link">
        <div>
          <h3 className="spatial-post-title">{post.title}</h3>
          {showDescription && <p className="spatial-post-desc">{post.description}</p>}
        </div>
        <div className="spatial-post-right tabular">
          <span>
            <time dateTime={post.date}>{formatDate(post.date)}</time> · {post.readingMinutes} phút
            đọc{post.demo ? " · Mẫu" : ""}
          </span>
          <ArrowUpRight className="spatial-post-arrow" size={17} aria-hidden="true" />
        </div>
      </Link>
    </article>
  );
}
