-- GenZ Work OS — Phase 3: Strict Privacy RLS Policies & Private `private-files` Storage Bucket

-- 1. Helper: check whether caller can read a work journal row
create or replace function public.can_view_work_journal(p_journal_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from public.work_journals wj
     where wj.id = p_journal_id
       and public.is_active_member(wj.org_id)
       and (
         wj.user_id = auth.uid()
         or (
           wj.status = 'submitted'
           and (
             (wj.visibility = 'team' and (wj.project_id is null or public.can_view_project(wj.project_id)))
             or public.has_org_role(wj.org_id, array['founder_admin', 'product_manager']::public.org_role[])
             or (
               wj.visibility = 'managers'
               and wj.project_id is not null
               and public.is_project_member(wj.project_id, array['lead']::public.project_role[])
             )
           )
         )
       )
  );
$$;

-- 2. Extend polymorphic entity authorization helpers cleanly for Phase 3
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
    when 'work_journal' then public.can_view_work_journal(p_entity_id)
    when 'personal_note' then exists (
      select 1 from public.personal_notes pn
       where pn.id = p_entity_id
         and pn.author_id = auth.uid()
         and public.is_active_member(pn.org_id)
    )
    when 'knowledge_article' then exists (
      select 1 from public.knowledge_articles ka
       where ka.id = p_entity_id
         and public.is_active_member(ka.org_id)
         and (
           ka.author_id = auth.uid()
           or (ka.status = 'published' and (ka.project_id is null or public.can_view_project(ka.project_id)))
           or (ka.status = 'archived' and public.has_org_role(ka.org_id, array['founder_admin', 'product_manager']::public.org_role[]))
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
    when 'work_journal' then exists (
      select 1 from public.work_journals wj
       where wj.id = p_entity_id
         and wj.user_id = auth.uid()
         and public.is_active_member(wj.org_id)
    )
    when 'personal_note' then exists (
      select 1 from public.personal_notes pn
       where pn.id = p_entity_id
         and pn.author_id = auth.uid()
         and public.is_active_member(pn.org_id)
    )
    when 'knowledge_article' then public.can_view_entity('knowledge_article', p_entity_id)
    else false
  end;
$$;

revoke all on function public.can_view_work_journal(uuid) from public, anon;
grant execute on function public.can_view_work_journal(uuid) to authenticated, service_role;

-- 3. Enable & FORCE RLS on all 3 Phase 3 tables + revoke anon
revoke all on public.work_journals from anon;
revoke all on public.personal_notes from anon;
revoke all on public.knowledge_articles from anon;

alter table public.work_journals enable row level security;
alter table public.work_journals force row level security;

alter table public.personal_notes enable row level security;
alter table public.personal_notes force row level security;

alter table public.knowledge_articles enable row level security;
alter table public.knowledge_articles force row level security;

-- 4. work_journals policies
create policy "work_journals_select_authorized"
  on public.work_journals for select to authenticated
  using (public.can_view_work_journal(id));

create policy "work_journals_insert_own"
  on public.work_journals for insert to authenticated
  with check (user_id = auth.uid() and public.is_active_member(org_id));

create policy "work_journals_update_own"
  on public.work_journals for update to authenticated
  using (user_id = auth.uid() and public.is_active_member(org_id))
  with check (user_id = auth.uid() and public.is_active_member(org_id));

create policy "work_journals_delete_own"
  on public.work_journals for delete to authenticated
  using (user_id = auth.uid() and public.is_active_member(org_id));

-- 5. personal_notes policies (STRICT OWNER-ONLY — even founder_admin is denied!)
create policy "personal_notes_select_own_only"
  on public.personal_notes for select to authenticated
  using (author_id = auth.uid() and public.is_active_member(org_id));

create policy "personal_notes_insert_own_only"
  on public.personal_notes for insert to authenticated
  with check (author_id = auth.uid() and public.is_active_member(org_id));

create policy "personal_notes_update_own_only"
  on public.personal_notes for update to authenticated
  using (author_id = auth.uid() and public.is_active_member(org_id))
  with check (author_id = auth.uid() and public.is_active_member(org_id));

create policy "personal_notes_delete_own_only"
  on public.personal_notes for delete to authenticated
  using (author_id = auth.uid() and public.is_active_member(org_id));

-- 6. knowledge_articles policies
create policy "knowledge_articles_select_authorized"
  on public.knowledge_articles for select to authenticated
  using (
    public.is_active_member(org_id)
    and (
      author_id = auth.uid()
      or (status = 'published' and (project_id is null or public.can_view_project(project_id)))
      or (status = 'archived' and public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[]))
    )
  );

create policy "knowledge_articles_insert_active"
  on public.knowledge_articles for insert to authenticated
  with check (
    author_id = auth.uid()
    and updated_by = auth.uid()
    and public.is_active_member(org_id)
    and (project_id is null or public.can_view_project(project_id))
  );

create policy "knowledge_articles_update_authorized"
  on public.knowledge_articles for update to authenticated
  using (
    public.is_active_member(org_id)
    and (
      author_id = auth.uid()
      or (
        status <> 'draft'
        and public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[])
      )
    )
  )
  with check (
    public.is_active_member(org_id)
    and updated_by = auth.uid()
    and (project_id is null or public.can_view_project(project_id))
  );

