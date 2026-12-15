import type { Metadata } from "next";
import { BlogExplorer } from "@/components/blog-explorer";
import { getPosts } from "@/lib/posts";

export const metadata: Metadata = {
  title: "Blog",
  description: "Ghi chép về lập trình, tư duy sản phẩm và những điều học được.",
};

export default function BlogPage() {
  const posts = getPosts().map(({ slug, title, description, category, tags, readingMinutes, demo }) => ({
    slug,
    title,
    description,
    category,
    tags,
    readingMinutes,
    demo,
  }));

  return (
    <div className="pb-16">
      <header className="blog-hero">
        <h1>Ghi chép kỹ thuật</h1>
        <p>Bài viết về Go, phát triển backend, kiến trúc hệ thống và những bài học thực tế.</p>
      </header>
      <BlogExplorer posts={posts} />
    </div>
  );
}
