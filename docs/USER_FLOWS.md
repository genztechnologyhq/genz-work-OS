# GenZ Work OS — Core User Flows

> **Document Status:** Draft for Founder Approval (Planning Phase)

Each journey describes the actor, trigger, step-by-step experience, automatic side effects, and failure/edge cases.

---

## Flow 1: Invitation-Only Member Onboarding

**Actors:** `founder_admin` → new team member (e.g., Backend / Flutter Developer)  
**Precondition:** Public Auth signup is disabled (`enable_signup = false`).

```mermaid
sequenceDiagram
    actor Founder as Founder / Admin
    participant App as Next.js Server Action
    participant DB as Supabase Postgres
    participant Auth as Supabase Auth
    actor Member as New Team Member

    Founder->>App: Invite (email, role, department, job_title)
    App->>App: Verify founder_admin + generate 32-byte random token + SHA-256 hash
    App->>DB: INSERT organization_invitations (token_hash, expires_at = +7d)
    App->>DB: INSERT audit_logs (invite.created)
    App->>Member: Send /invite/[rawToken] link via email (or copyable invite link in dev)
    Member->>App: Opens /invite/[rawToken]
    App->>DB: Validate hash, not expired, not revoked, not accepted
    Member->>App: Enters full name, display name, password
    App->>Auth: Create Auth user (service-role, email_confirm = true)
    App->>DB: Atomic txn: INSERT profiles + organization_members + mark accepted_at + audit_logs
    App->>Member: Sign in → Redirect to /my/profile (optional avatar/skills) or /overview
```

**Edge cases:**
- Expired, revoked, or already-used token → clean friendly message asking to contact Founder/Admin (no token details leaked).
- Inviting an already-active member email → validation error (`CONFLICT`).
- Offboarding (`founder_admin` clicks **Deactivate**) → sets `status = 'deactivated'`, `deactivated_at = now()`, bans Auth user via service-role, writes `audit_logs (member.deactivated)`. Existing tasks/history stay attributed. UI warns if user owns active tasks so Founder can reassign them.

---

## Flow 2: Project Setup & Milestone Kickoff (e.g., AgriX)

**Actors:** `founder_admin` or `product_manager`

1. Navigate to `/projects` → click **New Project**.
2. Enter Name (`AgriX`), Code (`AGX`), Type (`internal_product`), Priority (`high`), Visibility (`org` default, or `restricted` for sensitive client work), Project Manager, Start & Target dates, and TipTap description.
3. Add initial team members (`lead`, `member`, `viewer`) and 2–4 milestones (e.g., *"Offline Sync Beta"*, *"Field Pilot Release"*).
4. **Automatic side effect:** Postgres trigger emits `project.created` to `activity_events` with `visibility` matching the project.
5. Team members immediately see AgriX on `/projects`, `/overview`, and the Activity Feed.

---

## Flow 3: Daily Task Execution → Review → Completion Evidence

**Actors:** `developer` / `designer` / `intern` + reviewer (`project_lead` / `product_manager` / `founder_admin`)

1. Member opens `/my-tasks` or `/projects/[id]/tasks` (List, Kanban, or Calendar view).
2. Starts a task by dragging it from `To Do` → `In Progress` (or clicking status pill).
   - **Automatic side effect:** `started_at` set, `task.started` emitted (with 30-min dedupe guard).
3. If blocked by another task or external question:
   - Moves to `Blocked`, UI prompts concise **Blocked reason** (and optional dependency link).
   - **Automatic side effect:** `task.blocked` emitted so Founder sees it immediately on `/overview`!
4. While working, member adds comments, links, or updates subtasks.
5. Ready for review: drags to `In Review` → lightweight modal prompts **Completion evidence** (e.g., PR URL, Figma link, screenshot, summary note — can skip only for minor chores).
   - **Automatic side effect:** `task_evidence` row saved, `task.submitted_for_review` emitted.
6. Reviewer inspects evidence, leaves comment or approves → moves to `Completed`.
   - **Automatic side effect:** `completed_at` set, `task.completed` emitted, Activity Feed updates in real time!
7. **Unresolved dependency guardrail:** If a task has an incomplete `blocker_task_id`, UI shows a subtle lock/blocker chip warning *"Blocked by AGX-08"* and asks confirmation before moving to `In Progress` or `Completed`.

---

## Flow 4: Daily Work Journal (3–5 Minute Ritual)

**Actor:** Any active team member