create policy "knowledge_articles_delete_author_draft_or_admin"
  on public.knowledge_articles for delete to authenticated
  using (
    public.is_active_member(org_id)
    and (
      (author_id = auth.uid() and status = 'draft')
      or (status <> 'draft' and public.has_org_role(org_id, array['founder_admin']::public.org_role[]))
    )
  );

-- Note: For personal_note attachments, ensure ONLY the owner can delete them (even founder_admin blocked!)
drop policy if exists "attachments_delete_owner_or_admin" on public.attachments;
create policy "attachments_delete_owner_or_admin"
  on public.attachments for delete to authenticated
  using (
    public.is_active_member(org_id)
    and (
      uploaded_by = auth.uid()
      or (
        entity_type <> 'personal_note'
        and public.has_org_role(org_id, array['founder_admin']::public.org_role[])
      )
    )
  );

-- 7. Allow uploading/reading knowledge_article files inside workspace-files
drop policy if exists "workspace_files_select_authorized" on storage.objects;
drop policy if exists "workspace_files_insert_contributor" on storage.objects;
drop policy if exists "workspace_files_delete_contributor" on storage.objects;

create policy "workspace_files_select_authorized"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'workspace-files'
    and array_length(storage.foldername(name), 1) >= 3
    and (storage.foldername(name))[2] in ('project', 'milestone', 'task', 'task_evidence', 'knowledge_article')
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
    and (storage.foldername(name))[2] in ('project', 'milestone', 'task', 'task_evidence', 'knowledge_article')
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
    and (storage.foldername(name))[2] in ('project', 'milestone', 'task', 'task_evidence', 'knowledge_article')
    and (storage.foldername(name))[3] ~* '^[0-9a-f-]{36}$'
    and public.can_contribute_to_entity(
      ((storage.foldername(name))[2])::public.entity_type,
      ((storage.foldername(name))[3])::uuid
    )
  );

-- 8. Create private Storage bucket for work journals & personal notes (`private-files`, 15 MB, NO HTML/SVG)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'private-files',
  'private-files',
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

create policy "private_files_select_authorized"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'private-files'
    and array_length(storage.foldername(name), 1) >= 3
    and (storage.foldername(name))[2] in ('work_journal', 'personal_note')
    and (storage.foldername(name))[3] ~* '^[0-9a-f-]{36}$'
    and public.can_view_entity(
      ((storage.foldername(name))[2])::public.entity_type,
      ((storage.foldername(name))[3])::uuid
    )
  );

create policy "private_files_insert_owner"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'private-files'
    and array_length(storage.foldername(name), 1) >= 3
    and (storage.foldername(name))[2] in ('work_journal', 'personal_note')
    and (storage.foldername(name))[3] ~* '^[0-9a-f-]{36}$'
    and public.can_contribute_to_entity(
      ((storage.foldername(name))[2])::public.entity_type,
      ((storage.foldername(name))[3])::uuid
    )
  );

create policy "private_files_delete_owner"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'private-files'
    and array_length(storage.foldername(name), 1) >= 3
    and (storage.foldername(name))[2] in ('work_journal', 'personal_note')
    and (storage.foldername(name))[3] ~* '^[0-9a-f-]{36}$'
    and public.can_contribute_to_entity(
      ((storage.foldername(name))[2])::public.entity_type,
      ((storage.foldername(name))[3])::uuid
    )
  );
