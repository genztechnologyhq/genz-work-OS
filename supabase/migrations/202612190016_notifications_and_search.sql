-- GenZ Work OS — Phase 6: In-App Notifications & Global Workspace Search RPC

-- 1. Notifications Table (recipient-only RLS, written exclusively by triggers)
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  notification_type text not null check (btrim(notification_type) <> ''),
  title text not null check (btrim(title) <> ''),
  body text,
  href text not null check (href ~ '^/[^/]'),
  entity_type public.entity_type,
  entity_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_notifications_recipient_unread
  on public.notifications (recipient_id, read_at, created_at desc);
create index idx_notifications_recipient_created
  on public.notifications (recipient_id, created_at desc);

-- Guard updates so recipients can ONLY mark/unmark read_at
create or replace function public.guard_notification_before_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.org_id is distinct from old.org_id
     or new.recipient_id is distinct from old.recipient_id
     or new.actor_id is distinct from old.actor_id
     or new.notification_type is distinct from old.notification_type
     or new.title is distinct from old.title
     or new.body is distinct from old.body
     or new.href is distinct from old.href
     or new.entity_type is distinct from old.entity_type
     or new.entity_id is distinct from old.entity_id
     or new.created_at is distinct from old.created_at then
    raise exception 'Only read_at can be updated on notifications' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger trg_notifications_before_update
  before update on public.notifications
  for each row execute function public.guard_notification_before_update();

