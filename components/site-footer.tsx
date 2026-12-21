import { profile } from "@/lib/profile";

export function SiteFooter() {
  return (
    <footer className="spatial-footer">
      <div className="spatial-wrap spatial-footer-inner">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-foreground">{profile.name}</span>
        </div>

        <small className="tabular">© 2026</small>
      </div>
    </footer>
  );
}
