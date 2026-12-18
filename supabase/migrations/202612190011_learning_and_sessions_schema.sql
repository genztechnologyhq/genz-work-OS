-- GenZ Work OS — Phase 4: Goals, Learning Records, Reflections, Mentorship, Meetings & Friday Sessions

-- 1. Unified Member Goals (review_id FK added cleanly in Phase 5)
create table public.member_goals (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete restrict,
  user_id uuid not null references public.profiles(id) on delete restrict,
  created_by uuid not null references public.profiles(id) on delete restrict,
  goal_type public.goal_type not null default 'learning',
  title text not null check (btrim(title) <> ''),
  description text,
  skill_id uuid references public.skills(id) on delete set null,
  dimension_key text references public.performance_dimensions(key) on delete set null,
  target_date date,
  status public.goal_status not null default 'active',
  progress_note text,
  is_visible_to_managers boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_member_goals_user_status
  on public.member_goals (user_id, status, target_date);

create trigger trg_member_goals_updated_at
  before update on public.member_goals
  for each row execute function public.set_updated_at();

-- 2. Learning Records (shared records emit learning.shared once)
create table public.learning_records (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete restrict,
  user_id uuid not null references public.profiles(id) on delete restrict,
  title text not null check (btrim(title) <> ''),
  record_type public.learning_record_type not null default 'article',
  summary text not null check (btrim(summary) <> ''),
  key_takeaways text,
  resource_url text check (resource_url is null or resource_url ~* '^https?://'),
  project_id uuid references public.projects(id) on delete set null,
  goal_id uuid references public.member_goals(id) on delete set null,
  skill_tags text[] not null default '{}',
  is_shared boolean not null default true,
  shared_at timestamptz,
  learned_on date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_learning_records_org_shared
  on public.learning_records (org_id, is_shared, learned_on desc);
create index idx_learning_records_user
  on public.learning_records (user_id, learned_on desc);
create index idx_learning_records_tags on public.learning_records using gin (skill_tags);

create trigger trg_learning_records_updated_at
  before update on public.learning_records
  for each row execute function public.set_updated_at();

create or replace function public.guard_learning_record_before_write()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' then
    if new.org_id is distinct from old.org_id or new.user_id is distinct from old.user_id then
      raise exception 'Learning record org_id and user_id are immutable' using errcode = '42501';
    end if;
    if old.shared_at is not null then
      new.shared_at := old.shared_at;
    end if;
  end if;

  if new.is_shared = true then
    new.shared_at := coalesce(new.shared_at, now());
  end if;

  return new;
end;
$$;

create trigger trg_learning_records_before_write
  before insert or update on public.learning_records
  for each row execute function public.guard_learning_record_before_write();

create or replace function public.handle_learning_record_after_write()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_was_shared boolean := (tg_op = 'UPDATE' and old.shared_at is not null);
  v_proj_name text;
  v_proj_code text;
  v_proj_vis public.project_visibility;
  v_vis public.activity_visibility := 'org';
  v_actor_name text := 'Team Member';
begin
  if new.shared_at is null or v_was_shared then
    return new;
  end if;

  if new.project_id is not null then
    select name, code, visibility
      into v_proj_name, v_proj_code, v_proj_vis
      from public.projects where id = new.project_id;
    if v_proj_vis = 'restricted' then
      v_vis := 'project_members';
    end if;
  end if;

  select coalesce(nullif(btrim(full_name), ''), email, 'Team Member')
    into v_actor_name from public.profiles where id = new.user_id;

  perform public.record_activity_event(
    new.org_id,
    'learning.shared',
    new.project_id,
    'learning_record',
    new.id,
    v_vis,
    format('%s shared a learning record: "%s".', coalesce(v_actor_name, 'Team Member'), new.title),
    jsonb_build_object(
      'title', new.title,
      'record_type', new.record_type,
      'project_name', v_proj_name,
      'project_code', v_proj_code,
      'excerpt', left(btrim(coalesce(nullif(btrim(new.key_takeaways), ''), new.summary)), 160)
    )
  );

  return new;
end;
$$;

create trigger trg_learning_records_after_write
  after insert or update on public.learning_records
  for each row execute function public.handle_learning_record_after_write();

-- 3. Weekly Reflections
create table public.weekly_reflections (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete restrict,
  user_id uuid not null references public.profiles(id) on delete restrict,
  week_start_date date not null,
  wins text,
  challenges text,
  key_learnings text,
  next_week_focus text,
  visibility public.reflection_visibility not null default 'managers',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_weekly_reflections_user_week unique (user_id, week_start_date)
);

create index idx_weekly_reflections_org_week
  on public.weekly_reflections (org_id, week_start_date desc);

create trigger trg_weekly_reflections_updated_at
  before update on public.weekly_reflections
  for each row execute function public.set_updated_at();

-- 4. Mentorship Records (strictly mentor, mentee, and founder_admin)
create table public.mentorship_records (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete restrict,
  mentor_id uuid not null references public.profiles(id) on delete restrict,
  mentee_id uuid not null references public.profiles(id) on delete restrict,
  session_date date not null default current_date,
  topics text not null check (btrim(topics) <> ''),
  feedback_summary text,
  action_items text,
  next_check_in date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_mentorship_not_self check (mentor_id <> mentee_id)
);

create index idx_mentorship_records_participants
  on public.mentorship_records (org_id, session_date desc);

create trigger trg_mentorship_records_updated_at
  before update on public.mentorship_records
  for each row execute function public.set_updated_at();

-- 5. Unified Meetings & Friday Knowledge-Sharing Sessions
create table public.team_sessions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete restrict,
  title text not null check (btrim(title) <> ''),
  session_kind public.session_kind not null default 'team_meeting',
  status public.session_status not null default 'scheduled',
  scheduled_at timestamptz not null,
  duration_minutes integer not null default 60 check (duration_minutes > 0 and duration_minutes <= 480),
  location_or_link text,
  project_id uuid references public.projects(id) on delete set null,
  presenter_id uuid references public.profiles(id) on delete set null,
  host_id uuid not null references public.profiles(id) on delete restrict,
  topic_summary text,
  agenda text,
  notes jsonb not null default '{"type":"doc","content":[]}'::jsonb,
  search_text text not null default '',
  search_vector tsvector generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(topic_summary, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(learning_outcomes, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(search_text, '')), 'C')
  ) stored,
  learning_outcomes text,
  outcomes_published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_team_sessions_kind_date
  on public.team_sessions (org_id, session_kind, scheduled_at desc);
create index idx_team_sessions_status_date
  on public.team_sessions (org_id, status, scheduled_at asc);
create index idx_team_sessions_search on public.team_sessions using gin (search_vector);

create trigger trg_team_sessions_updated_at
  before update on public.team_sessions
  for each row execute function public.set_updated_at();

create or replace function public.handle_team_session_after_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_proj_name text;
  v_proj_code text;
  v_proj_vis public.project_visibility;
  v_vis public.activity_visibility := 'org';
  v_actor_name text := 'Team Member';
begin
  if new.outcomes_published_at is null or old.outcomes_published_at is not null then
    return new;
  end if;

  if new.project_id is not null then
    select name, code, visibility
      into v_proj_name, v_proj_code, v_proj_vis
      from public.projects where id = new.project_id;
    if v_proj_vis = 'restricted' then
      v_vis := 'project_members';
    end if;
  end if;

  select coalesce(nullif(btrim(full_name), ''), email, 'Team Member')
    into v_actor_name from public.profiles where id = coalesce(auth.uid(), new.host_id);

  perform public.record_activity_event(
    new.org_id,
    'session.outcomes_published',
    new.project_id,
    'team_session',
    new.id,
    v_vis,
    format('%s published learning outcomes for "%s".', coalesce(v_actor_name, 'Team Member'), new.title),
    jsonb_build_object(
      'title', new.title,
      'session_kind', new.session_kind,
      'project_name', v_proj_name,
      'project_code', v_proj_code,
      'excerpt', left(btrim(coalesce(new.learning_outcomes, new.topic_summary, '')), 160)
    )
  );

  return new;
end;
$$;

create trigger trg_team_sessions_after_update
  after update on public.team_sessions
  for each row execute function public.handle_team_session_after_update();

-- 6. Session Attendees
create table public.session_attendees (
  session_id uuid not null references public.team_sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete restrict,
  org_id uuid not null references public.organizations(id) on delete cascade,
  attendance_status public.attendance_status not null default 'invited',
  note text,
  updated_at timestamptz not null default now(),
  primary key (session_id, user_id)
);

create trigger trg_session_attendees_updated_at
  before update on public.session_attendees
  for each row execute function public.set_updated_at();

-- 7. Topic & External Guest Suggestions
create table public.session_topic_suggestions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete restrict,
  suggested_by uuid not null references public.profiles(id) on delete restrict,
  title text not null check (btrim(title) <> ''),
  description text,
  suggestion_type public.suggestion_type not null default 'internal_topic',
  guest_name text,
  guest_expertise text,
  guest_contact text,
  status public.suggestion_status not null default 'proposed',
  converted_session_id uuid references public.team_sessions(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_session_suggestions_org_status
  on public.session_topic_suggestions (org_id, status, created_at desc);

create trigger trg_session_suggestions_updated_at
  before update on public.session_topic_suggestions
  for each row execute function public.set_updated_at();

-- 8. Expand attachments, comments, and reactions CHECK constraints for Phase 4
alter table public.attachments
  drop constraint if exists attachments_entity_type_check;
alter table public.attachments
  add constraint attachments_entity_type_check check (
    entity_type in (
      'project', 'milestone', 'task', 'task_evidence',
      'work_journal', 'personal_note', 'knowledge_article',
      'team_session'
    )
  );

alter table public.comments
  drop constraint if exists comments_entity_type_check;
alter table public.comments
  add constraint comments_entity_type_check check (
    entity_type in (
      'task', 'milestone', 'activity_event',
      'knowledge_article', 'work_journal', 'team_session'
    )
  );

alter table public.reactions
  drop constraint if exists reactions_entity_type_check;
alter table public.reactions
  add constraint reactions_entity_type_check check (
    entity_type in (
      'activity_event', 'knowledge_article', 'work_journal',
      'session_topic_suggestion'
    )
  );

-- Extend documentation.uploaded trigger to also fire for files attached to team_session
create or replace function public.handle_attachment_after_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_article record;
  v_session record;
  v_proj_name text;
  v_proj_code text;
  v_proj_vis public.project_visibility;
  v_vis public.activity_visibility := 'org';
  v_actor_name text := 'Team Member';
begin
  if new.kind <> 'file' then
    return new;
  end if;

  if new.entity_type = 'knowledge_article' then
    select id, title, project_id, status into v_article
      from public.knowledge_articles where id = new.entity_id;
    if not found or v_article.status <> 'published' then
      return new;
    end if;

    if v_article.project_id is not null then
      select name, code, visibility
        into v_proj_name, v_proj_code, v_proj_vis
        from public.projects where id = v_article.project_id;
      if v_proj_vis = 'restricted' then v_vis := 'project_members'; end if;
    end if;

    select coalesce(nullif(btrim(full_name), ''), email, 'Team Member')
      into v_actor_name from public.profiles where id = coalesce(auth.uid(), new.uploaded_by);

    perform public.record_activity_event(
      new.org_id,
      'documentation.uploaded',
      v_article.project_id,
      'knowledge_article',
      v_article.id,
      v_vis,
      format('%s uploaded "%s" to %s.', coalesce(v_actor_name, 'Team Member'), new.title, v_article.title),
      jsonb_build_object('title', v_article.title, 'file_name', new.title, 'project_name', v_proj_name, 'project_code', v_proj_code),
      interval '10 minutes'
    );
  elsif new.entity_type = 'team_session' then
    select id, title, project_id into v_session
      from public.team_sessions where id = new.entity_id;
    if not found then return new; end if;

    if v_session.project_id is not null then
      select name, code, visibility
        into v_proj_name, v_proj_code, v_proj_vis
        from public.projects where id = v_session.project_id;
      if v_proj_vis = 'restricted' then v_vis := 'project_members'; end if;
    end if;

    select coalesce(nullif(btrim(full_name), ''), email, 'Team Member')
      into v_actor_name from public.profiles where id = coalesce(auth.uid(), new.uploaded_by);

    perform public.record_activity_event(
      new.org_id,
      'documentation.uploaded',
      v_session.project_id,
      'team_session',
      v_session.id,
      v_vis,
      format('%s uploaded session material "%s" for %s.', coalesce(v_actor_name, 'Team Member'), new.title, v_session.title),
      jsonb_build_object('title', v_session.title, 'file_name', new.title, 'project_name', v_proj_name, 'project_code', v_proj_code),
      interval '10 minutes'
    );
  end if;

  return new;
end;
$$;
