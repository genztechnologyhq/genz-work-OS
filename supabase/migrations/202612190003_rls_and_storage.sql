-- GenZ Work OS — Phase 1: RLS Helper Functions, Policies & Avatars Private Storage Bucket
-- Aligned with docs/USER_ROLES_AND_PERMISSIONS.md

-- Security-definer authorization helpers (pinned search_path prevents hijacking)
create or replace function public.is_active_member(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from public.organization_members om
     where om.org_id = p_org_id
       and om.user_id = auth.uid()
       and om.status = 'active'
  );
$$;

create or replace function public.has_org_role(p_org_id uuid, p_roles public.org_role[])
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from public.organization_members om
     where om.org_id = p_org_id
       and om.user_id = auth.uid()
       and om.status = 'active'
       and om.role = any(p_roles)
  );
$$;

create or replace function public.shares_active_org_with(p_target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from public.organization_members viewer
      join public.organization_members target
        on target.org_id = viewer.org_id
     where viewer.user_id = auth.uid()
       and viewer.status = 'active'
       and target.user_id = p_target_user_id
  );
$$;

create or replace function public.is_any_active_member()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from public.organization_members om
     where om.user_id = auth.uid()
       and om.status = 'active'
  );
$$;

create or replace function public.is_any_active_founder_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from public.organization_members om
     where om.user_id = auth.uid()
       and om.status = 'active'
       and om.role = 'founder_admin'
  );
$$;

-- Restrict helper execution to authenticated users and service_role only
revoke all on function public.is_active_member(uuid) from public, anon;
revoke all on function public.has_org_role(uuid, public.org_role[]) from public, anon;
revoke all on function public.shares_active_org_with(uuid) from public, anon;
revoke all on function public.is_any_active_member() from public, anon;
revoke all on function public.is_any_active_founder_admin() from public, anon;

grant execute on function public.is_active_member(uuid) to authenticated, service_role;
grant execute on function public.has_org_role(uuid, public.org_role[]) to authenticated, service_role;
grant execute on function public.shares_active_org_with(uuid) to authenticated, service_role;
grant execute on function public.is_any_active_member() to authenticated, service_role;
grant execute on function public.is_any_active_founder_admin() to authenticated, service_role;

-- Defense in depth: revoke anon access to all Phase 1 tables
revoke all on public.organizations from anon;
revoke all on public.profiles from anon;
revoke all on public.organization_members from anon;
revoke all on public.organization_invitations from anon;
revoke all on public.audit_logs from anon;
revoke all on public.performance_dimensions from anon;
revoke all on public.skills from anon;
revoke all on public.member_skills from anon;

-- Enable AND Force RLS on every Phase 1 table
alter table public.organizations enable row level security;
alter table public.organizations force row level security;

alter table public.profiles enable row level security;
alter table public.profiles force row level security;

alter table public.organization_members enable row level security;
alter table public.organization_members force row level security;

alter table public.organization_invitations enable row level security;
alter table public.organization_invitations force row level security;

alter table public.audit_logs enable row level security;
alter table public.audit_logs force row level security;

alter table public.performance_dimensions enable row level security;
alter table public.performance_dimensions force row level security;

alter table public.skills enable row level security;
alter table public.skills force row level security;

alter table public.member_skills enable row level security;
alter table public.member_skills force row level security;

-- 1. organizations policies
create policy "organizations_select_active_member"
  on public.organizations for select to authenticated
  using (public.is_active_member(id));

create policy "organizations_update_founder_admin"
  on public.organizations for update to authenticated
  using (public.has_org_role(id, array['founder_admin']::public.org_role[]))
  with check (public.has_org_role(id, array['founder_admin']::public.org_role[]));

-- 2. profiles policies
create policy "profiles_select_org_member"
  on public.profiles for select to authenticated
  using (public.shares_active_org_with(id));

create policy "profiles_update_own_active"
  on public.profiles for update to authenticated
  using (id = auth.uid() and public.is_any_active_member())
  with check (id = auth.uid() and public.is_any_active_member());

-- 3. organization_members policies (INSERT/DELETE via server service-role only)
create policy "org_members_select_active_org"
  on public.organization_members for select to authenticated
  using (public.is_active_member(org_id));

create policy "org_members_update_founder_admin"
  on public.organization_members for update to authenticated
  using (public.has_org_role(org_id, array['founder_admin']::public.org_role[]))
  with check (public.has_org_role(org_id, array['founder_admin']::public.org_role[]));

-- 4. organization_invitations policies (founder_admin only; acceptance via service-role)
create policy "org_invitations_select_founder_admin"
  on public.organization_invitations for select to authenticated
  using (public.has_org_role(org_id, array['founder_admin']::public.org_role[]));

create policy "org_invitations_insert_founder_admin"
  on public.organization_invitations for insert to authenticated
  with check (
    public.has_org_role(org_id, array['founder_admin']::public.org_role[])
    and invited_by = auth.uid()
  );

create policy "org_invitations_update_founder_admin"
  on public.organization_invitations for update to authenticated
  using (public.has_org_role(org_id, array['founder_admin']::public.org_role[]))
  with check (public.has_org_role(org_id, array['founder_admin']::public.org_role[]));

-- 5. audit_logs policies (append-only via triggers/service-role; read by founder_admin)
create policy "audit_logs_select_founder_admin"
  on public.audit_logs for select to authenticated
  using (public.has_org_role(org_id, array['founder_admin']::public.org_role[]));

-- 6. performance_dimensions policies
create policy "perf_dimensions_select_active_member"
  on public.performance_dimensions for select to authenticated
  using (public.is_any_active_member());

create policy "perf_dimensions_update_founder_admin"
  on public.performance_dimensions for update to authenticated
  using (public.is_any_active_founder_admin())
  with check (public.is_any_active_founder_admin());

-- 7. skills catalog policies
create policy "skills_select_active_member"
  on public.skills for select to authenticated
  using (public.is_active_member(org_id));

create policy "skills_insert_mgmt"
  on public.skills for insert to authenticated
  with check (public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[]));

create policy "skills_update_mgmt"
  on public.skills for update to authenticated
  using (public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[]))
  with check (public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[]));

create policy "skills_delete_founder_admin"
  on public.skills for delete to authenticated
  using (public.has_org_role(org_id, array['founder_admin']::public.org_role[]));

-- 8. member_skills policies
create policy "member_skills_select_active_org"
  on public.member_skills for select to authenticated
  using (public.is_active_member(org_id));

create policy "member_skills_insert_own"
  on public.member_skills for insert to authenticated
  with check (user_id = auth.uid() and public.is_active_member(org_id));

create policy "member_skills_update_own"
  on public.member_skills for update to authenticated
  using (user_id = auth.uid() and public.is_active_member(org_id))
  with check (user_id = auth.uid() and public.is_active_member(org_id));

create policy "member_skills_delete_own"
  on public.member_skills for delete to authenticated
  using (user_id = auth.uid() and public.is_active_member(org_id));

-- Private Storage bucket for user avatars (max 5 MB, PNG/JPEG/WebP only — no SVG!)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  false,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage RLS for avatars: readable by active org members; writable only by owner (<user_id>/*)
create policy "avatars_select_active_member"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and public.is_any_active_member()
  );

create policy "avatars_insert_own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and public.is_any_active_member()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "avatars_update_own"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'avatars'
    and public.is_any_active_member()
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and public.is_any_active_member()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "avatars_delete_own"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'avatars'
    and public.is_any_active_member()
    and (storage.foldername(name))[1] = auth.uid()::text
  );
