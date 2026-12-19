# GenZ Work OS — Database Schema & Relationships

> **Database Engine:** PostgreSQL (Supabase)  
> **Document Status:** All 6 phases (`0001–0017`) implemented (**33 tables** live, verified 100% `ENABLE` + `FORCE RLS` and pinned `search_path` on all `SECURITY DEFINER` functions on PostgreSQL 17).  
> **Phase 3 notes:** `work_journals`, `personal_notes` (owner-only RLS), and `knowledge_articles` implemented with private `private-files` bucket (`work_journal`, `personal_note`) and `workspace-files` extended for `knowledge_article`. Enum additions live in `0007_phase3_enums.sql` so Postgres commits new enum values before constraints/triggers reference them.  
> **Phase 4 notes:** `member_goals` (`review_id` FK deferred to Phase 5 when `performance_reviews` is added), `learning_records`, `weekly_reflections`, `mentorship_records` (strictly mentor, mentee, and `founder_admin`), `team_sessions`, `session_attendees`, and `session_topic_suggestions` (`guest_contact` server-projected to suggester / `founder_admin` / `product_manager` only). `workspace-files` storage policies and `documentation.uploaded` trigger extended for `team_session`. Enum additions live in `0010_phase4_enums.sql`.  
> **Phase 5 notes:** `performance_reviews`, `performance_review_scores` (`CHECK` requiring written `evidence_notes` for all non-`not_observed` ratings), `performance_review_evidence` (allowing `https://` / `http://` or single-slash internal paths), and `member_goals.review_id` FK implemented. Enum additions live in `0013_phase5_enums.sql`. `performance_reviews` SELECT evaluates directly on row columns so Supabase `INSERT ... RETURNING` works safely under `FORCE RLS`. `audit_logs` records `review.shared` and `review.acknowledged`; zero events are emitted to `activity_events`.  
> **Phase 6 notes:** `notifications` (recipient-only RLS, `read_at`-only update guard, mute prefs respected, Realtime enrolled) and `search_workspace(p_query, p_limit)` (`SECURITY INVOKER` using caller RLS across 7 entities; searches `projects.search_text`/`search_vector` instead of raw `jsonb` description). Note: optional `announcements`/`announcement_reads`/`recognitions` tables remain clean future enhancements if needed beyond the MVP workflow.

---

## 1. Schema Design Principles

1. **Single-org MVP, `org_id`-scoped:** Every organization-owned table includes `org_id` referencing `organizations(id)` with a single seeded GenZ organization. This keeps RLS rules clean and prevents accidental cross-context queries without adding multi-tenant UI bloat.
2. **UUID primary keys** (`gen_random_uuid()`) across domain tables, except `profiles.id` (mirrors `auth.users.id`) and natural-key lookup tables (`performance_dimensions.key`).
3. **Never hard-delete people:** Departed team members move to `organization_members.status = 'deactivated'` (`deactivated_at` set, Auth user banned) so historical authorship, tasks, journals, articles, and reviews stay intact.
4. **Structured rich text + search vectors:** Rich text stores TipTap JSON (`jsonb`) plus extracted plain text (`search_text`) feeding generated/trigger-maintained `tsvector` columns indexed with GIN.
5. **Timezone honesty:** Instants use `timestamptz` (UTC); calendar dates (`entry_date`, `due_date`, `start_date`, `target_completion_date`, `period_start`, `period_end`, `week_start_date`) use `date`.
6. **Strict ownership & integrity in Postgres:** Constraints prevent self-dependencies, cyclic dependencies, multi-level subtask nesting, unassigned active tasks, and missing evidence notes on rated performance dimensions.
7. **Default-deny RLS:** Every table enables and forces Row Level Security (`ENABLE` + `FORCE ROW LEVEL SECURITY`).

---

## 2. Entity Relationship Overview

