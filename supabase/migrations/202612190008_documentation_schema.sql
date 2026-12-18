-- GenZ Work OS — Phase 3: Work Journals, Private Personal Notes, Knowledge Hub & Triggers

-- 1. Daily Work Journals (drafts strictly private; submitted = managers or team)
create table public.work_journals (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete restrict,
  user_id uuid not null references public.profiles(id) on delete restrict,
  entry_date date not null,
  project_id uuid references public.projects(id) on delete set null,
  task_id uuid references public.tasks(id) on delete set null,
  entry_type public.journal_entry_type not null default 'task_work',
  worked_on text not null default '',
  accomplished text,
  remaining text,
  blockers text,
  learned text,
  next_steps text,
  status public.journal_status not null default 'draft',
  visibility public.journal_visibility not null default 'managers',
  has_blockers boolean generated always as (coalesce(btrim(blockers), '') <> '') stored,
  search_vector tsvector generated always as (
    setweight(to_tsvector('english', coalesce(worked_on, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(accomplished, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(blockers, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(learned, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(remaining, '')), 'C') ||
    setweight(to_tsvector('english', coalesce(next_steps, '')), 'C')
  ) stored,
  submitted_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_work_journals_submitted_worked_on check (
    status = 'draft' or btrim(worked_on) <> ''
  )
);

create index idx_work_journals_user_date
  on public.work_journals (user_id, entry_date desc, created_at desc);
create index idx_work_journals_org_submitted_date
  on public.work_journals (org_id, entry_date desc, created_at desc)
  where status = 'submitted';
create index idx_work_journals_project_date
  on public.work_journals (project_id, entry_date desc)
  where project_id is not null;
create index idx_work_journals_blockers
  on public.work_journals (org_id, entry_date desc)
  where status = 'submitted' and has_blockers = true;
create index idx_work_journals_search
  on public.work_journals using gin (search_vector);

create trigger trg_work_journals_updated_at
  before update on public.work_journals
  for each row execute function public.set_updated_at();

create or replace function public.guard_work_journal_before_write()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' then
    if new.org_id is distinct from old.org_id or new.user_id is distinct from old.user_id then
      raise exception 'Journal org_id and user_id are immutable' using errcode = '42501';
    end if;
    -- Preserve initial publish timestamp so subsequent edits never re-spam Activity Feed
    if old.published_at is not null then
      new.published_at := old.published_at;
    end if;
  end if;

  if new.status = 'submitted' then
    new.submitted_at := coalesce(new.submitted_at, now());
    if new.visibility = 'team' then
      new.published_at := coalesce(new.published_at, now());
    end if;
  end if;

  return new;
end;
$$;

create trigger trg_work_journals_before_write
  before insert or update on public.work_journals
  for each row execute function public.guard_work_journal_before_write();

create or replace function public.handle_work_journal_after_write()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_was_published boolean := (tg_op = 'UPDATE' and old.published_at is not null);
  v_proj_name text;
  v_proj_code text;
  v_proj_vis public.project_visibility;
  v_vis public.activity_visibility := 'org';
  v_actor_name text := 'Team Member';
  v_excerpt text;
begin
  -- Emit ONLY once on initial transition to published team journal entry
  if new.published_at is null or v_was_published then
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

  v_excerpt := left(btrim(coalesce(nullif(btrim(new.accomplished), ''), new.worked_on)), 160);

  perform public.record_activity_event(
    new.org_id,
    'journal.published',
    new.project_id,
    'work_journal',
    new.id,
    v_vis,
    case
      when v_proj_name is not null then
        format('%s shared a work journal entry for %s.', coalesce(v_actor_name, 'Team Member'), v_proj_name)
      else
        format('%s shared a daily work journal entry.', coalesce(v_actor_name, 'Team Member'))
    end,
    jsonb_build_object(
      'entry_date', new.entry_date,
      'entry_type', new.entry_type,
      'project_name', v_proj_name,
      'project_code', v_proj_code,
      'excerpt', v_excerpt,
      'has_blockers', new.has_blockers
    )
  );

  return new;
end;
$$;

create trigger trg_work_journals_after_write
  after insert or update on public.work_journals
  for each row execute function public.handle_work_journal_after_write();

-- 2. Personal Notes (STRICTLY PRIVATE — Owner-only RLS, zero manager override)
create table public.personal_notes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete restrict,
  author_id uuid not null references public.profiles(id) on delete restrict,
  title text not null check (btrim(title) <> ''),
  note_type public.note_type not null default 'note',
  content jsonb not null default '{"type":"doc","content":[]}'::jsonb,
  search_text text not null default '',
  search_vector tsvector generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(search_text, '')), 'B')
  ) stored,
  bookmark_url text check (bookmark_url is null or bookmark_url ~* '^https?://'),
  tags text[] not null default '{}',
  is_pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_personal_notes_owner
  on public.personal_notes (author_id, is_pinned desc, updated_at desc);
create index idx_personal_notes_tags on public.personal_notes using gin (tags);
create index idx_personal_notes_search on public.personal_notes using gin (search_vector);

create trigger trg_personal_notes_updated_at
  before update on public.personal_notes
  for each row execute function public.set_updated_at();

-- 3. Knowledge Hub Articles (shared organizational memory)
create table public.knowledge_articles (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete restrict,
  author_id uuid not null references public.profiles(id) on delete restrict,
  updated_by uuid not null references public.profiles(id) on delete restrict,
  project_id uuid references public.projects(id) on delete set null,
  source_note_id uuid references public.personal_notes(id) on delete set null,
  title text not null check (btrim(title) <> ''),
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  category public.knowledge_category not null default 'documentation',
  tags text[] not null default '{}',
  excerpt text,
  content jsonb not null default '{"type":"doc","content":[]}'::jsonb,
  search_text text not null default '',
  search_vector tsvector generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(excerpt, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(search_text, '')), 'C')
  ) stored,
  status public.article_status not null default 'draft',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_knowledge_articles_org_slug unique (org_id, slug)
);

