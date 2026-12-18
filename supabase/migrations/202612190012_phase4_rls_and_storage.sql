-- GenZ Work OS — Phase 4: RLS Policies & Extended `workspace-files` Storage Policies

-- 1. Extend polymorphic helpers for Phase 4 entities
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
       where pn.id = p_entity_id and pn.author_id = auth.uid() and public.is_active_member(pn.org_id)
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
    when 'learning_record' then exists (
      select 1 from public.learning_records lr
       where lr.id = p_entity_id
         and public.is_active_member(lr.org_id)
         and (lr.user_id = auth.uid() or (lr.is_shared = true and (lr.project_id is null or public.can_view_project(lr.project_id))))
    )
    when 'team_session' then exists (
      select 1 from public.team_sessions ts
       where ts.id = p_entity_id
         and public.is_active_member(ts.org_id)
         and (ts.project_id is null or public.can_view_project(ts.project_id))
    )
    when 'session_topic_suggestion' then exists (
      select 1 from public.session_topic_suggestions s
       where s.id = p_entity_id and public.is_active_member(s.org_id)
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
       where wj.id = p_entity_id and wj.user_id = auth.uid() and public.is_active_member(wj.org_id)
    )
    when 'personal_note' then exists (
      select 1 from public.personal_notes pn
       where pn.id = p_entity_id and pn.author_id = auth.uid() and public.is_active_member(pn.org_id)
    )
    when 'knowledge_article' then public.can_view_entity('knowledge_article', p_entity_id)
    when 'team_session' then public.can_view_entity('team_session', p_entity_id)
    when 'session_topic_suggestion' then public.can_view_entity('session_topic_suggestion', p_entity_id)
    else false
  end;
$$;

-- 2. Revoke anon & enable + FORCE RLS on all 7 Phase 4 tables
revoke all on public.member_goals from anon;
revoke all on public.learning_records from anon;
revoke all on public.weekly_reflections from anon;
revoke all on public.mentorship_records from anon;
revoke all on public.team_sessions from anon;
revoke all on public.session_attendees from anon;
revoke all on public.session_topic_suggestions from anon;

alter table public.member_goals enable row level security;
alter table public.member_goals force row level security;
alter table public.learning_records enable row level security;
alter table public.learning_records force row level security;
alter table public.weekly_reflections enable row level security;
alter table public.weekly_reflections force row level security;
alter table public.mentorship_records enable row level security;
alter table public.mentorship_records force row level security;
alter table public.team_sessions enable row level security;
alter table public.team_sessions force row level security;
alter table public.session_attendees enable row level security;
alter table public.session_attendees force row level security;
alter table public.session_topic_suggestions enable row level security;
alter table public.session_topic_suggestions force row level security;

-- 3. member_goals
create policy "member_goals_select_authorized"
  on public.member_goals for select to authenticated
  using (
    public.is_active_member(org_id)
    and (
      user_id = auth.uid()
      or (
        is_visible_to_managers = true
        and (
          public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[])
          or exists (
            select 1 from public.organization_members om
             where om.org_id = member_goals.org_id
               and om.user_id = member_goals.user_id
               and om.mentor_id = auth.uid()
          )
        )
      )
    )
  );

create policy "member_goals_insert_own_or_mgmt"
  on public.member_goals for insert to authenticated
  with check (
    created_by = auth.uid()
    and public.is_active_member(org_id)
    and (
      user_id = auth.uid()
      or public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[])
    )
  );

create policy "member_goals_update_own_or_mgmt"
  on public.member_goals for update to authenticated
  using (
    public.is_active_member(org_id)
    and (
      user_id = auth.uid()
      or (
        is_visible_to_managers = true
        and public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[])
      )
    )
  )
  with check (
    public.is_active_member(org_id)
    and (
      user_id = auth.uid()
      or public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[])
    )
  );

