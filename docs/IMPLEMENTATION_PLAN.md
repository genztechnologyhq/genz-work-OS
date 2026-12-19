# GenZ Work OS — Phased Implementation Plan

> **Current Status:** **All 6 Phases (Foundation, Core Work Management, Documentation, Learning & Sessions, Performance & Growth, and Finalization & Launch) implemented and locally verified.**  
> **Phase 1 defaults applied:** `npm` (local `pnpm` corepack cache broken), `Africa/Addis_Ababa` org timezone, Monday week start, `3` weekly meetings target, `15:00` Friday session default time, Email + Password closed invite-only Auth (`enable_signup = false`), copyable one-time invite links until SMTP/Resend is configured.

### Phase 6 Implementation Notes (2026-12-19)

- **Migrations created:**
  - `supabase/migrations/202612190016_notifications_and_search.sql` (`notifications` table, `guard_notification_before_update()`, `emit_notification()` honoring `profiles.notification_prefs`, automatic triggers for `task.assigned`, `task.in_review`, `task.blocked`, `session.presenter_assigned`, `review.shared`, and `comment.added`, guarded `supabase_realtime` enrollment, and `search_workspace()` `SECURITY INVOKER` RPC)
  - `supabase/migrations/202612190017_phase6_rls.sql` (`ENABLE` + `FORCE RLS` on `notifications` — recipient-only access; `search_workspace` restricted to `authenticated`)
  - `supabase/tests/06_finalization_security.sql` (verified on ephemeral `postgres:17`: **33/33 public tables `FORCE RLS`**, **all `SECURITY DEFINER` functions pinned `search_path`**, mute prefs, tamper guard, and zero `search_workspace` leakage across private notes / restricted projects)
- **Live UX delivered:**
  - Header **Notifications Bell** with Realtime unread badge + `/notifications` management page (mark read, mark all read, delete) + **Notification Preferences** form in `/settings`.
  - Global **`⌘K` / `Ctrl+K` Command Palette** (`src/features/search/components/command-palette.tsx`) calling `search_workspace()` (`SECURITY INVOKER`) across projects, tasks, Knowledge Hub, sessions, work journals, personal notes, and active team members + quick navigation shortcuts.
  - Editable **Dimensions** tab in `/settings/admin` allowing `founder_admin` to customize `performance_dimensions` labels, descriptions, and evidence guidance.
  - Production launch runbook created at `docs/PRODUCTION_LAUNCH_RUNBOOK.md`.
- **Security & quality audit:** `prettier --check`, `tsc --noEmit`, `eslint .` (0 errors, 0 warnings), `vitest run` (6/6 files, 28/28 tests), `next build`, `npm audit --omit=dev` (0 vulnerabilities), and static `src/` grep all green.

### Phase 5 Implementation Notes (2026-12-19)

- **Migrations created:**
  - `supabase/migrations/202612190013_phase5_enums.sql` (`review_period_type`, `review_status`, `performance_rating`; `entity_type` += `performance_review`)
  - `supabase/migrations/202612190014_performance_schema.sql` (`performance_reviews`, `performance_review_scores` with DB-enforced non-empty `evidence_notes` CHECK on every rated dimension, `performance_review_evidence`, `member_goals.review_id` FK deferred from Phase 4, role-guard INSERT trigger, column-guard UPDATE trigger for subject response/acknowledgement, and private `audit_logs` trigger for `review.shared` / `review.acknowledged` — never emitted to `activity_events`)
  - `supabase/migrations/202612190015_phase5_rls.sql` (`can_view_performance_review()`, `can_edit_performance_review()`, extended `can_view_entity()`, `ENABLE` + `FORCE RLS` on all 3 tables; `performance_reviews` SELECT evaluates directly on row columns so `INSERT ... RETURNING` works cleanly without self-query snapshot issues)
  - `supabase/tests/05_performance_rls.sql` (verified on ephemeral `postgres:17` Docker container — all 7 assertion groups green)
