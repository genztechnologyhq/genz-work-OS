-- GenZ Work OS — Phase 2: RLS Helpers, Policies, Private Storage (`workspace-files`) & Realtime

-- 1. Security-definer authorization helpers (pinned search_path)
create or replace function public.is_project_member(
  p_project_id uuid,
  p_roles public.project_role[] default null
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from public.project_members pm
      join public.organization_members om
        on om.org_id = pm.org_id
       and om.user_id = pm.user_id
       and om.status = 'active'
     where pm.project_id = p_project_id
       and pm.user_id = auth.uid()
       and (p_roles is null or pm.project_role = any(p_roles))
  );
$$;

create or replace function public.can_view_project(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from public.projects p
     where p.id = p_project_id
       and public.is_active_member(p.org_id)
       and (
         p.visibility = 'org'
         or public.has_org_role(p.org_id, array['founder_admin', 'product_manager']::public.org_role[])
         or public.is_project_member(p.id)
       )
  );
$$;

create or replace function public.can_manage_project(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from public.projects p
     where p.id = p_project_id
       and (
         public.has_org_role(p.org_id, array['founder_admin', 'product_manager']::public.org_role[])
         or public.is_project_member(p.id, array['lead']::public.project_role[])
       )
  );
$$;

create or replace function public.can_contribute_to_project(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.can_view_project(p_project_id)
     and not exists (
       select 1
         from public.project_members pm
        where pm.project_id = p_project_id
          and pm.user_id = auth.uid()
          and pm.project_role = 'viewer'
     );
$$;

create or replace function public.can_view_entity(
  p_entity_type public.entity_type,
  p_entity_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case p_entity_type
    when 'project' then public.can_view_project(p_entity_id)
    when 'milestone' then exists (
      select 1 from public.project_milestones m
       where m.id = p_entity_id and public.can_view_project(m.project_id)
    )
    when 'task' then exists (
      select 1 from public.tasks t
       where t.id = p_entity_id and public.can_view_project(t.project_id)
    )
    when 'task_evidence' then exists (
      select 1 from public.task_evidence te
        join public.tasks t on t.id = te.task_id
       where te.id = p_entity_id and public.can_view_project(t.project_id)
    )
    when 'activity_event' then exists (
      select 1 from public.activity_events ae
       where ae.id = p_entity_id
         and public.is_active_member(ae.org_id)
         and (
           ae.visibility = 'org'
           or (ae.visibility = 'project_members' and ae.project_id is not null and public.can_view_project(ae.project_id))
           or (ae.visibility = 'management' and public.has_org_role(ae.org_id, array['founder_admin', 'product_manager']::public.org_role[]))
         )
    )
    else false
  end;
$$;

create or replace function public.can_contribute_to_entity(
  p_entity_type public.entity_type,
  p_entity_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case p_entity_type
    when 'project' then public.can_contribute_to_project(p_entity_id)
    when 'milestone' then exists (
      select 1 from public.project_milestones m
       where m.id = p_entity_id and public.can_contribute_to_project(m.project_id)
    )
    when 'task' then exists (
      select 1 from public.tasks t
       where t.id = p_entity_id and public.can_contribute_to_project(t.project_id)
    )
    when 'task_evidence' then exists (
      select 1 from public.task_evidence te
        join public.tasks t on t.id = te.task_id
       where te.id = p_entity_id and public.can_contribute_to_project(t.project_id)
    )
    when 'activity_event' then public.can_view_entity('activity_event', p_entity_id)
    else false
  end;
$$;

revoke all on function public.is_project_member(uuid, public.project_role[]) from public, anon;
revoke all on function public.can_view_project(uuid) from public, anon;
revoke all on function public.can_manage_project(uuid) from public, anon;
revoke all on function public.can_contribute_to_project(uuid) from public, anon;
revoke all on function public.can_view_entity(public.entity_type, uuid) from public, anon;
revoke all on function public.can_contribute_to_entity(public.entity_type, uuid) from public, anon;

grant execute on function public.is_project_member(uuid, public.project_role[]) to authenticated, service_role;
grant execute on function public.can_view_project(uuid) to authenticated, service_role;
grant execute on function public.can_manage_project(uuid) to authenticated, service_role;
grant execute on function public.can_contribute_to_project(uuid) to authenticated, service_role;
grant execute on function public.can_view_entity(public.entity_type, uuid) to authenticated, service_role;
grant execute on function public.can_contribute_to_entity(public.entity_type, uuid) to authenticated, service_role;

-- 2. Revoke anon & enable + FORCE RLS on all 11 Phase 2 tables
revoke all on public.projects from anon;
revoke all on public.project_members from anon;
revoke all on public.project_milestones from anon;
revoke all on public.tasks from anon;
revoke all on public.task_collaborators from anon;
revoke all on public.task_dependencies from anon;
revoke all on public.attachments from anon;
revoke all on public.task_evidence from anon;
revoke all on public.comments from anon;
revoke all on public.reactions from anon;
revoke all on public.activity_events from anon;

alter table public.projects enable row level security;
alter table public.projects force row level security;
alter table public.project_members enable row level security;
alter table public.project_members force row level security;
alter table public.project_milestones enable row level security;
alter table public.project_milestones force row level security;
alter table public.tasks enable row level security;
alter table public.tasks force row level security;
alter table public.task_collaborators enable row level security;
alter table public.task_collaborators force row level security;
alter table public.task_dependencies enable row level security;
alter table public.task_dependencies force row level security;
alter table public.attachments enable row level security;
alter table public.attachments force row level security;
alter table public.task_evidence enable row level security;
alter table public.task_evidence force row level security;
alter table public.comments enable row level security;
alter table public.comments force row level security;
alter table public.reactions enable row level security;
alter table public.reactions force row level security;
alter table public.activity_events enable row level security;
alter table public.activity_events force row level security;

-- 3. projects
create policy "projects_select_authorized"
  on public.projects for select to authenticated
  using (public.can_view_project(id));

create policy "projects_insert_mgmt"
  on public.projects for insert to authenticated
  with check (
    public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[])
    and created_by = auth.uid()
  );

create policy "projects_update_managers"
  on public.projects for update to authenticated
  using (public.can_manage_project(id))
  with check (public.can_manage_project(id));

create policy "projects_delete_founder_admin"
  on public.projects for delete to authenticated
  using (public.has_org_role(org_id, array['founder_admin']::public.org_role[]));

-- 4. project_members
create policy "project_members_select_authorized"
  on public.project_members for select to authenticated
  using (public.can_view_project(project_id));

create policy "project_members_insert_managers"
  on public.project_members for insert to authenticated
  with check (public.can_manage_project(project_id) and added_by = auth.uid());

create policy "project_members_update_managers"
  on public.project_members for update to authenticated
  using (public.can_manage_project(project_id))
  with check (public.can_manage_project(project_id));

create policy "project_members_delete_managers"
  on public.project_members for delete to authenticated
  using (public.can_manage_project(project_id));

-- 5. project_milestones
create policy "milestones_select_authorized"
  on public.project_milestones for select to authenticated
  using (public.can_view_project(project_id));

create policy "milestones_insert_managers"
  on public.project_milestones for insert to authenticated
  with check (public.can_manage_project(project_id));

create policy "milestones_update_managers"
  on public.project_milestones for update to authenticated
  using (public.can_manage_project(project_id))
  with check (public.can_manage_project(project_id));

create policy "milestones_delete_managers"
  on public.project_milestones for delete to authenticated
  using (public.can_manage_project(project_id));

-- 6. tasks
create policy "tasks_select_authorized"
  on public.tasks for select to authenticated
  using (public.can_view_project(project_id));

create policy "tasks_insert_contributor"
  on public.tasks for insert to authenticated
  with check (
    public.can_contribute_to_project(project_id)
    and created_by = auth.uid()
  );

create policy "tasks_update_contributor"
  on public.tasks for update to authenticated
  using (
    public.can_manage_project(project_id)
    or owner_id = auth.uid()
    or exists (
      select 1 from public.task_collaborators tc
       where tc.task_id = tasks.id and tc.user_id = auth.uid()
    )
    or (
      public.can_contribute_to_project(project_id)
      and exists (
        select 1 from public.organization_members om
         where om.org_id = tasks.org_id
           and om.user_id = auth.uid()
           and om.status = 'active'
           and om.role in ('founder_admin', 'product_manager', 'project_lead', 'developer', 'designer')
      )
    )
  )
  with check (public.can_contribute_to_project(project_id));

create policy "tasks_delete_managers"
  on public.tasks for delete to authenticated
  using (public.can_manage_project(project_id));

-- 7. task_collaborators
create policy "task_collaborators_select_authorized"
  on public.task_collaborators for select to authenticated
  using (public.can_view_entity('task', task_id));

create policy "task_collaborators_insert_contributor"
  on public.task_collaborators for insert to authenticated
  with check (public.can_contribute_to_entity('task', task_id) and added_by = auth.uid());

create policy "task_collaborators_delete_contributor"
  on public.task_collaborators for delete to authenticated
  using (public.can_contribute_to_entity('task', task_id));

-- 8. task_dependencies
create policy "task_dependencies_select_authorized"
  on public.task_dependencies for select to authenticated
  using (
    public.can_view_entity('task', blocker_task_id)
    and public.can_view_entity('task', blocked_task_id)
  );

create policy "task_dependencies_insert_contributor"
  on public.task_dependencies for insert to authenticated
  with check (
    created_by = auth.uid()
    and public.can_contribute_to_entity('task', blocked_task_id)
    and public.can_view_entity('task', blocker_task_id)
  );

create policy "task_dependencies_delete_contributor"
  on public.task_dependencies for delete to authenticated
  using (public.can_contribute_to_entity('task', blocked_task_id));

-- 9. attachments
create policy "attachments_select_authorized"
  on public.attachments for select to authenticated
  using (
    public.is_active_member(org_id)
    and public.can_view_entity(entity_type, entity_id)
  );

create policy "attachments_insert_contributor"
  on public.attachments for insert to authenticated
  with check (
    uploaded_by = auth.uid()
    and public.is_active_member(org_id)
    and public.can_contribute_to_entity(entity_type, entity_id)
  );

create policy "attachments_delete_owner_or_admin"
  on public.attachments for delete to authenticated
  using (
    public.is_active_member(org_id)
    and (
      uploaded_by = auth.uid()
      or public.has_org_role(org_id, array['founder_admin']::public.org_role[])
    )
  );

-- 10. task_evidence
create policy "task_evidence_select_authorized"
  on public.task_evidence for select to authenticated
  using (public.can_view_entity('task', task_id));

create policy "task_evidence_insert_contributor"
  on public.task_evidence for insert to authenticated
  with check (
    submitted_by = auth.uid()
    and public.can_contribute_to_entity('task', task_id)
  );

create policy "task_evidence_delete_owner_or_admin"
  on public.task_evidence for delete to authenticated
  using (
    submitted_by = auth.uid()
    or public.has_org_role(org_id, array['founder_admin']::public.org_role[])
  );

-- 11. comments
create policy "comments_select_authorized"
  on public.comments for select to authenticated
  using (
    public.is_active_member(org_id)
    and public.can_view_entity(entity_type, entity_id)
  );

create policy "comments_insert_authorized"
  on public.comments for insert to authenticated
  with check (
    author_id = auth.uid()
    and public.is_active_member(org_id)
    and public.can_contribute_to_entity(entity_type, entity_id)
  );

create policy "comments_update_author_or_admin"
  on public.comments for update to authenticated
  using (
    public.is_active_member(org_id)
    and (
      author_id = auth.uid()
      or public.has_org_role(org_id, array['founder_admin']::public.org_role[])
    )
  )
  with check (
    public.is_active_member(org_id)
    and (
      author_id = auth.uid()
      or public.has_org_role(org_id, array['founder_admin']::public.org_role[])
    )
  );

-- 12. reactions
create policy "reactions_select_authorized"
  on public.reactions for select to authenticated
  using (
    public.is_active_member(org_id)
    and public.can_view_entity(entity_type, entity_id)
  );

create policy "reactions_insert_authorized"
  on public.reactions for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.is_active_member(org_id)
    and public.can_view_entity(entity_type, entity_id)
  );

create policy "reactions_delete_own"
  on public.reactions for delete to authenticated
  using (user_id = auth.uid() and public.is_active_member(org_id));

-- 13. activity_events (READ-ONLY for clients; written strictly by SECURITY DEFINER triggers!)
create policy "activity_events_select_authorized"
  on public.activity_events for select to authenticated
  using (
    public.is_active_member(org_id)
    and (
      visibility = 'org'
      or (
        visibility = 'project_members'
        and project_id is not null
        and public.can_view_project(project_id)
      )
      or (
        visibility = 'management'
        and public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[])
      )
    )
  );