```mermaid
erDiagram
    organizations ||--o{ organization_members : has
    organizations ||--o{ organization_invitations : issues
    organizations ||--o{ announcements : publishes
    organizations ||--o{ projects : owns
    organizations ||--o{ team_sessions : schedules
    organizations ||--o{ activity_events : records
    profiles ||--|| organization_members : joins
    profiles ||--o{ project_members : assigned_to
    projects ||--o{ project_members : includes
    projects ||--o{ project_milestones : tracks
    projects ||--o{ tasks : contains
    tasks ||--o{ tasks : parent_subtask
    tasks ||--o{ task_collaborators : collaborates
    tasks ||--o{ task_dependencies : blocks
    tasks ||--o{ task_evidence : verified_by
    profiles ||--o{ work_journals : writes
    profiles ||--o{ personal_notes : owns_privately
    profiles ||--o{ knowledge_articles : authors
    personal_notes ||--o{ knowledge_articles : copied_from_optional
    profiles ||--o{ member_skills : develops
    skills ||--o{ member_skills : catalogs
    profiles ||--o{ member_goals : pursues
    profiles ||--o{ learning_records : logs
    profiles ||--o{ weekly_reflections : reflects
    profiles ||--o{ mentorship_records : mentors_or_mentees
    team_sessions ||--o{ session_attendees : records
    team_sessions ||--o{ session_topic_suggestions : converts_from
    profiles ||--o{ performance_reviews : reviewed_in
    performance_reviews ||--o{ performance_review_scores : scores
    performance_dimensions ||--o{ performance_review_scores : defines
    performance_reviews ||--o{ performance_review_evidence : backed_by
    profiles ||--o{ recognitions : receives
    profiles ||--o{ notifications : receives
```

---

## 3. PostgreSQL Extensions & Enums

### Extensions
- `pgcrypto` (for `gen_random_uuid()` and token hashing helpers if needed)
- `citext` (optional, or lowercase `CHECK` + unique index on `lower(email)`) — prefer `lower(email)` unique index to minimize extensions.

### Enum Types

```sql
create type org_role as enum (
  'founder_admin', 'product_manager', 'project_lead', 'developer', 'designer', 'intern'
);
create type member_status as enum ('active', 'deactivated');

create type project_type as enum ('internal_product', 'client_project', 'research_initiative');
create type project_status as enum ('planning', 'active', 'on_hold', 'completed', 'archived');
create type project_visibility as enum ('org', 'restricted');
create type project_role as enum ('lead', 'member', 'viewer');

create type work_priority as enum ('low', 'medium', 'high', 'urgent');
create type milestone_status as enum ('pending', 'in_progress', 'completed');
create type task_status as enum ('backlog', 'todo', 'in_progress', 'in_review', 'blocked', 'completed');

create type activity_visibility as enum ('org', 'project_members', 'management');
create type activity_event_type as enum (
  'project.created', 'project.completed', 'milestone.completed',
  'task.started', 'task.submitted_for_review', 'task.blocked', 'task.completed',
  'journal.published', 'knowledge.published', 'learning.shared',
  'comment.added', 'documentation.uploaded',
  'session.outcomes_published', 'recognition.given', 'announcement.published'
);

create type journal_status as enum ('draft', 'submitted');
create type journal_visibility as enum ('managers', 'team');
create type journal_entry_type as enum (
  'task_work', 'research', 'meeting', 'debugging', 'exploration', 'documentation', 'other'
);

create type note_type as enum ('note', 'idea', 'technical', 'research', 'bookmark');
create type knowledge_category as enum (
  'documentation', 'tutorial', 'troubleshooting', 'adr', 'best_practice', 'learning_resource'
);
create type article_status as enum ('draft', 'published', 'archived');

create type goal_type as enum ('learning', 'growth', 'delivery');
create type goal_status as enum ('active', 'completed', 'paused');
create type skill_proficiency as enum ('exploring', 'working', 'proficient', 'strong');
create type learning_record_type as enum (
  'article', 'course', 'video', 'experiment', 'book', 'project_lesson', 'workshop'
);
create type reflection_visibility as enum ('private', 'managers', 'team');

create type session_kind as enum (
  'friday_sharing', 'team_meeting', 'client_sync', 'planning', 'retrospective'
);
create type session_status as enum ('scheduled', 'completed', 'cancelled');
create type attendance_status as enum ('invited', 'attending', 'present', 'absent', 'excused');
create type suggestion_type as enum ('internal_topic', 'external_guest');
create type suggestion_status as enum ('proposed', 'planned', 'scheduled', 'declined');

create type review_period_type as enum (
  'weekly', 'monthly', 'internship_checkpoint', 'self_reflection'
);
create type review_status as enum ('draft', 'shared', 'acknowledged');
create type performance_rating as enum (
  'not_observed', 'developing', 'meeting', 'strong', 'exemplary'
);

create type recognition_category as enum (
  'ownership', 'quality', 'collaboration', 'learning', 'initiative', 'craft'
);
create type reaction_type as enum ('thumbs_up', 'celebrate', 'heart', 'insightful', 'fire');

create type entity_type as enum (
  'project', 'milestone', 'task', 'task_evidence', 'work_journal', 'personal_note',
  'knowledge_article', 'learning_record', 'team_session', 'session_topic_suggestion',
  'activity_event', 'performance_review', 'mentorship_record', 'announcement', 'recognition'
);
```

---

## 4. Table Definitions (36 Tables)

