import type { Metadata } from "next";
import { BlogExplorer } from "@/components/blog-explorer";
import { ScrollRuler } from "@/components/scroll-ruler";
import { getPosts } from "@/lib/posts";

export const metadata: Metadata = {
  title: "Blog",
  description: "Ghi chép về lập trình, tư duy sản phẩm và những điều học được.",
};

export default function BlogPage() {
  const posts = getPosts().map(({ slug, title, description, category, tags, readingMinutes, demo }) => ({
    slug, title, description, category, tags, readingMinutes, demo,
  }));

  return (
    <>
      <ScrollRuler />
      <header id="blog-intro" className="portfolio-intro blog-intro">
        <h1 className="portfolio-title">Blog công nghệ</h1>
        <p className="portfolio-summary">Bài viết về Go, phát triển backend và kiến trúc hệ thống.</p>
      </header>
      <BlogExplorer posts={posts} />
    </>
  );
}
