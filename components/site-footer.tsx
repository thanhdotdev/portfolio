import Link from "next/link";
import { ArrowUp, ArrowUpRight, Download } from "lucide-react";
import { profile } from "@/lib/profile";

export function SiteFooter() {
  return (
    <footer className="spatial-footer">
      <div className="spatial-wrap spatial-footer-inner">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-foreground">{profile.name}</span>
          <span>·</span>
          <span>{profile.role}</span>
        </div>

        <nav className="spatial-footer-links" aria-label="Liên kết cuối trang">
          {profile.github && (
            <a href={profile.github} target="_blank" rel="noopener noreferrer">
              GitHub <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          )}
          {profile.linkedin && (
            <a href={profile.linkedin} target="_blank" rel="noopener noreferrer">
              LinkedIn <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          )}
          <a href={profile.resume} download>
            Tải CV <Download size={14} aria-hidden="true" />
          </a>
          <Link href="/blog">
            Blog <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
          <a href="#top">
            Đầu trang <ArrowUp size={14} aria-hidden="true" />
          </a>
        </nav>

        <small className="tabular">© 2026</small>
      </div>
    </footer>
  );
}
