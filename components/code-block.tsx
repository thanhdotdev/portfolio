"use client";

import { isValidElement, useState, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";

const LANGUAGE_LABELS: Record<string, string> = {
  go: "Go",
  golang: "Go",
  sql: "SQL",
  pgsql: "PostgreSQL",
  postgresql: "PostgreSQL",
  mysql: "MySQL",
  ts: "TypeScript",
  typescript: "TypeScript",
  tsx: "TSX",
  js: "JavaScript",
  javascript: "JavaScript",
  json: "JSON",
  yaml: "YAML",
  yml: "YAML",
  bash: "Bash",
  sh: "Shell",
  shell: "Shell",
  zsh: "Shell",
  proto: "Protobuf",
  protobuf: "Protobuf",
  dockerfile: "Dockerfile",
  docker: "Docker",
  http: "HTTP",
  nginx: "Nginx",
  css: "CSS",
  html: "HTML",
  md: "Markdown",
  markdown: "Markdown",
  lua: "Lua",
  python: "Python",
  py: "Python",
};

function extractText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractText(node.props.children);
  }
  return "";
}

function formatLanguageLabel(key: string): string {
  const normalized = key.trim().toLowerCase();
  return LANGUAGE_LABELS[normalized] ?? normalized.toUpperCase();
}

function findLanguageClass(node: ReactNode): string | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findLanguageClass(child);
      if (found) return found;
    }
    return null;
  }
  if (isValidElement<{ className?: string; children?: ReactNode }>(node)) {
    const cls = node.props.className ?? "";
    const match = /\blanguage-([a-z0-9_-]+)/i.exec(cls);
    if (match) return match[1];
    if (node.props.children) return findLanguageClass(node.props.children);
  }
  return null;
}

function detectLanguage(language: string | undefined, children: ReactNode, rawText: string): string {
  if (language) {
    return formatLanguageLabel(language);
  }
  const found = findLanguageClass(children);
  if (found) {
    return formatLanguageLabel(found);
  }
  if (/[┌┐└┘├┤┬┴┼─│═║▶▼→←]/.test(rawText)) {
    return "Diagram";
  }
  return "Text";
}

type CodeBlockProps = ComponentPropsWithoutRef<"pre"> & {
  language?: string;
};

export function CodeBlock({ language, children, ...props }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const rawText = extractText(children).replace(/\n$/, "");
  const label = detectLanguage(language, children, rawText);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  return (
    <div className="code-block-shell">
      <div className="code-block-head">
        <span className="code-block-lang">{label}</span>
        <button
          type="button"
          className="code-copy-btn"
          onClick={handleCopy}
          aria-label={`Sao chép đoạn mã ${label}`}
        >
          {copied ? (
            <>
              <Check size={13} aria-hidden="true" />
              <span>Đã chép</span>
            </>
          ) : (
            <>
              <Copy size={13} aria-hidden="true" />
              <span>Sao chép</span>
            </>
          )}
        </button>
      </div>

      <pre {...props}>{children}</pre>
    </div>
  );
}