1. Member clicks **Log Work** in sidebar/topbar (or presses `Cmd/Ctrl + J`) from anywhere in the app.
2. Defaults: `entry_date` = today in org timezone, `entry_type` = `task_work`, `visibility` = `managers` (toggleable to `team`).
3. Optional quick-pick links entry to an active project/task — **or** leaves blank for research, debugging, meetings, or exploration.
4. Member types short bullets:
   - *What I worked on* (required to submit)
   - *What I accomplished*
   - *What remains / Next steps*
   - *Blockers* (optional — flags on Founder's daily summary if filled)
   - *What I learned* (optional — one-click button later to also promote into a Learning Record!)
   - Optional evidence links/attachments.
5. **Autosave:** Draft saves automatically after 1.5s idle to Postgres (`status = 'draft'`, strictly private to author) with `localStorage` recovery if offline.
6. Member clicks **Submit** (as `managers` or `team`):
   - `status` becomes `submitted`, `submitted_at` set.
   - If `visibility = 'team'`, `published_at` is set **once** and `journal.published` appears on the Team Activity Feed!
7. Multiple entries per day allowed (e.g., morning AgriX API work + afternoon client sync).
8. Member can view `/journal` grouped by day with a **"Copy Daily Recap"** button for quick standup sharing.
9. Later edits update `updated_at` cleanly without re-spamming the Activity Feed.

---

## Flow 5: Personal Note → Shared Knowledge Hub Article

**Actor:** Any team member

1. Member keeps scratch thoughts, debugging notes, bookmarks, and technical ideas in `/my/notes` (strictly private — even Founder/Admin cannot read).
2. Later realizes a troubleshooting fix or ADR is useful for the whole team.
3. Opens the note → clicks **Publish to Knowledge Hub**.
4. Dialog lets member pick Category (`troubleshooting`, `adr`, `tutorial`, etc.), optional Project (`AgriX`), tags, and confirm title/excerpt.
5. **Safe copy operation:** System creates a **new** `knowledge_articles` row (`status = 'draft'`, copying current JSON content + tags; stores private `source_note_id`). Original personal note remains untouched and private — future private edits never leak into the shared doc!
6. Member polishes draft in Knowledge Hub editor and clicks **Publish**.
7. **Automatic side effect:** `published_at` set, `knowledge.published` emitted to Activity Feed, article becomes searchable in global `Cmd+K` and Knowledge Hub.

---

## Flow 6: Friday Peer-to-Peer Knowledge-Sharing Session

**Actors:** Any team member (suggests) → `founder_admin` / `product_manager` / `project_lead` (schedules) → Presenter (runs & publishes)

1. **Suggestion:** During the week, any member visits `/sessions` → **Topic Suggestions** → submits an internal talk idea (or recommends an external guest with expertise/contact). Teammates upvote suggestions via reactions.
2. **Scheduling:** Management clicks **Convert to Session** on a suggestion (or creates a new `friday_sharing` session), assigns date/time (defaults to org Friday slot), `presenter_id`, title, agenda, and meeting link.
3. **During / After Session:** Host/presenter records `session_attendees` status (`present`, `absent`, `excused`), uploads slide deck/PDF/repo link (`documentation.uploaded` event), and writes notes + concise **Learning Outcomes** in TipTap.
4. **Publish Outcomes:** Presenter or host clicks **Publish Outcomes** → sets `outcomes_published_at`, emits `session.outcomes_published` to Activity Feed, and archives the session permanently inside `/sessions` history.
5. **Weekly Meetings Cadence:** The same `/sessions` module handles the team's ≥ 3 weekly meetings (`session_kind = 'team_meeting'`), automatically updating the *"This week: X / 3 meetings"* indicator on `/overview`.

---

## Flow 7: Team Member Recognition

**Actor:** Any team member → Peer

1. From `/activity` (or a completed task card), member clicks **Give Recognition**.
2. Selects recipient (cannot be self), category (`ownership`, `quality`, `collaboration`, `learning`, `initiative`, `craft`), optional project/task link, and concise message explaining *why*.
3. **Automatic side effect:** `recognitions` insert triggers `recognition.given` in the Activity Feed; teammates can react & reply.

---

## Flow 8: Evidence-Based Weekly / Monthly Performance Review

**Actors:** `founder_admin` (or `product_manager` for ICs) → Reviewed Team Member

1. Manager opens `/performance` → selects member → **Start Review** (`weekly`, `monthly`, or `internship_checkpoint`, date window).
2. Side-by-side **Evidence Drawer** surfaces the member's real artifacts from that period (read-only context, NO auto-score!):
   - Completed & blocked tasks + attached `task_evidence`
   - Submitted `work_journals` (and blockers)
   - Published `knowledge_articles` & shared `learning_records`
   - Friday sessions presented
   - Recognitions received
   - Active `member_goals`
3. Manager writes overall summary, strengths, growth areas, next-period focus, and rates relevant dimensions (`developing` / `meeting` / `strong` / `exemplary` or `not_observed`).
   - **Guardrail:** Every rated dimension *requires* non-empty `evidence_notes` (enforced by UI and DB CHECK constraint) and supports one-click **Attach Evidence** links.
4. While in `draft`, review is invisible to the member (only `founder_admin` + reviewer see it).
5. Manager clicks **Share with Member**:
   - Status moves to `shared`, `shared_at` set, `audit_logs (review.shared)` written, in-app notification sent (Phase 6).
   - **Never** emits to the public Activity Feed!
6. Member opens `/performance` → reads feedback & linked evidence → clicks **Add Response & Acknowledge** (`status = 'acknowledged'`).
7. Follow-up growth goals can be created directly from the review (`member_goals.review_id`), feeding into the member's `/my/goals` page.

---

## Flow 9: Global Morning Founder Check-In (Under 2 Minutes)

**Actor:** `founder_admin`

1. Opens `/overview` at start of day.
2. Scans top KPI strip: Active Projects, Active Tasks, Completed This Week, Overdue, Blocked.
3. Checks **Needs Attention** panel: Blocked tasks (with reasons) + Overdue items + `in_review` deliverables awaiting sign-off.
4. Scans **Weekly Cadence & Summary**: Journals submitted today/this week, highlighted blockers from submitted journals, Team meetings `X / 3`, next Friday presenter & topic.
5. Scrolls compact **Recent Activity** (clicks into full `/activity` if deeper story needed).
6. Result: clear operational picture without pinging teammates *"hey, what are you working on?"*.
