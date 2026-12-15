import Link from "next/link";
import { ArrowDownToLine, ArrowUpRight, Mail } from "lucide-react";
import { PostRow } from "@/components/post-row";
import { ProjectShowcase } from "@/components/project-showcase";
import { getPosts } from "@/lib/posts";
import { profile, skillGroups } from "@/lib/profile";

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
            Khám phá dự án <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* Interactive Flagship Showcase */}
      <section id="projects" className="spatial-section" aria-labelledby="projects-heading">
        <div className="spatial-section-head">
          <h2 id="projects-heading">Hệ thống đã xây dựng</h2>
          <a href={profile.resume} download className="spatial-section-link">
            Tóm tắt trong CV <ArrowDownToLine size={15} aria-hidden="true" />
          </a>
        </div>

        <ProjectShowcase />
      </section>

      {/* Compact Craft & Stack Split */}
      <section id="craft" className="spatial-section" aria-labelledby="craft-heading">
        <div className="spatial-section-head">
          <h2 id="craft-heading">Kinh nghiệm &amp; Hệ sinh thái</h2>
        </div>

        <div className="craft-grid">
          <div className="craft-surface">
            <h3>
              {profile.experience.role} · {profile.experience.company}
            </h3>
            <p className="craft-period tabular">{profile.experience.period}</p>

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
          </div>

          <div className="craft-surface">
            <h3>Công nghệ cốt lõi</h3>
            <div className="stack-groups">
              {skillGroups.map((group) => (
                <div key={group.title}>
                  <div className="stack-group-label">{group.title}</div>
                  <div className="stack-pills">
                    {group.skills.map((skill) => (
                      <span key={skill}>{skill}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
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
          Liên hệ trực tiếp qua email hoặc LinkedIn nếu bạn đang tìm kiếm kỹ sư Backend Go tại{" "}
          {profile.location}.
        </p>

        <div className="spatial-outro-actions">
          <a href={`mailto:${profile.email}`} className="spatial-btn-primary">
            <Mail size={16} aria-hidden="true" />
            {profile.email}
          </a>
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
