# GenZ Work OS — Technical Architecture

> **Organization:** GenZ Technology (`genztechnologyhq`)  
> **Document Status:** All 6 phases implemented and locally verified — ready for staging/production deployment (see `docs/PRODUCTION_LAUNCH_RUNBOOK.md`).

---

## 1. Architecture Overview & Context

GenZ Technology's broader product portfolio (see `genztechnologyhq/.github/profile/README.md`) uses NestJS (Fastify), Better Auth, Redis/BullMQ, Cloudflare R2/S3, and Python/FastAPI for multi-surface customer products.

For **GenZ Work OS** — an internal team platform starting with 6 users and scaling smoothly to dozens — that stack would be excessive operational overhead. We intentionally choose a **lean, single-codebase modular monolith** built on **Next.js App Router + Supabase**:

- Zero separate backend API service to deploy, monitor, or keep in sync.
- Zero Redis/queue infrastructure required in MVP.
- PostgreSQL Row Level Security (RLS) provides defense-in-depth authorization directly at the data layer.
- Supabase Realtime handles live Activity Feed updates and optional notifications without WebSocket server management.
- Full TypeScript type safety generated directly from the live Postgres schema (`supabase gen types typescript`).

```mermaid
flowchart TB
    Browser["Browser (Desktop-first Responsive Web UI)"]
    CDN["Vercel Edge / Next.js Middleware (Session Refresh + Route Guard)"]
    NextApp["Next.js App Router (RSC Pages + Server Actions + Route Handlers)"]
    Auth["Supabase Auth (Email/Pass, Signup Disabled, Invite-only)"]
    DB["Supabase PostgreSQL (Tables + RLS + Triggers + FTS tsvector)"]
    Storage["Supabase Storage (3 Private Buckets + Signed URLs)"]
    RT["Supabase Realtime (Postgres Changes w/ RLS)"]
    Email["Transactional Email (SMTP / Resend — Prod Invites & Optional Alerts)"]

    Browser --> CDN --> NextApp
    NextApp -->|"Server Client (User JWT, RLS enforced)"| DB
    NextApp -->|"getUser() JWT validation"| Auth
    NextApp -->|"Service-Role ONLY in Admin/Invite Handlers"| Auth
    NextApp -->|"Signed URL issuance after auth check"| Storage
    NextApp -.->|"Server-side only"| Email
    Browser <-->|"WebSocket (User JWT, RLS enforced)"| RT
    RT --- DB
```

---

## 2. Technology Stack & Tooling

### Existing Environment Findings (Inspected 2026-12-19)

| Component | Detected Status | Architecture Note |
| :--- | :--- | :--- |
| Target directory | Does not exist yet | Create at `/home/exodus/.gemini/antigravity/scratch/genz-work-os` (and set as active workspace) |
| Node.js | `v22.22.1` | Matches `genztechnologyhq/.github` CI `node-version: "22"` |
| `npm` | `9.2.0` (working) | Recommended default unless `pnpm` corepack cache is repaired |
| `pnpm` | Broken corepack shim (`MODULE_NOT_FOUND` for `12.23.0`) | Either use `npm` or fix corepack before Phase 1 |
| Docker | `29.9.2` (installed) | Supports local Supabase stack via `npx supabase start` for RLS testing |
| Git / GitHub CLI | `git 2.53.0`, `gh` installed | Ready for Tier 1 branching (`main` + short-lived feature branches) |
| Global `supabase` CLI | Not installed globally | Use `npx supabase` devDependency or install per repo |