- **Live UX delivered:**
  - Role-aware Performance & Growth hub (`/performance`): alphabetical Team Coverage list (no rankings, averages, or rating-based sorting), Team Reviews history, My Growth timeline, and Self-Reflection flow for every member.
  - Private Review Composer (`/performance/[reviewId]`): 8 transparent qualitative dimensions with evidence guidance, DB- and UI-enforced written evidence notes, internship checkpoint status, side-by-side **Period Evidence Context** drawer (tasks, submitted journals, published Knowledge Hub articles, learning records, Friday sessions presented) with one-click Attach, Draft → Share → Member Response & Acknowledge lifecycle, and Follow-up Growth Goal creation linked via `member_goals.review_id`.
  - Management `/overview` enhanced with **Reviews & 4-week team pulse** card (30-day coverage count, draft reviews, tasks in review, and a zero-dependency responsive bar comparison of completed tasks vs submitted journals over the last 4 weeks — no comparative employee charts).

### Phase 4 Implementation Notes (2026-12-19)

- **Migrations created:**
  - `supabase/migrations/202612190010_phase4_enums.sql` (`goal_type`, `goal_status`, `learning_record_type`, `reflection_visibility`, `session_kind`, `session_status`, `attendance_status`, `suggestion_type`, `suggestion_status`; `activity_event_type` += `learning.shared`, `session.outcomes_published`; `entity_type` += `learning_record`, `team_session`, `session_topic_suggestion`)
  - `supabase/migrations/202612190011_learning_and_sessions_schema.sql` (`member_goals`, `learning_records`, `weekly_reflections`, `mentorship_records`, `team_sessions`, `session_attendees`, `session_topic_suggestions`; expanded `attachments`, `comments`, `reactions` CHECK constraints; publish-once triggers for `learning.shared`, `session.outcomes_published`, and extended `documentation.uploaded` for `team_session`)
  - `supabase/migrations/202612190012_phase4_rls_and_storage.sql` (extended `can_view_entity()`/`can_contribute_to_entity()`, `ENABLE` + `FORCE RLS` on all 7 Phase 4 tables, strict mentor/mentee/`founder_admin` RLS on `mentorship_records`, `workspace-files` extended for `team_session` materials)
  - `supabase/tests/04_learning_rls.sql` (verified on ephemeral `postgres:17` Docker container across all 6 assertion groups)
- **Live UX delivered:**
  - Unified Personal Goals (`/my/goals`): `learning`, `growth`, and `delivery` goals linked to skills or performance dimensions with manager-visibility toggle (`member_goals.review_id` deferred cleanly to Phase 5).
  - Learning & Development (`/learning`): shared/private learning records, weekly reflections (`private` / `managers` / `team`), scoped mentorship notes, and management-only skills catalog quick-add.
  - Meetings & Friday Knowledge-Sharing Sessions (`/sessions`, `/sessions/[sessionId]`): weekly meeting cadence counter (`X / weekly_meeting_target`), Upcoming / Archive / Topics & Guests tabs, attendance roster + self-RSVP + Invite All, TipTap session notes, presentation materials (`AttachmentsPanel` on `team_session`), discussion comments, publish-once learning outcomes, and topic/external-guest suggestions with upvotes & management conversion to scheduled Friday sessions.
  - **Security projection:** `guest_contact` on `session_topic_suggestions` is masked to `null` in `listTopicSuggestions()` unless the caller is the suggester or `founder_admin` / `product_manager`.
  - `/activity` updated with icons/links for `learning.shared` and `session.outcomes_published`; `/overview` updated with weekly rhythm, next Friday session, recent shared learning, and member active goals.

### Phase 3 Implementation Notes (2026-12-19)

- **Migrations created:**
  - `supabase/migrations/202612190007_phase3_enums.sql` (enum additions committed ahead of referencing triggers/constraints)
  - `supabase/migrations/202612190008_documentation_schema.sql` (`work_journals`, `personal_notes`, `knowledge_articles`, expanded `attachments`/`comments`/`reactions` checks, publish-once triggers for `journal.published`, `knowledge.published`, and `documentation.uploaded`)
  - `supabase/migrations/202612190009_phase3_rls_and_storage.sql` (`can_view_work_journal()`, extended entity helpers, `ENABLE` + `FORCE RLS` on all 3 tables, strict owner-only `personal_notes` + `private-files` Storage bucket, extended `workspace-files` for `knowledge_article`)
  - `supabase/tests/03_docs_rls.sql` (pgTAP privacy proof suite)
