-- GenZ Work OS — Phase 5: Strict RLS Policies for Performance & Growth

-- 1. Review access helper functions (strictly founder_admin, reviewer, or subject after share)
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
         public.has_org_role(pr.org_id, array['founder_admin']::public.org_role[])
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
         or public.has_org_role(pr.org_id, array['founder_admin']::public.org_role[])
       )
  );
$$;

-- 2. Extend polymorphic can_view_entity for performance_review
create or replace function public.can_view_entity(
  p_entity_type public.entity_type,
  p_entity_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case p_entity_type
    when 'project' then public.can_view_project(p_entity_id)
    when 'milestone' then exists (
      select 1 from public.project_milestones m
       where m.id = p_entity_id and public.can_view_project(m.project_id)
    )
    when 'task' then exists (
      select 1 from public.tasks t
       where t.id = p_entity_id and public.can_view_project(t.project_id)
    )
    when 'task_evidence' then exists (
      select 1 from public.task_evidence te
        join public.tasks t on t.id = te.task_id
       where te.id = p_entity_id and public.can_view_project(t.project_id)
    )
    when 'activity_event' then exists (
      select 1 from public.activity_events ae
       where ae.id = p_entity_id
         and public.is_active_member(ae.org_id)
         and (
           ae.visibility = 'org'
           or (ae.visibility = 'project_members' and ae.project_id is not null and public.can_view_project(ae.project_id))
           or (ae.visibility = 'management' and public.has_org_role(ae.org_id, array['founder_admin', 'product_manager']::public.org_role[]))
         )
    )
    when 'work_journal' then public.can_view_work_journal(p_entity_id)
    when 'personal_note' then exists (
      select 1 from public.personal_notes pn
       where pn.id = p_entity_id and pn.author_id = auth.uid() and public.is_active_member(pn.org_id)
    )
    when 'knowledge_article' then exists (
      select 1 from public.knowledge_articles ka
       where ka.id = p_entity_id
         and public.is_active_member(ka.org_id)
         and (
           ka.author_id = auth.uid()
           or (ka.status = 'published' and (ka.project_id is null or public.can_view_project(ka.project_id)))
           or (ka.status = 'archived' and public.has_org_role(ka.org_id, array['founder_admin', 'product_manager']::public.org_role[]))
         )
    )
    when 'learning_record' then exists (
      select 1 from public.learning_records lr
       where lr.id = p_entity_id
         and public.is_active_member(lr.org_id)
         and (lr.user_id = auth.uid() or (lr.is_shared = true and (lr.project_id is null or public.can_view_project(lr.project_id))))
    )
    when 'team_session' then exists (
      select 1 from public.team_sessions ts
       where ts.id = p_entity_id
         and public.is_active_member(ts.org_id)
         and (ts.project_id is null or public.can_view_project(ts.project_id))
    )
    when 'session_topic_suggestion' then exists (
      select 1 from public.session_topic_suggestions s
       where s.id = p_entity_id and public.is_active_member(s.org_id)
    )
    when 'performance_review' then public.can_view_performance_review(p_entity_id)
    else false
  end;
$$;

-- 3. Revoke anon & enable + FORCE RLS on all 3 Phase 5 tables
revoke all on public.performance_reviews from anon;
revoke all on public.performance_review_scores from anon;
revoke all on public.performance_review_evidence from anon;

alter table public.performance_reviews enable row level security;
alter table public.performance_reviews force row level security;
alter table public.performance_review_scores enable row level security;
alter table public.performance_review_scores force row level security;
alter table public.performance_review_evidence enable row level security;
alter table public.performance_review_evidence force row level security;

-- 4. performance_reviews policies
-- Note: Evaluate SELECT directly on row columns so INSERT ... RETURNING works
-- (a STABLE SECURITY DEFINER self-lookup cannot see the uncommitted row in RETURNING).
create policy "performance_reviews_select_authorized"
  on public.performance_reviews for select to authenticated
  using (
    public.is_active_member(org_id)
    and (
      public.has_org_role(org_id, array['founder_admin']::public.org_role[])
      or reviewer_id = auth.uid()
      or (
        member_id = auth.uid()
        and status in ('shared', 'acknowledged')
      )
    )
  );

create policy "performance_reviews_insert_authorized"
  on public.performance_reviews for insert to authenticated
  with check (
    public.is_active_member(org_id)
    and reviewer_id = auth.uid()
    and (
      (review_period_type = 'self_reflection' and member_id = auth.uid())
      or public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[])
    )
  );

create policy "performance_reviews_update_authorized"
  on public.performance_reviews for update to authenticated
  using (
    public.is_active_member(org_id)
    and (
      public.has_org_role(org_id, array['founder_admin']::public.org_role[])
      or reviewer_id = auth.uid()
      or (member_id = auth.uid() and status in ('shared', 'acknowledged'))
    )
  )
  with check (public.is_active_member(org_id));

create policy "performance_reviews_delete_founder_or_draft_author"
  on public.performance_reviews for delete to authenticated
  using (
    public.has_org_role(org_id, array['founder_admin']::public.org_role[])
    or (reviewer_id = auth.uid() and status = 'draft')
  );

-- 5. performance_review_scores policies
create policy "performance_review_scores_select_authorized"
  on public.performance_review_scores for select to authenticated
  using (public.can_view_performance_review(review_id));

create policy "performance_review_scores_insert_editable"
  on public.performance_review_scores for insert to authenticated
  with check (public.can_edit_performance_review(review_id));

create policy "performance_review_scores_update_editable"
  on public.performance_review_scores for update to authenticated
  using (public.can_edit_performance_review(review_id))
  with check (public.can_edit_performance_review(review_id));

create policy "performance_review_scores_delete_editable"
  on public.performance_review_scores for delete to authenticated
  using (public.can_edit_performance_review(review_id));

-- 6. performance_review_evidence policies
create policy "performance_review_evidence_select_authorized"
  on public.performance_review_evidence for select to authenticated
  using (public.can_view_performance_review(review_id));

create policy "performance_review_evidence_insert_editable"
  on public.performance_review_evidence for insert to authenticated
  with check (public.can_edit_performance_review(review_id));

create policy "performance_review_evidence_update_editable"
  on public.performance_review_evidence for update to authenticated
  using (public.can_edit_performance_review(review_id))
  with check (public.can_edit_performance_review(review_id));

create policy "performance_review_evidence_delete_editable"
  on public.performance_review_evidence for delete to authenticated
  using (public.can_edit_performance_review(review_id));