create index idx_knowledge_articles_browse
  on public.knowledge_articles (org_id, status, category, updated_at desc);
create index idx_knowledge_articles_tags on public.knowledge_articles using gin (tags);
create index idx_knowledge_articles_search on public.knowledge_articles using gin (search_vector);

create trigger trg_knowledge_articles_updated_at
  before update on public.knowledge_articles
  for each row execute function public.set_updated_at();

create or replace function public.guard_knowledge_article_before_write()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' then
    if new.org_id is distinct from old.org_id or new.author_id is distinct from old.author_id then
      raise exception 'Article org_id and author_id are immutable' using errcode = '42501';
    end if;
    if old.published_at is not null then
      new.published_at := old.published_at;
    end if;
  end if;

  if new.status = 'published' then
    new.published_at := coalesce(new.published_at, now());
  end if;

  return new;
end;
$$;

create trigger trg_knowledge_articles_before_write
  before insert or update on public.knowledge_articles
  for each row execute function public.guard_knowledge_article_before_write();

create or replace function public.handle_knowledge_article_after_write()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_was_published boolean := (tg_op = 'UPDATE' and old.published_at is not null);
  v_proj_name text;
  v_proj_code text;
  v_proj_vis public.project_visibility;
  v_vis public.activity_visibility := 'org';
  v_actor_name text := 'Team Member';
begin
  if new.published_at is null or v_was_published then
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
    into v_actor_name from public.profiles where id = coalesce(auth.uid(), new.author_id);

  perform public.record_activity_event(
    new.org_id,
    'knowledge.published',
    new.project_id,
    'knowledge_article',
    new.id,
    v_vis,
    format('%s published "%s" in the Knowledge Hub.', coalesce(v_actor_name, 'Team Member'), new.title),
    jsonb_build_object(
      'title', new.title,
      'category', new.category,
      'project_name', v_proj_name,
      'project_code', v_proj_code,
      'excerpt', left(coalesce(nullif(btrim(new.excerpt), ''), new.search_text), 160)
    )
  );

  return new;
end;
$$;

create trigger trg_knowledge_articles_after_write
  after insert or update on public.knowledge_articles
  for each row execute function public.handle_knowledge_article_after_write();

-- 4. Expand attachments, comments & reactions CHECK constraints for Phase 3 entities
alter table public.attachments
  drop constraint if exists attachments_entity_type_check,
  drop constraint if exists attachments_bucket_check;

alter table public.attachments
  add constraint attachments_entity_type_check check (
    entity_type in (
      'project', 'milestone', 'task', 'task_evidence',
      'work_journal', 'personal_note', 'knowledge_article'
    )
  ),
  add constraint attachments_bucket_check check (
    bucket in ('workspace-files', 'private-files')
  );

alter table public.comments
  drop constraint if exists comments_entity_type_check;

alter table public.comments
  add constraint comments_entity_type_check check (
    entity_type in ('task', 'milestone', 'activity_event', 'knowledge_article', 'work_journal')
  );

alter table public.reactions
  drop constraint if exists reactions_entity_type_check;

alter table public.reactions
  add constraint reactions_entity_type_check check (
    entity_type in ('activity_event', 'knowledge_article', 'work_journal')
  );

-- 5. Emit documentation.uploaded when a file is attached to a Knowledge Hub article
create or replace function public.handle_attachment_after_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_article record;
  v_proj_name text;
  v_proj_code text;
  v_proj_vis public.project_visibility;
  v_vis public.activity_visibility := 'org';
  v_actor_name text := 'Team Member';
begin
  if new.entity_type <> 'knowledge_article' or new.kind <> 'file' then
    return new;
  end if;

  select id, title, project_id, status into v_article
    from public.knowledge_articles where id = new.entity_id;
  if not found or v_article.status <> 'published' then
    return new;
  end if;

  if v_article.project_id is not null then
    select name, code, visibility
      into v_proj_name, v_proj_code, v_proj_vis
      from public.projects where id = v_article.project_id;
    if v_proj_vis = 'restricted' then
      v_vis := 'project_members';
    end if;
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
    jsonb_build_object(
      'title', v_article.title,
      'file_name', new.title,
      'project_name', v_proj_name,
      'project_code', v_proj_code
    ),
    interval '10 minutes'
  );

  return new;
end;
$$;

create trigger trg_attachments_after_insert
  after insert on public.attachments
  for each row execute function public.handle_attachment_after_insert();
