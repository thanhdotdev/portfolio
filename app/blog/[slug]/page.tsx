import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isValidElement, type ReactNode } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { ArticleToc } from "@/components/article-toc";
import { CodeBlock } from "@/components/code-block";
import { createHeadingSlugger, extractHeadings } from "@/lib/headings";
import { formatDate, getPost, getPosts, type Post } from "@/lib/posts";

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

function getRelatedPosts(current: Post, allPosts: Post[], count = 3): Post[] {
  const currentTags = new Set(current.tags.map((t) => t.toLowerCase()));

  return allPosts
    .filter((item) => item.slug !== current.slug)
    .map((item) => {
      let score = 0;
      for (const tag of item.tags) {
        if (currentTags.has(tag.toLowerCase())) score += 4;
      }
      if (current.series && item.series === current.series) {
        score += 5;
        if (
          typeof current.order === "number" &&
          typeof item.order === "number" &&
          Math.abs(item.order - current.order) === 1
        ) {
          score += 2;
        }
      }
      if (item.category === current.category) {
        score += 1;
      }
      return { item, score };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.item.date.localeCompare(a.item.date);
    })
    .slice(0, count)
    .map((entry) => entry.item);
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
          images: post.cover
            ? [{ url: post.cover, width: 1344, height: 756, alt: post.title }]
            : undefined,
        },
        twitter: {
          card: "summary_large_image",
          title: post.title,
          description: post.description,
          images: post.cover ? [post.cover] : undefined,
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
  const related = getRelatedPosts(post, allPosts, 3);

  return (
    <div className="article-page-wrap">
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
              <time dateTime={post.date}>{formatDate(post.date)}</time> · {post.readingMinutes} phút
              đọc{post.demo ? " · Bài mẫu" : ""}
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
                  <li key={tag}>
                    <Link
                      href={`/blog?q=${encodeURIComponent(tag)}`}
                      className="article-tag-link"
                    >
                      {tag}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </article>

        {hasToc && <ArticleToc items={tocItems} />}
      </div>

      {related.length > 0 && (
        <section className="related-wrap" aria-labelledby="related-posts-heading">
          <div className="related-head">
            <h2 id="related-posts-heading">Bài viết liên quan</h2>
            <Link href="/blog" className="spatial-section-link">
              Tất cả bài viết <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <div className="related-grid">
            {related.map((item) => (
              <Link key={item.slug} href={`/blog/${item.slug}`} className="blog-card">
                <div className="blog-media blog-media-card">
                  {item.cover && (
                    <Image
                      src={item.cover}
                      alt={item.title}
                      fill
                      sizes="(max-width: 767px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    />
                  )}
                </div>
                <div className="blog-card-body">
                  <h3>{item.title}</h3>
                  <div className="blog-card-meta tabular">
                    <time dateTime={item.date}>{formatDate(item.date)}</time>
                    <span>·</span>
                    <span>{item.readingMinutes} phút đọc</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
