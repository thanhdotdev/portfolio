import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { ArrowLeft } from "lucide-react";
import { PostRow } from "@/components/post-row";
import { formatDate, getPost, getPosts } from "@/lib/posts";

export function generateStaticParams() {
  return getPosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const post = getPost((await params).slug);
  return post
    ? {
        title: post.title,
        description: post.description,
        openGraph: {
          title: post.title,
          description: post.description,
          type: "article",
          publishedTime: post.date,
        },
      }
    : { title: "Không tìm thấy bài viết" };
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const post = getPost((await params).slug);
  if (!post) notFound();

  const related = getPosts()
    .filter((item) => item.slug !== post.slug)
    .slice(0, 2);

  return (
    <>
      <article className="article-spatial">
        <Link href="/blog" className="back-pill">
          <ArrowLeft size={15} aria-hidden="true" />
          Tất cả bài viết
        </Link>

        <header className="article-head">
          <h1>{post.title}</h1>
          <p className="article-summary">{post.description}</p>
          <p className="article-meta tabular">
            {post.category} · <time dateTime={post.date}>{formatDate(post.date)}</time> ·{" "}
            {post.readingMinutes} phút đọc{post.demo ? " · Bài mẫu" : ""}
          </p>
        </header>

        <div className="article-body">
          <div className="prose">
            <Markdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
              {post.content}
            </Markdown>
          </div>

          {post.tags.length > 0 && (
            <ul className="article-tags" aria-label="Thẻ bài viết">
              {post.tags.map((tag) => (
                <li key={tag}>#{tag}</li>
              ))}
            </ul>
          )}
        </div>
      </article>

      {related.length > 0 && (
        <section className="related-wrap" aria-labelledby="related-posts-heading">
          <div className="spatial-section-head">
            <h2 id="related-posts-heading">Bài viết khác</h2>
          </div>
          <div className="spatial-post-list">
            {related.map((item) => (
              <PostRow key={item.slug} post={item} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
