# Võ Trung Thành — Portfolio & Developer Journal

An independent Vietnamese portfolio and technology blog built with Next.js App Router, TypeScript, Tailwind CSS and official shadcn/ui Nova components on Radix UI. No backend is required for the current file-based publishing workflow. Any future business API should use Go.

## Run locally

Requires Node.js 20.9 or newer.

```sh
npm ci
npm run dev -- --port 3100
```

Open http://localhost:3100. Port 3100 keeps the preview separate from other local projects.

```sh
npm run check
npm test
npm run build
npm start -- --port 3100
```

## Personalize from the CV

Edit `lib/profile.ts` for your name, introduction, contact links and project case studies. The profile, experience, skills, education and two case studies are sourced from the supplied CV. The downloadable CV is in `public/cv/`. Leave unavailable contact addresses empty; they will not render. Decorative project diagrams summarize functionality rather than reproduce internal architecture.

`app/layout.tsx` keeps search indexing disabled for the local preview. Enable it and configure the canonical domain before public deployment.

## Publish a blog post

Create `content/posts/my-article-slug.md`:

```md
---
title: "Tiêu đề bài viết"
description: "Một mô tả ngắn cho danh sách bài và SEO."
date: "2026-10-22"
category: "Frontend"
tags: ["React", "TypeScript"]
draft: false
demo: false
---

## Bắt đầu

Nội dung Markdown của bạn ở đây.
```

Quote the date. The filename becomes the URL, for example `/blog/my-article-slug`. Required metadata is validated during rendering/build. Set `draft: true` to hide an unfinished article from the list and detail routes. Article order, reading time and category filters update automatically. Markdown supports tables, fenced code with syntax highlighting, lists, links and images. Raw HTML is not executed.

Check the new post locally, commit the content and rebuild/deploy the site. This version does not have a browser-based editor or admin login. The included articles are labeled samples (`demo: true`); replace or remove them before public launch.

## Structure and design

See `docs/ARCHITECTURE.md` for source ownership and decisions. UI primitives are installed from [shadcn/ui](https://ui.shadcn.com/), not reimplemented. `components.json` retains the registry configuration. Original project composition and decorative previews are customized around those primitives. Fonts are bundled locally with Fontsource, so builds and visits do not depend on Google Fonts.

The design includes responsive navigation, persistent light/dark mode, project case studies, accent-insensitive Vietnamese article search, category filtering, related articles and accessible focus states. The current project deliberately has no database, external analytics or contact form that pretends to submit.

## Archived room assets

The current homepage presents the profile, projects, and blog. The former pixel-room assets and schedule remain in the repository as project history.
