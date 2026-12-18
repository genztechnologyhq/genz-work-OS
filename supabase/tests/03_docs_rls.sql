-- GenZ Work OS — Phase 3 pgTAP Privacy, Documentation & Storage RLS Verification Suite
-- Run with: npx supabase test db

begin;
select plan(14);

select is(
  (
    select count(*)::int
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname in ('work_journals', 'personal_notes', 'knowledge_articles')
      and c.relrowsecurity = true
      and c.relforcerowsecurity = true
  ),
  3,
  'All 3 Phase 3 tables have ENABLE + FORCE ROW LEVEL SECURITY'
);

do $$
declare
  v_org_id uuid := '00000000-0000-0000-0000-000000000001';
begin
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values
    ('77771111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'founder3@test', 'x', now(), '{}', '{}', now(), now()),
    ('77772222-2222-4222-8222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'dev3@test', 'x', now(), '{}', '{}', now(), now()),
    ('77773333-3333-4333-8333-333333333333', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'peer3@test', 'x', now(), '{}', '{}', now(), now())
  on conflict (id) do nothing;

  insert into public.profiles (id, email, full_name) values
    ('77771111-1111-4111-8111-111111111111', 'founder3@test', 'Founder Three'),
    ('77772222-2222-4222-8222-222222222222', 'dev3@test', 'Dev Three'),
    ('77773333-3333-4333-8333-333333333333', 'peer3@test', 'Peer Three')
  on conflict (id) do nothing;

  insert into public.organization_members (org_id, user_id, role, status) values
    (v_org_id, '77771111-1111-4111-8111-111111111111', 'founder_admin', 'active'),
    (v_org_id, '77772222-2222-4222-8222-222222222222', 'developer', 'active'),
    (v_org_id, '77773333-3333-4333-8333-333333333333', 'designer', 'active')
  on conflict (org_id, user_id) do nothing;
end;
$$;

-- Dev writes private note, draft journal, managers journal, team journal, and draft article
set local role authenticated;
set local request.jwt.claims to '{"sub":"77772222-2222-4222-8222-222222222222","role":"authenticated"}';

insert into public.personal_notes (id, org_id, author_id, title, note_type, search_text)
values ('88881111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-000000000001', '77772222-2222-4222-8222-222222222222', 'Private Scratch', 'note', 'confidential thoughts');

insert into public.work_journals (id, org_id, user_id, entry_date, worked_on, status, visibility) values
  ('88882222-2222-4222-8222-222222222222', '00000000-0000-0000-0000-000000000001', '77772222-2222-4222-8222-222222222222', current_date, 'Drafting ideas', 'draft', 'team'),
  ('88883333-3333-4333-8333-333333333333', '00000000-0000-0000-0000-000000000001', '77772222-2222-4222-8222-222222222222', current_date, 'Sensitive blocker discussion', 'submitted', 'managers'),
  ('88884444-4444-4444-8444-444444444444', '00000000-0000-0000-0000-000000000001', '77772222-2222-4222-8222-222222222222', current_date, 'Shipped offline sync fix', 'submitted', 'team');

-- Typo edit on already-published team journal must NOT emit a second event
update public.work_journals set worked_on = 'Shipped offline sync fix (v2)' where id = '88884444-4444-4444-8444-444444444444';

select is(
  (select count(*)::int from public.activity_events where entity_id = '88884444-4444-4444-8444-444444444444' and event_type = 'journal.published'),
  1,
  'publishing team journal emits exactly one journal.published event even after edits'
);

select is(
  (select count(*)::int from public.activity_events where entity_id in ('88882222-2222-4222-8222-222222222222', '88883333-3333-4333-8333-333333333333')),
  0,
  'draft and managers-only journals never emit public activity events'
);

-- Draft knowledge article stays private; publishing emits once
insert into public.knowledge_articles (id, org_id, author_id, updated_by, title, slug, category, status)
values ('88885555-5555-4555-8555-555555555555', '00000000-0000-0000-0000-000000000001', '77772222-2222-4222-8222-222222222222', '77772222-2222-4222-8222-222222222222', 'RLS Guide', 'rls-guide-test', 'best_practice', 'draft');

select is(
  (select count(*)::int from public.activity_events where entity_id = '88885555-5555-4555-8555-555555555555'),
  0,
  'draft knowledge article emits no activity event'
);

-- Upload private attachment to own personal note
insert into storage.objects (bucket_id, name) values ('private-files', '00000000-0000-0000-0000-000000000001/personal_note/88881111-1111-4111-8111-111111111111/secret.pdf');

-- Switch to founder_admin: MUST NOT read another user's personal_notes, draft journal, draft article, or private-files!
set local request.jwt.claims to '{"sub":"77771111-1111-4111-8111-111111111111","role":"authenticated"}';
select is((select count(*)::int from public.personal_notes where id = '88881111-1111-4111-8111-111111111111'), 0, 'founder_admin CANNOT read another user personal_notes');
select is((select count(*)::int from public.work_journals where id = '88882222-2222-4222-8222-222222222222'), 0, 'founder_admin CANNOT read another user draft journal');
select is((select count(*)::int from public.work_journals where id = '88883333-3333-4333-8333-333333333333'), 1, 'founder_admin CAN read submitted managers journal');
select is((select count(*)::int from public.knowledge_articles where id = '88885555-5555-4555-8555-555555555555'), 0, 'founder_admin CANNOT read another user draft article');
select is((select count(*)::int from storage.objects where bucket_id = 'private-files' and name like '%88881111-1111-4111-8111-111111111111%'), 0, 'founder_admin CANNOT read another user personal_note private-files');

-- Switch to peer designer: cannot see managers journal either, CAN see team journal
set local request.jwt.claims to '{"sub":"77773333-3333-4333-8333-333333333333","role":"authenticated"}';
select is((select count(*)::int from public.work_journals where id = '88883333-3333-4333-8333-333333333333'), 0, 'peer CANNOT read managers-only journal');
select is((select count(*)::int from public.work_journals where id = '88884444-4444-4444-8444-444444444444'), 1, 'peer CAN read team-shared journal');

-- Dev publishes article -> emits knowledge.published once
set local request.jwt.claims to '{"sub":"77772222-2222-4222-8222-222222222222","role":"authenticated"}';
update public.knowledge_articles set status = 'published' where id = '88885555-5555-4555-8555-555555555555';
update public.knowledge_articles set title = 'RLS Guide v2' where id = '88885555-5555-4555-8555-555555555555';
select is(
  (select count(*)::int from public.activity_events where entity_id = '88885555-5555-4555-8555-555555555555' and event_type = 'knowledge.published'),
  1,
  'publishing knowledge article emits exactly one knowledge.published event'
);

-- Peer can now read published article
set local request.jwt.claims to '{"sub":"77773333-3333-4333-8333-333333333333","role":"authenticated"}';
select is((select count(*)::int from public.knowledge_articles where id = '88885555-5555-4555-8555-555555555555'), 1, 'peer CAN read published knowledge article');

select * from finish();
rollback;
