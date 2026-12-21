import Link from "next/link";
import { ArrowUp, ArrowUpRight } from "lucide-react";
import { profile } from "@/lib/profile";

export function SiteFooter() {
  return (
    <footer className="spatial-footer">
      <div className="spatial-wrap spatial-footer-inner">
        <div className="flex items-center gap-1">
          <span className="font-semibold text-foreground">{profile.name}</span>
          <small className="tabular">© 2026</small>
        </div>

        {/*<Link href="/blog">*/}
        {/*  Blog <ArrowUpRight size={14} aria-hidden="true" />*/}
        {/*</Link>*/}

        <div className="flex items-center gap-3">
          <nav className="spatial-footer-links" aria-label="Liên kết cuối trang">
            <a href="#top">
              Đầu trang <ArrowUp size={14} aria-hidden="true" />
            </a>
          </nav>

          {/*<small className="tabular">© 2026</small>*/}
        </div>
      </div>
    </footer>
  );
}