### A. Organization, Identity & Team

#### `organizations`
| Column | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `id` | `uuid` | PK, default `gen_random_uuid()` |
| `name` | `text` | NOT NULL (seed: `'GenZ Technology'`) |
| `slug` | `text` | UNIQUE, NOT NULL (seed: `'genz'`) |
| `tagline` | `text` | NOT NULL (seed: `'Work. Document. Learn. Grow.'`) |
| `timezone` | `text` | NOT NULL, default `'Africa/Addis_Ababa'` (configurable) |
| `week_start_day` | `smallint` | NOT NULL, default `1` (1 = Monday, ISO) |
| `weekly_meeting_target` | `smallint` | NOT NULL, default `3`, CHECK `>= 0` |
| `friday_session_default_time` | `time` | Nullable (e.g., `'15:00'`) |
| `created_at` / `updated_at` | `timestamptz` | NOT NULL, default `now()` |

#### `profiles`
| Column | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `id` | `uuid` | PK, FK → `auth.users(id)` ON DELETE RESTRICT |
| `email` | `text` | NOT NULL (synced from Auth) |
| `full_name` | `text` | NOT NULL |
| `display_name` | `text` | Nullable |
| `avatar_path` | `text` | Nullable (path in private `avatars` bucket) |
| `bio` | `text` | Nullable |
| `location` | `text` | Nullable |
| `timezone` | `text` | Nullable (defaults to org timezone in app) |
| `notification_prefs` | `jsonb` | NOT NULL, default `'{}'::jsonb` |
| `created_at` / `updated_at` | `timestamptz` | NOT NULL, default `now()` |

#### `organization_members`
| Column | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `id` | `uuid` | PK, default `gen_random_uuid()` |
| `org_id` | `uuid` | NOT NULL, FK → `organizations(id)` |
| `user_id` | `uuid` | NOT NULL, FK → `profiles(id)` |
| `role` | `org_role` | NOT NULL |
| `status` | `member_status` | NOT NULL, default `'active'` |
| `department` | `text` | Nullable (e.g., `'Engineering'`, `'Design'`, `'Product'`) |
| `job_title` | `text` | Nullable (e.g., `'Backend / Flutter Developer'`) |
| `specialization` | `text` | Nullable |
| `reports_to` | `uuid` | Nullable, FK → `profiles(id)` |
| `mentor_id` | `uuid` | Nullable, FK → `profiles(id)` |
| `joined_at` | `date` | NOT NULL, default `current_date` |
| `deactivated_at` | `timestamptz` | Nullable |
| `created_at` / `updated_at` | `timestamptz` | NOT NULL, default `now()` |

Constraints: `UNIQUE (org_id, user_id)`. Index: `(org_id, status, role)`.

#### `organization_invitations`
| Column | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `id` | `uuid` | PK |
| `org_id` | `uuid` | NOT NULL, FK → `organizations(id)` |
| `email` | `text` | NOT NULL (unique partial index on `(org_id, lower(email)) WHERE accepted_at IS NULL AND revoked_at IS NULL`) |
| `role` | `org_role` | NOT NULL |
| `department` / `job_title` | `text` | Nullable |
| `token_hash` | `text` | NOT NULL, UNIQUE (SHA-256 hex of raw token; raw token never stored) |
| `invited_by` | `uuid` | NOT NULL, FK → `profiles(id)` |
| `expires_at` | `timestamptz` | NOT NULL (default `now() + interval '7 days'`) |
| `accepted_at` | `timestamptz` | Nullable |
| `revoked_at` | `timestamptz` | Nullable |
| `created_at` | `timestamptz` | NOT NULL, default `now()` |

#### `announcements` & `announcement_reads`
- `announcements`: `id`, `org_id`, `author_id` FK `profiles`, `title`, `body` (`jsonb`), `search_text`, `is_pinned` boolean default false, `published_at` timestamptz nullable, `created_at`, `updated_at`.
- `announcement_reads`: PK `(announcement_id, user_id)`, `read_at` timestamptz NOT NULL default `now()`.

#### `audit_logs`
| Column | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `id` | `uuid` | PK |
| `org_id` | `uuid` | NOT NULL, FK → `organizations(id)` |
| `actor_id` | `uuid` | Nullable, FK → `profiles(id)` |
| `action` | `text` | NOT NULL (e.g., `member.role_changed`, `member.deactivated`, `invite.created`, `invite.revoked`, `review.shared`, `project.visibility_changed`) |
| `target_type` | `text` | NOT NULL |
| `target_id` | `uuid` | Nullable |
| `details` | `jsonb` | NOT NULL, default `'{}'::jsonb` (never store secrets or raw note/review text!) |
| `created_at` | `timestamptz` | NOT NULL, default `now()` |