- **Live UX delivered:**
  - Daily Work Journal (`/journal` + global `Cmd/Ctrl + J` Log Work modal with 1.5s debounced draft autosave, `localStorage` offline fallback, daily grouping + one-click Copy Recap, managers vs team visibility, and private attachments).
  - Personal Notes (`/my/notes`, strictly owner-only RLS — zero `founder_admin` access — plus one-way copy into a new Knowledge Hub draft without leaking future private edits or `source_note_id`).
  - Knowledge Hub (`/knowledge`, `/knowledge/[articleId]` with TipTap editing, categories, tags, project gating, file attachments, and discussions).
  - `/overview` enhanced with live Work Journal check-in cards (today's submissions/blockers for management; today's entry count & draft reminder for members).

### Phase 2 Implementation Notes (2026-12-19)

- **Migrations created:**
  - `supabase/migrations/202612190004_projects_tasks_schema.sql` (`projects`, `project_members`, `project_milestones`, `tasks`, `task_collaborators`, `task_dependencies`, `attachments`, `task_evidence`, `comments`, `reactions`, `activity_events` + enums, indexes, and FTS `tsvector` GIN columns)
  - `supabase/migrations/202612190005_activity_triggers_and_guards.sql` (`record_activity_event()`, auto `task_number`, subtask depth guard, dependency cycle CTE check, `version` optimistic concurrency bump, visibility sync to historical `activity_events`, and automatic triggers for all 12 Phase 2 activity event types)
  - `supabase/migrations/202612190006_phase2_rls_and_storage.sql` (project/entity RLS helpers, `ENABLE` + `FORCE RLS` on all 11 tables, `anon` revokes, read-only `activity_events`, private `workspace-files` Storage bucket, guarded `supabase_realtime` publication enrollment)
  - `supabase/tests/02_work_rls.sql` (pgTAP suite for Phase 2 invariants)
- **Approved scope deltas documented for Phase 2:**
  - Added `tasks.labels text[]` (GIN indexed) to support task labels directly.
  - Added `projects.version` and `tasks.version` integer columns for optimistic concurrency control during concurrent edits and Kanban drags.
  - Pulled `attachments`, private `workspace-files` bucket, and `/api/files/[attachmentId]` signed-URL proxy forward from Phase 3 so task/project file attachments work end-to-end with no dead buttons.
  - Expanded Phase 2 `activity_event_type` to the 12 core work events requested (`project.created`, `project.updated`, `project.status_changed`, `project.member_added`, `milestone.completed`, `task.created`, `task.assigned`, `task.status_changed`, `task.submitted_for_review`, `task.completed`, `task.commented`, `task.deadline_changed`) with `actor_name_snapshot` and deduplication windows.
  - Deferred Announcements and Recognition composers, Work Journal, Knowledge Hub, Personal Notes, Learning/Sessions, and Performance Reviews cleanly to their scheduled phases.

### Phase 1 Implementation Notes (2026-12-19)

- **Migrations created:**
  - `supabase/migrations/202612190001_extensions_and_enums.sql` (`pgcrypto`, `org_role`, `member_status`, `skill_proficiency`, `set_updated_at()`)
  - `supabase/migrations/202612190002_core_org_and_profiles.sql` (`organizations`, `profiles`, `organization_members`, `organization_invitations`, `audit_logs`, `performance_dimensions`, `skills`, `member_skills` + triggers for email guard, last active `founder_admin` lockout safeguard, and audit logging)
  - `supabase/migrations/202612190003_rls_and_storage.sql` (RLS helpers, `ENABLE` + `FORCE RLS` on all 8 tables, `anon` revokes, private `avatars` Storage bucket & owner-folder policies)
  - `supabase/seed.sql` (idempotent: 1 `GenZ Technology` org, 8 `performance_dimensions`, 18 starter `skills` — zero fake users)
  - `supabase/tests/01_foundation_rls.sql` (pgTAP RLS test suite)
- **Key implementation notes:**
  - Next.js `16.5.3` uses `src/proxy.ts` (`export async function proxy`) instead of deprecated `middleware.ts`.
  - `(workspace)/layout.tsx` and `/` set `export const dynamic = 'force-dynamic'` so authenticated/redirect routes are never statically cached without env vars.
  - `scripts/bootstrap-founder.ts` (`npm run bootstrap:founder`) provides safe one-time Founder / Admin creation.
  - Live `npx supabase start` / hosted Supabase credentials and transactional email (Resend/SMTP) remain to be configured by the Founder.

---

## Decisions Requiring Founder Approval

Before starting Phase 1 (`T1.1`), please confirm or adjust these 10 decisions:

