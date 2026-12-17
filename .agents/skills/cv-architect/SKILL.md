---
name: cv-architect
description: >-
  Write, audit, and refine software engineering CVs, resumes, and portfolio
  project descriptions from verified work history or Git repositories. Enforces
  strict truthfulness (zero fabricated metrics), atomic 1-bullet-1-topic
  structure, calm unpretentious tone, and clean problem-solution framing free of
  internal repo/function names or low-level code jargon.
---

# CV Architect — Engineering CV & Portfolio Copy Standard

Use this skill whenever the user wants to draft, audit, strengthen, or rewrite an engineering CV, resume, or portfolio experience section.

---

## Core Rules (Non-Negotiable)

1. **Evidence First, Zero Fabrication**
   - Never invent `%` improvements, SLA numbers, latency claims, or user counts.
   - When mining Git history or repositories, verify commit authorship (including older git aliases) and explicitly confirm with the user which items are production-ready vs. prototypes or minor tasks to exclude.

2. **One Bullet = One Topic (Strict Atomicity)**
   - Every bullet point must cover **one cohesive subject**.
   - Never stitch unrelated topics together to save lines (e.g., do not combine a user-facing feature with server monitoring, or API documentation with distributed locking).
   - If a task is minor (e.g., writing Swagger docs, a tiny bugfix), **drop it** instead of appending it to another bullet.

3. **Problem & Solution Framing — No Internal Names or Micro-Jargon**
   - Keep mainstream, universally recognized technologies and architectural concepts (`Go`, `gRPC`, `Protobuf`, `PostgreSQL`, `MySQL`, `Redis`, `WebSocket`, `Microservices`, `Clean Architecture`, `GitLab CI/CD`, `Linux`).
   - **Omit** internal repository names (`api-service`, `common-go`, `monitor-central`), internal function/method names (`RefundDriver`, `GoActive`), hardcoded timeouts (`20s`), and low-level implementation trivia (`FOR UPDATE`, `KeyedMutex`, `Redis WATCH`, `systemd`, `journald`, `Strategy/Factory`) from surface bullets.
   - Save low-level mechanisms as **interview depth** when the interviewer asks *"How did you implement that?"*.

4. **Calm, Direct Tone (Zero Hype or Intensifiers)**
   - Write like a grounded engineer explaining real work over coffee.
   - Avoid stiff, inflated, or overly emphatic words (in Vietnamese: *triệt tiêu, đột phá, bất biến, xuyên suốt, chặt chẽ, trọn, cả, toàn bộ, hẳn, đầy đủ, trọng yếu*; in English: *spearheaded, revolutionized, world-class, rock-solid, end-to-end everywhere*).
   - Prefer plain, neutral verbs (*xây dựng, chuyển đổi, xử lý, giảm, tránh, giữ* / *Built, Migrated, Implemented, Reduced, Prevented*).

5. **Clean Roles & Product-Only Summaries**
   - Role lines contain **only the standard job title** (e.g., `Backend Engineer`), never appended tech counts or labels (`Owner · 6 Services`).
   - Project summaries are **1 short sentence explaining what the product does** — never a comma-separated list of technologies or features.

6. **Consolidate Thin Projects**
   - Never stretch a single feature into 3 repetitive bullets just to fill space. If a secondary product only has 1–2 real highlights left, merge it cleanly into its parent product ecosystem (e.g., `BUTL & Bship`).

---

## Workflow

### Step 1: Audit Evidence & Scope
- Read the user's existing CV/profile and any repositories they share.
- Confirm git aliases and ask the user to strike out anything sensitive, experimental, or too small to claim.

### Step 2: Structure by Ecosystem
- **Header:** Full name, clear target title (e.g., `GOLANG BACKEND ENGINEER`), location, phone, email, LinkedIn, portfolio link.
- **Summary (2–3 lines):** Years of experience, primary language/domain, and 3–4 core strengths.
- **Technical Skills (4–5 compact lines):** Grouped cleanly for ATS scanning without bloating.
- **Experience & Projects:** Group by company, then by major product ecosystem. Aim for **4–6 atomic bullets per flagship project**.
- **Education & Languages:** Concise and factual.

### Step 3: Draft Atomic Bullets
For each bullet, follow:
> **[Clear Action] + [What Problem/Capability] + [Core Approach / Outcome]**

Keep each bullet to **1–2 lines** (roughly 15–28 words in English, 20–35 words in Vietnamese).

### Step 4: Mandatory 7-Point Quality Gate
Before presenting the final CV or updating portfolio files, verify every single item:
- [ ] Zero fabricated metrics or unverified claims?
- [ ] Every bullet covers strictly **1 topic** (no unrelated add-ons)?
- [ ] Zero internal repo names, method names, or low-level code trivia?
- [ ] Zero repetitive bullets saying the same thing as the summary?
- [ ] Role titles are standard and consistent across projects at the same company?
- [ ] Project summaries describe the product (not a tech list)?
- [ ] Tone reads calmly and naturally to both HR and Senior Engineers?

### Step 5: Sync Deliverables
- Keep the portfolio data file (e.g., `lib/profile.ts`) and the ATS CV draft (`cv_draft.md`) aligned in scope and claims so interviewers see a consistent story.
