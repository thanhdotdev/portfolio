import Link from "next/link";
import { ArrowDownToLine, ArrowUpRight, Check } from "lucide-react";
import { CopyContact } from "@/components/copy-contact";
import { PostRow } from "@/components/post-row";
import { SkillsMatrix } from "@/components/skills-matrix";
import { getPosts } from "@/lib/posts";
import { profile, projects } from "@/lib/profile";

export default function Home() {
  const posts = getPosts().slice(0, 3);

  return (
    <div className="spatial-wrap">
      {/* Centered Spatial Hero */}
      <section className="spatial-hero" aria-labelledby="hero-heading">
        <h1 id="hero-heading" className="spatial-hero-title">
          {profile.name}
        </h1>

        <p className="spatial-hero-sub">{profile.intro}</p>

        <div className="spatial-hero-meta">
          <span className="spatial-live-dot" aria-hidden="true" />
          <span>{profile.role}</span>
          <span>·</span>
          <span>{profile.location}</span>
        </div>

        <div className="spatial-hero-actions">
          <a href={profile.resume} download className="spatial-btn-primary">
            Tải CV (PDF) <ArrowDownToLine size={17} aria-hidden="true" />
          </a>
          <a href="#projects" className="spatial-btn-secondary">
            Xem dự án <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* Projects — Clean CV-Style All-Visible Layout */}
      <section id="projects" className="spatial-section" aria-labelledby="projects-heading">
        <div className="spatial-section-head">
          <h2 id="projects-heading">Dự án đã xây dựng</h2>
          <a href={profile.resume} download className="spatial-section-link">
            Tải bản PDF CV <ArrowDownToLine size={15} aria-hidden="true" />
          </a>
        </div>

        <div className="project-cv-list">
          {projects.map((project) => (
            <article className="project-cv-item" key={project.id}>
              <div className="project-cv-aside">
                <h3>{project.title}</h3>
                <p className="project-cv-category">{project.category}</p>
                <p className="project-cv-role">{project.role}</p>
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

        <div className="craft-grid">
          <div className="craft-surface">
            <h3>
              {profile.experience.role} · {profile.experience.company}
            </h3>
            <p className="craft-period tabular">{profile.experience.period}</p>

            <ul className="craft-bullets">
              {profile.experience.responsibilities.map((item) => (
                <li key={item}>
                  <Check size={16} aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="craft-surface">
            <h3>Về mình</h3>
            {profile.about.map((paragraph) => (
              <p className="craft-prose" key={paragraph}>
                {paragraph}
              </p>
            ))}

            <div className="craft-edu">
              <span>
                <strong>{profile.education.school}</strong> · {profile.education.program}
              </span>
              <span className="tabular">{profile.education.period}</span>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">{profile.languages}</p>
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

      {/* Writing */}
      <section id="writing" className="spatial-section" aria-labelledby="writing-heading">
        <div className="spatial-section-head">
          <h2 id="writing-heading">Ghi chép kỹ thuật</h2>
          <Link href="/blog" className="spatial-section-link">
            Tất cả bài viết <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </div>

        <div className="spatial-post-list">
          {posts.map((post) => (
            <PostRow key={post.slug} post={post} />
          ))}
        </div>
      </section>

      {/* Spatial Contact Outro */}
      <section id="contact" className="spatial-outro" aria-labelledby="contact-heading">
        <h2 id="contact-heading">Sẵn sàng cho hệ thống tiếp theo.</h2>
        <p>
          Bấm để sao chép nhanh email/số điện thoại, hoặc kết nối trực tiếp qua LinkedIn nếu bạn
          đang tìm kiếm Golang Backend Engineer tại {profile.location}.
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