| # | Decision | Recommended Default | Why It Matters |
| :---: | :--- | :--- | :--- |
| **1** | **Default project visibility** | `org` for Internal Products & Research; optional `restricted` toggle for confidential Client Projects | Balances transparency with client NDA protection in RLS & Activity Feed |
| **2** | **`project_lead` journal scope** | `founder_admin` + `product_manager` view all submitted `managers` journals; `project_lead` sees *only* `managers` entries tagged to projects they lead (+ all `team`-shared entries) | Determines RLS policy on `work_journals` |
| **3** | **Performance review authority & rubric** | 4-level qualitative scale (`developing`, `meeting`, `strong`, `exemplary` + `not_observed`); `product_manager` can review ICs only; `founder_admin` retains sole access to all reviews | Prevents conflict of interest & avoids numeric ranking |
| **4** | **Task status update openness** | Active `member`s on a project can update status on `org` projects; `viewer` is read-only; `owner_id` required for all non-`backlog` statuses | Keeps 6-person team collaboration friction-free while enforcing ownership |
| **5** | **Org timezone & weekly cadence** | `Africa/Addis_Ababa` (UTC+3), week starts Monday, target `3` team meetings/week, confirm Friday session default time (e.g., `15:00`) | Prevents off-by-one `entry_date` and weekly summary boundaries |
| **6** | **Auth method & email provider** | Email + Password (public signup disabled, hashed single-use invite links); local/dev shows copyable invite link, prod uses Resend/SMTP (confirm if Google Workspace OAuth is also wanted later) | Governs Phase 1 auth setup & secrets |
| **7** | **Rich-text storage format** | TipTap JSON (`jsonb`) + extracted `search_text` column for XSS-safe rendering & Postgres FTS | Eliminates raw HTML XSS risks across journals, notes, and docs |
| **8** | **Package manager & repo location** | Create app at `/home/exodus/.gemini/antigravity/scratch/genz-work-os` using **`npm`** (works cleanly today; local `pnpm` corepack cache is currently broken) | Avoids broken tooling friction on Day 1 |
| **9** | **Hosting & environments** | Vercel (matching `genztechnologyhq/.github/reusable-deploy.yml`) + 2 Supabase Cloud projects (`staging`, `production`) + local Docker Supabase for dev/RLS tests | Matches org CI/CD & separates preview from prod data |
| **10** | **GitHub/AgriX auto-sync** | Defer GitHub webhook/PR sync past Phase 6; paste PR links as `task_evidence` in MVP | Keeps MVP focused and avoids webhook complexity |

---

## Delivery Overview

```mermaid
flowchart LR
    P1["Phase 1: Foundation"] --> P2["Phase 2: Core Work Management"]
    P2 --> P3["Phase 3: Documentation"]
    P3 --> P4["Phase 4: Learning & Sessions"]
    P4 --> P5["Phase 5: Performance & Growth"]
    P5 --> P6["Phase 6: Finalization & Launch"]
```

Every phase ends with a **working, tested vertical slice** pushed via PR (Tier 1 branching) — no placeholder screens pretending to work.

---

## Phase 1: Foundation

**Goal:** Bootable Next.js + Supabase workspace with closed invite-only Auth, verified RLS foundation, org roles, team directory, and final application shell.

