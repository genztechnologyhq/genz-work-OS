-- GenZ Work OS — Phase 2: Projects, Milestones, Tasks, Attachments, Comments, Reactions & Activity Events
-- Aligned with docs/DATABASE_SCHEMA.md and approved Phase 2 additions (labels, version, workspace attachments).

-- 1. Phase 2 enums
create type public.project_type as enum (
  'internal_product',
  'client_project',
  'research_initiative'
);

create type public.project_status as enum (
  'planning',
  'active',
  'on_hold',
  'completed',
  'archived'
);

create type public.project_visibility as enum (
  'org',
  'restricted'
);

create type public.project_role as enum (
  'lead',
  'member',
  'viewer'
);

create type public.work_priority as enum (
  'low',
  'medium',
  'high',
  'urgent'
);

create type public.milestone_status as enum (
  'pending',
  'in_progress',
  'completed'
);

create type public.task_status as enum (
  'backlog',
  'todo',
  'in_progress',
  'in_review',
  'blocked',
  'completed'
);

create type public.activity_visibility as enum (
  'org',
  'project_members',
  'management'
);

create type public.activity_event_type as enum (
  'project.created',
  'project.updated',
  'project.status_changed',
  'project.member_added',
  'milestone.completed',
  'task.created',
  'task.assigned',
  'task.status_changed',
  'task.submitted_for_review',
  'task.completed',
  'task.commented',
  'task.deadline_changed'
);

create type public.reaction_type as enum (
  'thumbs_up',
  'celebrate',
  'heart',
  'insightful',
  'fire'
);

create type public.entity_type as enum (
  'project',
  'milestone',
  'task',
  'task_evidence',
  'activity_event'
);

-- 2. Projects
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete restrict,
  name text not null check (btrim(name) <> ''),
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  code text not null check (code ~ '^[A-Z0-9]{2,8}$'),
  next_task_number integer not null default 1 check (next_task_number >= 1),
  description jsonb not null default '{"type":"doc","content":[]}'::jsonb,
  search_text text not null default '',
  search_vector tsvector generated always as (
    setweight(to_tsvector('english', coalesce(name, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(code, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(search_text, '')), 'B')
  ) stored,
  project_type public.project_type not null,
  status public.project_status not null default 'planning',
  priority public.work_priority not null default 'medium',
  visibility public.project_visibility not null default 'org',
  project_manager_id uuid not null references public.profiles(id) on delete restrict,
  created_by uuid not null references public.profiles(id) on delete restrict,
  start_date date,
  target_completion_date date,
  completed_at timestamptz,
  archived_at timestamptz,
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_projects_org_slug unique (org_id, slug),
  constraint uq_projects_org_code unique (org_id, code),
  constraint chk_projects_dates check (
    start_date is null
    or target_completion_date is null
    or target_completion_date >= start_date
  )
);

create index idx_projects_org_status_visibility
  on public.projects (org_id, status, visibility);
create index idx_projects_manager
  on public.projects (project_manager_id);
create index idx_projects_search_vector
  on public.projects using gin (search_vector);

-- 3. Project Members
create table public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete restrict,
  org_id uuid not null references public.organizations(id) on delete cascade,
  project_role public.project_role not null default 'member',
  added_by uuid not null references public.profiles(id) on delete restrict,
  added_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

create index idx_project_members_user_project
  on public.project_members (user_id, project_id);
create index idx_project_members_org_user
  on public.project_members (org_id, user_id);

-- 4. Project Milestones
create table public.project_milestones (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null check (btrim(title) <> ''),
  description text,
  due_date date,
  status public.milestone_status not null default 'pending',
  completion_note text,
  completed_at timestamptz,
  owner_id uuid not null references public.profiles(id) on delete restrict,
  position double precision not null default 1000,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_milestones_project_due
  on public.project_milestones (project_id, due_date, position);

-- 5. Tasks
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete restrict,
  project_id uuid not null references public.projects(id) on delete cascade,
  milestone_id uuid references public.project_milestones(id) on delete set null,
  parent_task_id uuid references public.tasks(id) on delete cascade,
  task_number integer not null check (task_number >= 1),
  title text not null check (btrim(title) <> ''),
  description jsonb not null default '{"type":"doc","content":[]}'::jsonb,
  search_text text not null default '',
  search_vector tsvector generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(search_text, '')), 'B')
  ) stored,
  status public.task_status not null default 'todo',
  priority public.work_priority not null default 'medium',
  owner_id uuid references public.profiles(id) on delete restrict,
  created_by uuid not null references public.profiles(id) on delete restrict,
  labels text[] not null default '{}',
  blocked_reason text,
  completion_summary text,
  start_date date,
  due_date date,
  position double precision not null default 1000,
  started_at timestamptz,
  completed_at timestamptz,
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_tasks_project_number unique (project_id, task_number),
  constraint chk_tasks_owner_required_active check (status = 'backlog' or owner_id is not null),
  constraint chk_tasks_dates check (
    start_date is null or due_date is null or due_date >= start_date
  )
);

