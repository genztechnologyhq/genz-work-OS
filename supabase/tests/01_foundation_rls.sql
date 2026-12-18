-- GenZ Work OS — Phase 1 pgTAP RLS & Integrity Verification Suite
-- Run with: npx supabase test db

begin;
select plan(20);

-- 1. Confirm FORCE ROW LEVEL SECURITY is enabled on all 8 Phase 1 tables
select is(
  (
    select count(*)::int
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname in (
        'organizations', 'profiles', 'organization_members',
        'organization_invitations', 'audit_logs', 'performance_dimensions',
        'skills', 'member_skills'
      )
      and c.relrowsecurity = true
      and c.relforcerowsecurity = true
  ),
  8,
  'All 8 Phase 1 tables have ENABLE + FORCE ROW LEVEL SECURITY'
);

-- Create isolated test users inside auth.users / profiles / organization_members
do $$
declare
  v_org_id uuid;
begin
  select id into v_org_id from public.organizations where slug = 'genz';

  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values
    ('11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'founder-test@genz.local', 'x', now(), '{}', '{}', now(), now()),
    ('22222222-2222-4222-8222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'dev-test@genz.local', 'x', now(), '{}', '{}', now(), now()),
    ('33333333-3333-4333-8333-333333333333', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'deactivated-test@genz.local', 'x', now(), '{}', '{}', now(), now())
  on conflict (id) do nothing;

  insert into public.profiles (id, email, full_name)
  values
    ('11111111-1111-4111-8111-111111111111', 'founder-test@genz.local', 'Founder Test'),
    ('22222222-2222-4222-8222-222222222222', 'dev-test@genz.local', 'Dev Test'),
    ('33333333-3333-4333-8333-333333333333', 'deactivated-test@genz.local', 'Former Test')
  on conflict (id) do nothing;

  insert into public.organization_members (org_id, user_id, role, status, deactivated_at)
  values
    (v_org_id, '11111111-1111-4111-8111-111111111111', 'founder_admin', 'active', null),
    (v_org_id, '22222222-2222-4222-8222-222222222222', 'developer', 'active', null),
    (v_org_id, '33333333-3333-4333-8333-333333333333', 'developer', 'deactivated', now())
  on conflict (org_id, user_id) do nothing;

  insert into public.organization_invitations (org_id, email, role, token_hash, invited_by)
  values (
    v_org_id,
    'pending-test@genz.local',
    'designer',
    repeat('a', 64),
    '11111111-1111-4111-8111-111111111111'
  )
  on conflict (token_hash) do nothing;
end;
$$;

-- 2. Test anon role is denied table access
set local role anon;
select throws_ok('select count(*) from public.organizations', '42501', null, 'anon cannot read organizations');
select throws_ok('select count(*) from public.profiles', '42501', null, 'anon cannot read profiles');
select throws_ok('select count(*) from public.organization_invitations', '42501', null, 'anon cannot read invitations');
select throws_ok('select count(*) from public.audit_logs', '42501', null, 'anon cannot read audit_logs');

-- 3. Test deactivated member sees ZERO rows everywhere
set local role authenticated;
set local request.jwt.claims to '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}';
select is((select count(*)::int from public.organizations), 0, 'deactivated user sees 0 organizations');
select is((select count(*)::int from public.profiles), 0, 'deactivated user sees 0 profiles');
select is((select count(*)::int from public.organization_members), 0, 'deactivated user sees 0 organization_members');
select is((select count(*)::int from public.skills), 0, 'deactivated user sees 0 skills');
select is((select count(*)::int from public.performance_dimensions), 0, 'deactivated user sees 0 performance_dimensions');

-- 4. Test active developer permissions & privilege-escalation blocks
set local request.jwt.claims to '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}';
select is((select count(*)::int from public.organizations), 1, 'developer sees own organization');
select is((select count(*)::int from public.organization_members), 3, 'developer sees active org directory members');
select is((select count(*)::int from public.organization_invitations), 0, 'developer cannot read invitations');
select is((select count(*)::int from public.audit_logs), 0, 'developer cannot read audit_logs');

-- Developer cannot escalate own role (UPDATE affects 0 rows under RLS)
update public.organization_members set role = 'founder_admin' where user_id = '22222222-2222-4222-8222-222222222222';
select is(
  (select role::text from public.organization_members where user_id = '22222222-2222-4222-8222-222222222222'),
  'developer',
  'developer cannot escalate own role'
);

-- Developer cannot spoof own email
select throws_ok(
  $$update public.profiles set email = 'spoof@genz.local' where id = '22222222-2222-4222-8222-222222222222'$$,
  '42501',
  null,
  'developer cannot modify profiles.email directly'
);

-- Developer cannot write directly to audit_logs
select throws_ok(
  $$insert into public.audit_logs (org_id, action, target_type) values ('00000000-0000-0000-0000-000000000001', 'fake', 'fake')$$,
  '42501',
  null,
  'developer cannot insert into audit_logs'
);

-- 5. Test founder_admin access, audit trigger, and last-founder lockout protection
set local request.jwt.claims to '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';
select is((select count(*)::int from public.organization_invitations), 1, 'founder_admin can read invitations');

-- Role change works and writes audit_logs automatically
update public.organization_members set role = 'project_lead' where user_id = '22222222-2222-4222-8222-222222222222';
select is(
  (select count(*)::int from public.audit_logs where action = 'member.role_changed' and details->>'to_role' = 'project_lead'),
  1,
  'role change writes audit_logs automatically'
);

-- Founder cannot deactivate or demote the last active founder_admin
select throws_ok(
  $$update public.organization_members set status = 'deactivated' where user_id = '11111111-1111-4111-8111-111111111111'$$,
  'P0001',
  null,
  'cannot deactivate the last active founder_admin'
);
select throws_ok(
  $$update public.organization_members set role = 'developer' where user_id = '11111111-1111-4111-8111-111111111111'$$,
  'P0001',
  null,
  'cannot demote the last active founder_admin'
);

select * from finish();
rollback;
