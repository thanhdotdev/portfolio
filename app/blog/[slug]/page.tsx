import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isValidElement, type ReactNode } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { ArrowLeft } from "lucide-react";
import { ArticleToc } from "@/components/article-toc";
import { CodeBlock } from "@/components/code-block";
import { PostRow } from "@/components/post-row";
import { createHeadingSlugger, extractHeadings } from "@/lib/headings";
import { formatDate, getPost, getPosts } from "@/lib/posts";

function extractNodeText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractNodeText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractNodeText(node.props.children);
  }
  return "";
}

function extractCodeLanguage(node: unknown): string | undefined {
  if (!node || typeof node !== "object") return undefined;
  const children = (node as { children?: unknown[] }).children;
  if (!Array.isArray(children)) return undefined;
  for (const child of children) {
    if (!child || typeof child !== "object") continue;
    const props = (child as { properties?: { className?: unknown } }).properties;
    const cls = props?.className;
    const list = Array.isArray(cls) ? cls : typeof cls === "string" ? cls.split(/\s+/) : [];
    for (const item of list) {
      if (typeof item === "string") {
        const match = /^language-([a-z0-9_-]+)$/i.exec(item);
        if (match) return match[1];
      }
    }
  }
  return undefined;
}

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

  const tocItems = extractHeadings(post.content);
  const hasToc = tocItems.length >= 3;
  const nextHeadingId = createHeadingSlugger();
  const articleContent = post.cover
    ? post.content.replace(
        new RegExp(`^!\\[[^\\]]*\\]\\(${post.cover.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\)\\s*$`, "m"),
        ""
      )
    : post.content;

  const allPosts = getPosts();
  const related = allPosts.filter((item) => item.slug !== post.slug).slice(0, 2);

  return (
    <div className={hasToc ? "article-shell-toc" : "article-shell"}>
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

        {post.cover && (
          <figure className="article-cover">
            <Image
              src={post.cover}
              alt={post.title}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 720px"
            />
          </figure>
        )}

        <div className="article-body">
          <div className="prose">
            <Markdown
              remarkPlugins={[remarkGfm]}
              rehypePlugins={[rehypeHighlight]}
              components={{
                pre: ({ node, ...props }) => (
                  <CodeBlock language={extractCodeLanguage(node)} {...props} />
                ),
                h2: ({ children, ...props }) => {
                  const id = nextHeadingId(extractNodeText(children));
                  return (
                    <h2 id={id} {...props}>
                      {children}
                    </h2>
                  );
                },
                h3: ({ children, ...props }) => {
                  const id = nextHeadingId(extractNodeText(children));
                  return (
                    <h3 id={id} {...props}>
                      {children}
                    </h3>
                  );
                },
              }}
            >
              {articleContent}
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
      </article>

      {hasToc && <ArticleToc items={tocItems} />}
    </div>
  );
}
