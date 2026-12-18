# GenZ Work OS — User Roles, Permissions & RLS Matrix

> **Document Status:** Draft for Founder Approval (Planning Phase — No Policies Deployed Yet)

---

## 1. Role Model

GenZ Work OS uses a **two-layer authorization model** backed by PostgreSQL Row Level Security (RLS) and mirrored in `src/lib/auth/permissions.ts`:

1. **Organization Role (`organization_members.role`):** Determines baseline platform capabilities.
2. **Project Membership Role (`project_members.project_role`):** Determines authority *within a specific project* (`lead`, `member`, `viewer`).

### Organization Roles

| Enum Value | Display Label | Intended Seat |
| :--- | :--- | :--- |
| `founder_admin` | Founder / Admin | Founder & org owner — full governance, security, invites, announcements, all reviews |
| `product_manager` | Product Manager | Coordinates projects, plans tasks, reads team journals, conducts IC reviews (scoped) |
| `project_lead` | Project Lead | Leads assigned projects, manages tasks/milestones on led projects, views project-linked journals (if approved — see Decision #2) |
| `developer` | Developer | Backend, Flutter, or Frontend engineers — full contributor access |
| `designer` | Designer | UI/UX designers — full contributor access |
| `intern` | Intern | Guided contributor access; same privacy protections on personal notes & own reviews |

### Golden Invariants (Never Violated)

1. **No active membership = zero access.** Unauthenticated users or `deactivated` members receive zero rows from every table and cannot call protected Server Actions or file endpoints.
2. **Personal Notes are sacred.** `personal_notes` rows (and attached `private-files`) are strictly `author_id = auth.uid()` ONLY. Even `founder_admin` cannot read, list, or search another member's private notes.
3. **Drafts stay private.** `work_journals` with `status = 'draft'`, `knowledge_articles` with `status = 'draft'`, and `performance_reviews` with `status = 'draft'` are hidden from unintended viewers until explicitly submitted/published/shared.
4. **No self-escalation.** Users cannot modify their own `organization_members.role`, `status`, `reports_to`, or `mentor_id`, nor approve their own `performance_reviews`.
5. **Dual enforcement.** Every mutation checks permissions in Server Actions (for crisp UX errors) AND is independently enforced by PostgreSQL RLS (so even a buggy handler or direct REST call cannot bypass access control).

---

## 2. Permission Matrix

Legend: **All** = org-wide · **Led** = projects where user is `project_role = 'lead'` or `project_manager_id` · **Mem** = projects where user is a member (or `org`-visible) · **Own** = records owned/authored by self · **Mentee** = assigned `mentee_id` / `reports_to` · **ICs** = non-admin/non-PM members (`developer`, `designer`, `intern`, `project_lead` if assigned) · **—** = denied.

| Resource / Action | `founder_admin` | `product_manager` | `project_lead` | `developer` | `designer` | `intern` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Organization & Admin** | | | | | | |
| Edit org settings & dimensions | All | — | — | — | — | — |
| Create / revoke invitations | All | — | — | — | — | — |
| Change member roles / deactivate | All | — | — | — | — | — |
| View audit logs | All | — | — | — | — | — |
| View active team directory & profiles | All | All | All | All | All | All |
| Edit own profile & skills | Own | Own | Own | Own | Own | Own |
| Publish / pin org announcements | All | All | — | — | — | — |
| Read announcements | All | All | All | All | All | All |
| **Projects & Milestones** | | | | | | |
| View `org`-visible projects | All | All | All | All | All | All |
| View `restricted` projects | All | All | Mem | Mem | Mem | Mem |
| Create project | Yes | Yes | — | — | — | — |
| Edit project details / archive / visibility | All | All (or Led) | Led (no visibility flip) | — | — | — |
| Manage project members | All | All | Led | — | — | — |
| Create / edit / complete milestones | All | All | Led | — | — | — |
| **Tasks & Evidence** | | | | | | |
| View tasks | All | All | Mem | Mem | Mem | Mem |
| Create tasks & subtasks | All | All | Mem (non-viewer) | Mem (non-viewer) | Mem (non-viewer) | Mem (non-viewer) |
| Edit own / collaborated task | All | All | Mem | Own / Collab | Own / Collab | Own / Collab |
| Edit any task inside project | All | All | Led | — | — | — |
| Change task status / drag Kanban | All | All | Mem (non-viewer) | Own / Collab / Mem* | Own / Collab / Mem* | Own / Collab |
| Add completion evidence & links | All | All | Mem | Own / Collab | Own / Collab | Own / Collab |
| Delete task | All | All | Led | — | — | — |
| Comment & react on visible tasks | All | All | Mem | Mem | Mem | Mem |
| **Activity Feed & Recognition** | | | | | | |
| View `org` activity events | All | All | All | All | All | All |
| View `project_members` events | All | All | Mem | Mem | Mem | Mem |
| Comment & react on visible events | All | All | All | All | All | All |
| Send public recognition | Yes | Yes | Yes | Yes | Yes | Yes |
| **Work Journals** | | | | | | |
| Create / edit / autosave `draft` | Own | Own | Own | Own | Own | Own |
| View other users' `draft` | — | — | — | — | — | — |
| View submitted `managers` entries | All | All | Led (opt — Decision #2) | — | — | — |
| View submitted `team` entries | All | All | All | All | All | All |
| **Personal Notes** | | | | | | |
| CRUD & search `personal_notes` | **Own ONLY** | **Own ONLY** | **Own ONLY** | **Own ONLY** | **Own ONLY** | **Own ONLY** |
| Copy own note → Knowledge Hub draft | Own | Own | Own | Own | Own | Own |
| **Knowledge Hub** | | | | | | |
| Read `published` articles | All | All | All (project-gated if restricted) | All (project-gated) | All (project-gated) | All (project-gated) |
| Create / edit `draft` article | All | All | Own | Own | Own | Own |
| Publish own article | Yes | Yes | Yes | Yes | Yes | Yes |
| Edit / archive another user's published article | All | All | Led (if linked) | — | — | — |
| **Learning & Development** | | | | | | |
| Manage own goals (`member_goals`) | All / Own | Own / ICs | Own | Own | Own | Own |
| Create / view `learning_records` (`is_shared=true`) | All | All | All | All | All | All |
| View `learning_records` (`is_shared=false`) | Own | Own | Own | Own | Own | Own |
| View `weekly_reflections` (`managers`) | All | All | Own | Own | Own | Own |
| View `mentorship_records` | All | Own (mentor/mentee) | Own (mentor/mentee) | Own (mentor/mentee) | Own (mentor/mentee) | Own (mentor/mentee) |
| **Meetings & Friday Sessions** | | | | | | |
| View sessions & published outcomes | All | All | All | All | All | All |
| Schedule / edit meetings & Friday sessions | All | All | Yes | — | — | — |
| Record attendance / notes / publish outcomes | All | All | Host / Presenter / Led | Presenter (own session) | Presenter (own session) | Presenter (own session) |
| Submit topic / external guest suggestions | Yes | Yes | Yes | Yes | Yes | Yes |
| Update suggestion status (`planned`/`scheduled`/`declined`) | All | All | — | — | — | — |
| **Performance & Growth** | | | | | | |
| View `draft` reviews | All | Reviewer/ICs | — | — | — | — |
| Create / edit / share reviews | All | ICs (`developer`, `designer`, `intern`, non-PM) | — | — | — | — |
| Read `shared` / `acknowledged` reviews | All | ICs + Own | Own | Own | Own | Own |
| Add `member_response` / acknowledge review | Own | Own | Own | Own | Own | Own |
| Create `self_reflection` review | Own | Own | Own | Own | Own | Own |
| View peer's performance scores | — (except mgmt) | — (except ICs) | — | — | — | — |

*\*On `org`-visible projects, active `developer`/`designer` members who are `project_role = 'member'` can move/update tasks within the project to keep collaboration smooth for a 6-person team; `viewer` is strictly read-only. If you prefer stricter owner-only status transitions, flag during approval.*

---

## 3. Exact Row Level Security (RLS) Policy Specs

All RLS helper functions run as `SECURITY DEFINER STABLE` with `SET search_path = public, pg_temp`:
- `is_active_member(p_org_id uuid)` → `EXISTS (SELECT 1 FROM organization_members WHERE org_id = p_org_id AND user_id = auth.uid() AND status = 'active')`
- `has_org_role(p_org_id uuid, p_roles org_role[])` → checks caller active + `role = ANY(p_roles)`
- `is_project_member(p_project_id uuid, p_roles project_role[] DEFAULT NULL)` → checks caller is active member of `project_members` (with optional role filter)
- `can_view_project(p_project_id uuid)` → checks `projects` row where caller is active org member AND (`visibility = 'org'` OR `has_org_role(org_id, ARRAY['founder_admin','product_manager']::org_role[])` OR `is_project_member(p_project_id)`)

### Highlighted Critical Policies

| Table | `SELECT` Rule | `INSERT` / `UPDATE` / `DELETE` Rule |
| :--- | :--- | :--- |
| `organization_members` | Active members of `org_id` | `INSERT`/`DELETE`: service-role (invite flow) only. `UPDATE`: `founder_admin` (cannot deactivate last active `founder_admin` — enforced in Server Action + trigger). Self-updates disallowed on `role`/`status`. |
| `organization_invitations` | `founder_admin` only | `founder_admin` only (via Server Action generating `token_hash`). Acceptance runs server-side with service-role inside single-use transaction. |
| `personal_notes` | `author_id = auth.uid() AND is_active_member(org_id)` | Same owner-only check on `INSERT`, `UPDATE`, `DELETE`. **Zero manager override.** |
| `work_journals` | `is_active_member(org_id)` AND (`user_id = auth.uid()` OR (`status = 'submitted'` AND (`visibility = 'team'` OR `has_org_role(org_id, ['founder_admin','product_manager'])` OR (`project_id IS NOT NULL` AND `is_project_member(project_id, ['lead'])` AND `visibility = 'managers'`)))) | `INSERT`/`UPDATE`/`DELETE`: `user_id = auth.uid() AND is_active_member(org_id)` only. |
| `projects` | `can_view_project(id)` | `INSERT`: `founder_admin`, `product_manager`. `UPDATE`: `founder_admin`, `product_manager`, or project `lead` (trigger prevents `lead` from changing `visibility` or `project_manager_id`). `DELETE`: `founder_admin` only (prefer archive). |
| `tasks` | `can_view_project(project_id)` | `INSERT`: active org member who can access project and is NOT `viewer`. `UPDATE`: `founder_admin`, `product_manager`, project `lead`, task `owner_id`, collaborator, or active `member` on project. `DELETE`: `founder_admin`, `product_manager`, project `lead`. |
| `activity_events` | `is_active_member(org_id)` AND (`visibility = 'org'` OR (`visibility = 'project_members'` AND `can_view_project(project_id)`) OR (`visibility = 'management'` AND `has_org_role(org_id, ['founder_admin','product_manager'])`)) | **No direct client `INSERT`/`UPDATE`/`DELETE` policies!** Written exclusively by `SECURITY DEFINER` Postgres triggers. |
| `knowledge_articles` | `is_active_member(org_id)` AND (`author_id = auth.uid()` OR (`status = 'published'` AND (`project_id IS NULL` OR `can_view_project(project_id)`)) OR `has_org_role(org_id, ['founder_admin','product_manager'])`) | `INSERT`: any active member with `author_id = auth.uid()`. `UPDATE`: author, `founder_admin`, or `product_manager`. `DELETE`: author (if `draft`) or `founder_admin`. |
| `mentorship_records` | `mentor_id = auth.uid()` OR `mentee_id = auth.uid()` OR `has_org_role(org_id, ['founder_admin'])` | `INSERT`/`UPDATE`: `mentor_id = auth.uid()` or `founder_admin`. `DELETE`: `founder_admin`. |
| `performance_reviews` | `is_active_member(org_id)` AND (`has_org_role(org_id, ['founder_admin'])` OR `reviewer_id = auth.uid()` OR (`member_id = auth.uid()` AND `status IN ('shared','acknowledged')`)) | `INSERT`: `founder_admin`, `product_manager` (target member role checked in policy/trigger — cannot review `founder_admin` or self unless `self_reflection`), or self if `review_period_type = 'self_reflection'`. `UPDATE`: reviewer while `draft`/`shared`; reviewed member ONLY on `member_response`, `status = 'acknowledged'`, `acknowledged_at` (column guard trigger!). `DELETE`: `founder_admin` or reviewer while `draft`. |
| `performance_review_scores` / `_evidence` | Inherits parent `performance_reviews` `SELECT` via `EXISTS` | Inherits parent reviewer `INSERT`/`UPDATE`/`DELETE` while editable. |
| `comments` / `reactions` / `attachments` | Dynamic `EXISTS` helper `can_view_entity(entity_type, entity_id)` checking target table's visibility rule (denies unknown `entity_type` by default!) | `INSERT`: `author_id/uploaded_by = auth.uid()` AND `can_view_entity(...)` (and write check for entity). `UPDATE`/`DELETE`: own item or `founder_admin` (except `personal_note` attachments — owner ONLY!). |
| `notifications` | `recipient_id = auth.uid()` | `UPDATE` `read_at` only by `recipient_id = auth.uid()`. Inserts generated by triggers/server actions. |
| `audit_logs` | `founder_admin` only | Insert by `SECURITY DEFINER` triggers / service-role only; immutable (no `UPDATE`/`DELETE`). |

### Special Guardrail: Protecting `external` Contact Info on Topic Suggestions
- `session_topic_suggestions.guest_contact` (e.g., an external speaker's email/phone) should not be exposed unnecessarily to the whole directory if someone submits a private referral.
- Implementation: return `guest_contact` only in server queries when `suggested_by = auth.uid()` OR caller is `founder_admin` / `product_manager` (or store it in a tiny protected column projection via SQL view / RPC).

---

## 4. Private Storage Bucket Rules

All 3 Supabase Storage buckets have `public = false`:

| Bucket | Path Convention | Read Access | Write / Delete Access |
| :--- | :--- | :--- | :--- |
| `avatars` | `<user_id>/<uuid>.<ext>` | Any active org member (via signed URL or `/api/files`) | Owner (`auth.uid() = foldername[1]`) only |
| `workspace-files` | `<org_id>/<entity_type>/<entity_id>/<uuid>-<safe_name>` | Verified via `can_view_entity(entity_type, entity_id)` | Active member with write permission on entity |
| `private-files` | `<org_id>/<entity_type>/<entity_id>/<uuid>-<safe_name>` | Strict: `personal_note` = owner ONLY; `work_journal` = author or authorized mgmt (if submitted); `performance_review` / `mentorship_record` = same as parent row | Author/reviewer ONLY |

**Upload safety enforcement (`/api/files/upload-url`):**
1. Verify `getUser()` and active org membership.
2. Verify write permission for `(entity_type, entity_id)` before generating upload path.
3. Validate MIME allowlist (`image/png`, `image/jpeg`, `image/webp`, `application/pdf`, Office docs, `text/plain`, `text/markdown`, `application/json`, `application/zip`). **Block `text/html`, `image/svg+xml`, JS, executables.**
4. Enforce `<= 15 MB` file size limit (also configured in `supabase/config.toml`).
5. Sanitize filename (strip path traversal, keep safe ASCII/slug + UUID prefix).
6. Serve downloads with short-lived signed URLs (`60s–120s`) and `download` disposition for non-image MIME types.

---

## 5. Edge Cases & Security Verification Checklist (pgTAP Tests)

Before Phase 1 and Phase 5 are considered complete, automated pgTAP tests MUST prove:
1. Unauthenticated (`anon`) role gets `0` rows / `permission denied` on every table.
2. A `deactivated` member gets `0` rows everywhere even with a previously valid JWT.
3. `founder_admin` **cannot** `SELECT`, `UPDATE`, or `DELETE` another user's `personal_notes`.
4. `product_manager` **cannot** read another user's `work_journals` draft, `personal_notes`, or `mentorship_records` they aren't part of.
5. A `developer` **not** on a `restricted` client project cannot read that project, its tasks, its milestones, its comments, its attachments, or its `activity_events`.
6. A `developer` **cannot** read another member's `performance_reviews`, nor a `draft` review addressed to themselves.
7. A `product_manager` **cannot** create a review targeting `founder_admin`.
8. A `developer` **cannot** update their own `organization_members.role` or `status`.
9. Direct client `INSERT` into `activity_events` or `audit_logs` is denied.
10. `performance_review_scores` rejects non-`not_observed` ratings without `evidence_notes`.
11. `tasks` rejects active statuses (`todo`, `in_progress`, `in_review`, `blocked`, `completed`) with `owner_id IS NULL`.
12. `task_dependencies` rejects self-dependencies and 3-node cycles (`A → B → C → A`).
