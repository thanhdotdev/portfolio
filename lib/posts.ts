import "server-only";
import fs from "node:fs";
import path from "node:path";
import { parse } from "yaml";

export type Post = {
  slug: string;
  title: string;
  description: string;
  date: string;
  category: string;
  tags: string[];
  readingMinutes: number;
  demo: boolean;
  content: string;
};

const directory = path.join(process.cwd(), "content/posts");

export function getPosts(): Post[] {
  return fs.readdirSync(directory)
    .filter((file) => file.endsWith(".md"))
    .flatMap((file) => {
      const source = fs.readFileSync(path.join(directory, file), "utf8");
      const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source);
      if (!frontmatter) throw new Error(`${file}: missing frontmatter`);
      const data = parse(frontmatter[1]);
      if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error(`${file}: invalid frontmatter`);
      const content = source.slice(frontmatter[0].length);
      if (data.draft === true) return [];
      for (const key of ["title", "description", "date", "category"]) {
        if (typeof data[key] !== "string" || !data[key].trim()) throw new Error(`${file}: missing ${key}`);
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date) || Number.isNaN(Date.parse(data.date)) || new Date(data.date).toISOString().slice(0, 10) !== data.date) throw new Error(`${file}: invalid date`);
      return [{
        slug: file.slice(0, -3), title: data.title, description: data.description,
        date: data.date, category: data.category,
        tags: Array.isArray(data.tags) ? data.tags.filter((tag: unknown) => typeof tag === "string") : [],
        demo: data.demo === true, content,
        readingMinutes: Math.max(1, Math.ceil(content.split(/\s+/).length / 220)),
      }];
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function getPost(slug: string) { return getPosts().find((post) => post.slug === slug); }
export function formatDate(date: string) {
  return new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}
