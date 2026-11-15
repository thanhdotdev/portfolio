import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { ArrowLeft } from "lucide-react";
import { PostRow } from "@/components/post-row";
import { ScrollRuler } from "@/components/scroll-ruler";
import { getPosts, getPost, formatDate } from "@/lib/posts";

export function generateStaticParams() { return getPosts().map((post) => ({ slug: post.slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const post = getPost((await params).slug);
  return post ? { title: post.title, description: post.description, openGraph: { title: post.title, description: post.description, type: "article", publishedTime: post.date } } : { title: "Không tìm thấy bài viết" };
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const post = getPost((await params).slug);
  if (!post) notFound();
  const related = getPosts().filter((item) => item.slug !== post.slug).slice(0, 2);
  return (
    <>
      <ScrollRuler />
      <article>
        <header id="article-title" className="portfolio-intro article-header">
          <Link href="/blog" className="article-back"><ArrowLeft size={16} aria-hidden="true" /> Tất cả bài viết</Link>
          <h1 className="portfolio-title">{post.title}</h1>
          <p className="portfolio-summary">{post.description}</p>
          <p className="article-meta">
            {post.category} · <time dateTime={post.date}>{formatDate(post.date)}</time> · {post.readingMinutes} phút đọc{post.demo ? " · Bài mẫu" : ""}
          </p>
        </header>
        <div id="article-content" className="article-body">
          <div className="prose">
            <Markdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>{post.content}</Markdown>
          </div>
          {post.tags.length > 0 && (
            <ul className="article-tags" aria-label="Thẻ bài viết">
              {post.tags.map((tag) => <li key={tag}>#{tag}</li>)}
            </ul>
          )}
        </div>
      </article>
      {related.length > 0 && (
        <section id="related-posts" aria-labelledby="related-posts-heading">
          <div className="portfolio-band"><h2 id="related-posts-heading">Bài viết khác</h2></div>
          {related.map((item) => <PostRow key={item.slug} post={item} />)}
        </section>
      )}
    </>
  );
}