Append-only (no `UPDATE`/`DELETE` RLS policies for app users).

---

### B. Projects & Tasks

#### `projects`
| Column | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `id` | `uuid` | PK |
| `org_id` | `uuid` | NOT NULL, FK → `organizations(id)` |
| `name` | `text` | NOT NULL |
| `slug` | `text` | NOT NULL, `UNIQUE (org_id, slug)` |
| `code` | `text` | NOT NULL, `UNIQUE (org_id, upper(code))` (2–6 uppercase chars, e.g., `AGX`) |
| `next_task_number` | `integer` | NOT NULL, default `1` (atomically incremented inside trigger for `AGX-1`, `AGX-2`…) |
| `description` | `jsonb` | NOT NULL, default empty TipTap doc |
| `search_text` | `text` | NOT NULL, default `''` |
| `search_vector` | `tsvector` | Generated/trigger-maintained, GIN indexed |
| `project_type` | `project_type` | NOT NULL |
| `status` | `project_status` | NOT NULL, default `'planning'` |
| `priority` | `work_priority` | NOT NULL, default `'medium'` |
| `visibility` | `project_visibility` | NOT NULL, default `'org'` |
| `project_manager_id` | `uuid` | NOT NULL, FK → `profiles(id)` |
| `created_by` | `uuid` | NOT NULL, FK → `profiles(id)` |
| `start_date` | `date` | Nullable |
| `target_completion_date` | `date` | Nullable, CHECK `>= start_date` when both set |
| `completed_at` | `timestamptz` | Nullable |
| `archived_at` | `timestamptz` | Nullable |
| `created_at` / `updated_at` | `timestamptz` | NOT NULL, default `now()` |

Indexes: `(org_id, status, visibility)`, GIN `search_vector`.

#### `project_members`
- PK `(project_id, user_id)`.
- Columns: `project_id` FK `projects` ON DELETE CASCADE, `user_id` FK `profiles`, `project_role` (`lead` | `member` | `viewer`, default `'member'`), `added_by` FK `profiles`, `added_at` timestamptz default `now()`.
- Index: `(user_id, project_id)` (critical for fast RLS checks!).

#### `project_milestones`
- `id` PK, `org_id`, `project_id` FK `projects` ON DELETE CASCADE, `title`, `description`, `due_date` date nullable, `status` (`milestone_status`, default `'pending'`), `completion_note` text nullable, `completed_at` timestamptz nullable, `owner_id` FK `profiles`, `position` double precision default `1000`, `created_at`, `updated_at`.
- Index: `(project_id, due_date)`.

#### `tasks`
| Column | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `id` | `uuid` | PK |
| `org_id` | `uuid` | NOT NULL, FK → `organizations(id)` |
| `project_id` | `uuid` | NOT NULL, FK → `projects(id)` ON DELETE CASCADE |
| `milestone_id` | `uuid` | Nullable, FK → `project_milestones(id)` ON DELETE SET NULL |
| `parent_task_id` | `uuid` | Nullable, FK → `tasks(id)` ON DELETE CASCADE (trigger enforces max depth = 1 and same `project_id`) |
| `task_number` | `integer` | NOT NULL, `UNIQUE (project_id, task_number)` |
| `title` | `text` | NOT NULL |
| `description` | `jsonb` | NOT NULL, default empty TipTap doc |
| `search_text` | `text` | NOT NULL, default `''` |
| `search_vector` | `tsvector` | GIN indexed |
| `status` | `task_status` | NOT NULL, default `'todo'` |
| `priority` | `work_priority` | NOT NULL, default `'medium'` |
| `owner_id` | `uuid` | Nullable FK → `profiles(id)` — **CHECK `(status = 'backlog' OR owner_id IS NOT NULL)`** |
| `created_by` | `uuid` | NOT NULL, FK → `profiles(id)` |
| `blocked_reason` | `text` | Nullable (prompted in UI when `status = 'blocked'`) |
| `completion_summary` | `text` | Nullable |
| `start_date` | `date` | Nullable |
| `due_date` | `date` | Nullable |
| `position` | `double precision` | NOT NULL, default `1000` (sparse float for Kanban drag ordering; rebalanced if gap < `1e-4`) |
| `started_at` | `timestamptz` | Nullable |
| `completed_at` | `timestamptz` | Nullable |
| `created_at` / `updated_at` | `timestamptz` | NOT NULL, default `now()` |

