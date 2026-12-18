-- GenZ Work OS — Phase 2 pgTAP RLS, Concurrency, Cycle & Activity Trigger Verification Suite
-- Run with: npx supabase test db

begin;
select plan(16);

select is(
  (
    select count(*)::int
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname in (
        'projects', 'project_members', 'project_milestones', 'tasks',
        'task_collaborators', 'task_dependencies', 'attachments',
        'task_evidence', 'comments', 'reactions', 'activity_events'
      )
      and c.relrowsecurity = true
      and c.relforcerowsecurity = true
  ),
  11,
  'All 11 Phase 2 tables have ENABLE + FORCE ROW LEVEL SECURITY'
);

do $$
declare
  v_org_id uuid := '00000000-0000-0000-0000-000000000001';
begin
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values
    ('aaaa1111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'founder2@test', 'x', now(), '{}', '{}', now(), now()),
    ('bbbb2222-2222-4222-8222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'dev2@test', 'x', now(), '{}', '{}', now(), now()),
    ('cccc3333-3333-4333-8333-333333333333', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'outsider2@test', 'x', now(), '{}', '{}', now(), now())
  on conflict (id) do nothing;

  insert into public.profiles (id, email, full_name) values
    ('aaaa1111-1111-4111-8111-111111111111', 'founder2@test', 'Founder Two'),
    ('bbbb2222-2222-4222-8222-222222222222', 'dev2@test', 'Abebe Dev'),
    ('cccc3333-3333-4333-8333-333333333333', 'outsider2@test', 'Hana Outside')
  on conflict (id) do nothing;

  insert into public.organization_members (org_id, user_id, role, status) values
    (v_org_id, 'aaaa1111-1111-4111-8111-111111111111', 'founder_admin', 'active'),
    (v_org_id, 'bbbb2222-2222-4222-8222-222222222222', 'developer', 'active'),
    (v_org_id, 'cccc3333-3333-4333-8333-333333333333', 'designer', 'active')
  on conflict (org_id, user_id) do nothing;
end;
$$;

set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaa1111-1111-4111-8111-111111111111","role":"authenticated"}';

-- Create org-visible AgriX project and restricted client project
insert into public.projects (id, org_id, name, slug, code, project_type, status, visibility, project_manager_id, created_by)
values
  ('dddd1111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-000000000001', 'AgriX', 'agrix-test', 'AGX', 'internal_product', 'active', 'org', 'aaaa1111-1111-4111-8111-111111111111', 'aaaa1111-1111-4111-8111-111111111111'),
  ('eeee1111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-000000000001', 'Secret Client', 'secret-client-test', 'SEC', 'client_project', 'active', 'restricted', 'aaaa1111-1111-4111-8111-111111111111', 'aaaa1111-1111-4111-8111-111111111111');

insert into public.tasks (id, org_id, project_id, title, status, owner_id, created_by)
values
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000001', 'dddd1111-1111-4111-8111-111111111111', 'Task A', 'todo', 'bbbb2222-2222-4222-8222-222222222222', 'aaaa1111-1111-4111-8111-111111111111'),
  ('10000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000001', 'dddd1111-1111-4111-8111-111111111111', 'Task B', 'todo', 'bbbb2222-2222-4222-8222-222222222222', 'aaaa1111-1111-4111-8111-111111111111'),
  ('10000000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000001', 'eeee1111-1111-4111-8111-111111111111', 'NDA Task', 'todo', 'aaaa1111-1111-4111-8111-111111111111', 'aaaa1111-1111-4111-8111-111111111111');

select is((select task_number from public.tasks where id = '10000000-0000-4000-8000-000000000001'), 1, 'auto task_number starts at 1');
select is((select task_number from public.tasks where id = '10000000-0000-4000-8000-000000000002'), 2, 'auto task_number increments atomically');

-- Unassigned non-backlog task blocked
select throws_ok(
  $$insert into public.tasks (org_id, project_id, title, status, owner_id, created_by) values ('00000000-0000-0000-0000-000000000001', 'dddd1111-1111-4111-8111-111111111111', 'Unowned', 'todo', null, 'aaaa1111-1111-4111-8111-111111111111')$$,
  '23514', null, 'non-backlog task requires owner_id'
);

-- Subtask nesting depth > 1 blocked
insert into public.tasks (id, org_id, project_id, parent_task_id, title, status, owner_id, created_by)
values ('10000000-0000-4000-8000-000000000004', '00000000-0000-0000-0000-000000000001', 'dddd1111-1111-4111-8111-111111111111', '10000000-0000-4000-8000-000000000001', 'Subtask 1', 'todo', 'bbbb2222-2222-4222-8222-222222222222', 'aaaa1111-1111-4111-8111-111111111111');
select throws_ok(
  $$insert into public.tasks (org_id, project_id, parent_task_id, title, status, owner_id, created_by) values ('00000000-0000-0000-0000-000000000001', 'dddd1111-1111-4111-8111-111111111111', '10000000-0000-4000-8000-000000000004', 'Nested Too Deep', 'todo', 'bbbb2222-2222-4222-8222-222222222222', 'aaaa1111-1111-4111-8111-111111111111')$$,
  'P0001', null, 'subtasks cannot nest deeper than 1 level'
);

-- Dependency cycle blocked
insert into public.task_dependencies (org_id, blocker_task_id, blocked_task_id, created_by)
values ('00000000-0000-0000-0000-000000000001', '10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'aaaa1111-1111-4111-8111-111111111111');
select throws_ok(
  $$insert into public.task_dependencies (org_id, blocker_task_id, blocked_task_id, created_by) values ('00000000-0000-0000-0000-000000000001', '10000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'aaaa1111-1111-4111-8111-111111111111')$$,
  'P0001', null, 'dependency cycles are blocked'
);

-- Version increments & activity dedupe works
update public.tasks set status = 'in_progress' where id = '10000000-0000-4000-8000-000000000001';
update public.tasks set status = 'todo' where id = '10000000-0000-4000-8000-000000000001';
update public.tasks set status = 'in_progress' where id = '10000000-0000-4000-8000-000000000001';
select is((select version from public.tasks where id = '10000000-0000-4000-8000-000000000001'), 4, 'task version increments on each update');
select is(
  (select count(*)::int from public.activity_events where entity_id = '10000000-0000-4000-8000-000000000001' and event_type = 'task.status_changed' and metadata->>'to_status' = 'in_progress'),
  1,
  'rapid repeated transition deduplicates activity_events'
);

-- Non-member cannot see restricted project, its tasks, or its activity events
set local request.jwt.claims to '{"sub":"cccc3333-3333-4333-8333-333333333333","role":"authenticated"}';
select is((select count(*)::int from public.projects where id = 'eeee1111-1111-4111-8111-111111111111'), 0, 'non-member cannot see restricted project');
select is((select count(*)::int from public.tasks where project_id = 'eeee1111-1111-4111-8111-111111111111'), 0, 'non-member cannot see restricted task');
select is((select count(*)::int from public.activity_events where project_id = 'eeee1111-1111-4111-8111-111111111111'), 0, 'non-member cannot see restricted activity events');
select is((select count(*)::int from public.projects where id = 'dddd1111-1111-4111-8111-111111111111'), 1, 'org member sees org-visible project');

-- Direct client writes to activity_events are denied
select throws_ok(
  $$insert into public.activity_events (org_id, event_type, entity_type, entity_id, summary) values ('00000000-0000-0000-0000-000000000001', 'task.completed', 'task', '10000000-0000-4000-8000-000000000001', 'spoofed')$$,
  '42501', null, 'client cannot forge activity_events directly'
);

-- Position reorder does NOT emit activity noise
set local request.jwt.claims to '{"sub":"bbbb2222-2222-4222-8222-222222222222","role":"authenticated"}';
update public.tasks set position = 500 where id = '10000000-0000-4000-8000-000000000001';
select is(
  (select count(*)::int from public.activity_events where actor_id = 'bbbb2222-2222-4222-8222-222222222222'),
  0,
  'position-only reorder generates zero activity noise'
);

-- Verify project.visibility flip syncs historical activity_events visibility
set local request.jwt.claims to '{"sub":"aaaa1111-1111-4111-8111-111111111111","role":"authenticated"}';
update public.projects set visibility = 'restricted' where id = 'dddd1111-1111-4111-8111-111111111111';
set local request.jwt.claims to '{"sub":"cccc3333-3333-4333-8333-333333333333","role":"authenticated"}';
select is(
  (select count(*)::int from public.activity_events where project_id = 'dddd1111-1111-4111-8111-111111111111'),
  0,
  'switching project to restricted hides historical activity events immediately'
);

-- Task completion event captures actor from auth.uid()
set local request.jwt.claims to '{"sub":"aaaa1111-1111-4111-8111-111111111111","role":"authenticated"}';
update public.tasks set status = 'completed' where id = '10000000-0000-4000-8000-000000000002';
select is(
  (select actor_id from public.activity_events where entity_id = '10000000-0000-4000-8000-000000000002' and event_type = 'task.completed' limit 1),
  'aaaa1111-1111-4111-8111-111111111111'::uuid,
  'activity actor_id comes strictly from auth.uid()'
);

select * from finish();
rollback;