create policy "member_goals_delete_own_or_admin"
  on public.member_goals for delete to authenticated
  using (
    user_id = auth.uid()
    or public.has_org_role(org_id, array['founder_admin']::public.org_role[])
  );

-- 4. learning_records
create policy "learning_records_select_authorized"
  on public.learning_records for select to authenticated
  using (
    public.is_active_member(org_id)
    and (
      user_id = auth.uid()
      or (is_shared = true and (project_id is null or public.can_view_project(project_id)))
    )
  );

create policy "learning_records_insert_own"
  on public.learning_records for insert to authenticated
  with check (user_id = auth.uid() and public.is_active_member(org_id));

create policy "learning_records_update_own"
  on public.learning_records for update to authenticated
  using (user_id = auth.uid() and public.is_active_member(org_id))
  with check (user_id = auth.uid() and public.is_active_member(org_id));

create policy "learning_records_delete_own"
  on public.learning_records for delete to authenticated
  using (user_id = auth.uid() and public.is_active_member(org_id));

-- 5. weekly_reflections
create policy "weekly_reflections_select_authorized"
  on public.weekly_reflections for select to authenticated
  using (
    public.is_active_member(org_id)
    and (
      user_id = auth.uid()
      or visibility = 'team'
      or (
        visibility = 'managers'
        and public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[])
      )
    )
  );

create policy "weekly_reflections_insert_own"
  on public.weekly_reflections for insert to authenticated
  with check (user_id = auth.uid() and public.is_active_member(org_id));

create policy "weekly_reflections_update_own"
  on public.weekly_reflections for update to authenticated
  using (user_id = auth.uid() and public.is_active_member(org_id))
  with check (user_id = auth.uid() and public.is_active_member(org_id));

create policy "weekly_reflections_delete_own"
  on public.weekly_reflections for delete to authenticated
  using (user_id = auth.uid() and public.is_active_member(org_id));

-- 6. mentorship_records (STRICT: mentor, mentee, founder_admin only)
create policy "mentorship_records_select_participants_or_founder"
  on public.mentorship_records for select to authenticated
  using (
    public.is_active_member(org_id)
    and (
      mentor_id = auth.uid()
      or mentee_id = auth.uid()
      or public.has_org_role(org_id, array['founder_admin']::public.org_role[])
    )
  );

create policy "mentorship_records_insert_mentor_or_founder"
  on public.mentorship_records for insert to authenticated
  with check (
    public.is_active_member(org_id)
    and (
      mentor_id = auth.uid()
      or public.has_org_role(org_id, array['founder_admin']::public.org_role[])
    )
  );

create policy "mentorship_records_update_mentor_or_founder"
  on public.mentorship_records for update to authenticated
  using (
    public.is_active_member(org_id)
    and (
      mentor_id = auth.uid()
      or public.has_org_role(org_id, array['founder_admin']::public.org_role[])
    )
  )
  with check (
    public.is_active_member(org_id)
    and (
      mentor_id = auth.uid()
      or public.has_org_role(org_id, array['founder_admin']::public.org_role[])
    )
  );

create policy "mentorship_records_delete_founder"
  on public.mentorship_records for delete to authenticated
  using (public.has_org_role(org_id, array['founder_admin']::public.org_role[]));

-- 7. team_sessions
create policy "team_sessions_select_authorized"
  on public.team_sessions for select to authenticated
  using (
    public.is_active_member(org_id)
    and (project_id is null or public.can_view_project(project_id))
  );

create policy "team_sessions_insert_leads_mgmt"
  on public.team_sessions for insert to authenticated
  with check (
    public.has_org_role(org_id, array['founder_admin', 'product_manager', 'project_lead']::public.org_role[])
    and host_id = auth.uid()
  );