| Task ID | Task Description | Depends On | Deliverable | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- |
| **T1.1** | Scaffold Next.js App Router + TypeScript (strict) + Tailwind + `shadcn/ui` + ESLint + Prettier + Vitest + `.env.example` + `.gitignore` | Approval | Base repo in `genz-work-os/` | `npm run dev`, `npm run typecheck`, `npm run lint`, `npm run build` succeed cleanly |
| **T1.2** | Add `genztechnologyhq/.github` Tier 1 CI caller (`reusable-security-scan.yml`, `reusable-node-ci.yml`) + `next.config.ts` security headers | T1.1 | `.github/workflows/ci.yml`, headers config | Security headers present on responses; CI workflow YAML valid |
| **T1.3** | Initialize Supabase CLI config (`enable_signup = false`, storage limits, local Postgres via Docker), env validator (`src/lib/env.ts`), and 3 Supabase clients (`client.ts`, `server.ts`, `admin.ts` w/ `server-only`) | T1.1 | `supabase/config.toml`, `src/lib/supabase/*` | `admin.ts` cannot be imported in client bundle; missing env vars fail loudly at startup |
| **T1.4** | Author initial SQL migrations: extensions, enums, `organizations`, `profiles`, `organization_members`, `organization_invitations`, `audit_logs`, `performance_dimensions`, `skills`, `member_skills`, RLS helpers (`is_active_member`, `has_org_role`), baseline RLS policies, and `supabase/seed.sql` | T1.3 | `supabase/migrations/0001..0003.sql`, `seed.sql` | Clean reset (`npx supabase db reset`) succeeds; generated TS types match schema |
| **T1.5** | Auth middleware, `getCurrentMember()` (`getUser()`), `/login`, `/forgot-password`, `/reset-password`, `/auth/callback`, logout action | T1.3, T1.4 | Working closed auth flow | Unauthenticated routes redirect to `/login`; deactivated users blocked immediately; zero signup route exists |
| **T1.6** | Invitation-only onboarding (`/settings/admin` Invitations tab + `/invite/[token]` flow + one-time founder bootstrap script + audit log entries) | T1.4, T1.5 | Admin invite & acceptance flow | Hashed single-use token expires in 7d, rejects reuse/revocation/wrong state; `audit_logs` records create/accept/revoke |
| **T1.7** | App workspace shell (`(workspace)/layout.tsx`): persistent collapsible left sidebar, mobile drawer, top bar shell, `EmptyState` / `UserAvatar` / `StatusBadge`, theme tokens, typography | T1.5 | Responsive shell + nav skeleton (only built routes enabled; upcoming modules labeled cleanly as planned/gated) | Desktop & mobile layouts verified; active route highlight; WCAG AA contrast |
| **T1.8** | Team Directory (`/team`), Member Profile (`/team/[userId]`, `/my/profile`), basic avatar upload (`avatars` private bucket), Admin member role/deactivation UI | T1.6, T1.7 | Live org directory & admin member management | Directory searchable; users edit only own profile; admin cannot deactivate last `founder_admin` |
| **T1.9** | Unit tests for `permissions.ts` + `env.ts` + token hashing + **pgTAP RLS tests** (`anon`, `deactivated`, self-escalation blocked, invite secrecy) | T1.4, T1.6, T1.8 | `tests/unit/*`, `supabase/tests/01_foundation_rls.sql` | All Vitest & `supabase test db` assertions pass |

**Phase 1 Testing Gate:** `typecheck`, `lint`, `build`, Vitest, `supabase test db` (pgTAP), and manual invite → login → edit profile → deactivate test.

---

## Phase 2: Core Work Management

**Goal:** Teams can manage projects (starting with AgriX), run tasks across List/Kanban/Calendar, post announcements, give recognition, and experience the live Activity Feed + role-aware `/overview`.

| Task ID | Task Description | Depends On | Deliverable | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- |
| **T2.1** | SQL migrations for `projects`, `project_members`, `project_milestones`, `tasks`, `task_collaborators`, `task_dependencies`, `task_evidence`, `comments`, `reactions`, `announcements`, `announcement_reads`, `recognitions`, `activity_events` + triggers (`assign_task_number`, `enforce_subtask_depth`, `prevent_task_dependency_cycle`, `sync_project_activity_visibility`, `emit_activity_event` with dedupe) + RLS policies | Phase 1 | Migrations + regenerated DB types | Constraints prevent cycles, depth > 1, unassigned active tasks, and direct client writes to `activity_events` |
| **T2.2** | TipTap reusable editor + safe JSON read-only renderer + Zod validator + `extractPlainText()` | T1.1 | `src/components/editor/*`, `src/lib/tiptap.ts` | Blocks `javascript:` URLs; outputs JSON + plain text cleanly |
| **T2.3** | Projects module: `/projects` list (type/status filter), Create/Edit/Archive Project modal, `/projects/[projectId]` overview, team member assignments, visibility toggle, milestones CRUD | T2.1, T2.2 | Full Projects & Milestones UI + actions | Project codes (`AGX`) unique; restricted project invisible to non-members; milestone completion emits event |
| **T2.4** | Tasks core: create/edit task & single-level subtask, owner + collaborators, dependencies picker (shows unresolved blockers), task detail drawer/modal, `task_evidence` links & completion summary, comments & reactions | T2.1, T2.2, T2.3 | Task CRUD + detail drawer | Keys auto-number (`AGX-1`, `AGX-2`…); moving to `blocked` prompts reason; `in_review`/`completed` prompts evidence |
| **T2.5** | Task views: List view (grouped/sortable/filterable), Kanban board (`@dnd-kit/core` + optimistic updates + sparse `position` reordering), Calendar view (month/week by `due_date` + milestones overlay) + `/my-tasks` aggregation | T2.4 | 3 task views + `/my-tasks` | Dragging persists order across refresh; keyboard accessible DnD; Calendar renders dates in org timezone |
| **T2.6** | Team Activity Feed (`/activity`): cursor pagination, filters (category/project/actor/date), inline reactions & comment threads, Realtime `"N new updates"` pill, Recognition composer modal | T2.1, T2.4 | Live `/activity` feed + recognition | Rapid drag back-and-forth emits max 1 `task.started` per 30m; no metadata-edit spam; restricted events hidden |
| **T2.7** | Announcements banner & management UI + **Role-aware `/overview` Dashboard** (Founder/PM view vs Member view vs `project_lead` strip) | T2.3, T2.5, T2.6 | Functional `/overview` + announcements | Founder sees accurate KPIs, overdue/blocked lists, upcoming deadlines, recent activity; member sees My Tasks, My Projects, Today's priorities |
| **T2.8** | pgTAP RLS tests for restricted projects, task ownership, dependency cycles, activity event anti-noise + Playwright E2E smoke (create project → create task → drag Kanban → verify activity event) | T2.5, T2.6, T2.7 | `02_work_rls.sql`, `tests/e2e/core-work.spec.ts` | All automated checks green |