-- 2. Trusted Notification Emitter (respects recipient mute preferences)
create or replace function public.emit_notification(
  p_org_id uuid,
  p_recipient_id uuid,
  p_actor_id uuid,
  p_notification_type text,
  p_title text,
  p_body text,
  p_href text,
  p_entity_type public.entity_type default null,
  p_entity_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_prefs jsonb;
begin
  if p_recipient_id is null or p_recipient_id = p_actor_id then
    return;
  end if;

  -- Skip deactivated or non-org recipients
  if not exists (
    select 1 from public.organization_members om
     where om.org_id = p_org_id
       and om.user_id = p_recipient_id
       and om.status = 'active'
  ) then
    return;
  end if;

  select coalesce(p.notification_prefs, '{}'::jsonb)
    into v_prefs
    from public.profiles p
   where p.id = p_recipient_id;

  if coalesce((v_prefs ->> 'enabled')::boolean, true) = false then
    return;
  end if;

  if coalesce(v_prefs -> 'muted_types', '[]'::jsonb) ? p_notification_type then
    return;
  end if;

  insert into public.notifications (
    org_id, recipient_id, actor_id, notification_type, title, body, href, entity_type, entity_id
  )
  values (
    p_org_id, p_recipient_id, p_actor_id, p_notification_type,
    left(p_title, 200),
    case when p_body is not null then left(p_body, 400) else null end,
    p_href,
    p_entity_type,
    p_entity_id
  );
end;
$$;

-- 3. Automatic Triggers
create or replace function public.notify_task_events()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := coalesce(auth.uid(), new.created_by);
  v_actor_name text := 'A teammate';
  v_proj_code text := '';
  v_pm_id uuid;
begin
  select coalesce(nullif(btrim(full_name), ''), email, 'A teammate')
    into v_actor_name from public.profiles where id = v_actor;

  select code, project_manager_id
    into v_proj_code, v_pm_id
    from public.projects where id = new.project_id;

  -- Task assigned / reassigned
  if new.owner_id is not null and (tg_op = 'INSERT' or new.owner_id is distinct from old.owner_id) then
    perform public.emit_notification(
      new.org_id,
      new.owner_id,
      v_actor,
      'task.assigned',
      format('%s assigned %s-%s to you', v_actor_name, v_proj_code, new.task_number),
      new.title,
      format('/projects/%s?tab=tasks&task=%s', new.project_id, new.id),
      'task',
      new.id
    );
  end if;

  -- Task moved to in_review or blocked -> notify project manager
  if tg_op = 'UPDATE'
     and new.status is distinct from old.status
     and new.status in ('in_review', 'blocked')
     and v_pm_id is not null then
    perform public.emit_notification(
      new.org_id,
      v_pm_id,
      v_actor,
      case when new.status = 'in_review' then 'task.in_review' else 'task.blocked' end,
      format(
        '%s moved %s-%s to %s',
        v_actor_name,
        v_proj_code,
        new.task_number,
        case when new.status = 'in_review' then 'In Review' else 'Blocked' end
      ),
      coalesce(nullif(btrim(new.blocked_reason), ''), new.title),
      format('/projects/%s?tab=tasks&task=%s', new.project_id, new.id),
      'task',
      new.id
    );
  end if;

  return new;
end;
$$;

create trigger trg_tasks_notify
  after insert or update on public.tasks
  for each row execute function public.notify_task_events();

create or replace function public.notify_team_session_presenter()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := coalesce(auth.uid(), new.host_id);
  v_actor_name text := 'A teammate';
begin
  if new.presenter_id is not null
     and (tg_op = 'INSERT' or new.presenter_id is distinct from old.presenter_id) then
    select coalesce(nullif(btrim(full_name), ''), email, 'A teammate')
      into v_actor_name from public.profiles where id = v_actor;

    perform public.emit_notification(
      new.org_id,
      new.presenter_id,
      v_actor,
      'session.presenter_assigned',
      format('%s assigned you to present "%s"', v_actor_name, new.title),
      new.topic_summary,
      format('/sessions/%s', new.id),
      'team_session',
      new.id
    );
  end if;
  return new;
end;
$$;

create trigger trg_team_sessions_notify
  after insert or update on public.team_sessions
  for each row execute function public.notify_team_session_presenter();

create or replace function public.notify_performance_review_shared()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := coalesce(auth.uid(), new.reviewer_id);
  v_actor_name text := 'Leadership';
  v_founder record;
begin
  if new.status = 'shared' and (tg_op = 'INSERT' or old.status is distinct from 'shared') then
    select coalesce(nullif(btrim(full_name), ''), email, 'Leadership')
      into v_actor_name from public.profiles where id = v_actor;

    if new.review_period_type = 'self_reflection' then
      for v_founder in
        select om.user_id
          from public.organization_members om
         where om.org_id = new.org_id
           and om.role = 'founder_admin'
           and om.status = 'active'
      loop
        perform public.emit_notification(
          new.org_id,
          v_founder.user_id,
          v_actor,
          'review.shared',
          format('%s shared a self-reflection', v_actor_name),
          format('Period: %s to %s', new.period_start, new.period_end),
          format('/performance/%s', new.id),
          'performance_review',
          new.id
        );
      end loop;
    else
      perform public.emit_notification(
        new.org_id,
        new.member_id,
        v_actor,
        'review.shared',
        format('%s shared a private performance review with you', v_actor_name),
        format('Period: %s to %s', new.period_start, new.period_end),
        format('/performance/%s', new.id),
        'performance_review',
        new.id
      );
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_performance_reviews_notify
  after insert or update on public.performance_reviews
  for each row execute function public.notify_performance_review_shared();

create or replace function public.notify_comment_added()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_name text := 'A teammate';
  v_target_user uuid;
  v_target_user_2 uuid;
  v_title text;
  v_href text;
begin
  select coalesce(nullif(btrim(full_name), ''), email, 'A teammate')
    into v_actor_name from public.profiles where id = new.author_id;

  if new.entity_type = 'task' then
    select t.owner_id, t.title, format('/projects/%s?tab=tasks&task=%s', t.project_id, t.id)
      into v_target_user, v_title, v_href
      from public.tasks t where t.id = new.entity_id;
    if v_target_user is not null then
      perform public.emit_notification(
        new.org_id, v_target_user, new.author_id, 'comment.added',
        format('%s commented on "%s"', v_actor_name, coalesce(v_title, 'a task')),
        left(new.body, 180), v_href, 'task', new.entity_id
      );
    end if;
  elsif new.entity_type = 'knowledge_article' then
    select ka.author_id, ka.title, format('/knowledge/%s', ka.id)
      into v_target_user, v_title, v_href
      from public.knowledge_articles ka where ka.id = new.entity_id;
    if v_target_user is not null then
      perform public.emit_notification(
        new.org_id, v_target_user, new.author_id, 'comment.added',
        format('%s commented on "%s"', v_actor_name, coalesce(v_title, 'an article')),
        left(new.body, 180), v_href, 'knowledge_article', new.entity_id
      );
    end if;
  elsif new.entity_type = 'team_session' then
    select ts.host_id, ts.presenter_id, ts.title, format('/sessions/%s', ts.id)
      into v_target_user, v_target_user_2, v_title, v_href
      from public.team_sessions ts where ts.id = new.entity_id;
    if v_target_user is not null then
      perform public.emit_notification(
        new.org_id, v_target_user, new.author_id, 'comment.added',
        format('%s commented on "%s"', v_actor_name, coalesce(v_title, 'a session')),
        left(new.body, 180), v_href, 'team_session', new.entity_id
      );
    end if;
    if v_target_user_2 is not null and v_target_user_2 <> v_target_user then
      perform public.emit_notification(
        new.org_id, v_target_user_2, new.author_id, 'comment.added',
        format('%s commented on "%s"', v_actor_name, coalesce(v_title, 'a session')),
        left(new.body, 180), v_href, 'team_session', new.entity_id
      );
    end if;
  end if;

  return new;
end;
$$;

create trigger trg_comments_notify
  after insert on public.comments
  for each row execute function public.notify_comment_added();

-- 4. Global Search RPC — STRICTLY SECURITY INVOKER (caller's RLS always applies!)
create or replace function public.search_workspace(
  p_query text,
  p_limit integer default 25
)
returns table (
  entity_type text,
  entity_id uuid,
  title text,
  subtitle text,
  href text
)
language plpgsql
stable
security invoker
set search_path = public, pg_temp
as $$
declare
  v_raw text := btrim(coalesce(p_query, ''));
  v_like text;
  v_cap integer := least(greatest(coalesce(p_limit, 25), 1), 50);
begin
  if length(v_raw) < 2 then
    return;
  end if;

  v_like := '%' || replace(replace(replace(v_raw, '\', '\\'), '%', '\%'), '_', '\_') || '%';

  return query
  with results as (
    select
      'project'::text as entity_type,
      p.id as entity_id,
      p.name as title,
      p.code || ' · ' || replace(p.status::text, '_', ' ') as subtitle,
      '/projects/' || p.id::text as href,
      1 as rank_order
    from public.projects p
    where p.name ilike v_like escape '\'
       or p.code ilike v_like escape '\'
       or p.search_text ilike v_like escape '\'
       or p.search_vector @@ websearch_to_tsquery('english', v_raw)

    union all

    select
      'task'::text,
      t.id,
      t.title,
      coalesce(p.code || '-' || t.task_number::text, 'Task') || ' · ' || replace(t.status::text, '_', ' '),
      '/projects/' || t.project_id::text || '?tab=tasks&task=' || t.id::text,
      2
    from public.tasks t
    join public.projects p on p.id = t.project_id
    where t.title ilike v_like escape '\'
       or t.search_text ilike v_like escape '\'
       or (p.code || '-' || t.task_number::text) ilike v_like escape '\'

    union all

    select
      'knowledge_article'::text,
      ka.id,
      ka.title,
      replace(ka.category::text, '_', ' ') || ' · ' || ka.status::text,
      '/knowledge/' || ka.id::text,
      3
    from public.knowledge_articles ka
    where ka.title ilike v_like escape '\'
       or ka.search_text ilike v_like escape '\'
       or ka.search_vector @@ websearch_to_tsquery('english', v_raw)

    union all

    select
      'team_session'::text,
      ts.id,
      ts.title,
      replace(ts.session_kind::text, '_', ' ') || ' · ' || to_char(ts.scheduled_at at time zone 'UTC', 'YYYY-MM-DD'),
      '/sessions/' || ts.id::text,
      4
    from public.team_sessions ts
    where ts.title ilike v_like escape '\'
       or coalesce(ts.topic_summary, '') ilike v_like escape '\'
       or ts.search_vector @@ websearch_to_tsquery('english', v_raw)

    union all

    select
      'work_journal'::text,
      wj.id,
      left(wj.worked_on, 90),
      'Journal · ' || wj.entry_date::text,
      case when wj.visibility = 'team' then '/journal?scope=team' else '/journal' end,
      5
    from public.work_journals wj
    where wj.worked_on ilike v_like escape '\'
       or coalesce(wj.accomplished, '') ilike v_like escape '\'
       or coalesce(wj.learned, '') ilike v_like escape '\'

    union all

    select
      'personal_note'::text,
      pn.id,
      pn.title,
      'Private note · ' || pn.note_type::text,
      '/my/notes',
      6
    from public.personal_notes pn
    where pn.title ilike v_like escape '\'
       or pn.search_text ilike v_like escape '\'

    union all

    select
      'member'::text,
      pr.id,
      pr.full_name,
      coalesce(nullif(btrim(om.job_title), ''), replace(om.role::text, '_', ' ')),
      '/team/' || pr.id::text,
      7
    from public.profiles pr
    join public.organization_members om on om.user_id = pr.id
    where om.status = 'active'
      and (
        pr.full_name ilike v_like escape '\'
        or coalesce(pr.display_name, '') ilike v_like escape '\'
        or coalesce(om.job_title, '') ilike v_like escape '\'
      )
  )
  select r.entity_type, r.entity_id, r.title, r.subtitle, r.href
    from results r
   order by r.rank_order asc, r.title asc
   limit v_cap;
end;
$$;

-- 5. Guarded Realtime publication enrollment for notifications
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'notifications'
    ) then
      alter publication supabase_realtime add table public.notifications;
    end if;
  end if;
end $$;