### Selected Application Stack

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| Framework | Next.js `16.5.3` (App Router, `src/proxy.ts`) | RSC reduces client JS, colocated Server Actions & Route Handlers eliminate REST boilerplate |
| UI & Language | React `19.3.1` + TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`) | Matches org web standards, catches null/index bugs early |
| Styling & Components | Tailwind CSS `4.3.5` + `shadcn/ui` style (Radix primitives, `tw-animate-css`) | Accessible, composable, minimal aesthetic, full source ownership |
| Backend / DB / Auth / Files / Live | Supabase (`@supabase/supabase-js` `2.120.1`, `@supabase/ssr` `0.12.7`) | Unified Postgres, RLS, Auth, Storage, Realtime |
| Forms & Validation | `react-hook-form` + `zod` `4.6.7` + `@hookform/resolvers` | Single shared validation schema across client forms and Server Actions |
| Client Server-State | `@tanstack/react-query` (selective use only) | Used only for paginated Activity Feed, optimistic Kanban DnD, live notifications, and global search; **not** used to replace RSC initial loads |
| Rich Text | TipTap (`@tiptap/react`, `@tiptap/starter-kit`, link, placeholder, task-list, code-block) | Structured JSON (`jsonb`) output prevents raw HTML XSS; clean minimal UX for journals, notes, ADRs, descriptions |
| Drag & Drop | `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` | Accessible keyboard + pointer Kanban interactions |
| Charts | `recharts` (used sparingly) | Lightweight trend visuals on Overview / Performance only |
| Dates | `date-fns` + `date-fns-tz` | Explicit org-timezone handling (`Africa/Addis_Ababa` or configured zone) to avoid UTC off-by-one journal dates |
| Icons | `lucide-react` | Consistent stroke icons matching `shadcn/ui` |
| Testing | `vitest`, `@playwright/test`, `pgTAP` (`supabase test db`) | Unit tests, critical E2E journeys, and automated Postgres RLS policy proof |
| CI/CD | `genztechnologyhq/.github` reusable workflows | Reuse `reusable-security-scan.yml`, `reusable-node-ci.yml`, `reusable-deploy.yml` (Vercel) |

---

## 3. Repository & Directory Structure

Colocated, feature-modular structure inside `src/` (keeps cross-file hunting low while preventing giant route files):

```text
genz-work-os/
├── .github/workflows/ci.yml        # Calls genztechnologyhq/.github reusable workflows
├── docs/                           # These 6 architecture & planning docs
├── supabase/
│   ├── config.toml                 # Local Supabase config (signup disabled, storage limits)
│   ├── migrations/                 # Timestamped immutable SQL migrations
│   │   ├── 2026xxxx_0001_extensions_and_enums.sql
│   │   ├── 2026xxxx_0002_core_org_and_profiles.sql
│   │   └── ...
│   ├── seed.sql                    # Single GenZ org, performance_dimensions, initial skills, optional dev fixtures
│   └── tests/                      # pgTAP RLS isolation & trigger verification tests
├── src/
│   ├── proxy.ts                    # Next.js 16 proxy entry (replaces deprecated middleware.ts)
│   ├── app/
│   │   ├── (auth)/                 # Public-only auth screens (no app sidebar)
│   │   │   ├── login/page.tsx
│   │   │   ├── forgot-password/page.tsx
│   │   │   ├── reset-password/page.tsx
│   │   │   └── invite/[token]/page.tsx
│   │   ├── auth/callback/route.ts
│   │   ├── (workspace)/            # Authenticated internal workspace shell (sidebar + topbar)
│   │   │   ├── layout.tsx          # Server auth + active membership gate
│   │   │   ├── overview/page.tsx
│   │   │   ├── projects/
│   │   │   │   ├── page.tsx
│   │   │   │   └── [projectId]/
│   │   │   │       ├── page.tsx            # Overview & Milestones
│   │   │   │       ├── tasks/page.tsx      # List / Kanban / Calendar tabs
│   │   │   │       ├── files/page.tsx
│   │   │   │       ├── activity/page.tsx
│   │   │   │       └── settings/page.tsx
│   │   │   ├── my-tasks/page.tsx
│   │   │   ├── activity/page.tsx
│   │   │   ├── journal/page.tsx
│   │   │   ├── knowledge/
│   │   │   │   ├── page.tsx
│   │   │   │   └── [articleId]/page.tsx
│   │   │   ├── learning/page.tsx
│   │   │   ├── sessions/
│   │   │   │   ├── page.tsx
│   │   │   │   └── [sessionId]/page.tsx
│   │   │   ├── team/
│   │   │   │   ├── page.tsx
│   │   │   │   └── [userId]/page.tsx
│   │   │   ├── performance/
│   │   │   │   ├── page.tsx
│   │   │   │   └── [reviewId]/page.tsx
│   │   │   ├── notifications/page.tsx
│   │   │   ├── my/
│   │   │   │   ├── profile/page.tsx
│   │   │   │   ├── goals/page.tsx
│   │   │   │   └── notes/page.tsx
│   │   │   └── settings/
│   │   │       ├── page.tsx
│   │   │       └── admin/page.tsx
│   │   ├── api/
│   │   │   ├── files/upload-url/route.ts    # Validates entity access + MIME/size, issues signed upload URL
│   │   │   ├── files/[attachmentId]/route.ts # Validates entity access, redirects/returns short-lived signed URL
│   │   │   └── health/route.ts              # Minimal readiness check (no sensitive details)
│   │   ├── layout.tsx
│   │   └── globals.css
│   ├── components/
│   │   ├── ui/                     # shadcn/ui primitives
│   │   ├── layout/                 # Sidebar, Topbar, QuickCreateModal, CommandPalette
│   │   ├── editor/                 # TipTap editor wrapper + read-only safe JSON renderer
│   │   └── shared/                 # UserAvatar, StatusBadge, EmptyState, FileAttachmentList, CommentThread, ReactionBar
│   ├── features/                   # Domain modules (components + actions + queries + schemas + types)
│   │   ├── auth/
│   │   ├── organization/
│   │   ├── dashboard/
│   │   ├── projects/
│   │   ├── tasks/
│   │   ├── activity/
│   │   ├── journal/
│   │   ├── notes/
│   │   ├── knowledge/
│   │   ├── learning/
│   │   ├── sessions/
│   │   ├── performance/
│   │   ├── notifications/
│   │   └── search/
│   └── lib/
│       ├── supabase/
│       │   ├── client.ts           # Browser client (anon key only)
│       │   ├── server.ts           # RSC / Server Action client (cookies, user JWT)
│       │   ├── middleware.ts       # Session refresh helper
│       │   └── admin.ts            # Service-role client (`import 'server-only'`) — ONLY for invites & auth bans
│       ├── auth/
│       │   ├── session.ts          # Cached getCurrentMember() using supabase.auth.getUser()
│       │   └── permissions.ts      # Pure RBAC helper predicates mirroring SQL RLS rules
│       ├── dates.ts                # Org timezone helpers via date-fns-tz
│       ├── tiptap.ts               # JSON validation + plain-text extraction for search_text
│       ├── errors.ts               # Typed ActionResult<T> error envelope
│       └── env.ts                  # Zod-validated environment variables
├── middleware.ts
└── tests/
    ├── unit/                       # Vitest unit tests
    └── e2e/                        # Playwright smoke & critical journey specs