Indexes:
- `(project_id, status, position)` (Kanban board)
- `(owner_id, status, due_date)` (`/my-tasks` & Founder overdue)
- `(org_id, status, due_date) WHERE status <> 'completed'` (partial index for active/overdue dashboards)
- `(parent_task_id) WHERE parent_task_id IS NOT NULL`
- GIN `search_vector`

#### `task_collaborators`
- PK `(task_id, user_id)`. `added_by`, `added_at`. Index: `(user_id, task_id)`.

#### `task_dependencies`
- `id` PK, `org_id`, `blocker_task_id` FK `tasks` ON DELETE CASCADE, `blocked_task_id` FK `tasks` ON DELETE CASCADE, `created_by` FK `profiles`, `created_at`.
- Constraints: `UNIQUE (blocker_task_id, blocked_task_id)`, `CHECK (blocker_task_id <> blocked_task_id)`.
- Trigger: `prevent_task_dependency_cycle()` runs recursive CTE to verify `blocker_task_id` is not already reachable downstream from `blocked_task_id`, AND verifies both tasks belong to the same `org_id`.

#### `task_evidence`
- `id` PK, `org_id`, `task_id` FK `tasks` ON DELETE CASCADE, `submitted_by` FK `profiles`, `summary` text NOT NULL, `evidence_url` text nullable (validated `https?://`), `attachment_id` uuid nullable FK → `attachments(id)` ON DELETE SET NULL, `created_at`.
- Index: `(task_id, created_at DESC)`.

---

### C. Shared Collaboration & Activity Feed

#### `comments`
- `id` PK, `org_id`, `entity_type` (`entity_type` — allowed: `'task'`, `'milestone'`, `'knowledge_article'`, `'activity_event'`, `'work_journal'`, `'team_session'`), `entity_id` uuid NOT NULL, `parent_comment_id` uuid nullable FK → `comments(id)` ON DELETE CASCADE (trigger enforces max 1 reply level), `author_id` FK `profiles`, `body` text NOT NULL, `edited_at` timestamptz nullable, `deleted_at` timestamptz nullable (soft delete keeps thread integrity), `created_at`, `updated_at`.
- Index: `(entity_type, entity_id, created_at ASC)`.

#### `reactions`
- `id` PK, `org_id`, `entity_type` (`'activity_event'`, `'comment'`, `'knowledge_article'`, `'work_journal'`, `'session_topic_suggestion'`, `'recognition'`), `entity_id` uuid NOT NULL, `user_id` FK `profiles`, `reaction` (`reaction_type`), `created_at`.
- Constraint: `UNIQUE (entity_type, entity_id, user_id, reaction)`.

#### `attachments`
- `id` PK, `org_id`, `entity_type` (`entity_type`), `entity_id` uuid NOT NULL, `kind` text NOT NULL CHECK (`kind IN ('file', 'link')`), `bucket` text nullable CHECK (`bucket IN ('workspace-files', 'private-files')`), `storage_path` text nullable, `external_url` text nullable, `title` text NOT NULL, `mime_type` text nullable, `size_bytes` bigint nullable, `uploaded_by` FK `profiles`, `created_at`.
- Constraint: `(kind = 'file' AND bucket IS NOT NULL AND storage_path IS NOT NULL AND external_url IS NULL) OR (kind = 'link' AND external_url IS NOT NULL AND storage_path IS NULL)`.
- Index: `(entity_type, entity_id, created_at DESC)`.

#### `activity_events`
| Column | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `id` | `uuid` | PK |
| `org_id` | `uuid` | NOT NULL, FK → `organizations(id)` |
| `actor_id` | `uuid` | Nullable, FK → `profiles(id)` |
| `event_type` | `activity_event_type` | NOT NULL |
| `project_id` | `uuid` | Nullable, FK → `projects(id)` ON DELETE SET NULL |
| `entity_type` | `entity_type` | NOT NULL |
| `entity_id` | `uuid` | NOT NULL |
| `visibility` | `activity_visibility` | NOT NULL, default `'org'` |
| `summary` | `text` | NOT NULL (concise pre-formatted narrative fallback) |
| `metadata` | `jsonb` | NOT NULL, default `'{}'::jsonb` (`task_key`, `title`, `project_code`, `from_status`, `to_status`, `excerpt`) |
| `created_at` | `timestamptz` | NOT NULL, default `now()` |

Indexes:
- `(org_id, created_at DESC, id DESC)` (global timeline cursor pagination)
- `(project_id, created_at DESC, id DESC) WHERE project_id IS NOT NULL`
- `(actor_id, created_at DESC, id DESC)`
- `(actor_id, entity_id, event_type, created_at DESC)` (trigger cooldown deduplication!)

---

