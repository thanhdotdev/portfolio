# Architecture

This is an independent Next.js App Router project. It has no dependency on `video-studio`.

- `app/`: home, blog listing, article pages, project case studies and not-found page.
- `components/ui/`: official shadcn/ui Nova components on Radix UI. Keep accessible primitive behavior when styling.
- `components/`: site navigation, theme provider, article cards, filtering and decorative project previews.
- `lib/profile.ts`: the single source for personal information and project case studies. Empty contact links stay hidden.
- `lib/posts.ts`: server-only Markdown reader with required metadata validation and draft filtering.
- `content/posts/*.md`: article content with YAML metadata. Slugs come from file names.
- `app/globals.css`: shared design tokens, component compositions and responsive rules.
- `components/pixel-room.tsx`: archived room images, UTC+7 clock and scene previews.
- `lib/room-schedule.ts`: pure UTC+7 clock and activity/lighting schedule; independent of the visitor’s timezone.
- `lib/pixel-room.ts`: archived, currently unused deterministic code-native pixel artwork and sprite drawing on a 320×288 logical grid with integer 2× artwork rendering; no external game engine or assets.
- `tests/room-schedule.test.mjs`: timezone rollover, activity boundaries and lighting checks.

There is no business API or database. Blog publishing currently means adding Markdown and rebuilding/deploying the site. It does not offer a browser-based CMS. If browser publishing, authentication, comments or durable uploads are added, use a Go service for business behavior and persistence; keep Next.js responsible for presentation.

All personal facts and achievements must come from the supplied CV or owner. The profile and two project case studies are sourced from the owner’s supplied CV. Project diagrams illustrate functional scope rather than private infrastructure or product screenshots. The CV is available as a local download under `public/cv/`. The phone number is not repeated in HTML. Sample articles use `demo: true`. No fabricated employers, performance metrics or contact addresses are used.

The homepage uses a left-aligned introduction inside continuous side rules, followed by two full-width project links. On wider viewports the scroll ruler shows progress and links to sections. Full-width section bands label projects, experience, and writing. The dark theme is the default and visitors can switch themes in the header.

The previous pixel-room component, schedule, and assets are archived in the repository. The homepage does not import them.

The site is local-only until the owner requests deployment. No Sites hosting identity or credentials are required.