-- 14. Private Storage bucket for project/task attachments (`workspace-files`, max 15 MB, NO HTML/SVG!)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'workspace-files',
  'workspace-files',
  false,
  15728640,
  array[
    'image/png',
    'image/jpeg',
    'image/webp',
    'application/pdf',
    'text/plain',
    'text/markdown',
    'application/json',
    'application/zip',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage path convention: <org_id>/<entity_type>/<entity_id>/<uuid>-<safe_name>
create policy "workspace_files_select_authorized"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'workspace-files'
    and array_length(storage.foldername(name), 1) >= 3
    and (storage.foldername(name))[2] in ('project', 'milestone', 'task', 'task_evidence')
    and (storage.foldername(name))[3] ~* '^[0-9a-f-]{36}$'
    and public.can_view_entity(
      ((storage.foldername(name))[2])::public.entity_type,
      ((storage.foldername(name))[3])::uuid
    )
  );

create policy "workspace_files_insert_contributor"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'workspace-files'
    and array_length(storage.foldername(name), 1) >= 3
    and (storage.foldername(name))[2] in ('project', 'milestone', 'task', 'task_evidence')
    and (storage.foldername(name))[3] ~* '^[0-9a-f-]{36}$'
    and public.can_contribute_to_entity(
      ((storage.foldername(name))[2])::public.entity_type,
      ((storage.foldername(name))[3])::uuid
    )
  );

create policy "workspace_files_delete_contributor"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'workspace-files'
    and array_length(storage.foldername(name), 1) >= 3
    and (storage.foldername(name))[2] in ('project', 'milestone', 'task', 'task_evidence')
    and (storage.foldername(name))[3] ~* '^[0-9a-f-]{36}$'
    and public.can_contribute_to_entity(
      ((storage.foldername(name))[2])::public.entity_type,
      ((storage.foldername(name))[3])::uuid
    )
  );

-- 15. Enable Supabase Realtime on activity_events (guarded if publication exists)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1
        from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'activity_events'
    ) then
      alter publication supabase_realtime add table public.activity_events;
    end if;
  end if;
end;
$$;