### D. Daily Work Journal, Personal Notes & Knowledge Hub

#### `work_journals`
| Column | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `id` | `uuid` | PK |
| `org_id` | `uuid` | NOT NULL, FK → `organizations(id)` |
| `user_id` | `uuid` | NOT NULL, FK → `profiles(id)` |
| `entry_date` | `date` | NOT NULL |
| `project_id` | `uuid` | Nullable, FK → `projects(id)` ON DELETE SET NULL |
| `task_id` | `uuid` | Nullable, FK → `tasks(id)` ON DELETE SET NULL |
| `entry_type` | `journal_entry_type` | NOT NULL, default `'task_work'` |
| `worked_on` | `text` | NOT NULL (can be short during draft; required non-empty on submit via CHECK) |
| `accomplished` | `text` | Nullable |
| `remaining` | `text` | Nullable |
| `blockers` | `text` | Nullable |
| `learned` | `text` | Nullable |
| `next_steps` | `text` | Nullable |
| `status` | `journal_status` | NOT NULL, default `'draft'` |
| `visibility` | `journal_visibility` | NOT NULL, default `'managers'` |
| `has_blockers` | `boolean` | Generated: `(coalesce(btrim(blockers), '') <> '')` |
| `search_vector` | `tsvector` | Trigger-maintained across text columns, GIN indexed |
| `submitted_at` | `timestamptz` | Nullable |
| `published_at` | `timestamptz` | Nullable (set once when first submitted as `'team'`; prevents duplicate feed events!) |
| `created_at` / `updated_at` | `timestamptz` | NOT NULL, default `now()` |

Constraints: `CHECK (status = 'draft' OR btrim(worked_on) <> '')`.
Indexes: `(user_id, entry_date DESC, created_at DESC)`, `(org_id, entry_date DESC) WHERE status = 'submitted'`, `(project_id, entry_date DESC) WHERE project_id IS NOT NULL`, `(org_id, entry_date DESC) WHERE status = 'submitted' AND has_blockers = true`, GIN `search_vector`.

#### `personal_notes` *(STRICTLY PRIVATE — Owner-only RLS)*
- `id` PK, `org_id`, `author_id` NOT NULL FK `profiles`, `title` NOT NULL, `note_type` (`note_type`, default `'note'`), `content` (`jsonb`), `search_text`, `search_vector` (GIN), `bookmark_url` text nullable, `tags` text[] default `'{}'`, `is_pinned` boolean default false, `created_at`, `updated_at`.
- Index: `(author_id, is_pinned DESC, updated_at DESC)`, GIN `tags`, GIN `search_vector`.

#### `knowledge_articles`
- `id` PK, `org_id`, `author_id` NOT NULL FK `profiles`, `updated_by` FK `profiles`, `project_id` nullable FK `projects` ON DELETE SET NULL, `source_note_id` nullable FK `personal_notes(id)` ON DELETE SET NULL *(only readable by original note author; UI never exposes note link to others)*, `title` NOT NULL, `slug` text NOT NULL `UNIQUE (org_id, slug)`, `category` (`knowledge_category`), `tags` text[] default `'{}'`, `excerpt` text nullable, `content` (`jsonb`), `search_text`, `search_vector` (GIN), `status` (`article_status`, default `'draft'`), `published_at` timestamptz nullable, `created_at`, `updated_at`.
- Note: publishing a personal note copies values into a new row; subsequent edits to `personal_notes` never mutate `knowledge_articles`.
- Indexes: `(org_id, status, category, updated_at DESC)`, GIN `tags`, GIN `search_vector`.

---

### E. Learning, Development & Sessions

#### `skills` & `member_skills`
- `skills`: `id` PK, `org_id`, `name` text NOT NULL, `category` text (e.g., `'Backend'`, `'Frontend'`, `'Mobile'`, `'Design'`, `'Product'`, `'DevOps'`), `created_at`. `UNIQUE (org_id, lower(name))`.
- `member_skills`: PK `(user_id, skill_id)`, `org_id`, `proficiency` (`skill_proficiency`), `is_interest` boolean default false, `updated_at`.

#### `member_goals` *(Unifies Learning, Growth & Delivery goals)*
- `id` PK, `org_id`, `user_id` NOT NULL FK `profiles`, `created_by` NOT NULL FK `profiles`, `goal_type` (`goal_type`), `title` NOT NULL, `description`, `skill_id` nullable FK `skills`, `dimension_key` nullable FK `performance_dimensions(key)`, `review_id` nullable FK `performance_reviews(id)` ON DELETE SET NULL, `target_date` date nullable, `status` (`goal_status`, default `'active'`), `progress_note` text nullable, `is_visible_to_managers` boolean NOT NULL default true, `created_at`, `updated_at`.
- Index: `(user_id, status, target_date)`.

