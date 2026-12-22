import Image from "next/image";
import Link from "next/link";
import { ArrowDownToLine, ArrowUpRight, Mail, Phone } from "lucide-react";
import { CopyContact } from "@/components/copy-contact";
import { HeroDotCanvas } from "@/components/hero-dot-canvas";
import { SkillsMatrix } from "@/components/skills-matrix";
import { formatDate, getPosts } from "@/lib/posts";
import { profile, projects } from "@/lib/profile";

export default function Home() {
  const posts = getPosts()
    .filter((post) => !post.demo)
    .slice(0, 3);

  return (
    <div className="spatial-wrap">
      {/* Minimal Left-Aligned Hero with Optional Dot-Matrix 3D Ripple Backdrop */}
      <section className="spatial-hero-band" aria-labelledby="hero-heading">
        <HeroDotCanvas />
        <div className="spatial-hero">
          <h1 id="hero-heading" className="spatial-hero-title">
            <span className="spatial-hero-greeting">Xin chào, mình là</span>
            <span>{profile.name}</span>
          </h1>

          <p className="spatial-hero-lead">
            Backend Engineer với <strong>gần 3 năm kinh nghiệm</strong> làm hệ thống Go cho các ứng dụng gọi xe và đặt dịch vụ gia đình.
          </p>

          <p className="spatial-hero-sub">
            Mình có kinh nghiệm về điều phối theo vị trí, thanh toán &amp; ví, và chuyển đổi dần hệ thống Java cũ sang Go khi đang chạy thực tế mà không làm gián đoạn dịch vụ.
          </p>

          <div className="spatial-hero-actions">
            <a href={profile.resume} download className="spatial-btn-primary">
              Tải CV (PDF) <ArrowDownToLine size={17} aria-hidden="true" />
            </a>
            <a href="#projects" className="spatial-btn-secondary">
              Xem dự án <ArrowUpRight size={16} aria-hidden="true" />
            </a>
            {/*<div className="spatial-hero-socials" aria-label="Liên hệ nhanh">*/}
            {/*  <a href={`mailto:${profile.email}`} className="spatial-icon-link" aria-label={`Gửi email ${profile.email}`} title={profile.email}>*/}
            {/*    <Mail size={17} aria-hidden="true" />*/}
            {/*  </a>*/}
            {/*  <a href={`tel:${profile.phone.replace(/\s+/g, "")}`} className="spatial-icon-link" aria-label={`Gọi ${profile.phone}`} title={profile.phone}>*/}
            {/*    <Phone size={17} aria-hidden="true" />*/}
            {/*  </a>*/}
            {/*</div>*/}
          </div>
        </div>
      </section>

      {/* Projects — Clean CV-Style All-Visible Layout */}
      <section id="projects" className="spatial-section" aria-labelledby="projects-heading">
        <div className="spatial-section-head">
          <h2 id="projects-heading">Dự án đã xây dựng</h2>
        </div>

        <div className="project-cv-list">
          {projects.map((project) => (
            <article className="project-cv-item" key={project.id}>
              <div className="project-cv-aside">
                <h3>{project.title}</h3>
                <p className="project-cv-category">{project.category}</p>
                <p className="project-cv-role">{project.role}</p>
                <p className="project-cv-period tabular">{project.period}</p>
                <ul className="project-cv-tags" aria-label={`Công nghệ sử dụng trong ${project.title}`}>
                  {project.tags.map((tag) => (
                    <li key={tag}>{tag}</li>
                  ))}
                </ul>
              </div>

              <div className="project-cv-body">
                <p className="project-cv-summary">{project.summary}</p>
                <ul className="project-cv-highlights">
                  {project.highlights.map((item) => (
                    <li key={item.label}>
                      <span className="project-cv-bullet" aria-hidden="true" />
                      <div>
                        <strong>{item.label}:</strong> {item.detail}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Experience & Engineering Background */}
      <section id="craft" className="spatial-section" aria-labelledby="craft-heading">
        <div className="spatial-section-head">
          <h2 id="craft-heading">Kinh nghiệm &amp; Quá trình làm việc</h2>
        </div>

        <div className="craft-editorial">
          <ol className="craft-timeline">
            <li className="craft-milestone is-current">
              <span className="craft-milestone-dot" aria-hidden="true" />
              <p className="craft-milestone-period tabular">{profile.experience.period}</p>
              <h3>
                {profile.experience.role}
                <span className="craft-milestone-org"> · {profile.experience.company}</span>
              </h3>
              <ul className="craft-milestone-list">
                {profile.experience.responsibilities.map((item) => (
                  <li key={item}>
                    <span className="project-cv-bullet" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </li>

            <li className="craft-milestone">
              <span className="craft-milestone-dot" aria-hidden="true" />
              <p className="craft-milestone-period tabular">{profile.education.period}</p>
              <h3>
                {profile.education.school}
                <span className="craft-milestone-org"> · {profile.education.program}</span>
              </h3>
            </li>
          </ol>

          <div className="craft-approach">
            <h3>Cách làm việc</h3>
            {profile.about.map((paragraph) => (
              <p className="craft-prose" key={paragraph}>
                {paragraph}
              </p>
            ))}
            <p className="craft-lang-meta">{profile.languages}</p>
          </div>
        </div>
      </section>

      {/* Technical Skills */}
      <section id="skills" className="spatial-section" aria-labelledby="skills-heading">
        <div className="spatial-section-head">
          <h2 id="skills-heading">Năng lực kỹ thuật</h2>
        </div>

        <SkillsMatrix />
      </section>

      {/* Writing — only shown when real (non-demo) posts exist */}
      {posts.length > 0 && (
        <section id="writing" className="spatial-section" aria-labelledby="writing-heading">
          <div className="spatial-section-head">
            <h2 id="writing-heading">Ghi chép kỹ thuật</h2>
            <Link href="/blog" className="spatial-section-link">
              Tất cả bài viết <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <div className="home-blog-grid">
            {posts.map((post) => (
              <Link key={post.slug} href={`/blog/${post.slug}`} className="home-blog-card">
                {post.cover && (
                  <div className="home-blog-media">
                    <Image
                      src={post.cover}
                      alt={post.title}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 960px) 50vw, 33vw"
                    />
                  </div>
                )}
                <div className="home-blog-body">
                  <h3>{post.title}</h3>
                  <div className="home-blog-meta tabular">
                    <time dateTime={post.date}>{formatDate(post.date)}</time>
                    <span>·</span>
                    <span>{post.readingMinutes} phút đọc</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Left-Aligned Contact Outro */}
      <section id="contact" className="spatial-outro" aria-labelledby="contact-heading">
        <h2 id="contact-heading">Liên hệ &amp; Kết nối</h2>
        <p>
          Trao đổi trực tiếp qua email hoặc LinkedIn nếu bạn đang tìm kiếm Golang
          Backend Engineer tại {profile.location}.
        </p>

        <div className="spatial-outro-actions">
          <CopyContact email={profile.email} phone={profile.phone} />
          <a
            href={profile.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            className="spatial-btn-secondary"
          >
            LinkedIn <ArrowUpRight size={16} aria-hidden="true" />
          </a>
          <a href={profile.resume} download className="spatial-btn-secondary">
            Tải CV <ArrowDownToLine size={16} aria-hidden="true" />
          </a>
        </div>
      </section>
    </div>
  );
}
