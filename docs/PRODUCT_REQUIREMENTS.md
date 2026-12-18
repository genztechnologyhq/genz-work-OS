# GenZ Work OS — Product Requirements Document (PRD)

> **Tagline:** Work. Document. Learn. Grow.  
> **Organization:** GenZ Technology (`genztechnologyhq` · [genz.et](https://genz.et))  
> **Document Status:** Draft for Founder Approval (Planning Phase — No Implementation Started)

---

## 1. Product Vision & Purpose

**GenZ Work OS** is a private, internal operating platform built exclusively for the GenZ team. It unifies project execution, daily work documentation, a live team activity narrative, personal and shared knowledge management, continuous technical learning, and evidence-based professional growth inside one calm, minimal workspace.

Unlike traditional project management tools focused strictly on tickets and status boards, GenZ Work OS centers on a single question:

> *What are we building, what did we actually accomplish and learn, what is blocked, and how is each person growing?*

### Product Philosophy

1. **Minimalism:** Clean interface, restrained density, strong typography, and purposeful empty states — no decorative clutter or chart overload.
2. **Transparency:** Work and project progress are visible across the authorized team by default (with explicit privacy boundaries where trust requires them).
3. **Ownership:** Every active task, milestone, project, and knowledge-sharing session has one clear responsible owner.
4. **Documentation:** Important decisions, debugging lessons, and daily progress are captured while fresh so context never vanishes.
5. **Learning:** Peer-to-peer knowledge sharing and personal learning sit alongside task execution as first-class workflows.
6. **Growth:** Reviews help people build real engineering, design, and product capability through evidence and written feedback.
7. **Accountability:** Measure outcomes and real contributions, never artificial activity metrics.
8. **Simplicity:** Keep daily rituals fast — daily journaling should take **3–5 minutes**.

---

## 2. Explicit Non-Goals & Anti-Patterns

To protect team trust and prevent scope creep, GenZ Work OS will **never** include:

- Public user registration or self-service signup.
- Client-facing portals, external guest dashboards, or multi-tenant workspace switching.
- Employee surveillance (no keystroke logging, screenshots, screen recording, webcam checks, idle timers, or online-presence tracking).
- Automated employee rankings, leaderboards, or score-based sorting of team members.
- AI-generated employment decisions or automated performance judgments.
- Task-count-only performance metrics or "points/velocity" pressure scoring.
- Microservices, separate backend servers, or premature external integrations (e.g., GitHub PR webhook sync is deferred past MVP; links can simply be attached as task evidence).

---

## 3. Team Context & Operating Rhythm

### Current Team (6 members, designed to scale)

| Initial Seat | Mapped Org Role | Primary Focus |
| :--- | :--- | :--- |
| Founder / Product Manager | `founder_admin` | Strategy, product direction, delivery oversight, reviews, mentoring |
| Backend Developer | `developer` | APIs, databases, system architecture, internal & client backends |
| Backend / Flutter Developer | `developer` | Backend services and cross-platform Flutter mobile apps (e.g., AgriX) |
| Frontend Developer #1 | `developer` | Next.js / React web applications and UI engineering |
| Frontend Developer #2 | `developer` | Next.js / React web applications and frontend quality |
| UI/UX Designer | `designer` | Research, wireframes, design systems, visual craft |

Future growth seats supported without schema changes: additional `product_manager`, `project_lead`, `developer`, `designer`, and `intern` roles.

### Operating Practices Baked Into the Product

1. **Minimum 3 team meetings per week:** Lightweight meeting scheduling, agendas, attendance, notes, action items, and a subtle weekly cadence indicator on the Founder dashboard.
2. **Friday peer-to-peer knowledge-sharing sessions:** Dedicated scheduler, assigned presenter, topic, materials, attendance, notes, published learning outcomes, historical archive, topic suggestions, and external guest recommendations.
3. **Daily work documentation:** Fast 3–5 minute journal supporting multiple entries per day, optional project/task links, autosaved private drafts, and daily recap summaries.
4. **Collaborative task planning:** Lightweight tasks, single-level subtasks, single owner + collaborators, dependencies, completion evidence, and List / Kanban / Calendar views.
5. **Continuous technical learning:** Skill profiles, learning goals, learning records, weekly reflections, and mentorship logs.
6. **Regular progress & performance reviews:** Evidence-backed weekly/monthly reviews and internship checkpoints across 8 transparent dimensions.

---

## 4. Core Activity & Documentation Cycle

```text
1. Receive or create work (Project / Task / Initiative)
2. Work on the assigned responsibility (and collaborate/comment)
3. Update status & record progress
4. Meaningful lifecycle events appear automatically in the Team Activity Feed
5. Document work, blockers, and learnings in the Daily Work Journal
6. Submit work for review with completion evidence
7. Record reusable takeaways in Learning Records or the Knowledge Hub
8. Share insights in Friday Peer-to-Peer Knowledge-Sharing Sessions
9. Management conducts evidence-based reviews & gives written feedback
```

**Automation principle:** Never ask users to re-type events the system already knows. Moving a task to `in_review`, `blocked`, or `completed`, creating a project, publishing a journal entry or knowledge article, completing a milestone, publishing Friday session outcomes, or sending recognition automatically generates a structured activity event.

---

## 5. Functional Requirements by Module

### Module A: Organization & Team

| ID | Requirement | Priority | Phase |
| :--- | :--- | :--- | :--- |
| A-01 | Single seeded GenZ organization (`organizations`) with configurable name, tagline, timezone, week start day, weekly meeting target (`3`), and Friday session default slot. | P0 | 1 |
| A-02 | Secure invitation-only onboarding with hashed single-use tokens, 7-day expiry, revocation, and disabled public Auth signup. | P0 | 1 |
| A-03 | Member profiles: full name, display name, avatar, bio, job title, department/specialization, skills, technical interests, project assignments, `reports_to`, and `mentor_id`. | P0 | 1 |
| A-04 | Role-based access control using 6 org roles: `founder_admin`, `product_manager`, `project_lead`, `developer`, `designer`, `intern`. | P0 | 1 |
| A-05 | Team directory searchable by name, role, specialization, and skill; displays active project assignments (no surveillance metrics). | P1 | 1 |
| A-06 | Organization announcements with pinned flag, body (rich text), and read receipts. | P1 | 2 |
| A-07 | Safe member deactivation (instant access revocation while preserving all historical work, tasks, journals, and reviews). | P0 | 1 |
| A-08 | Audit log for sensitive admin actions (invite sent/revoked/accepted, role changed, member deactivated, review shared). | P1 | 1 |

### Module B: Role-Aware Dashboard (`/overview`)

| ID | Requirement | Priority | Phase |
| :--- | :--- | :--- | :--- |
| B-01 | **Founder / Management Dashboard** (`founder_admin`, scoped for `product_manager`): KPI strip (active team members, active projects, active tasks, completed this week, overdue, blocked), upcoming deadlines (7–14 days), blocked tasks list, weekly work summary (submitted journals, highlights, blockers), meeting cadence (`X / 3` meetings this week + next Friday session), compact recent team activity feed, and recent team learning activity. | P0 | 2 (enhanced Phase 5) |
| B-02 | **Team Member Dashboard** (`developer`, `designer`, `intern`, `project_lead`): My active projects, my assigned tasks grouped by urgency, today's priorities, upcoming deadlines, quick Work Journal check-in CTA + today's entries, relevant recent activity, my recent learning records, and my active goals. `project_lead` additionally gets a compact "Projects I Lead" health strip. | P0 | 2 |
| B-03 | Active pinned announcements banner (dismissible after marking read). | P1 | 2 |
| B-04 | Dashboard strictly avoids chart clutter: max 1 lightweight trend visualization (Recharts) on the management overview (e.g., weekly completed tasks vs. journals submitted), prioritizing scannable action lists and direct deep links. | P1 | 2 / 5 |

### Module C: Projects & Tasks (`/projects`, `/my-tasks`)

| ID | Requirement | Priority | Phase |
| :--- | :--- | :--- | :--- |
| C-01 | Create, edit, hold, complete, and archive projects with: name, code (e.g., `AGX` for task keys like `AGX-12`), description (TipTap), `project_type` (`internal_product`, `client_project`, `research_initiative`), `status`, `priority`, `project_manager_id`, team members (`lead`, `member`, `viewer`), start date, target completion date, and `visibility` (`org` default, `restricted` for sensitive client work). | P0 | 2 |
| C-02 | Project milestones: title, description, due date, status (`pending`, `in_progress`, `completed`), completion note; completing a milestone emits an activity event. | P1 | 2 |
| C-03 | Create/edit tasks and single-level subtasks (`parent_task_id` enforced to max depth 1). Fields: auto-numbered key, title, description (TipTap), status (`backlog`, `todo`, `in_progress`, `in_review`, `blocked`, `completed`), priority (`low`, `medium`, `high`, `urgent`), **one responsible owner** (`owner_id`, required for all active statuses outside `backlog`), additional collaborators, due date, optional start date, blocked reason note (encouraged when moving to `blocked`). | P0 | 2 |
| C-04 | Task dependencies (`blocker_task_id` → `blocked_task_id`) with self-link and cycle prevention enforced in Postgres. Visual indicator when a task has unresolved blockers. | P1 | 2 |
| C-05 | Task comments (threaded 1-level replies) and reactions. | P0 | 2 |
| C-06 | Attachments & external links (Figma, GitHub PR, Loom, docs, PDFs, screenshots) on projects, tasks, and task evidence via private Supabase Storage signed URLs. | P1 | 3 (basic links in Phase 2, file uploads in Phase 3) |
| C-07 | Task completion evidence: dedicated `task_evidence` entries (summary note + link/file) captured when marking a task `in_review` or `completed` (optional quick bypass for trivial chores, strongly prompted for deliverables). | P1 | 2 / 3 |
| C-08 | **Three task views:** List view (grouped/sortable/filterable), Kanban view (`dnd-kit` drag-and-drop across status columns with persisted ordering), and Calendar view (month/week by `due_date`, showing milestones and optional session overlay). | P0 (List/Kanban), P1 (Calendar) | 2 |
| C-09 | Dedicated `/my-tasks` view aggregating tasks where user is owner or collaborator across all projects, with Today / Upcoming / Overdue / In Review / Completed tabs. | P0 | 2 |

### Module D: Team Activity Feed (`/activity`)

| ID | Requirement | Priority | Phase |
| :--- | :--- | :--- | :--- |
| D-01 | Chronological, paginated timeline (cursor-based) telling the story of team progress. | P0 | 2 |
| D-02 | Meaningful event allowlist only (15 event types — see Section 6 of `TECHNICAL_ARCHITECTURE.md`): project creation/completion, milestone completion, task started / submitted for review / blocked / completed, journal published, knowledge published, learning shared, top-level comment added, documentation uploaded, Friday session outcomes published, recognition given, announcement published. | P0 | 2 |
| D-03 | Anti-noise deduplication: rapid back-and-forth transitions (e.g., dragging a task out and back into `in_progress` within 15 minutes) do not flood the feed. Routine metadata edits (title, priority, due date, Kanban position) never generate events. | P0 | 2 |
| D-04 | Each feed item displays actor avatar/name, concise human-readable narrative, project badge (when applicable), deep link to entity, relative + exact timestamp on hover, reaction bar, and inline comment thread. | P0 | 2 |
| D-05 | Filters: event category/type, project, team member, date range; quick tabs ("All", "Deliveries", "Docs & Learning", "Recognition"). | P0 | 2 |
| D-06 | Live updates via Supabase Realtime with a non-disruptive "N new updates" banner (no layout jumping). | P1 | 2 |
| D-07 | Strict visibility enforcement: events belonging to `restricted` projects or `managers`-only items never appear to unauthorized users. | P0 | 2 |
| D-08 | Recognition composer: any team member can give public recognition (linked optionally to a project/task and value category), emitting `recognition.given`. | P1 | 2 |

### Module E: Daily Work Journal (`/journal`)

| ID | Requirement | Priority | Phase |
| :--- | :--- | :--- | :--- |
| E-01 | Dedicated journal workspace supporting **multiple entries per day** per user, defaulting `entry_date` to the org timezone date. | P0 | 3 |
| E-02 | Structured fast-entry fields: date, optional project, optional task, entry type (`task_work`, `research`, `meeting`, `debugging`, `exploration`, `documentation`, `other`), What I worked on (required), What I accomplished, What remains, Challenges/blockers, What I learned, Next steps, and evidence links/files. | P0 | 3 |
| E-03 | Quick-entry modal accessible from sidebar/header (`Cmd/Ctrl + J`) optimized for 3–5 minute daily documentation. | P1 | 3 |
| E-04 | Autosave drafts (`status = 'draft'`, strictly private to author) with debounced server save + `localStorage` recovery. | P0 | 3 |
| E-05 | Submit flow sets `status = 'submitted'` with chosen `visibility`: `managers` (author + authorized management) or `team` (entire org + automatically emits `journal.published` event). | P0 | 3 |
| E-06 | Editing previous entries supported with clear `updated_at` timestamp (no noisy feed re-emissions on typo fixes). | P0 | 3 |
| E-07 | Daily summary view grouping entries by day (projects touched, blockers flagged, accomplishments, one-click copy plain-text recap). | P1 | 3 |
| E-08 | Search and filter by text, date range, project, member (for authorized managers), entry type, and "Has blockers". | P1 | 3 |

### Module F: Personal Notes (`/my/notes`) & Knowledge Hub (`/knowledge`)

| ID | Requirement | Priority | Phase |
| :--- | :--- | :--- | :--- |
| F-01 | **Personal Notes** are strictly private to the owner (`author_id = auth.uid()` ONLY — inaccessible to Founder/Admin). Supports note types (`note`, `idea`, `technical`, `research`, `bookmark`), optional bookmark URL, tags, pinned flag, TipTap editor, and search. | P0 | 3 |
| F-02 | **Knowledge Hub** holds shared org memory: categories (`documentation`, `tutorial`, `troubleshooting`, `adr`, `best_practice`, `learning_resource`), tags, optional linked project, status (`draft`, `published`, `archived`), TipTap rich-text content (code blocks, checklists, links, tables/headings), attachments, comments, and full-text search. | P0 | 3 |
| F-03 | **"Publish to Knowledge Hub"** action on a Personal Note copies its contents into a **new** `knowledge_articles` draft (`source_note_id` kept private-linked for author reference), ensuring future private edits never leak into the shared article. | P1 | 3 |
| F-04 | Publishing an article emits `knowledge.published` to the Activity Feed. | P0 | 3 |

### Module G: Learning & Development (`/learning`, `/my/goals`) & Sessions (`/sessions`)

| ID | Requirement | Priority | Phase |
| :--- | :--- | :--- | :--- |
| G-01 | Shared `skills` catalog + `member_skills` (proficiency: `exploring`, `working`, `proficient`, `strong` + `is_interest` flag) displayed on profiles and directory. | P1 | 4 |
| G-02 | Unified **My Goals** (`member_goals`): supports `learning`, `growth`, and `delivery` goals with optional linked skill, review dimension, target date, status (`active`, `completed`, `paused`), and progress notes. | P1 | 4 |
| G-03 | **Learning Records**: type (`article`, `course`, `video`, `experiment`, `book`, `project_lesson`, `workshop`), summary, resource URL, optional project/goal link, skill tags, and `is_shared` toggle (shared records appear in org learning feed and emit `learning.shared`). | P0 | 4 |
| G-04 | **Weekly Reflections**: wins, challenges, key learnings, next week focus; visibility `private`, `managers`, or `team`. | P1 | 4 |
| G-05 | **Mentorship Records**: mentor, mentee, session date, topics, feedback summary, action items, next check-in; visible strictly to mentor, mentee, and `founder_admin`. | P1 | 4 |
| G-06 | **Meetings & Friday Knowledge-Sharing Sessions** (`/sessions`): unified calendar/list supporting `friday_sharing`, `team_meeting`, `client_sync`, `planning`, and `retrospective`. Includes presenter assignment (for Friday sessions), topic, agenda, attendance tracking, uploaded materials, session notes, learning outcomes, and historical archive. Publishing Friday outcomes emits `session.outcomes_published`. | P0 | 4 |
| G-07 | **Topic & Guest Suggestions**: any team member can propose an internal presentation topic or recommend an external professional to invite, with team upvote reactions and conversion into a scheduled session. | P1 | 4 |

### Module H: Performance & Growth (`/performance`)

| ID | Requirement | Priority | Phase |
| :--- | :--- | :--- | :--- |
| H-01 | Transparent 8-dimension rubric seeded in `performance_dimensions`: Delivery consistency, Quality of work, Ownership, Communication, Collaboration, Problem-solving, Learning & improvement, Initiative. | P0 | 5 |
| H-02 | Qualitative 4-level scale (`developing`, `meeting`, `strong`, `exemplary`) plus `not_observed`. **No numeric rankings, no leaderboards, no automatic employment scoring.** | P0 | 5 |
| H-03 | Evidence requirement: every scored dimension (other than `not_observed`) requires written `evidence_notes`. Reviewers can attach direct links to real tasks, task evidence, submitted journals, knowledge articles, learning records, Friday presentations, and recognitions. | P0 | 5 |
| H-04 | Review workflows: `weekly`, `monthly`, `internship_checkpoint`, `self_reflection`. Status lifecycle: `draft` (reviewer/management only) → `shared` (member can read and respond) → `acknowledged` (member signed off with optional written reflection). | P0 | 5 |
| H-05 | Growth history timeline per team member showing completed reviews, development goals, and internship progression over time (strictly private to member + authorized management). | P1 | 5 |
| H-06 | Enhanced Founder overview metrics: weekly review completion coverage, pending `in_review` deliverables, and team learning/sharing highlights (without comparing/ranking people). | P1 | 5 |

### Cross-Cutting: Notifications, Search & Settings (Phase 6)

| ID | Requirement | Priority | Phase |
| :--- | :--- | :--- | :--- |
| X-01 | In-app notification bell + `/notifications` page (assignments, mentions, review requests, blocked tasks, session assignments, recognitions, shared reviews, announcements) with mark-read and preference toggles. | P1 | 6 |
| X-02 | Global `Cmd/Ctrl + K` command palette & full-text search across authorized projects, tasks, knowledge articles, journals, personal notes (own only), sessions, and team directory via Postgres `tsvector` + RLS. | P1 | 6 |
| X-03 | Settings (`/settings`): profile & preferences, notification toggles; Admin-only tabs for Organization config, Invitations, Team Roles/Deactivation, Performance Dimensions copy, and Audit Log. | P0 (Profile/Admin basics Phase 1), P1 (Rest Phase 6) | 1 / 6 |

---

## 6. Navigation & Information Architecture

Persistent desktop left sidebar (`240px`, collapsible to icons) + responsive mobile drawer (`< lg`), plus slim top bar with breadcrumb, quick-capture button (`+ New` → Task / Journal Entry / Note / Recognition), global search trigger (`Cmd+K`), and notification bell.

```text
GenZ Work OS
Work. Document. Learn. Grow.

WORKSPACE
├── Overview              /overview
├── Projects              /projects
│   └── [Project Detail]  /projects/[projectId]  (Overview · List · Kanban · Calendar · Milestones · Files · Activity · Settings)
├── My Tasks              /my-tasks
├── Activity Feed         /activity
├── Work Journal          /journal
├── Knowledge Hub         /knowledge
├── Learning & Dev        /learning
├── Meetings & Sessions   /sessions
├── Team                  /team
│   └── [Member Profile]  /team/[userId]
└── Performance           /performance            (role-scoped: Team View for mgmt, My Growth for members)

PERSONAL
├── My Profile            /my/profile
├── My Goals              /my/goals
└── My Private Notes      /my/notes

FOOTER
└── Settings              /settings               (Profile · Notifications · [Admin: Organization, Invitations, Members, Audit Log])
```

Additional focused routes:
- `/login` — clean internal sign-in screen (no signup link)
- `/invite/[token]` — invitation acceptance & onboarding flow
- `/auth/callback` — Supabase Auth callback handler
- `/forgot-password` & `/reset-password` — password recovery flow

---

## 7. Key UX & Visual Design Direction

- **Aesthetic:** Calm, refined modern internal workspace (closer to Linear / Notion / clean craft tools than legacy ERP dashboards). High whitespace, crisp `1px` borders, subtle tonal surface hierarchy rather than heavy shadows or gradients.
- **Typography:** Clean geometric sans (e.g., `Inter` or `Geist` via `next/font/google`) + monospace (`JetBrains Mono` or `Geist Mono`) strictly for task keys (`AGX-14`), code blocks, and timestamps.
- **Color discipline:** Neutral slate/zinc palette with one restrained brand accent color (to be confirmed with Founder / aligned with `genz.et` brand identity) + semantic status pills (`backlog` gray, `todo` slate, `in_progress` blue, `in_review` amber/violet, `blocked` red, `completed` emerald). Light mode default + optional system-matched dark mode via CSS variables.
- **Performance feel:** Optimistic Kanban drag updates, server-rendered initial views, skeleton states matching layout geometry, zero dead/stub buttons.
- **Accessibility:** Keyboard navigation on Kanban/forms/modals, visible focus rings, proper semantic landmarks, WCAG AA contrast.

---

## 8. Success Metrics (Internal Adoption — Not Surveillance!)

After the first 60 days of internal team use, success looks like:

1. **Daily rhythm adoption:** ≥ 5 of 6 team members voluntarily logging a concise work journal entry on most active working days (taking < 5 minutes).
2. **Reduced "status check" friction:** Founder can answer *"what happened this week, what's blocked, and what's next?"* in under 2 minutes from `/overview` + `/activity`.
3. **Living knowledge base:** At least 2–4 reusable articles, ADRs, or troubleshooting docs published per month from real work (including AgriX).
4. **Friday sessions archived:** 100% of Friday peer-to-peer sessions recorded with presenter, materials, and published learning outcomes.
5. **Meaningful reviews:** Monthly reviews completed for every active member with linked concrete evidence and mutual acknowledgement.

---

## 9. Open Decisions Requiring Founder Approval

See [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md#decisions-requiring-founder-approval) for the complete consolidated approval checklist covering:
- Default project visibility (`org` vs `restricted`)
- `project_lead` access scope on `managers`-only work journals
- `product_manager` review authority boundaries
- Organization timezone & meeting rhythm defaults
- Auth sign-in methods & transactional email provider
- Package manager (`npm` vs repairing `pnpm`), repo path, and deployment targets
- GitHub integration deferral confirmation
- Rich-text format (`TipTap JSON`) and active-task owner enforcement