#### `learning_records`
- `id` PK, `org_id`, `user_id` NOT NULL FK `profiles`, `title` NOT NULL, `record_type` (`learning_record_type`), `summary` text NOT NULL, `key_takeaways` text nullable, `resource_url` text nullable, `project_id` nullable FK `projects` ON DELETE SET NULL, `goal_id` nullable FK `member_goals` ON DELETE SET NULL, `skill_tags` text[] default `'{}'`, `is_shared` boolean NOT NULL default true, `shared_at` timestamptz nullable, `learned_on` date NOT NULL, `created_at`, `updated_at`.
- Index: `(org_id, is_shared, learned_on DESC)`, `(user_id, learned_on DESC)`.

#### `weekly_reflections`
- `id` PK, `org_id`, `user_id` NOT NULL FK `profiles`, `week_start_date` date NOT NULL, `wins` text, `challenges` text, `key_learnings` text, `next_week_focus` text, `visibility` (`reflection_visibility`, default `'managers'`), `created_at`, `updated_at`.
- Constraint: `UNIQUE (user_id, week_start_date)`.

#### `mentorship_records`
- `id` PK, `org_id`, `mentor_id` NOT NULL FK `profiles`, `mentee_id` NOT NULL FK `profiles`, `session_date` date NOT NULL, `topics` text NOT NULL, `feedback_summary` text, `action_items` text, `next_check_in` date nullable, `created_at`, `updated_at`.
- Constraint: `CHECK (mentor_id <> mentee_id)`.

#### `team_sessions`
- `id` PK, `org_id`, `title` NOT NULL, `session_kind` (`session_kind`), `status` (`session_status`, default `'scheduled'`), `scheduled_at` timestamptz NOT NULL, `duration_minutes` integer NOT NULL default `60` CHECK (`> 0`), `location_or_link` text nullable, `project_id` nullable FK `projects` ON DELETE SET NULL, `presenter_id` nullable FK `profiles` *(primary presenter for Friday sessions)*, `host_id` NOT NULL FK `profiles`, `topic_summary` text nullable, `agenda` text nullable, `notes` (`jsonb`), `search_text`, `search_vector` (GIN), `learning_outcomes` text nullable, `outcomes_published_at` timestamptz nullable, `created_at`, `updated_at`.
- Indexes: `(org_id, session_kind, scheduled_at DESC)`, `(org_id, status, scheduled_at ASC)`.

#### `session_attendees`
- PK `(session_id, user_id)`. `org_id`, `attendance_status` (default `'invited'`), `note` text nullable, `updated_at`.

#### `session_topic_suggestions`
- `id` PK, `org_id`, `suggested_by` NOT NULL FK `profiles`, `title` NOT NULL, `description` text, `suggestion_type` (`suggestion_type`, default `'internal_topic'`), `guest_name` text nullable, `guest_expertise` text nullable, `guest_contact` text nullable *(restricted in UI/API if needed — keep contact visible only to Founder/PM + suggester via column split or server query)*, `status` (`suggestion_status`, default `'proposed'`), `converted_session_id` nullable FK `team_sessions` ON DELETE SET NULL, `created_at`, `updated_at`.

---

### F. Performance, Growth, Recognition & Notifications

#### `performance_dimensions` *(Seeded, editable copy by Founder/Admin)*
- `key` text PK (`delivery_consistency`, `quality_of_work`, `ownership`, `communication`, `collaboration`, `problem_solving`, `learning_improvement`, `initiative`).
- `label` text NOT NULL, `description` text NOT NULL, `evidence_guidance` text NOT NULL, `sort_order` smallint NOT NULL, `is_active` boolean default true.

#### `performance_reviews`
- `id` PK, `org_id`, `member_id` NOT NULL FK `profiles`, `reviewer_id` NOT NULL FK `profiles`, `review_period_type` (`review_period_type`), `period_start` date NOT NULL, `period_end` date NOT NULL CHECK (`period_end >= period_start`), `status` (`review_status`, default `'draft'`), `overall_summary` text, `strengths` text, `growth_areas` text, `next_period_focus` text, `intern_milestone_status` text nullable, `member_response` text nullable, `shared_at` timestamptz nullable, `acknowledged_at` timestamptz nullable, `created_at`, `updated_at`.
- Constraint: `CHECK (review_period_type = 'self_reflection' OR member_id <> reviewer_id)` *(prevents manager from self-reviewing under a manager review type)*.
- Index: `(member_id, period_end DESC)`, `(reviewer_id, status)`.