**Phase 2 Testing Gate:** Restricted project leak test passes; real-time activity feed works in 2 concurrent browser sessions; Kanban persists ordering.

---

## Phase 3: Documentation & File Attachments

**Goal:** Enable daily 3–5 minute work journaling, strictly private personal notes, shared Knowledge Hub, and safe private file attachments across tasks/docs/journals.

| Task ID | Task Description | Depends On | Deliverable | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- |
| **T3.1** | SQL migrations for `attachments`, `work_journals`, `personal_notes`, `knowledge_articles` + `search_vector` GIN indexes + `can_view_entity()` RLS helper + Storage bucket policies (`workspace-files`, `private-files`) + `journal.published` / `knowledge.published` / `documentation.uploaded` triggers | Phase 2 | Migrations + storage policies | `founder_admin` blocked from reading others' `personal_notes` & `draft` journals; non-authors cannot edit others' notes |
| **T3.2** | Private file upload/download Route Handlers (`/api/files/upload-url`, `/api/files/[attachmentId]`) + reusable `FileAttachmentList` / uploader component (files + external links) | T3.1 | Secure attachments wired to Tasks, Projects, Journals, Knowledge | Blocks HTML/SVG/executables and > 15 MB; signed URLs expire in ≤ 120s; respects entity RLS |
| **T3.3** | Daily Work Journal (`/journal`): multiple entries/day, org-timezone date default, quick-entry modal (`Cmd/Ctrl + J`), debounced autosave draft + `localStorage` fallback, submit (`managers` vs `team`), edit history timestamp, daily recap grouping + "Copy Recap", search & filters | T3.1, T3.2 | Full `/journal` module | Quick entry completable in < 5 min; draft invisible to managers; `team` submit emits **one** feed event; subsequent edits don't re-emit |
| **T3.4** | Personal Notes (`/my/notes`): folders/types (`note`, `idea`, `technical`, `research`, `bookmark`), tags, pin, search, TipTap editor, **"Publish to Knowledge Hub"** safe-copy flow | T3.1, T3.2 | Private `/my/notes` workspace | Publishing creates independent draft copy; later note edits never alter published article |
| **T3.5** | Knowledge Hub (`/knowledge`, `/knowledge/[articleId]`): categories, tags, project link, draft/publish/archive, attachments, comments, reactions, search & filters | T3.1, T3.2, T3.4 | Shared `/knowledge` hub | Published article emits `knowledge.published`; restricted-project docs hidden from non-members |
| **T3.6** | Wire Journal widget + recent Knowledge/Learning hooks into `/overview`; add pgTAP tests for `personal_notes` privacy, `work_journals` draft/manager/team visibility, and `private-files` isolation + Playwright E2E for Journal autosave/submit & Note→Knowledge copy | T3.3, T3.4, T3.5 | `03_docs_rls.sql`, `tests/e2e/journal-notes.spec.ts` | Privacy proofs 100% green |

---

## Phase 4: Learning, Development & Sessions

