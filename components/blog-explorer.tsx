import Image from "next/image";
import Link from "next/link";
import type { Post } from "@/lib/posts";

export type BlogSummary = Omit<Post, "content"> & {
  formattedDate: string;
};

export function BlogExplorer({ posts }: { posts: BlogSummary[] }) {
  if (!posts.length) {
    return (
      <div className="blog-empty">
        <h3>Chưa có bài viết</h3>
        <p>Các bài viết kỹ thuật sẽ sớm được cập nhật tại đây.</p>
      </div>
    );
  }

  return (
    <div className="blog-catalog">
      <div className="blog-count">
        <span>BÀI VIẾT</span>
        <span className="tabular">{posts.length} bài viết</span>
      </div>

      <section className="blog-grid" aria-label="Danh sách bài viết">
        {posts.map((post, index) => (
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
              <p>{post.description}</p>
              <div className="blog-card-meta tabular">
                <time dateTime={post.date}>{post.formattedDate}</time>
                <span>·</span>
                <span>{post.readingMinutes} phút đọc</span>
              </div>
            </div>
          </Link>
        ))}
      </section>
    </div>
  );
}
