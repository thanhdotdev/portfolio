import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { profile } from "@/lib/profile";

export function SiteFooter() {
  return <footer className="site-footer"><div className="container footer-inner"><Link href="/" className="wordmark">thành<span className="accent">.</span></Link><p>{profile.role}</p><div className="footer-links">{profile.github && <a href={profile.github} target="_blank" rel="noopener noreferrer">GitHub <ArrowUpRight size={13} /></a>}{profile.linkedin && <a href={profile.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn <ArrowUpRight size={13} /></a>}<Link href="/blog">Blog <ArrowUpRight size={13} /></Link><a href="#top">Lên đầu trang ↑</a></div><small>© 2026 · Võ Trung Thành</small></div></footer>;
}
