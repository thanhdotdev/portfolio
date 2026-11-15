import Link from "next/link";
import { ArrowDown, ArrowDownToLine, ArrowUpRight } from "lucide-react";
import { PostRow } from "@/components/post-row";
import { ProjectVisual } from "@/components/project-visual";
import { ScrollRuler } from "@/components/scroll-ruler";
import { profile, projects, skillGroups } from "@/lib/profile";
import { getPosts } from "@/lib/posts";
import "./home.css";

const homeSections = [
  { id: "profile", label: "Hồ sơ" },
  { id: "projects", label: "Dự án" },
  { id: "experience", label: "Kinh nghiệm" },
  { id: "writing", label: "Blog" },
  { id: "contact", label: "Liên hệ" },
];

export default function Home() {
  const posts = getPosts().slice(0, 3);

  return (
    <div className="home-profile portfolio-frame container">
      <ScrollRuler sections={homeSections} />
      <section id="profile" className="profile-intro" aria-labelledby="profile-name">
        <div className="profile-nameplate portfolio-intro">
          <h1 id="profile-name" className="portfolio-title">{profile.name}</h1>
          <div className="profile-hero">
            <p className="profile-role">{profile.role}</p>
            <p className="portfolio-summary">{profile.intro}</p>
            <div className="profile-actions">
              <a className="profile-download" href={profile.resume} download>
                Tải CV <ArrowDownToLine size={17} aria-hidden="true" />
              </a>
              <a className="profile-contact-action" href="#contact">Liên hệ <ArrowUpRight size={16} aria-hidden="true" /></a>
            </div>
            <p className="profile-location">{profile.location}</p>
          </div>
          <a href="#projects" className="profile-project-jump">Xem dự án <ArrowDown size={16} aria-hidden="true" /></a>
        </div>
      </section>

      <section id="projects" className="featured-projects" aria-labelledby="projects-heading">
        <div className="portfolio-band"><h2 id="projects-heading">Dự án</h2></div>
        <div className="project-index">
          {projects.map((project, index) => (
            <article className="project-entry" key={project.slug}>
              <Link className="project-entry-link" href={`/projects/${project.slug}`}>
                <div className="project-entry-copy">
                  <h3>{project.title}</h3>
                  <p className="project-entry-description">{project.description}</p>
                  <p className="project-entry-detail">{project.label}</p>
                </div>
                {index === 0 && <ProjectVisual variant={project.visual} />}
                <span className="project-entry-arrow"><ArrowUpRight aria-hidden="true" size={21} /></span>
              </Link>
            </article>
          ))}
        </div>
      </section>

      <div className="profile-details">
        <section id="experience" className="profile-section">
          <div className="portfolio-band"><h2>Kinh nghiệm</h2></div>
          <div className="profile-section-content profile-experience">
            <div className="profile-record">
              <div><h3>{profile.experience.company}</h3><p>{profile.experience.role}</p></div>
              <p className="profile-period">{profile.experience.period}</p>
            </div>
            <ul className="profile-responsibilities">
              {profile.experience.responsibilities.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>
        </section>

        <section id="about" className="profile-section">
          <div className="portfolio-band"><h2>Giới thiệu</h2></div>
          <div className="profile-section-content profile-about">
            {profile.about.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </div>
        </section>

        <section className="profile-section">
          <div className="portfolio-band"><h2>Kỹ năng</h2></div>
          <div className="profile-section-content profile-skills">
            {skillGroups.map((group) => (
              <div key={group.title}><h3>{group.title}</h3><p>{group.skills.join(" · ")}</p></div>
            ))}
          </div>
        </section>

        <section className="profile-section">
          <div className="portfolio-band"><h2>Học vấn</h2></div>
          <div className="profile-section-content">
            <div className="profile-record">
              <div><h3>{profile.education.school}</h3><p>{profile.education.program}</p></div>
              <p className="profile-period">{profile.education.period}</p>
            </div>
            <p className="profile-language">{profile.languages}</p>
          </div>
        </section>

        <section id="writing" className="profile-section">
          <div className="portfolio-band"><h2>Blog</h2><Link href="/blog">Tất cả bài viết <ArrowUpRight size={14} aria-hidden="true" /></Link></div>
          {posts.map((post) => <PostRow key={post.slug} post={post} />)}
        </section>
      </div>

      <section id="contact" className="profile-contact">
        <div className="portfolio-band"><h2>Liên hệ</h2></div>
        <div className="profile-contact-links">
          <a href={`mailto:${profile.email}`}>{profile.email} <ArrowUpRight size={18} aria-hidden="true" /></a>
          <a href={profile.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn <ArrowUpRight size={18} aria-hidden="true" /></a>
        </div>
      </section>
    </div>
  );
}