```

---

## 4. Data Access & Rendering Strategy

| Operation Type | Pattern | Why |
| :--- | :--- | :--- |
| Initial page loads (dashboards, lists, detail views) | React Server Components calling typed query functions (`src/features/*/queries.ts`) | Fast SSR, zero waterfall, keeps DB logic server-side, respects RLS via user cookie JWT |
| Mutations (create/update/delete, status change, share review, publish note) | Next.js Server Actions returning `ActionResult<T>` with `zod` input validation + `revalidatePath()` | Type-safe, automatic CSRF protection, clean server-side permission checks |
| Interactive infinite feed / optimistic Kanban drag / live search | Client Component with `@tanstack/react-query` calling Server Actions or user-scoped Supabase browser client | Smooth UX without reloading whole route trees |
| File uploads & downloads | Private Route Handlers (`/api/files/*`) issuing short-lived Supabase Storage signed URLs (60–120s TTL) | Enforces entity-level authorization, MIME allowlist, size limit, and `Content-Disposition` safety |
| Admin Auth ops (invite user, ban deactivated member, revoke invite) | Server Actions using `src/lib/supabase/admin.ts` (`import 'server-only'`) after verifying `founder_admin` role via `getCurrentMember()` | Service-role key is strictly unreachable from client bundles |

### Standard Server Action Contract

Every Server Action returns a predictable discriminated union instead of throwing raw Postgres errors to the UI:

```ts
export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: 'UNAUTHORIZED' | 'FORBIDDEN' | 'VALIDATION' | 'NOT_FOUND' | 'CONFLICT' | 'INTERNAL'; message: string; fieldErrors?: Record<string, string[]> } };
```

---

## 5. Rich Text Storage & XSS Prevention

- All rich text fields (`projects.description`, `tasks.description`, `knowledge_articles.content`, `personal_notes.content`, `team_sessions.notes`, `announcements.body`) store **TipTap JSON (`jsonb`)** rather than raw HTML.
- Server validates the JSON structure via Zod (allowed node/mark types, safe `http:`/`https:`/`mailto:` link protocols only — blocks `javascript:` URLs).
- Rendering uses a dedicated React component renderer (NOT `dangerouslySetInnerHTML`), completely neutralizing stored XSS.
- On write, `extractPlainText(doc)` populates a companion `search_text` column indexed into Postgres `search_vector` (`tsvector` + GIN) for fast global search.

---

## 6. Activity Event System Design

The Team Activity Feed (`activity_events`) is the narrative backbone of GenZ Work OS. It must stay **high-signal, tamper-resistant, visibility-safe, and free of database noise**.

### Implemented Phase 2 Activity Event Engine (`202612190005_activity_triggers_and_guards.sql`)

All Phase 2 lifecycle events are recorded strictly via `public.record_activity_event(...)` (`SECURITY DEFINER`, pinned `search_path = public, pg_temp`), executed from Postgres triggers. Clients have **zero** `INSERT`/`UPDATE`/`DELETE` policies on `activity_events`. Actor identity is always read from `auth.uid()` and snapshotted into `actor_name_snapshot`.

- **12 active Phase 2 events:** `project.created`, `project.updated` (15m dedupe, meaningful fields only), `project.status_changed`, `project.member_added` (skips auto-added PM at project creation), `milestone.completed` (15m dedupe), `task.created`, `task.assigned` (2m dedupe), `task.status_changed` (15m dedupe per `(entity, to_status)`), `task.submitted_for_review` (15m dedupe), `task.completed` (15m dedupe), `task.commented` (top-level task comments only, 10m dedupe), `task.deadline_changed` (15m dedupe).
- **Noise excluded:** Kanban `position` reordering, `labels`, description typo edits, and replies on activity feed items never create events.
- **Historical visibility sync:** Updating `projects.visibility` automatically updates `activity_events.visibility` for that `project_id` so switching a project to `restricted` hides past events immediately.
- **Optimistic concurrency:** `projects.version` and `tasks.version` auto-increment on meaningful updates; Server Actions pass `expectedVersion` and return `CONFLICT` on stale writes.
- **Phase 3 implemented additions:** `journal.published` (emitted once via `published_at` guard when submitted as `team`), `knowledge.published` (emitted once on initial `published` transition), and `documentation.uploaded` (10m dedupe for files uploaded to published `knowledge_article` rows).
- **Phase 4–5 remaining additions:** `learning.shared`, `session.outcomes_published`, `recognition.given`, and `announcement.published`.

### Planned Full-Product Activity Allowlist (Reference)

**Primary mechanism — Postgres Triggers (`SECURITY DEFINER` function with locked `search_path`):**
Why triggers? Because lifecycle events should be guaranteed regardless of which Server Action, UI view, or future script mutates a row — and clients cannot forge or skip them!

| Event Type | Trigger Source | Condition (When Emitted) | Visibility Rule | Anti-Noise Rule |
| :--- | :--- | :--- | :--- | :--- |
| `project.created` | `projects` AFTER INSERT | Always on insert | `org` if `project.visibility = 'org'`, else `project_members` | None |
| `project.completed` | `projects` AFTER UPDATE | `OLD.status != 'completed' AND NEW.status = 'completed'` | Same as project | None |
| `milestone.completed` | `project_milestones` AFTER UPDATE | `OLD.status != 'completed' AND NEW.status = 'completed'` | Same as parent project | 15m dedupe per milestone |
| `task.started` | `tasks` AFTER UPDATE | `OLD.status IN ('backlog','todo') AND NEW.status = 'in_progress'` | Same as parent project | **Suppress** if identical `(actor, task_id, 'task.started')` exists in last 30 min |
| `task.submitted_for_review` | `tasks` AFTER UPDATE | `OLD.status != 'in_review' AND NEW.status = 'in_review'` | Same as parent project | 15m dedupe per task |
| `task.blocked` | `tasks` AFTER UPDATE | `OLD.status != 'blocked' AND NEW.status = 'blocked'` | Same as parent project | 15m dedupe per task |
| `task.completed` | `tasks` AFTER UPDATE | `OLD.status != 'completed' AND NEW.status = 'completed'` | Same as parent project | 15m dedupe per task |
| `journal.published` | `work_journals` AFTER INSERT/UPDATE | `status = 'submitted' AND visibility = 'team'` AND (`published_at` transitions from `NULL` to non-`NULL`!) | `org` (or `project_members` if linked project is `restricted`) | Emitted **once** when first published to `team` (`published_at` stays set on later edits!) |
| `knowledge.published` | `knowledge_articles` AFTER INSERT/UPDATE | `status = 'published'` AND `published_at` transitions `NULL → non-NULL` | `org` (or `project_members` if linked to restricted project) | Emitted once on initial publish |
| `learning.shared` | `learning_records` AFTER INSERT/UPDATE | `is_shared = true` AND `shared_at` transitions `NULL → non-NULL` | `org` | Emitted once when shared |
| `comment.added` | `comments` AFTER INSERT | `entity_type IN ('task', 'milestone', 'knowledge_article')` AND `parent_comment_id IS NULL` | Inherits entity/project visibility | **Never** emit for comments on `activity_event` (prevents meta-recursion); **skip** if same actor commented on same entity in last 10 min |
| `documentation.uploaded` | `attachments` AFTER INSERT | `entity_type IN ('knowledge_article', 'team_session')` AND `kind = 'file'` | `org` (or restricted project) | 10m dedupe per `(actor, entity_id)` |
| `session.outcomes_published` | `team_sessions` AFTER UPDATE | `outcomes_published_at` transitions `NULL → non-NULL` | `org` | Emitted once on publish |
| `recognition.given` | `recognitions` AFTER INSERT | Always on insert | `org` | None |
| `announcement.published` | `announcements` AFTER INSERT/UPDATE | `published_at` transitions `NULL → non-NULL` | `org` | Emitted once on publish |

### Events Explicitly NOT Generated
- Editing task title, description, priority, due date, labels, collaborators, or Kanban `position`.
- Moving a task between `backlog` ↔ `todo`.
- Saving or updating a `work_journals` draft or `managers`-only journal entry.
- Anything involving `personal_notes`, `performance_reviews`, or `mentorship_records` (strictly private!).
- Replies on activity feed cards or reactions.
- Changing user settings or profile bios.

### Snapshot Metadata & Realtime Delivery
- `activity_events.metadata` (`jsonb`) stores a lightweight immutable snapshot (e.g., `{ "task_key": "AGX-14", "title": "Add OTP rate limiter", "project_code": "AGX", "from_status": "in_progress", "to_status": "completed", "excerpt": "..." }`). This avoids expensive multi-table polymorphic joins at feed read time.
- **Realtime subscription:** Client listens to `INSERT` on `public.activity_events` via Supabase Realtime. Supabase evaluates the `SELECT` RLS policy on `activity_events` before broadcasting to each socket. New events accumulate in a small buffer pill (`"3 new updates — Show"`) rather than auto-shifting scroll position.
- **Important nuance:** `activity_events` stores `project_id` and `visibility` directly so the RLS policy stays fast (`O(1)` membership lookup) and never leaks restricted client project events. If a project's visibility changes from `org` → `restricted`, a trigger also updates `activity_events.visibility = 'project_members'` for that `project_id`!
- **Phase 4 additions (17 enum values live):** `learning.shared` (fired once when `learning_records.is_shared` transitions to `true`) and `session.outcomes_published` (fired once when `team_sessions.outcomes_published_at` transitions `NULL → non-NULL`); `documentation.uploaded` also fires for files attached to `team_session`. Timezone-aware meeting scheduling converts org-local dates/times to UTC via `date-fns-tz` `fromZonedTime`.
- **Guest contact privacy boundary:** `session_topic_suggestions` allows active org members to browse and upvote suggestions via RLS, while `listTopicSuggestions()` in `src/features/sessions/queries.ts` projects `guest_contact` to `null` for anyone other than `suggested_by`, `founder_admin`, or `product_manager`.

---

## 7. Security, Trust Boundaries & Operational Hardening

1. **Authentication validation:** Always call `supabase.auth.getUser()` on the server (validates JWT against Supabase Auth). **Never** trust `getSession()` alone inside Server Components, Server Actions, or Route Handlers.
2. **Closed organization:** Set `enable_signup = false` in Supabase Auth config. All users enter exclusively through hashed single-use invitations (`organization_invitations.token_hash`).
3. **Service-role isolation:** `src/lib/supabase/admin.ts` includes `import 'server-only'`, references `SUPABASE_SERVICE_ROLE_KEY` (never prefixed with `NEXT_PUBLIC_`), and is audited to run only in invitation, offboarding/ban, and initial bootstrap scripts.
4. **Hard RLS everywhere:** Every table in `public` has `ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY` (default-deny). No `USING (true)` policies on sensitive tables. Security-definer helper functions explicitly pin `SET search_path = public, pg_temp`.
5. **Storage safety:**
   - All 3 buckets (`avatars`, `workspace-files`, `private-files`) are **private**.
   - Upload validation checks MIME allowlist (images PNG/JPG/WebP, PDF, DOCX/PPTX/XLSX, TXT/MD, JSON, ZIP — **explicitly blocking HTML, SVG inline execution, JS, executables**).
   - Max file size: `15 MB` per file (configurable), downloads served via short-lived signed URLs (`60s–120s`) with `download` disposition for non-image files.
6. **CSP & Security Headers:** Configure `next.config.ts` with `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, strict `Content-Security-Policy`, and `Permissions-Policy`.
7. **Secrets & CI Hygiene:** Match `genztechnologyhq` security baseline: Gitleaks secret scan + Trivy scan via `reusable-security-scan.yml`, `.env.local` gitignored, `.env.example` committed with placeholders only, separate Supabase projects for `staging` and `production`.
8. **Backups & Migrations:** All schema changes live exclusively in timestamped `supabase/migrations/*.sql` (no ad-hoc dashboard clicks in production). Daily automated Supabase Postgres backups enabled on production tier.

---

## 8. Key Performance Decisions

- **Cursor pagination** (`(created_at DESC, id DESC)`) on Activity Feed, Work Journals, Notifications, and Comments (never unbounded `SELECT *`).
- **Composite indexes** aligned to exact query shapes (e.g., `(org_id, created_at DESC, id DESC)` on `activity_events`, `(project_id, status, position)` on `tasks`, `(user_id, entry_date DESC)` on `work_journals`).
- **No N+1 queries:** Fetch actors/projects via Postgres FK joins or batched `IN (...)` lookups in RSC queries.
- **Timezone discipline:** Store all instants as `timestamptz` (UTC); store calendar dates (`entry_date`, `due_date`, `start_date`, `period_start`, `period_end`, `week_start_date`) as Postgres `date` computed in `organizations.timezone`.
- **Bundle discipline:** Lazy-load TipTap editor, Recharts, and Calendar view chunks via `next/dynamic` so `/overview` and `/my-tasks` stay snappy.

---

## 9. Deployment & Environment Topology

| Environment | Hosting | Database / Auth / Storage | Purpose |
| :--- | :--- | :--- | :--- |
| Local | `npm run dev` (`localhost:3000`) | Local Docker Supabase (`npx supabase start`) | Rapid iteration, migrations, pgTAP RLS tests |
| Staging / Preview | Vercel Preview (non-fork branches) | Supabase `genz-work-os-staging` | PR review, E2E smoke tests, schema rollout rehearsal |
| Production | Vercel Production (`work.genz.et` or chosen internal subdomain) | Supabase `genz-work-os-prod` | Daily live GenZ team workspace |

CI pipeline reuses `genztechnologyhq/.github` workflows (SHA-pinned per org policy, Tier 1 branching: `main` deployable, short-lived `feature/*`, `fix/*`, `docs/*`, `chore/*` branches with squash merges).
