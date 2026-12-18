-- GenZ Work OS — Phase 4 pgTAP RLS & Event Verification Suite
-- Run with: npx supabase test db

begin;
select plan(11);

select is(
  (
    select count(*)::int
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname in (
        'member_goals', 'learning_records', 'weekly_reflections',
        'mentorship_records', 'team_sessions', 'session_attendees',
        'session_topic_suggestions'
      )
      and c.relrowsecurity = true
      and c.relforcerowsecurity = true
  ),
  7,
  'All 7 Phase 4 tables have ENABLE + FORCE ROW LEVEL SECURITY'
);

do $$
declare
  v_org_id uuid := '00000000-0000-0000-0000-000000000001';
begin
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values
    ('44441111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'founder4@test', 'x', now(), '{}', '{}', now(), now()),
    ('44442222-2222-4222-8222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'pm4@test', 'x', now(), '{}', '{}', now(), now()),
    ('44443333-3333-4333-8333-333333333333', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'dev4@test', 'x', now(), '{}', '{}', now(), now()),
    ('44444444-4444-4444-8444-444444444444', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'intern4@test', 'x', now(), '{}', '{}', now(), now())
  on conflict (id) do nothing;

  insert into public.profiles (id, email, full_name) values
    ('44441111-1111-4111-8111-111111111111', 'founder4@test', 'Founder Four'),
    ('44442222-2222-4222-8222-222222222222', 'pm4@test', 'PM Four'),
    ('44443333-3333-4333-8333-333333333333', 'dev4@test', 'Dev Mentor'),
    ('44444444-4444-4444-8444-444444444444', 'intern4@test', 'Intern Mentee')
  on conflict (id) do nothing;

  insert into public.organization_members (org_id, user_id, role, status) values
    (v_org_id, '44441111-1111-4111-8111-111111111111', 'founder_admin', 'active'),
    (v_org_id, '44442222-2222-4222-8222-222222222222', 'product_manager', 'active'),
    (v_org_id, '44443333-3333-4333-8333-333333333333', 'developer', 'active'),
    (v_org_id, '44444444-4444-4444-8444-444444444444', 'intern', 'active')
  on conflict (org_id, user_id) do nothing;
end;
$$;

set local role authenticated;
set local request.jwt.claims to '{"sub":"44443333-3333-4333-8333-333333333333","role":"authenticated"}';

insert into public.mentorship_records (id, org_id, mentor_id, mentee_id, topics)
values ('55551111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-000000000001', '44443333-3333-4333-8333-333333333333', '44444444-4444-4444-8444-444444444444', 'SQL Indexing');

insert into public.learning_records (id, org_id, user_id, title, summary, is_shared) values
  ('55552222-2222-4222-8222-222222222222', '00000000-0000-0000-0000-000000000001', '44443333-3333-4333-8333-333333333333', 'Private note learning', 'Private', false),
  ('55553333-3333-4333-8333-333333333333', '00000000-0000-0000-0000-000000000001', '44443333-3333-4333-8333-333333333333', 'Postgres EXPLAIN ANALYZE', 'Learned plans', true);

update public.learning_records set title = 'Postgres EXPLAIN ANALYZE v2' where id = '55553333-3333-4333-8333-333333333333';

insert into public.weekly_reflections (id, org_id, user_id, week_start_date, wins, visibility)
values ('55554444-4444-4444-8444-444444444444', '00000000-0000-0000-0000-000000000001', '44443333-3333-4333-8333-333333333333', current_date, 'Private win', 'private');

select is(
  (select count(*)::int from public.activity_events where entity_id = '55553333-3333-4333-8333-333333333333' and event_type = 'learning.shared'),
  1,
  'shared learning record emits learning.shared exactly once'
);
select is(
  (select count(*)::int from public.activity_events where entity_id = '55552222-2222-4222-8222-222222222222'),
  0,
  'private learning record emits no activity event'
);

-- PM cannot read mentorship record or private reflection or private learning record
set local request.jwt.claims to '{"sub":"44442222-2222-4222-8222-222222222222","role":"authenticated"}';
select is((select count(*)::int from public.mentorship_records where id = '55551111-1111-4111-8111-111111111111'), 0, 'PM cannot read unrelated mentorship record');
select is((select count(*)::int from public.weekly_reflections where id = '55554444-4444-4444-8444-444444444444'), 0, 'PM cannot read private weekly reflection');
select is((select count(*)::int from public.learning_records where id = '55552222-2222-4222-8222-222222222222'), 0, 'PM cannot read private learning record');

-- Mentee CAN read own mentorship record
set local request.jwt.claims to '{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated"}';
select is((select count(*)::int from public.mentorship_records where id = '55551111-1111-4111-8111-111111111111'), 1, 'mentee can read own mentorship record');

-- Founder CAN read mentorship record and publish Friday session outcomes once
set local request.jwt.claims to '{"sub":"44441111-1111-4111-8111-111111111111","role":"authenticated"}';
select is((select count(*)::int from public.mentorship_records where id = '55551111-1111-4111-8111-111111111111'), 1, 'founder_admin can read mentorship record');

insert into public.team_sessions (id, org_id, title, session_kind, scheduled_at, host_id, presenter_id)
values ('55555555-5555-4555-8555-555555555555', '00000000-0000-0000-0000-000000000001', 'Friday Talk: RLS', 'friday_sharing', now(), '44441111-1111-4111-8111-111111111111', '44443333-3333-4333-8333-333333333333');

update public.team_sessions set status = 'completed', learning_outcomes = 'Use security definer helpers carefully.', outcomes_published_at = now() where id = '55555555-5555-4555-8555-555555555555';
update public.team_sessions set learning_outcomes = 'Updated copy' where id = '55555555-5555-4555-8555-555555555555';

select is(
  (select count(*)::int from public.activity_events where entity_id = '55555555-5555-4555-8555-555555555555' and event_type = 'session.outcomes_published'),
  1,
  'session outcomes publish emits exactly once'
);

-- Developer cannot create a team_session directly
set local request.jwt.claims to '{"sub":"44443333-3333-4333-8333-333333333333","role":"authenticated"}';
select throws_ok(
  $$insert into public.team_sessions (org_id, title, scheduled_at, host_id) values ('00000000-0000-0000-0000-000000000001', 'Unauthorized', now(), '44443333-3333-4333-8333-333333333333')$$,
  '42501', null, 'developer cannot schedule team sessions directly'
);

select * from finish();
rollback;
