-- GenZ Work OS — Fix INSERT ... RETURNING RLS Self-Lookup on `projects` and `work_journals`
-- PostgreSQL evaluates a table's SELECT policy against the command snapshot during
-- `INSERT ... RETURNING` (used by Supabase `.insert(...).select(...).single()`).
-- A STABLE SECURITY DEFINER helper querying the same table cannot see the newly
-- inserted row yet, returning FALSE and raising 42501 ("You do not have permission").
-- Evaluating row columns directly fixes INSERT ... RETURNING while preserving exact RLS rules.

drop policy if exists "projects_select_authorized" on public.projects;
create policy "projects_select_authorized"
  on public.projects for select to authenticated
  using (
    public.is_active_member(org_id)
    and (
      visibility = 'org'
      or project_manager_id = auth.uid()
      or created_by = auth.uid()
      or public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[])
      or public.is_project_member(id)
    )
  );

drop policy if exists "work_journals_select_authorized" on public.work_journals;
create policy "work_journals_select_authorized"
  on public.work_journals for select to authenticated
  using (
    public.is_active_member(org_id)
    and (
      user_id = auth.uid()
      or (
        status = 'submitted'
        and (
          (visibility = 'team' and (project_id is null or public.can_view_project(project_id)))
          or public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[])
          or (
            visibility = 'managers'
            and project_id is not null
            and public.is_project_member(project_id, array['lead']::public.project_role[])
          )
        )
      )
    )
  );
