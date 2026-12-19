-- GenZ Work OS — Phase 6 Security Audit & Notifications/Search Verification Suite
-- Verifies:
-- 1. ALL public domain tables have ENABLE + FORCE ROW LEVEL SECURITY.
-- 2. ALL public SECURITY DEFINER functions pin search_path.
-- 3. Notifications are recipient-isolated, read_at-only mutable, and respect mute prefs.
-- 4. search_workspace() (SECURITY INVOKER) never leaks another member's private note or restricted project.

do $$
declare
  v_org uuid := '00000000-0000-0000-0000-000000000001';
  v_founder uuid := '20000000-0000-0000-0000-000000000001';
  v_dev1 uuid := '20000000-0000-0000-0000-000000000002';
  v_dev2 uuid := '20000000-0000-0000-0000-000000000003';
  v_proj uuid;
  v_restricted_proj uuid;
  v_task uuid;
  v_notif uuid;
  v_count integer;
  v_unprotected text;
  v_unpinned text;
  v_failed boolean;
begin
  -- Audit 1: Every table in public schema MUST have ENABLE + FORCE RLS
  select string_agg(c.relname, ', ') into v_unprotected
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public'
     and c.relkind = 'r'
     and (not c.relrowsecurity or not c.relforcerowsecurity);

  if v_unprotected is not null then
    raise exception 'Tables missing FORCE RLS: %', v_unprotected;
  end if;

  -- Audit 2: Every SECURITY DEFINER function in public schema MUST pin search_path
  select string_agg(p.proname, ', ') into v_unpinned
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.prosecdef = true
     and not exists (
       select 1 from unnest(coalesce(p.proconfig, '{}'::text[])) cfg
        where cfg like 'search_path=%'
     );

  if v_unpinned is not null then
    raise exception 'SECURITY DEFINER functions missing pinned search_path: %', v_unpinned;
  end if;

  -- Seed accounts
  insert into auth.users (id, email) values
    (v_founder, 'founder-p6@genz.test'),
    (v_dev1, 'dev1-p6@genz.test'),
    (v_dev2, 'dev2-p6@genz.test')
  on conflict (id) do nothing;

  insert into public.profiles (id, email, full_name, notification_prefs) values
    (v_founder, 'founder-p6@genz.test', 'Founder P6', '{}'::jsonb),
    (v_dev1, 'dev1-p6@genz.test', 'Dev One P6', '{}'::jsonb),
    (v_dev2, 'dev2-p6@genz.test', 'Dev Two P6', '{"muted_types":["task.assigned"]}'::jsonb)
  on conflict (id) do nothing;

  insert into public.organization_members (org_id, user_id, role, status) values
    (v_org, v_founder, 'founder_admin', 'active'),
    (v_org, v_dev1, 'developer', 'active'),
    (v_org, v_dev2, 'developer', 'active')
  on conflict (org_id, user_id) do nothing;

  -- Seed org project + restricted project + private note
  insert into public.projects (org_id, name, slug, code, project_type, status, priority, visibility, project_manager_id, created_by)
  values (v_org, 'AgriX Platform', 'agrix-p6', 'AGX6', 'internal_product', 'active', 'high', 'org', v_founder, v_founder)
  returning id into v_proj;

  insert into public.projects (org_id, name, slug, code, project_type, status, priority, visibility, project_manager_id, created_by)
  values (v_org, 'SecretNDA Alpha', 'secret-p6', 'SEC6', 'client_project', 'active', 'high', 'restricted', v_founder, v_founder)
  returning id into v_restricted_proj;

  insert into public.personal_notes (org_id, author_id, title, note_type, search_text)
  values (v_org, v_dev1, 'PrivateTopSecretToken Note', 'note', 'confidential personal note');

  -- Task assigned to dev1 (emits notification) and dev2 (muted -> skipped!)
  perform set_config('request.jwt.claims', json_build_object('sub', v_founder, 'role', 'authenticated')::text, true);
  set local role authenticated;

  insert into public.tasks (org_id, project_id, title, status, priority, owner_id, created_by)
  values (v_org, v_proj, 'Build notification bell', 'todo', 'medium', v_dev1, v_founder)
  returning id into v_task;

  insert into public.tasks (org_id, project_id, title, status, priority, owner_id, created_by)
  values (v_org, v_proj, 'Muted task test', 'todo', 'low', v_dev2, v_founder);

  reset role;
  select id into v_notif from public.notifications where recipient_id = v_dev1 and entity_id = v_task;
  if v_notif is null then
    raise exception 'Expected task.assigned notification for dev1';
  end if;

  select count(*) into v_count from public.notifications where recipient_id = v_dev2;
  if v_count <> 0 then
    raise exception 'Muted recipient dev2 must NOT receive task.assigned notification';
  end if;

  -- Test notification isolation + read_at-only guard
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', v_dev2, 'role', 'authenticated')::text, true);
  select count(*) into v_count from public.notifications where id = v_notif;
  if v_count <> 0 then
    raise exception 'dev2 must NOT see dev1''s notification';
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_dev1, 'role', 'authenticated')::text, true);
  v_failed := false;
  begin
    update public.notifications set title = 'Tampered' where id = v_notif;
  exception when sqlstate '42501' then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'Recipient must NOT tamper with notification title';
  end if;

  update public.notifications set read_at = now() where id = v_notif;

  -- Test search_workspace() RLS isolation for dev2 (cannot see dev1's private note OR restricted project)
  perform set_config('request.jwt.claims', json_build_object('sub', v_dev2, 'role', 'authenticated')::text, true);
  select count(*) into v_count from public.search_workspace('PrivateTopSecretToken');
  if v_count <> 0 then
    raise exception 'search_workspace leaked dev1 personal_note to dev2!';
  end if;

  select count(*) into v_count from public.search_workspace('SecretNDA');
  if v_count <> 0 then
    raise exception 'search_workspace leaked restricted project to dev2!';
  end if;

  select count(*) into v_count from public.search_workspace('AgriX Platform');
  if v_count < 1 then
    raise exception 'search_workspace should find visible org project AgriX Platform';
  end if;

  -- dev1 CAN find own private note
  perform set_config('request.jwt.claims', json_build_object('sub', v_dev1, 'role', 'authenticated')::text, true);
  select count(*) into v_count from public.search_workspace('PrivateTopSecretToken');
  if v_count <> 1 then
    raise exception 'search_workspace should find caller''s own personal_note';
  end if;

  reset role;
  select count(*) into v_count
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r';
  raise notice 'PHASE 6 SECURITY AUDIT & RLS TESTS PASSED (all % tables FORCE RLS, all SECURITY DEFINER pinned)', v_count;
end $$;