**Goal:** First-class continuous technical learning, personal goals, mentorship logs, recurring ≥ 3/week team meetings, and Friday peer-to-peer knowledge-sharing archive.

| Task ID | Task Description | Depends On | Deliverable | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- |
| **T4.1** | SQL migrations for `member_goals`, `learning_records`, `weekly_reflections`, `mentorship_records`, `team_sessions`, `session_attendees`, `session_topic_suggestions` + RLS + `learning.shared` & `session.outcomes_published` triggers | Phase 3 | Migrations + regenerated types | Mentorship records strictly limited to mentor, mentee, and `founder_admin`; guest contact hidden from non-mgmt/non-suggester |
| **T4.2** | Skills & Profiles enhancement (`member_skills` editor with proficiency + interests, visible in `/team` filters) + unified `/my/goals` page (`learning`, `growth`, `delivery` goals) | T4.1 | Skills & Goals UI | Members filter directory by skill (e.g., `Flutter`, `Supabase`) |
| **T4.3** | Learning & Development (`/learning`): Learning Records (shared vs private, "Promote from Journal learning" link), Weekly Reflections, Mentorship Records tab (scoped) | T4.1, T4.2 | Full `/learning` module | Shared record emits `learning.shared`; private reflection invisible to peers |
| **T4.4** | Meetings & Friday Knowledge-Sharing (`/sessions`, `/sessions/[sessionId]`): schedule meetings & Friday sessions, presenter assignment, attendance tracker, slide/file attachments, TipTap notes, publish learning outcomes, historical archive, Topic & External Guest Suggestions + upvotes + "Convert to Session" | T4.1, T3.2 | Full `/sessions` module | Publishing outcomes emits `session.outcomes_published`; Calendar view in Projects optionally overlays sessions |
| **T4.5** | Wire weekly meeting cadence (`X / 3`), next Friday session, team learning activity, and personal goals into `/overview` + pgTAP tests for mentorship/reflection privacy | T4.3, T4.4 | `04_learning_rls.sql`, updated `/overview` | Founder sees meeting cadence & Friday presenter immediately |

---

## Phase 5: Performance & Growth

**Goal:** Evidence-based, ethical, strictly private performance reviews, internship tracking, and growth timelines — zero rankings, zero AI judgment, zero surveillance.

| Task ID | Task Description | Depends On | Deliverable | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- |
| **T5.1** | SQL migrations for `performance_reviews`, `performance_review_scores`, `performance_review_evidence` + column-guard trigger (member can only update `member_response` / `status = 'acknowledged'` / `acknowledged_at`) + role-guard trigger (PM cannot review `founder_admin`) + RLS + `audit_logs (review.shared)` trigger | Phase 4 | Migrations + strict RLS | DB rejects rated dimension without `evidence_notes`; rejects peer read; rejects `draft` read by subject |
| **T5.2** | Performance Workspace (`/performance`): role-aware index (Management sees team coverage list — **no rankings/sorts by rating!**; Members see My Growth history + Self-Reflection button) | T5.1 | `/performance` hub | Clean qualitative overview, zero leaderboard UI |
| **T5.3** | Review Composer (`/performance/[reviewId]`): 8 transparent dimensions with guidance copy, qualitative 4-level selector + `not_observed`, mandatory `evidence_notes`, side-by-side **Evidence Drawer** pulling real tasks, journals, articles, learning records, Friday talks, and recognitions for the period, Share → Acknowledge flow, "Create Growth Goal from Review" | T5.1, T5.2 | Complete review lifecycle | Member reads only after `shared`; member response & acknowledgement persist; linked evidence deep-links accurately |
| **T5.4** | Internship checkpoint fields & growth timeline view + Founder `/overview` enhancement (review coverage count, pending `in_review` queue, max 1 tasteful Recharts trend: completed tasks & submitted journals per week) | T5.2, T5.3 | Enhanced `/overview` + member timeline | Zero comparative employee charts |
| **T5.5** | Exhaustive pgTAP RLS suite (`05_performance_rls.sql`) proving PM/peer/draft/evidence/self-review guards + Playwright E2E review lifecycle | T5.3, T5.4 | Verified test suite | Every negative authorization case passes |

---

## Phase 6: Finalization, Hardening & Production Launch

**Goal:** Polish daily usability (notifications, global `Cmd+K` search), complete security/performance audits, verify backups, and roll out cleanly to the GenZ team.