#### `performance_review_scores`
- `id` PK, `review_id` NOT NULL FK `performance_reviews` ON DELETE CASCADE, `dimension_key` NOT NULL FK `performance_dimensions(key)`, `rating` (`performance_rating`, default `'not_observed'`), `evidence_notes` text nullable.
- Constraints:
  - `UNIQUE (review_id, dimension_key)`
  - `CHECK (rating = 'not_observed' OR coalesce(btrim(evidence_notes), '') <> '')` *(enforces evidence-based evaluation right at DB level!)*

#### `performance_review_evidence`
- `id` PK, `review_id` NOT NULL FK `performance_reviews` ON DELETE CASCADE, `dimension_key` nullable FK `performance_dimensions(key)`, `entity_type` (`entity_type`), `entity_id` uuid nullable, `label` text NOT NULL, `url` text nullable, `created_at`.

#### `recognitions`
- `id` PK, `org_id`, `recipient_id` NOT NULL FK `profiles`, `sender_id` NOT NULL FK `profiles`, `project_id` nullable FK `projects` ON DELETE SET NULL, `related_task_id` nullable FK `tasks` ON DELETE SET NULL, `category` (`recognition_category`), `message` text NOT NULL, `created_at`.
- Constraint: `CHECK (recipient_id <> sender_id)`.

#### `notifications` *(Phase 6)*
- `id` PK, `org_id`, `recipient_id` NOT NULL FK `profiles`, `actor_id` nullable FK `profiles`, `notification_type` text NOT NULL, `title` text NOT NULL, `body` text nullable, `href` text NOT NULL, `entity_type` nullable `entity_type`, `entity_id` nullable uuid, `read_at` timestamptz nullable, `created_at`.
- Index: `(recipient_id, read_at, created_at DESC)`.

---

## 5. Critical Database Triggers & Helper Functions

| Function / Trigger | Purpose | Security |
| :--- | :--- | :--- |
| `is_active_member(p_org_id uuid)` | Checks caller exists in `organization_members` with `status = 'active'` | `SECURITY DEFINER STABLE`, pinned `search_path` |
| `has_org_role(p_org_id uuid, p_roles org_role[])` | Checks caller's active `role = ANY(p_roles)` | `SECURITY DEFINER STABLE`, pinned `search_path` |
| `is_project_member(p_project_id uuid, p_roles project_role[] default null)` | Checks active membership (+ optional project role) | `SECURITY DEFINER STABLE`, pinned `search_path` |
| `can_view_project(p_project_id uuid)` | True if `visibility = 'org'` for active org member, OR member, OR `founder_admin`/`product_manager` | `SECURITY DEFINER STABLE`, pinned `search_path` |
| `set_updated_at()` | Automatically updates `updated_at = now()` on mutable tables | Standard trigger |
| `assign_task_number()` | Atomically increments `projects.next_task_number` inside `tasks` BEFORE INSERT so keys (`AGX-1`, `AGX-2`) never collide | Trigger |
| `enforce_subtask_depth()` | Ensures `parent_task_id` belongs to same `project_id` and its own `parent_task_id IS NULL` | Trigger |
| `prevent_task_dependency_cycle()` | Recursive CTE preventing cyclic dependency graphs & cross-org edges | Trigger |
| `sync_project_activity_visibility()` | When `projects.visibility` changes, updates `activity_events.visibility` for that `project_id` | Trigger |
| `emit_activity_event()` | Generates allowlisted `activity_events` rows with cooldown deduplication | `SECURITY DEFINER`, pinned `search_path` |
| `search_workspace(p_query text, p_limit int default 25)` | Global `Cmd+K` search RPC returning typed snippets across authorized tables (uses caller's RLS!) | `SECURITY INVOKER` |

---

## 6. Seed Data Strategy (`supabase/seed.sql`)

Seed only reference data needed in production + optional dev-only fixture block:
- **Production-safe seed:** 1 `organizations` row (`GenZ Technology`, `genz`, timezone `Africa/Addis_Ababa`), 8 `performance_dimensions` rows, ~18 starter `skills` rows (TypeScript, Next.js, React, Tailwind CSS, Node.js, PostgreSQL, Supabase, Flutter, Dart, REST APIs, System Design, Figma, UI/UX Research, Design Systems, Testing, Security, Git & CI/CD, Product Management).
- **Local/dev-only fixtures (separate script, never run in prod):** 6 mock accounts mirroring the GenZ team seats + sample `AgriX` (`AGX`) internal product, 1 sample client project, 1 research initiative, tasks across statuses, sample activity feed, journals, knowledge doc, and a Friday session.
