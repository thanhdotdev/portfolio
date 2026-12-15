import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Check } from "lucide-react";
import { projects } from "@/lib/profile";

export function generateStaticParams() {
  return projects.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const project = projects.find((item) => item.slug === slug);
  return { title: project?.title ?? "Dự án" };
}

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = projects.find((item) => item.slug === slug);
  if (!project) notFound();

  const next = projects.find((item) => item.slug !== slug)!;
  const chapters = [
    { title: "Bài toán", step: "01 / 03", body: project.problem },
    { title: "Cách tiếp cận", step: "02 / 03", body: project.approach },
    { title: "Triển khai & tích hợp", step: "03 / 03", body: project.delivery },
  ];

  return (
    <article className="spatial-wrap case-spatial">
      <Link href="/#projects" className="back-pill">
        <ArrowLeft size={15} aria-hidden="true" />
        Quay lại dự án
      </Link>

      <header className="case-spatial-head">
        <h1>{project.title}</h1>
        <p>{project.description}</p>
      </header>

      <div className="case-meta-grid">
        <div>
          <div className="case-meta-key">VAI TRÒ</div>
          <div className="case-meta-val">{project.role}</div>
        </div>
        <div>
          <div className="case-meta-key">KIẾN TRÚC</div>
          <div className="case-meta-val">
            {project.label} · {project.category}
          </div>
        </div>
        <div>
          <div className="case-meta-key">CÔNG NGHỆ</div>
          <ul className="showcase-tags mt-2" aria-label="Công nghệ sử dụng">
            {project.tags.map((tag) => (
              <li key={tag}>{tag}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="case-body-stack">
        {chapters.map((chapter) => (
          <section className="case-block" key={chapter.title}>
            <div>
              <h2>{chapter.title}</h2>
              <div className="case-block-step tabular">{chapter.step}</div>
            </div>
            <p>{chapter.body}</p>
          </section>
        ))}

        <section className="case-block" aria-labelledby="contrib-heading">
          <div>
            <h2 id="contrib-heading">Đóng góp chính</h2>
          </div>
          <ul className="case-contrib-list">
            {project.contributions.map((item) => (
              <li key={item}>
                <Check size={16} aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <p className="case-note">{project.note}</p>

      <Link className="case-next-pill" href={`/projects/${next.slug}`}>
        <div>
          <small>DỰ ÁN TIẾP THEO</small>
          <h2>{next.title}</h2>
        </div>
        <ArrowUpRight size={22} aria-hidden="true" />
      </Link>
    </article>
  );
}
