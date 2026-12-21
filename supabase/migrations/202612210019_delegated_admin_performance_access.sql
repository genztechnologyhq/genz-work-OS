-- GenZ Work OS — Delegated Admin Access with Owner-Only Team Performance Visibility
--
-- Design:
-- - Adds `can_view_team_performance boolean not null default false` to `public.organization_members`.
-- - Backfills existing active `founder_admin` member(s) (the system owner) to `true`.
-- - Any teammate promoted/invited to `founder_admin` (Admin) afterwards defaults to `false`:
--   they get full operational Admin rights (tasks, projects, sessions, skills, invites for non-admins,
--   org settings, audit log, member titles) EXCEPT:
--     1. Cannot view team performance graphs, review coverage, or other members' reviews.
--     2. Cannot edit roles, grant/revoke `can_view_team_performance`, or deactivate members.
--     3. Cannot edit/deactivate the owner (`can_view_team_performance = true`).

-- 1. Schema column + backfill existing active owner(s)
alter table public.organization_members
  add column if not exists can_view_team_performance boolean not null default false;

update public.organization_members
   set can_view_team_performance = true
 where role = 'founder_admin'
   and status = 'active';

-- 2. Trusted helper: true ONLY for active founder_admin with explicit team-performance access
create or replace function public.has_team_performance_access(p_org_id uuid)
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
       and om.role = 'founder_admin'
       and om.can_view_team_performance = true
  );
$$;

-- 3. Guard INSERT so authenticated clients can never mint team-performance access
create or replace function public.guard_organization_member_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is not null and new.can_view_team_performance = true then
    if not public.has_team_performance_access(new.org_id) then
      raise exception 'Only the primary Admin can grant team performance access'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_org_members_guard_insert on public.organization_members;
create trigger trg_org_members_guard_insert
  before insert on public.organization_members
  for each row execute function public.guard_organization_member_insert();

-- 4. Strengthen UPDATE guard: protect roles, ownership flag, and last owner invariant
create or replace function public.guard_organization_member_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_caller uuid := auth.uid();
  v_caller_is_owner boolean := false;
  remaining_owners integer;
begin
  if new.org_id is distinct from old.org_id or new.user_id is distinct from old.user_id then
    raise exception 'Membership org_id and user_id are immutable'
      using errcode = '42501';
  end if;

  if v_caller is not null then
    v_caller_is_owner := public.has_team_performance_access(old.org_id);

    -- Prevent delegated Admins from escalating privileges, editing roles, or touching the owner
    if not v_caller_is_owner then
      if new.can_view_team_performance is distinct from old.can_view_team_performance then
        raise exception 'Only the primary Admin can change team performance access'
          using errcode = '42501';
      end if;

      if new.role is distinct from old.role then
        raise exception 'Only the primary Admin can change member roles'
          using errcode = '42501';
      end if;

      if new.status is distinct from old.status then
        raise exception 'Only the primary Admin can deactivate or reactivate members'
          using errcode = '42501';
      end if;

      if old.can_view_team_performance = true then
        raise exception 'Delegated Admins cannot modify the primary Admin record'
          using errcode = '42501';
      end if;
    end if;
  end if;

  -- Maintain deactivated_at deterministically
  if new.status = 'deactivated' and old.status = 'active' then
    new.deactivated_at := now();
  elsif new.status = 'active' and old.status = 'deactivated' then
    new.deactivated_at := null;
  end if;

  -- Always keep at least one active founder_admin with team-performance access
  if old.role = 'founder_admin'
     and old.status = 'active'
     and old.can_view_team_performance = true
     and (
       new.role <> 'founder_admin'
       or new.status <> 'active'
       or new.can_view_team_performance = false
     ) then
    perform 1 from public.organizations where id = old.org_id for update;

    select count(*)
      into remaining_owners
      from public.organization_members
     where org_id = old.org_id
       and role = 'founder_admin'
       and status = 'active'
       and can_view_team_performance = true
       and id <> old.id;

    if remaining_owners < 1 then
      raise exception 'Cannot remove or demote the last active primary Admin'
        using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