create policy "team_sessions_update_host_presenter_mgmt"
  on public.team_sessions for update to authenticated
  using (
    public.is_active_member(org_id)
    and (
      host_id = auth.uid()
      or presenter_id = auth.uid()
      or public.has_org_role(org_id, array['founder_admin', 'product_manager', 'project_lead']::public.org_role[])
    )
  )
  with check (
    public.is_active_member(org_id)
    and (
      host_id = auth.uid()
      or presenter_id = auth.uid()
      or public.has_org_role(org_id, array['founder_admin', 'product_manager', 'project_lead']::public.org_role[])
    )
  );

create policy "team_sessions_delete_mgmt"
  on public.team_sessions for delete to authenticated
  using (public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[]));

-- 8. session_attendees
create policy "session_attendees_select_active"
  on public.session_attendees for select to authenticated
  using (public.can_view_entity('team_session', session_id));

create policy "session_attendees_write_host_self_or_mgmt"
  on public.session_attendees for insert to authenticated
  with check (
    public.is_active_member(org_id)
    and (
      user_id = auth.uid()
      or exists (
        select 1 from public.team_sessions ts
         where ts.id = session_id
           and (ts.host_id = auth.uid() or ts.presenter_id = auth.uid())
      )
      or public.has_org_role(org_id, array['founder_admin', 'product_manager', 'project_lead']::public.org_role[])
    )
  );

create policy "session_attendees_update_host_self_or_mgmt"
  on public.session_attendees for update to authenticated
  using (
    public.is_active_member(org_id)
    and (
      user_id = auth.uid()
      or exists (
        select 1 from public.team_sessions ts
         where ts.id = session_id
           and (ts.host_id = auth.uid() or ts.presenter_id = auth.uid())
      )
      or public.has_org_role(org_id, array['founder_admin', 'product_manager', 'project_lead']::public.org_role[])
    )
  )
  with check (public.is_active_member(org_id));

create policy "session_attendees_delete_mgmt"
  on public.session_attendees for delete to authenticated
  using (public.has_org_role(org_id, array['founder_admin', 'product_manager', 'project_lead']::public.org_role[]));

-- 9. session_topic_suggestions (guest_contact protected via server query projection)
create policy "session_suggestions_select_active"
  on public.session_topic_suggestions for select to authenticated
  using (public.is_active_member(org_id));

create policy "session_suggestions_insert_active"
  on public.session_topic_suggestions for insert to authenticated
  with check (suggested_by = auth.uid() and public.is_active_member(org_id));

create policy "session_suggestions_update_owner_or_mgmt"
  on public.session_topic_suggestions for update to authenticated
  using (
    public.is_active_member(org_id)
    and (
      suggested_by = auth.uid()
      or public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[])
    )
  )
  with check (public.is_active_member(org_id));

create policy "session_suggestions_delete_owner_or_mgmt"
  on public.session_topic_suggestions for delete to authenticated
  using (
    suggested_by = auth.uid()
    or public.has_org_role(org_id, array['founder_admin']::public.org_role[])
  );

-- 10. Extend workspace-files Storage policies to include team_session materials
drop policy if exists "workspace_files_select_authorized" on storage.objects;
drop policy if exists "workspace_files_insert_contributor" on storage.objects;
drop policy if exists "workspace_files_delete_contributor" on storage.objects;

create policy "workspace_files_select_authorized"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'workspace-files'
    and array_length(storage.foldername(name), 1) >= 3
    and (storage.foldername(name))[2] in ('project', 'milestone', 'task', 'task_evidence', 'knowledge_article', 'team_session')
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
    and (storage.foldername(name))[2] in ('project', 'milestone', 'task', 'task_evidence', 'knowledge_article', 'team_session')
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
    and (storage.foldername(name))[2] in ('project', 'milestone', 'task', 'task_evidence', 'knowledge_article', 'team_session')
    and (storage.foldername(name))[3] ~* '^[0-9a-f-]{36}$'
    and public.can_contribute_to_entity(
      ((storage.foldername(name))[2])::public.entity_type,
      ((storage.foldername(name))[3])::uuid
    )
  );
