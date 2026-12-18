-- GenZ Work OS — Phase 1: Core Organization, Identity, Invitations, Audit & Reference Tables
-- Aligned with docs/DATABASE_SCHEMA.md

-- 1. Organizations (single-org MVP, org_id scoped for clean isolation)
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  tagline text not null default 'Work. Document. Learn. Grow.',
  timezone text not null default 'Africa/Addis_Ababa',
  week_start_day smallint not null default 1 check (week_start_day between 1 and 7),
  weekly_meeting_target smallint not null default 3 check (weekly_meeting_target >= 0 and weekly_meeting_target <= 14),
  friday_session_default_time time,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_organizations_updated_at
  before update on public.organizations
  for each row execute function public.set_updated_at();

-- 2. User profiles (identity linked 1:1 with auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  email text not null check (btrim(email) <> ''),
  full_name text not null check (btrim(full_name) <> ''),
  display_name text,
  avatar_path text,
  bio text,
  location text,
  timezone text,
  notification_prefs jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_profiles_email_lower on public.profiles (lower(email));

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Prevent client roles from spoofing/changing profiles.email directly
create or replace function public.guard_profile_email_change()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.email is distinct from old.email and current_user in ('authenticated', 'anon') then
    raise exception 'Email cannot be modified directly by client roles'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger trg_profiles_guard_email
  before update on public.profiles
  for each row execute function public.guard_profile_email_change();

-- 3. Organization memberships (RBAC role + reporting/mentorship links + soft deactivation)
create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete restrict,
  user_id uuid not null references public.profiles(id) on delete restrict,
  role public.org_role not null,
  status public.member_status not null default 'active',
  department text,
  job_title text,
  specialization text,
  reports_to uuid references public.profiles(id) on delete set null,
  mentor_id uuid references public.profiles(id) on delete set null,
  joined_at date not null default current_date,
  deactivated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_org_members_org_user unique (org_id, user_id),
  constraint chk_org_members_not_self_manager check (reports_to is null or reports_to <> user_id),
  constraint chk_org_members_not_self_mentor check (mentor_id is null or mentor_id <> user_id)
);

create index idx_org_members_org_status_role
  on public.organization_members (org_id, status, role);
create index idx_org_members_user_status
  on public.organization_members (user_id, status);

create trigger trg_organization_members_updated_at
  before update on public.organization_members
  for each row execute function public.set_updated_at();

-- Guard membership immutability, deactivated_at timestamps, and last founder_admin invariant
create or replace function public.guard_organization_member_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  remaining_founders integer;
begin
  if new.org_id is distinct from old.org_id or new.user_id is distinct from old.user_id then
    raise exception 'Membership org_id and user_id are immutable'
      using errcode = '42501';
  end if;

  -- Maintain deactivated_at deterministically
  if new.status = 'deactivated' and old.status = 'active' then
    new.deactivated_at := now();
  elsif new.status = 'active' and old.status = 'deactivated' then
    new.deactivated_at := null;
  end if;

  -- Protect against locking out the organization by removing/demoting the last active founder_admin
  if old.role = 'founder_admin'
     and old.status = 'active'
     and (new.role <> 'founder_admin' or new.status <> 'active') then
    -- Serialize concurrent checks within the same org
    perform 1 from public.organizations where id = old.org_id for update;

    select count(*)
      into remaining_founders
      from public.organization_members
     where org_id = old.org_id
       and role = 'founder_admin'
       and status = 'active'
       and id <> old.id;

    if remaining_founders < 1 then
      raise exception 'Cannot deactivate or demote the last active founder_admin'
        using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

create trigger trg_org_members_guard
  before update on public.organization_members
  for each row execute function public.guard_organization_member_update();

-- 4. Organization invitations (hashed single-use tokens, 7-day default expiry)
create table public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  email text not null check (btrim(email) <> ''),
  role public.org_role not null,
  department text,
  job_title text,
  token_hash text not null unique check (length(token_hash) = 64),
  invited_by uuid not null references public.profiles(id) on delete restrict,
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint chk_invite_not_both_accepted_revoked check (not (accepted_at is not null and revoked_at is not null))
);

create unique index uq_org_invitations_pending_email
  on public.organization_invitations (org_id, lower(email))
  where accepted_at is null and revoked_at is null;

create index idx_org_invitations_org_created
  on public.organization_invitations (org_id, created_at desc);

-- 5. Audit logs (append-only record of sensitive governance actions)
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null check (btrim(action) <> ''),
  target_type text not null check (btrim(target_type) <> ''),
  target_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index idx_audit_logs_org_created
  on public.audit_logs (org_id, created_at desc, id desc);

-- Automatically audit role and membership status changes
create or replace function public.audit_organization_member_changes()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_id uuid := auth.uid();
begin
  if new.role is distinct from old.role then
    insert into public.audit_logs (org_id, actor_id, action, target_type, target_id, details)
    values (
      new.org_id,
      v_actor_id,
      'member.role_changed',
      'organization_member',
      new.id,
      jsonb_build_object(
        'target_user_id', new.user_id,
        'from_role', old.role,
        'to_role', new.role
      )
    );
  end if;

  if new.status is distinct from old.status then
    insert into public.audit_logs (org_id, actor_id, action, target_type, target_id, details)
    values (
      new.org_id,
      v_actor_id,
      case when new.status = 'deactivated' then 'member.deactivated' else 'member.reactivated' end,
      'organization_member',
      new.id,
      jsonb_build_object(
        'target_user_id', new.user_id,
        'from_status', old.status,
        'to_status', new.status
      )
    );
  end if;

  return new;
end;
$$;

create trigger trg_org_members_audit
  after update on public.organization_members
  for each row execute function public.audit_organization_member_changes();

-- 6. Performance dimensions reference table (seeded; UI used in Phase 5)
create table public.performance_dimensions (
  key text primary key check (key ~ '^[a-z][a-z0-9_]*$'),
  label text not null,
  description text not null,
  evidence_guidance text not null,
  sort_order smallint not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_performance_dimensions_updated_at
  before update on public.performance_dimensions
  for each row execute function public.set_updated_at();

-- 7. Skills catalog and member skills (displayed on profiles & directory)
create table public.skills (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (btrim(name) <> ''),
  category text not null default 'General',
  created_at timestamptz not null default now()
);

create unique index uq_skills_org_name_lower
  on public.skills (org_id, lower(name));

create table public.member_skills (
  user_id uuid not null references public.profiles(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete cascade,
  org_id uuid not null references public.organizations(id) on delete cascade,
  proficiency public.skill_proficiency not null default 'working',
  is_interest boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, skill_id)
);

create index idx_member_skills_org_skill on public.member_skills (org_id, skill_id);

create trigger trg_member_skills_updated_at
  before update on public.member_skills
  for each row execute function public.set_updated_at();
