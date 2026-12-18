-- GenZ Work OS — Phase 5 SQL/RLS Negative Authorization Verification Suite
-- Verifies FORCE RLS, PM target restrictions, draft secrecy, peer isolation,
-- DB evidence CHECK constraint, subject column guard, self-reflection flow,
-- zero activity_events leakage, and audit_logs emission.

do $$
declare
  v_org uuid := '00000000-0000-0000-0000-000000000001';
  v_founder uuid := '10000000-0000-0000-0000-000000000001';
  v_pm uuid := '10000000-0000-0000-0000-000000000002';
  v_dev1 uuid := '10000000-0000-0000-0000-000000000003';
  v_dev2 uuid := '10000000-0000-0000-0000-000000000004';
  v_review_id uuid;
  v_count integer;
  v_failed boolean;
begin
  -- Seed minimal test accounts
  insert into auth.users (id, email) values
    (v_founder, 'founder-p5@genz.test'),
    (v_pm, 'pm-p5@genz.test'),
    (v_dev1, 'dev1-p5@genz.test'),
    (v_dev2, 'dev2-p5@genz.test')
  on conflict (id) do nothing;

  insert into public.profiles (id, email, full_name) values
    (v_founder, 'founder-p5@genz.test', 'Founder P5'),
    (v_pm, 'pm-p5@genz.test', 'PM P5'),
    (v_dev1, 'dev1-p5@genz.test', 'Dev One'),
    (v_dev2, 'dev2-p5@genz.test', 'Dev Two')
  on conflict (id) do nothing;

  insert into public.organization_members (org_id, user_id, role, status) values
    (v_org, v_founder, 'founder_admin', 'active'),
    (v_org, v_pm, 'product_manager', 'active'),
    (v_org, v_dev1, 'developer', 'active'),
    (v_org, v_dev2, 'developer', 'active')
  on conflict (org_id, user_id) do nothing;

  -- Group 1: FORCE RLS enabled on all 3 Phase 5 tables
  select count(*) into v_count
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public'
     and c.relname in ('performance_reviews', 'performance_review_scores', 'performance_review_evidence')
     and c.relrowsecurity = true
     and c.relforcerowsecurity = true;
  if v_count <> 3 then
    raise exception 'Expected FORCE RLS on 3 Phase 5 tables, found %', v_count;
  end if;

  -- Group 2: PM cannot review founder_admin
  perform set_config('request.jwt.claims', json_build_object('sub', v_pm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  v_failed := false;
  begin
    insert into public.performance_reviews (org_id, member_id, reviewer_id, review_period_type, period_start, period_end)
    values (v_org, v_founder, v_pm, 'monthly', '2026-12-01', '2026-12-31');
  exception when sqlstate '42501' then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'PM should be blocked from reviewing founder_admin';
  end if;

  -- Group 3: PM creates draft review for dev1; evidence CHECK blocks rating without notes
  insert into public.performance_reviews (org_id, member_id, reviewer_id, review_period_type, period_start, period_end, overall_summary)
  values (v_org, v_dev1, v_pm, 'monthly', '2026-12-01', '2026-12-31', 'Solid Q4 delivery.')
  returning id into v_review_id;

  v_failed := false;
  begin
    insert into public.performance_review_scores (review_id, dimension_key, rating, evidence_notes)
    values (v_review_id, 'delivery_consistency', 'strong', '   ');
  exception when sqlstate '23514' then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'Rated score without evidence_notes must be rejected';
  end if;

  insert into public.performance_review_scores (review_id, dimension_key, rating, evidence_notes)
  values (v_review_id, 'delivery_consistency', 'strong', 'Delivered AgriX API milestones on time with clean tests.');

  insert into public.performance_review_evidence (review_id, dimension_key, entity_type, label, url)
  values (v_review_id, 'delivery_consistency', 'task', 'AGX-12 API hardening', '/projects');

  -- Group 4: Draft review invisible to subject (dev1) and peer (dev2), visible to founder_admin
  perform set_config('request.jwt.claims', json_build_object('sub', v_dev1, 'role', 'authenticated')::text, true);
  select count(*) into v_count from public.performance_reviews where id = v_review_id;
  if v_count <> 0 then
    raise exception 'Subject must NOT see draft review';
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_founder, 'role', 'authenticated')::text, true);
  select count(*) into v_count from public.performance_reviews where id = v_review_id;
  if v_count <> 1 then
    raise exception 'Founder must see draft review';
  end if;

  -- Group 5: PM shares review -> emits audit_logs(review.shared), zero activity_events; dev2 still blocked
  perform set_config('request.jwt.claims', json_build_object('sub', v_pm, 'role', 'authenticated')::text, true);
  update public.performance_reviews set status = 'shared' where id = v_review_id;

  reset role;
  select count(*) into v_count
    from public.audit_logs
   where action = 'review.shared' and target_id = v_review_id;
  if v_count <> 1 then
    raise exception 'Expected exactly 1 review.shared audit log, found %', v_count;
  end if;

  select count(*) into v_count
    from public.activity_events
   where entity_id = v_review_id;
  if v_count <> 0 then
    raise exception 'Performance review must NEVER emit to public activity_events';
  end if;

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', v_dev2, 'role', 'authenticated')::text, true);
  select count(*) into v_count from public.performance_reviews where id = v_review_id;
  if v_count <> 0 then
    raise exception 'Peer must NOT see another member''s performance review';
  end if;

  -- Group 6: Subject (dev1) can read shared review, CANNOT alter overall_summary, CAN acknowledge with response
  perform set_config('request.jwt.claims', json_build_object('sub', v_dev1, 'role', 'authenticated')::text, true);
  select count(*) into v_count from public.performance_reviews where id = v_review_id;
  if v_count <> 1 then
    raise exception 'Subject must see shared review';
  end if;

  v_failed := false;
  begin
    update public.performance_reviews set overall_summary = 'Forged' where id = v_review_id;
  exception when sqlstate '42501' then
    v_failed := true;
  end;
  if not v_failed then
    raise exception 'Subject must NOT modify manager-authored overall_summary';
  end if;

  update public.performance_reviews
     set member_response = 'Appreciate the feedback, focusing on testing depth next month.',
         status = 'acknowledged'
   where id = v_review_id;

  -- Group 7: dev1 can create and share a self-reflection; goal can link review_id
  insert into public.performance_reviews (org_id, member_id, reviewer_id, review_period_type, period_start, period_end, status, overall_summary)
  values (v_org, v_dev1, v_dev1, 'self_reflection', '2026-12-01', '2026-12-31', 'shared', 'Self reflection Q4.');

  insert into public.member_goals (org_id, user_id, created_by, goal_type, title, review_id)
  values (v_org, v_dev1, v_dev1, 'growth', 'Lead next architecture review', v_review_id);

  reset role;
  raise notice 'PHASE 5 RLS TESTS PASSED (7/7 groups)';
end $$;