-- 5. Restrict team performance reviews strictly to primary Admin (plus subject's own shared/self)
create or replace function public.can_view_performance_review(p_review_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from public.performance_reviews pr
     where pr.id = p_review_id
       and public.is_active_member(pr.org_id)
       and (
         public.has_team_performance_access(pr.org_id)
         or pr.reviewer_id = auth.uid()
         or (
           pr.member_id = auth.uid()
           and pr.status in ('shared', 'acknowledged')
         )
       )
  );
$$;

create or replace function public.can_edit_performance_review(p_review_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from public.performance_reviews pr
     where pr.id = p_review_id
       and public.is_active_member(pr.org_id)
       and pr.status in ('draft', 'shared')
       and (
         pr.reviewer_id = auth.uid()
         or public.has_team_performance_access(pr.org_id)
       )
  );
$$;

drop policy if exists "performance_reviews_select_authorized" on public.performance_reviews;
create policy "performance_reviews_select_authorized"
  on public.performance_reviews for select to authenticated
  using (
    public.is_active_member(org_id)
    and (
      public.has_team_performance_access(org_id)
      or reviewer_id = auth.uid()
      or (
        member_id = auth.uid()
        and status in ('shared', 'acknowledged')
      )
    )
  );

drop policy if exists "performance_reviews_insert_authorized" on public.performance_reviews;
create policy "performance_reviews_insert_authorized"
  on public.performance_reviews for insert to authenticated
  with check (
    public.is_active_member(org_id)
    and reviewer_id = auth.uid()
    and (
      (review_period_type = 'self_reflection' and member_id = auth.uid())
      or public.has_team_performance_access(org_id)
    )
  );

drop policy if exists "performance_reviews_update_authorized" on public.performance_reviews;
create policy "performance_reviews_update_authorized"
  on public.performance_reviews for update to authenticated
  using (
    public.is_active_member(org_id)
    and (
      public.has_team_performance_access(org_id)
      or reviewer_id = auth.uid()
      or (member_id = auth.uid() and status in ('shared', 'acknowledged'))
    )
  )
  with check (public.is_active_member(org_id));

drop policy if exists "performance_reviews_delete_founder_or_draft_author" on public.performance_reviews;
create policy "performance_reviews_delete_founder_or_draft_author"
  on public.performance_reviews for delete to authenticated
  using (
    public.has_team_performance_access(org_id)
    or (reviewer_id = auth.uid() and status = 'draft')
  );

-- 6. Align INSERT / UPDATE triggers on performance_reviews with owner-only team performance
create or replace function public.guard_performance_review_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_caller uuid := auth.uid();
begin
  if not exists (
    select 1 from public.organization_members om
     where om.org_id = new.org_id
       and om.user_id = new.member_id
  ) then
    raise exception 'Review subject must belong to the organization' using errcode = '23503';
  end if;

  if v_caller is not null then
    if new.reviewer_id <> v_caller then
      raise exception 'reviewer_id must match the authenticated caller' using errcode = '42501';
    end if;

    if new.review_period_type = 'self_reflection' then
      if new.member_id <> v_caller then
        raise exception 'Self-reflections can only be authored for yourself' using errcode = '42501';
      end if;
    elsif not public.has_team_performance_access(new.org_id) then
      raise exception 'Only the primary Admin can create team performance reviews'
        using errcode = '42501';
    end if;
  end if;

  if new.status = 'acknowledged' then
    new.status := 'draft';
  end if;

  if new.status = 'shared' then
    new.shared_at := coalesce(new.shared_at, now());
  else
    new.shared_at := null;
  end if;

  new.acknowledged_at := null;
  return new;
end;
$$;

create or replace function public.guard_performance_review_before_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_caller uuid := auth.uid();
  v_is_owner boolean := false;
  v_is_reviewer boolean := false;
  v_is_subject boolean := false;
begin
  if new.org_id is distinct from old.org_id
     or new.member_id is distinct from old.member_id
     or new.reviewer_id is distinct from old.reviewer_id
     or new.review_period_type is distinct from old.review_period_type then
    raise exception 'Review org_id, member_id, reviewer_id, and review_period_type are immutable'
      using errcode = '42501';
  end if;

  if v_caller is not null then
    v_is_owner := public.has_team_performance_access(old.org_id);
    v_is_reviewer := (old.reviewer_id = v_caller);
    v_is_subject := (old.member_id = v_caller);

    if v_is_subject and not v_is_reviewer and not v_is_owner then
      if old.status = 'draft' then
        raise exception 'Draft reviews cannot be accessed or acknowledged by the subject'
          using errcode = '42501';
      end if;

      if new.period_start is distinct from old.period_start
         or new.period_end is distinct from old.period_end
         or new.overall_summary is distinct from old.overall_summary
         or new.strengths is distinct from old.strengths
         or new.growth_areas is distinct from old.growth_areas
         or new.next_period_focus is distinct from old.next_period_focus
         or new.intern_milestone_status is distinct from old.intern_milestone_status
         or new.shared_at is distinct from old.shared_at then
        raise exception 'Members can only update member_response and acknowledge shared reviews'
          using errcode = '42501';
      end if;

      if new.status not in ('shared', 'acknowledged') then
        raise exception 'Members cannot revert a review to draft' using errcode = '42501';
      end if;

      if new.status = 'acknowledged' then
        new.acknowledged_at := coalesce(old.acknowledged_at, now());
      else
        new.acknowledged_at := old.acknowledged_at;
      end if;

      return new;
    end if;

    if not v_is_subject then
      if new.member_response is distinct from old.member_response
         or new.acknowledged_at is distinct from old.acknowledged_at then
        raise exception 'Reviewers cannot modify a member''s response or acknowledgement timestamp'
          using errcode = '42501';
      end if;
    end if;
  end if;

  if old.status in ('shared', 'acknowledged') and new.status = 'draft' then
    raise exception 'Shared or acknowledged reviews cannot be reverted to draft' using errcode = 'P0001';
  end if;

  if old.status = 'acknowledged' then
    new.status := 'acknowledged';
    new.acknowledged_at := old.acknowledged_at;
  end if;

  if old.shared_at is not null then
    new.shared_at := old.shared_at;
  elsif new.status = 'shared' then
    new.shared_at := now();
  end if;

  if new.status = 'acknowledged' and old.acknowledged_at is null and v_is_subject then
    new.acknowledged_at := now();
  end if;

  return new;
end;
$$;