| Task ID | Task Description | Depends On | Deliverable | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- |
| **T6.1** | Notifications table, triggers/emitters (assigned, collaborator, @mention, `in_review`, `blocked`, Friday presenter assigned, recognition, review shared, announcement), header bell dropdown, `/notifications` page, user preference toggles in `/settings` | Phase 5 | Working in-app notifications | Users see only own notifications; mark-read & mark-all-read persist; respects mute prefs |
| **T6.2** | Global Search (`search_workspace()` `SECURITY INVOKER` RPC using `tsvector` + GIN) + `Cmd/Ctrl + K` command palette (search + quick navigation + quick create) | Phase 5 | `Cmd+K` palette & RPC | Search returns instant authorized results across modules; never leaks private notes or restricted projects |
| **T6.3** | Admin Settings completion: org timezone/cadence editor, editable `performance_dimensions` descriptions, `audit_logs` viewer, transactional email provider setup (Resend/SMTP) for prod invites | Phase 5 | Complete `/settings/admin` | Config updates immediately reflect in dates/meeting cadence |
| **T6.4** | Comprehensive Security Review: verify `FORCE RLS` on all 36 tables, inspect all `SECURITY DEFINER` `search_path` pins, grep for `SUPABASE_SERVICE_ROLE_KEY` & `dangerouslySetInnerHTML`, run `npm audit`, Gitleaks + Trivy CI scan, verify CSP headers & signed URL TTLs | T6.1–T6.3 | Security audit checklist signed off | Zero critical/high findings; zero client secret leaks |
| **T6.5** | Performance & Accessibility Pass: verify cursor pagination, React dynamic imports on heavy editors/charts, mobile viewport walkthrough (375px–1440px), keyboard nav, Lighthouse/bundle check | T6.1–T6.3 | Optimization PR + walkthrough | Clean responsive UX, fast TTFB/LCP on `/overview` & `/my-tasks` |
| **T6.6** | Production Deployment & Onboarding: provision `staging` + `production` Supabase Cloud projects, configure Vercel env vars & domain, verify automated backups + migration rehearsal on staging, bootstrap Founder account, invite the 5 GenZ teammates, seed initial `AgriX` project | T6.4, T6.5 | Live GenZ Work OS + runbook | All 6 team members onboarded, first Friday session & AgriX tasks live |

---

## Testing Strategy Summary

| Layer | Tooling | Scope |
| :--- | :--- | :--- |
| Static | TypeScript `strict`, ESLint, `genztechnologyhq` Gitleaks + Trivy | Every PR |
| Unit | Vitest | Permission predicates, Zod schemas, TipTap sanitizer/plain-text extractor, org-timezone date math, token hashing, sparse Kanban ordering |
| Database & RLS | pgTAP (`supabase test db`) | Every table RLS isolation rule, triggers, anti-noise dedupe, dependency cycle checks, evidence constraints, column-level update guards |
| E2E | Playwright (headless Chromium against staging/local) | Invite onboarding, Project/Task/Kanban/Activity, Journal autosave/submit, Note→Knowledge copy, Friday session publish, Performance Review share/acknowledge, `Cmd+K` search |
| Manual UX | Desktop + mobile real-team dogfood | 3–5 min journal speed check, visual calm/clarity, zero dead buttons |

---

## Key Risks & Mitigations

| Risk | Mitigation |
| :--- | :--- |
| **Team skips daily journal because it feels like admin work** | Keep Quick Entry (`Cmd+J`) ultra-fast with only 1 required field (`worked_on`), smart project defaults, optional fields collapsed/lightweight, and founder modeling the habit daily. |
| **Activity Feed becomes noisy and ignored** | Strict trigger allowlist (17 event types through Phase 4), 10–30 min cooldown dedupe, no metadata-edit events, no draft events. |
| **Complex RLS bugs leaking private notes or restricted client projects** | Default-deny `FORCE RLS` + dedicated pgTAP negative tests written **inside the same phase** as each table (never postponed to Phase 6). |
| **Scope creep into GitHub sync, Slack bots, or time tracking** | Re-check every feature request against the 8 Product Philosophy principles and Non-Goals list; ship Phase 1–3 to the real team before polishing Phase 5–6. |
| **Broken local `pnpm` corepack cache** | Default to `npm` (verified working locally on Node 22) or repair corepack prior to `T1.1`. |
