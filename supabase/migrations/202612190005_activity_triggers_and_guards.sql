-- GenZ Work OS — Phase 2: Integrity Triggers, Optimistic Concurrency & Activity Event Engine
-- All SECURITY DEFINER functions pin search_path = public, pg_temp.

-- 1. Helper: centralized tamper-resistant activity event writer with deduplication
create or replace function public.record_activity_event(
  p_org_id uuid,
  p_event_type public.activity_event_type,
  p_project_id uuid,
  p_entity_type public.entity_type,
  p_entity_id uuid,
  p_visibility public.activity_visibility,
  p_summary text,
  p_metadata jsonb default '{}'::jsonb,
  p_dedupe_interval interval default null,
  p_dedupe_to_status text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_id uuid := auth.uid();
  v_actor_name text := 'System';
  v_exists boolean := false;
begin
  if v_actor_id is not null then
    select coalesce(nullif(btrim(full_name), ''), email, 'Team Member')
      into v_actor_name
      from public.profiles
     where id = v_actor_id;
    v_actor_name := coalesce(v_actor_name, 'Team Member');
  end if;

  if p_dedupe_interval is not null then
    select exists (
      select 1
        from public.activity_events ae
       where ae.actor_id is not distinct from v_actor_id
         and ae.entity_id = p_entity_id
         and ae.event_type = p_event_type
         and ae.created_at > now() - p_dedupe_interval
         and (
           p_dedupe_to_status is null
           or ae.metadata->>'to_status' = p_dedupe_to_status
         )
    )
      into v_exists;

    if v_exists then
      return;
    end if;
  end if;

  insert into public.activity_events (
    org_id,
    actor_id,
    actor_name_snapshot,
    event_type,
    project_id,
    entity_type,
    entity_id,
    visibility,
    summary,
    metadata
  )
  values (
    p_org_id,
    v_actor_id,
    v_actor_name,
    p_event_type,
    p_project_id,
    p_entity_type,
    p_entity_id,
    p_visibility,
    p_summary,
    coalesce(p_metadata, '{}'::jsonb)
  );
end;
$$;

revoke all on function public.record_activity_event(
  uuid, public.activity_event_type, uuid, public.entity_type, uuid,
  public.activity_visibility, text, jsonb, interval, text
) from public, anon, authenticated;

-- 2. Formatting helpers for crisp human-readable activity narratives
create or replace function public.format_status_label(p_status text)
returns text
language sql
immutable
as $$
  select case p_status
    when 'backlog' then 'Backlog'
    when 'todo' then 'To Do'
    when 'in_progress' then 'In Progress'
    when 'in_review' then 'In Review'
    when 'blocked' then 'Blocked'
    when 'completed' then 'Completed'
    when 'planning' then 'Planning'
    when 'active' then 'Active'
    when 'on_hold' then 'On Hold'
    when 'archived' then 'Archived'
    else initcap(replace(p_status, '_', ' '))
  end;
$$;

-- 3. updated_at triggers
create trigger trg_projects_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

create trigger trg_milestones_updated_at
  before update on public.project_milestones
  for each row execute function public.set_updated_at();

create trigger trg_tasks_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

create trigger trg_comments_updated_at
  before update on public.comments
  for each row execute function public.set_updated_at();

-- 4. Project guards, timestamps, optimistic concurrency version, and PM auto-membership
create or replace function public.guard_project_before_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_is_mgmt boolean;
begin
  if new.org_id is distinct from old.org_id then
    raise exception 'Project org_id is immutable' using errcode = '42501';
  end if;

  if current_user = 'authenticated' then
    select exists (
      select 1
        from public.organization_members om
       where om.org_id = old.org_id
         and om.user_id = auth.uid()
         and om.status = 'active'
         and om.role in ('founder_admin', 'product_manager')
    )
      into v_is_mgmt;

    if not v_is_mgmt and (
      new.visibility is distinct from old.visibility
      or new.project_manager_id is distinct from old.project_manager_id
    ) then
      raise exception 'Only Founder / Admin or Product Manager can change visibility or project manager'
        using errcode = '42501';
    end if;
  end if;

  -- Maintain lifecycle timestamps
  if new.status = 'completed' and old.status <> 'completed' then
    new.completed_at := coalesce(new.completed_at, now());
  elsif new.status <> 'completed' and old.status = 'completed' then
    new.completed_at := null;
  end if;

  if new.status = 'archived' and old.status <> 'archived' then
    new.archived_at := coalesce(new.archived_at, now());
  elsif new.status <> 'archived' and old.status = 'archived' then
    new.archived_at := null;
  end if;

  -- Increment version only for user-facing project edits (not task-number bumps)
  if (
    new.name is distinct from old.name
    or new.description is distinct from old.description
    or new.project_type is distinct from old.project_type
    or new.status is distinct from old.status
    or new.priority is distinct from old.priority
    or new.visibility is distinct from old.visibility
    or new.project_manager_id is distinct from old.project_manager_id
    or new.start_date is distinct from old.start_date
    or new.target_completion_date is distinct from old.target_completion_date
  ) then
    new.version := old.version + 1;
  end if;

  return new;
end;
$$;

create trigger trg_projects_before_update
  before update on public.projects
  for each row execute function public.guard_project_before_update();

create or replace function public.handle_project_after_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_vis public.activity_visibility :=
    case when new.visibility = 'org' then 'org'::public.activity_visibility else 'project_members'::public.activity_visibility end;
  v_actor_name text := 'System';
begin
  -- Ensure project manager is always a project lead
  insert into public.project_members (project_id, user_id, org_id, project_role, added_by)
  values (new.id, new.project_manager_id, new.org_id, 'lead', coalesce(auth.uid(), new.created_by))
  on conflict (project_id, user_id) do update set project_role = 'lead';

  if auth.uid() is not null then
    select coalesce(nullif(btrim(full_name), ''), email, 'Team Member')
      into v_actor_name from public.profiles where id = auth.uid();
  end if;

  perform public.record_activity_event(
    new.org_id,
    'project.created',
    new.id,
    'project',
    new.id,
    v_vis,
    format('%s created project %s (%s).', coalesce(v_actor_name, 'Team Member'), new.name, new.code),
    jsonb_build_object('project_name', new.name, 'project_code', new.code, 'project_type', new.project_type)
  );

  return new;
end;
$$;

create trigger trg_projects_after_insert
  after insert on public.projects
  for each row execute function public.handle_project_after_insert();

create or replace function public.handle_project_after_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_vis public.activity_visibility :=
    case when new.visibility = 'org' then 'org'::public.activity_visibility else 'project_members'::public.activity_visibility end;
  v_actor_name text := 'System';
begin
  if auth.uid() is not null then
    select coalesce(nullif(btrim(full_name), ''), email, 'Team Member')
      into v_actor_name from public.profiles where id = auth.uid();
  end if;
  v_actor_name := coalesce(v_actor_name, 'Team Member');

  -- Sync visibility of past activity events if project visibility changed
  if new.visibility is distinct from old.visibility then
    update public.activity_events
       set visibility = v_vis
     where project_id = new.id;
  end if;

  if new.status is distinct from old.status then
    perform public.record_activity_event(
      new.org_id,
      'project.status_changed',
      new.id,
      'project',
      new.id,
      v_vis,
      format(
        '%s changed %s status from %s to %s.',
        v_actor_name,
        new.name,
        public.format_status_label(old.status::text),
        public.format_status_label(new.status::text)
      ),
      jsonb_build_object(
        'project_name', new.name,
        'project_code', new.code,
        'from_status', old.status,
        'to_status', new.status
      ),
      interval '5 seconds',
      new.status::text
    );
  elsif (
    new.name is distinct from old.name
    or new.description is distinct from old.description
    or new.project_type is distinct from old.project_type
    or new.priority is distinct from old.priority
    or new.visibility is distinct from old.visibility
    or new.project_manager_id is distinct from old.project_manager_id
    or new.start_date is distinct from old.start_date
    or new.target_completion_date is distinct from old.target_completion_date
  ) then
    perform public.record_activity_event(
      new.org_id,
      'project.updated',
      new.id,
      'project',
      new.id,
      v_vis,
      format('%s updated project %s.', v_actor_name, new.name),
      jsonb_build_object('project_name', new.name, 'project_code', new.code),
      interval '15 minutes'
    );
  end if;

  return new;
end;
$$;

create trigger trg_projects_after_update
  after update on public.projects
  for each row execute function public.handle_project_after_update();

-- 5. Project members guard & activity event
create or replace function public.handle_project_member_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_project_org uuid;
begin
  select org_id into v_project_org from public.projects where id = new.project_id;
  if v_project_org is null then
    raise exception 'Project not found' using errcode = '23503';
  end if;
  new.org_id := v_project_org;
  return new;
end;
$$;

create trigger trg_project_members_before_insert
  before insert on public.project_members
  for each row execute function public.handle_project_member_before_insert();

create or replace function public.handle_project_member_after_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_proj record;
  v_vis public.activity_visibility;
  v_actor_name text := 'System';
  v_member_name text := 'Team Member';
begin
  select id, name, code, visibility, project_manager_id, created_at
    into v_proj
    from public.projects
   where id = new.project_id;

  -- Skip the auto-inserted project manager row emitted during project creation itself
  if new.user_id = v_proj.project_manager_id and v_proj.created_at > now() - interval '2 seconds' then
    return new;
  end if;

  v_vis := case when v_proj.visibility = 'org' then 'org'::public.activity_visibility else 'project_members'::public.activity_visibility end;

  if auth.uid() is not null then
    select coalesce(nullif(btrim(full_name), ''), email, 'Team Member')
      into v_actor_name from public.profiles where id = auth.uid();
  end if;
  select coalesce(nullif(btrim(full_name), ''), email, 'Team Member')
    into v_member_name from public.profiles where id = new.user_id;

  perform public.record_activity_event(
    new.org_id,
    'project.member_added',
    new.project_id,
    'project',
    new.project_id,
    v_vis,
    format('%s added %s to %s.', coalesce(v_actor_name, 'Team Member'), coalesce(v_member_name, 'Team Member'), v_proj.name),
    jsonb_build_object(
      'project_name', v_proj.name,
      'project_code', v_proj.code,
      'member_user_id', new.user_id,
      'member_name', coalesce(v_member_name, 'Team Member'),
      'project_role', new.project_role
    )
  );

  return new;
end;
$$;

create trigger trg_project_members_after_insert
  after insert on public.project_members
  for each row execute function public.handle_project_member_after_insert();

-- 6. Milestones triggers
create or replace function public.handle_milestone_before_write()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_project_org uuid;
begin
  select org_id into v_project_org from public.projects where id = new.project_id;
  if v_project_org is null then
    raise exception 'Project not found' using errcode = '23503';
  end if;
  new.org_id := v_project_org;

  if new.status = 'completed' and (tg_op = 'INSERT' or old.status <> 'completed') then
    new.completed_at := coalesce(new.completed_at, now());
  elsif new.status <> 'completed' then
    new.completed_at := null;
  end if;
  return new;
end;
$$;

create trigger trg_milestones_before_write
  before insert or update on public.project_milestones
  for each row execute function public.handle_milestone_before_write();

create or replace function public.handle_milestone_after_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_proj record;
  v_vis public.activity_visibility;
  v_actor_name text := 'System';
begin
  if new.status = 'completed' and old.status <> 'completed' then
    select name, code, visibility into v_proj from public.projects where id = new.project_id;
    v_vis := case when v_proj.visibility = 'org' then 'org'::public.activity_visibility else 'project_members'::public.activity_visibility end;
    if auth.uid() is not null then
      select coalesce(nullif(btrim(full_name), ''), email, 'Team Member')
        into v_actor_name from public.profiles where id = auth.uid();
    end if;

    perform public.record_activity_event(
      new.org_id,
      'milestone.completed',
      new.project_id,
      'milestone',
      new.id,
      v_vis,
      format('%s completed milestone "%s" in %s.', coalesce(v_actor_name, 'Team Member'), new.title, v_proj.name),
      jsonb_build_object('project_name', v_proj.name, 'project_code', v_proj.code, 'title', new.title),
      interval '15 minutes'
    );
  end if;
  return new;
end;
$$;

create trigger trg_milestones_after_update
  after update on public.project_milestones
  for each row execute function public.handle_milestone_after_update();

-- 7. Tasks numbering, depth, concurrency, timestamps & activity triggers
create or replace function public.handle_task_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_proj record;
  v_parent record;
begin
  -- Atomically lock project and allocate next task_number
  update public.projects
     set next_task_number = next_task_number + 1
   where id = new.project_id
   returning org_id, next_task_number - 1 as allocated
        into v_proj;

  if not found then
    raise exception 'Project not found' using errcode = '23503';
  end if;

  new.org_id := v_proj.org_id;
  new.task_number := v_proj.allocated;

  if new.parent_task_id is not null then
    select project_id, parent_task_id into v_parent from public.tasks where id = new.parent_task_id;
    if not found or v_parent.project_id <> new.project_id then
      raise exception 'Subtask must reference a parent task in the same project' using errcode = '23503';
    end if;
    if v_parent.parent_task_id is not null then
      raise exception 'Subtasks cannot be nested more than one level deep' using errcode = 'P0001';
    end if;
  end if;

  if new.status = 'in_progress' then
    new.started_at := coalesce(new.started_at, now());
  elsif new.status = 'completed' then
    new.started_at := coalesce(new.started_at, now());
    new.completed_at := coalesce(new.completed_at, now());
  end if;

  return new;
end;
$$;

create trigger trg_tasks_before_insert
  before insert on public.tasks
  for each row execute function public.handle_task_before_insert();

create or replace function public.handle_task_before_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_parent record;
begin
  if new.org_id is distinct from old.org_id or new.project_id is distinct from old.project_id then
    raise exception 'Task org_id and project_id are immutable' using errcode = '42501';
  end if;

  if new.parent_task_id is not null and new.parent_task_id is distinct from old.parent_task_id then
    if new.parent_task_id = new.id then
      raise exception 'Task cannot be its own parent' using errcode = 'P0001';
    end if;
    select project_id, parent_task_id into v_parent from public.tasks where id = new.parent_task_id;
    if not found or v_parent.project_id <> new.project_id then
      raise exception 'Subtask must reference a parent task in the same project' using errcode = '23503';
    end if;
    if v_parent.parent_task_id is not null then
      raise exception 'Subtasks cannot be nested more than one level deep' using errcode = 'P0001';
    end if;
  end if;

  if new.status = 'in_progress' and old.started_at is null then
    new.started_at := now();
  end if;

  if new.status = 'completed' and old.status <> 'completed' then
    new.completed_at := now();
  elsif new.status <> 'completed' and old.status = 'completed' then
    new.completed_at := null;
  end if;

  new.version := old.version + 1;
  return new;
end;
$$;

create trigger trg_tasks_before_update
  before update on public.tasks
  for each row execute function public.handle_task_before_update();

create or replace function public.handle_task_after_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_proj record;
  v_vis public.activity_visibility;
  v_actor_name text := 'System';
  v_owner_name text;
begin
  select name, code, visibility into v_proj from public.projects where id = new.project_id;
  v_vis := case when v_proj.visibility = 'org' then 'org'::public.activity_visibility else 'project_members'::public.activity_visibility end;

  if auth.uid() is not null then
    select coalesce(nullif(btrim(full_name), ''), email, 'Team Member')
      into v_actor_name from public.profiles where id = auth.uid();
  end if;
  v_actor_name := coalesce(v_actor_name, 'Team Member');

  if new.owner_id is not null then
    select coalesce(nullif(btrim(full_name), ''), email, 'Team Member')
      into v_owner_name from public.profiles where id = new.owner_id;
  end if;

  perform public.record_activity_event(
    new.org_id,
    'task.created',
    new.project_id,
    'task',
    new.id,
    v_vis,
    format('%s created a new task "%s" in %s.', v_actor_name, new.title, v_proj.name),
    jsonb_build_object(
      'task_key', format('%s-%s', v_proj.code, new.task_number),
      'title', new.title,
      'project_name', v_proj.name,
      'project_code', v_proj.code,
      'to_status', new.status,
      'owner_name', v_owner_name
    )
  );

  return new;
end;
$$;

create trigger trg_tasks_after_insert
  after insert on public.tasks
  for each row execute function public.handle_task_after_insert();

create or replace function public.handle_task_after_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_proj record;
  v_vis public.activity_visibility;
  v_actor_name text := 'System';
  v_owner_name text;
  v_task_key text;
begin
  -- Fast exit when nothing narrative-worthy changed (e.g., Kanban position reorder, description typo, labels)
  if new.status is not distinct from old.status
     and new.owner_id is not distinct from old.owner_id
     and new.due_date is not distinct from old.due_date then
    return new;
  end if;

  select name, code, visibility into v_proj from public.projects where id = new.project_id;
  v_vis := case when v_proj.visibility = 'org' then 'org'::public.activity_visibility else 'project_members'::public.activity_visibility end;
  v_task_key := format('%s-%s', v_proj.code, new.task_number);

  if auth.uid() is not null then
    select coalesce(nullif(btrim(full_name), ''), email, 'Team Member')
      into v_actor_name from public.profiles where id = auth.uid();
  end if;
  v_actor_name := coalesce(v_actor_name, 'Team Member');

  -- Owner assignment change
  if new.owner_id is distinct from old.owner_id and new.owner_id is not null then
    select coalesce(nullif(btrim(full_name), ''), email, 'Team Member')
      into v_owner_name from public.profiles where id = new.owner_id;

    perform public.record_activity_event(
      new.org_id,
      'task.assigned',
      new.project_id,
      'task',
      new.id,
      v_vis,
      format('%s assigned %s to %s in %s.', v_actor_name, new.title, coalesce(v_owner_name, 'a teammate'), v_proj.name),
      jsonb_build_object(
        'task_key', v_task_key,
        'title', new.title,
        'project_name', v_proj.name,
        'project_code', v_proj.code,
        'owner_id', new.owner_id,
        'owner_name', v_owner_name
      ),
      interval '2 minutes'
    );
  end if;

  -- Status transition
  if new.status is distinct from old.status then
    if new.status = 'completed' then
      perform public.record_activity_event(
        new.org_id,
        'task.completed',
        new.project_id,
        'task',
        new.id,
        v_vis,
        format('%s completed %s in %s.', v_actor_name, new.title, v_proj.name),
        jsonb_build_object(
          'task_key', v_task_key,
          'title', new.title,
          'project_name', v_proj.name,
          'project_code', v_proj.code,
          'from_status', old.status,
          'to_status', new.status
        ),
        interval '15 minutes',
        new.status::text
      );
    elsif new.status = 'in_review' then
      perform public.record_activity_event(
        new.org_id,
        'task.submitted_for_review',
        new.project_id,
        'task',
        new.id,
        v_vis,
        format('%s moved %s to In Review in %s.', v_actor_name, new.title, v_proj.name),
        jsonb_build_object(
          'task_key', v_task_key,
          'title', new.title,
          'project_name', v_proj.name,
          'project_code', v_proj.code,
          'from_status', old.status,
          'to_status', new.status
        ),
        interval '15 minutes',
        new.status::text
      );
    else
      perform public.record_activity_event(
        new.org_id,
        'task.status_changed',
        new.project_id,
        'task',
        new.id,
        v_vis,
        format(
          '%s moved %s to %s in %s.',
          v_actor_name,
          new.title,
          public.format_status_label(new.status::text),
          v_proj.name
        ),
        jsonb_build_object(
          'task_key', v_task_key,
          'title', new.title,
          'project_name', v_proj.name,
          'project_code', v_proj.code,
          'from_status', old.status,
          'to_status', new.status
        ),
        interval '15 minutes',
        new.status::text
      );
    end if;
  end if;

  -- Deadline change
  if new.due_date is distinct from old.due_date then
    perform public.record_activity_event(
      new.org_id,
      'task.deadline_changed',
      new.project_id,
      'task',
      new.id,
      v_vis,
      case
        when new.due_date is null then format('%s cleared the deadline for %s in %s.', v_actor_name, new.title, v_proj.name)
        else format('%s changed the deadline of %s to %s.', v_actor_name, new.title, to_char(new.due_date, 'Mon DD, YYYY'))
      end,
      jsonb_build_object(
        'task_key', v_task_key,
        'title', new.title,
        'project_name', v_proj.name,
        'project_code', v_proj.code,
        'from_due_date', old.due_date,
        'to_due_date', new.due_date
      ),
      interval '15 minutes'
    );
  end if;

  return new;
end;
$$;

create trigger trg_tasks_after_update
  after update on public.tasks
  for each row execute function public.handle_task_after_update();

-- 8. Task collaborators & dependencies guards
create or replace function public.handle_task_collaborator_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_task_org uuid;
begin
  select org_id into v_task_org from public.tasks where id = new.task_id;
  if v_task_org is null then
    raise exception 'Task not found' using errcode = '23503';
  end if;
  new.org_id := v_task_org;
  return new;
end;
$$;

create trigger trg_task_collaborators_before_insert
  before insert on public.task_collaborators
  for each row execute function public.handle_task_collaborator_before_insert();

create or replace function public.prevent_task_dependency_cycle()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_blocker_org uuid;
  v_blocked_org uuid;
  v_has_cycle boolean;
begin
  select org_id into v_blocker_org from public.tasks where id = new.blocker_task_id;
  select org_id into v_blocked_org from public.tasks where id = new.blocked_task_id;

  if v_blocker_org is null or v_blocked_org is null then
    raise exception 'Referenced task not found' using errcode = '23503';
  end if;
  if v_blocker_org <> v_blocked_org then
    raise exception 'Task dependencies must belong to the same organization' using errcode = 'P0001';
  end if;

  new.org_id := v_blocker_org;

  -- Check whether blocker_task_id is already downstream of blocked_task_id
  with recursive downstream as (
    select td.blocked_task_id as node_id
      from public.task_dependencies td
     where td.blocker_task_id = new.blocked_task_id
    union
    select td.blocked_task_id
      from public.task_dependencies td
      join downstream d on d.node_id = td.blocker_task_id
  )
  select exists (select 1 from downstream where node_id = new.blocker_task_id)
    into v_has_cycle;

  if v_has_cycle then
    raise exception 'Adding this dependency would create a cycle' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

create trigger trg_task_dependencies_cycle
  before insert or update on public.task_dependencies
  for each row execute function public.prevent_task_dependency_cycle();

-- 9. Comments guard & task.commented activity event
create or replace function public.handle_comment_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_parent record;
begin
  if new.parent_comment_id is not null then
    select org_id, entity_type, entity_id, parent_comment_id
      into v_parent
      from public.comments
     where id = new.parent_comment_id;
    if not found or v_parent.entity_type <> new.entity_type or v_parent.entity_id <> new.entity_id then
      raise exception 'Reply must target a comment on the same entity' using errcode = 'P0001';
    end if;
    if v_parent.parent_comment_id is not null then
      raise exception 'Replies cannot be nested more than one level deep' using errcode = 'P0001';
    end if;
    new.org_id := v_parent.org_id;
  end if;
  return new;
end;
$$;

create trigger trg_comments_before_insert
  before insert on public.comments
  for each row execute function public.handle_comment_before_insert();

create or replace function public.handle_comment_after_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_task record;
  v_proj record;
  v_vis public.activity_visibility;
  v_actor_name text := 'Team Member';
begin
  -- Emit activity events strictly for top-level comments on tasks (avoid meta-spam on feed replies)
  if new.entity_type <> 'task' or new.parent_comment_id is not null then
    return new;
  end if;

  select id, project_id, task_number, title into v_task from public.tasks where id = new.entity_id;
  if not found then return new; end if;

  select name, code, visibility into v_proj from public.projects where id = v_task.project_id;
  v_vis := case when v_proj.visibility = 'org' then 'org'::public.activity_visibility else 'project_members'::public.activity_visibility end;

  if auth.uid() is not null then
    select coalesce(nullif(btrim(full_name), ''), email, 'Team Member')
      into v_actor_name from public.profiles where id = auth.uid();
  end if;

  perform public.record_activity_event(
    new.org_id,
    'task.commented',
    v_task.project_id,
    'task',
    v_task.id,
    v_vis,
    format('%s commented on %s in %s.', coalesce(v_actor_name, 'Team Member'), v_task.title, v_proj.name),
    jsonb_build_object(
      'task_key', format('%s-%s', v_proj.code, v_task.task_number),
      'title', v_task.title,
      'project_name', v_proj.name,
      'project_code', v_proj.code,
      'excerpt', left(btrim(new.body), 140)
    ),
    interval '10 minutes'
  );

  return new;
end;
$$;

create trigger trg_comments_after_insert
  after insert on public.comments
  for each row execute function public.handle_comment_after_insert();