create index idx_tasks_project_status_pos
  on public.tasks (project_id, status, position);
create index idx_tasks_owner_status_due
  on public.tasks (owner_id, status, due_date);
create index idx_tasks_org_active_due
  on public.tasks (org_id, status, due_date)
  where status <> 'completed';
create index idx_tasks_parent
  on public.tasks (parent_task_id)
  where parent_task_id is not null;
create index idx_tasks_labels on public.tasks using gin (labels);
create index idx_tasks_search_vector on public.tasks using gin (search_vector);

-- 6. Task Collaborators
create table public.task_collaborators (
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete restrict,
  org_id uuid not null references public.organizations(id) on delete cascade,
  added_by uuid not null references public.profiles(id) on delete restrict,
  added_at timestamptz not null default now(),
  primary key (task_id, user_id)
);

create index idx_task_collaborators_user_task
  on public.task_collaborators (user_id, task_id);

-- 7. Task Dependencies (canonical blocker -> blocked edges)
create table public.task_dependencies (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  blocker_task_id uuid not null references public.tasks(id) on delete cascade,
  blocked_task_id uuid not null references public.tasks(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint uq_task_dependencies_edge unique (blocker_task_id, blocked_task_id),
  constraint chk_task_dependencies_not_self check (blocker_task_id <> blocked_task_id)
);

create index idx_task_dependencies_blocked on public.task_dependencies (blocked_task_id);
create index idx_task_dependencies_blocker on public.task_dependencies (blocker_task_id);

-- 8. Attachments (unified files & external links for Phase 2 entities)
create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  entity_type public.entity_type not null check (entity_type in ('project', 'milestone', 'task', 'task_evidence')),
  entity_id uuid not null,
  kind text not null check (kind in ('file', 'link')),
  bucket text check (bucket in ('workspace-files')),
  storage_path text,
  external_url text check (external_url is null or external_url ~* '^https?://'),
  title text not null check (btrim(title) <> ''),
  mime_type text,
  size_bytes bigint check (size_bytes is null or (size_bytes > 0 and size_bytes <= 15728640)),
  uploaded_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint chk_attachments_kind_fields check (
    (kind = 'file' and bucket is not null and storage_path is not null and external_url is null)
    or
    (kind = 'link' and external_url is not null and storage_path is null and bucket is null)
  )
);

create index idx_attachments_entity
  on public.attachments (entity_type, entity_id, created_at desc);

-- 9. Task Evidence
create table public.task_evidence (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  submitted_by uuid not null references public.profiles(id) on delete restrict,
  summary text not null check (btrim(summary) <> ''),
  evidence_url text check (evidence_url is null or evidence_url ~* '^https?://'),
  attachment_id uuid references public.attachments(id) on delete set null,
  created_at timestamptz not null default now()
);

create index idx_task_evidence_task
  on public.task_evidence (task_id, created_at desc);

-- 10. Comments (tasks, milestones, activity feed items)
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  entity_type public.entity_type not null check (entity_type in ('task', 'milestone', 'activity_event')),
  entity_id uuid not null,
  parent_comment_id uuid references public.comments(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete restrict,
  body text not null check (btrim(body) <> ''),
  edited_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_comments_entity
  on public.comments (entity_type, entity_id, created_at asc);

-- 11. Reactions (activity feed items, comments)
create table public.reactions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  entity_type public.entity_type not null check (entity_type in ('activity_event')),
  entity_id uuid not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reaction public.reaction_type not null,
  created_at timestamptz not null default now(),
  constraint uq_reactions_unique unique (entity_type, entity_id, user_id, reaction)
);

create index idx_reactions_entity on public.reactions (entity_type, entity_id);

-- 12. Activity Events (immutable narrative log written strictly by SECURITY DEFINER triggers)
create table public.activity_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_name_snapshot text not null default 'System',
  event_type public.activity_event_type not null,
  project_id uuid references public.projects(id) on delete set null,
  entity_type public.entity_type not null,
  entity_id uuid not null,
  visibility public.activity_visibility not null default 'org',
  summary text not null check (btrim(summary) <> ''),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index idx_activity_events_org_timeline
  on public.activity_events (org_id, created_at desc, id desc);
create index idx_activity_events_project_timeline
  on public.activity_events (project_id, created_at desc, id desc)
  where project_id is not null;
create index idx_activity_events_actor_timeline
  on public.activity_events (actor_id, created_at desc, id desc)
  where actor_id is not null;
create index idx_activity_events_entity_history
  on public.activity_events (entity_type, entity_id, created_at desc);
create index idx_activity_events_dedupe
  on public.activity_events (actor_id, entity_id, event_type, created_at desc);
