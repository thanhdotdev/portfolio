import type { Metadata } from "next";
import { BlogExplorer } from "@/components/blog-explorer";
import { formatDate, getPosts } from "@/lib/posts";

export const metadata: Metadata = {
  title: "Blog",
  description: "Ghi chép kỹ thuật về Go, kiến trúc hệ thống phân tán và vận hành backend thực tế.",
};

export default function BlogPage() {
  const posts = getPosts().map(
    ({ slug, title, description, date, category, series, order, cover, tags, readingMinutes, demo }) => ({
      slug,
      title,
      description,
      date,
      formattedDate: formatDate(date),
      category,
      series,
      order,
      cover,
      tags,
      readingMinutes,
      demo,
    })
  );

  return (
    <div className="pb-20">
      <header className="blog-hero">
        <h1>Ghi chép kỹ thuật</h1>
        <p>
            Go, backend, và những bài học thực chiến khi vận hành hệ thống.
        </p>
      </header>
      <BlogExplorer posts={posts} />
    </div>
  );
}
