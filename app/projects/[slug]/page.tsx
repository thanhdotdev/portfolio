import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { projects } from "@/lib/profile";
import { Badge } from "@/components/ui/badge";
import { ProjectVisual } from "@/components/project-visual";
export function generateStaticParams() { return projects.map(({ slug }) => ({ slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const project = projects.find((item) => item.slug === slug);
  return { title: project?.title ?? "Dự án" };
}
export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = projects.find((item) => item.slug === slug);
  if (!project) notFound();
  const next = projects.find((item) => item.slug !== slug)!;
  return <div className="container case-study"><Link href="/#projects" className="back-link"><ArrowLeft size={15} /> Các dự án</Link><header className="case-header"><p className="eyebrow">{project.category} / {project.label}</p><h1>{project.title}</h1><p>{project.description}</p><p className="case-role">Vai trò: {project.role}</p><div className="tag-row">{project.tags.map((tag) => <Badge variant="secondary" key={tag}>{tag}</Badge>)}</div></header><ProjectVisual variant={project.visual} /><div className="case-body">{[{ title: "Bài toán", body: project.problem }, { title: "Cách tiếp cận", body: project.approach }, { title: "Triển khai & tích hợp", body: project.delivery }].map((item, index) => <section key={item.title}><p className="eyebrow">0{index + 1} / CASE STUDY</p><h2>{item.title}</h2><p>{item.body}</p></section>)}</div><section className="contributions"><p className="eyebrow">ĐÓNG GÓP CHÍNH</p><ul>{project.contributions.map((item) => <li key={item}>{item}</li>)}</ul></section><div className="preview-note">{project.note}</div><Link className="next-project" href={`/projects/${next.slug}`}><span><small>DỰ ÁN TIẾP THEO</small><h2>{next.title}</h2></span><ArrowUpRight /></Link></div>;
}
