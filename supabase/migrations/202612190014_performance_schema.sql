-- GenZ Work OS — Phase 5: Evidence-Based Performance Reviews, Scores, Evidence & Goal Links

-- 1. Performance Reviews (strictly private; NEVER emits to public activity_events)
create table public.performance_reviews (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete restrict,
  member_id uuid not null references public.profiles(id) on delete restrict,
  reviewer_id uuid not null references public.profiles(id) on delete restrict,
  review_period_type public.review_period_type not null,
  period_start date not null,
  period_end date not null,
  status public.review_status not null default 'draft',
  overall_summary text,
  strengths text,
  growth_areas text,
  next_period_focus text,
  intern_milestone_status text,
  member_response text,
  shared_at timestamptz,
  acknowledged_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_review_period_dates check (period_end >= period_start),
  constraint chk_review_not_self_unless_reflection check (
    review_period_type = 'self_reflection' or member_id <> reviewer_id
  ),
  constraint chk_self_reflection_same_user check (
    review_period_type <> 'self_reflection' or member_id = reviewer_id
  )
);

create index idx_performance_reviews_org_member_period
  on public.performance_reviews (org_id, member_id, period_end desc);
create index idx_performance_reviews_reviewer_status
  on public.performance_reviews (reviewer_id, status);

create trigger trg_performance_reviews_updated_at
  before update on public.performance_reviews
  for each row execute function public.set_updated_at();

-- 2. Dimension Scores (DB-enforced written evidence for every rated dimension)
create table public.performance_review_scores (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.performance_reviews(id) on delete cascade,
  dimension_key text not null references public.performance_dimensions(key) on delete restrict,
  rating public.performance_rating not null default 'not_observed',
  evidence_notes text,
  updated_at timestamptz not null default now(),
  constraint uq_review_scores_review_dimension unique (review_id, dimension_key),
  constraint chk_score_requires_evidence check (
    rating = 'not_observed' or coalesce(btrim(evidence_notes), '') <> ''
  )
);

create trigger trg_performance_review_scores_updated_at
  before update on public.performance_review_scores
  for each row execute function public.set_updated_at();

-- 3. Supporting Evidence Links (allows safe http(s):// URLs or single-slash internal paths)
create table public.performance_review_evidence (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.performance_reviews(id) on delete cascade,
  dimension_key text references public.performance_dimensions(key) on delete set null,
  entity_type public.entity_type not null,
  entity_id uuid,
  label text not null check (btrim(label) <> ''),
  url text check (url is null or url ~* '^https?://' or url ~ '^/[^/]'),
  created_at timestamptz not null default now()
);

create index idx_review_evidence_review
  on public.performance_review_evidence (review_id, created_at desc);

-- 4. Link member_goals back to performance_reviews (deferred from Phase 4)
alter table public.member_goals
  add column if not exists review_id uuid references public.performance_reviews(id) on delete set null;

create index if not exists idx_member_goals_review
  on public.member_goals (review_id)
  where review_id is not null;

-- 5. Role-guard trigger on INSERT (PM can only review ICs / project_leads; never founder_admin or PM)
create or replace function public.guard_performance_review_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_caller uuid := auth.uid();
  v_is_founder boolean := false;
  v_is_pm boolean := false;
  v_target_role public.org_role;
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
    else
      v_is_founder := public.has_org_role(new.org_id, array['founder_admin']::public.org_role[]);
      v_is_pm := public.has_org_role(new.org_id, array['product_manager']::public.org_role[]);

      if not v_is_founder and not v_is_pm then
        raise exception 'Only founders or product managers can create performance reviews' using errcode = '42501';
      end if;

      if not v_is_founder then
        select om.role into v_target_role
          from public.organization_members om
         where om.org_id = new.org_id
           and om.user_id = new.member_id;

        if v_target_role in ('founder_admin', 'product_manager') then
          raise exception 'Product managers cannot create performance reviews for founders or other product managers'
            using errcode = '42501';
        end if;
      end if;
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

create trigger trg_performance_reviews_before_insert
  before insert on public.performance_reviews
  for each row execute function public.guard_performance_review_before_insert();

-- 6. Strict column-guard & lifecycle trigger on UPDATE
create or replace function public.guard_performance_review_before_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_caller uuid := auth.uid();
  v_is_founder boolean := false;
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
    v_is_founder := public.has_org_role(old.org_id, array['founder_admin']::public.org_role[]);
    v_is_reviewer := (old.reviewer_id = v_caller);
    v_is_subject := (old.member_id = v_caller);

    -- Subject responding/acknowledging a manager review (cannot touch any manager-authored fields)
    if v_is_subject and not v_is_reviewer and not v_is_founder then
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

    -- Reviewer or founder cannot forge another member's response or acknowledgement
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

create trigger trg_performance_reviews_before_update
  before update on public.performance_reviews
  for each row execute function public.guard_performance_review_before_update();

-- 7. Private audit log trigger (NEVER writes to public.activity_events)
create or replace function public.audit_performance_review_changes()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_id uuid := coalesce(auth.uid(), new.reviewer_id);
begin
  if new.status = 'shared' and (tg_op = 'INSERT' or old.status is distinct from 'shared') then
    insert into public.audit_logs (org_id, actor_id, action, target_type, target_id, details)
    values (
      new.org_id,
      v_actor_id,
      'review.shared',
      'performance_review',
      new.id,
      jsonb_build_object(
        'member_id', new.member_id,
        'reviewer_id', new.reviewer_id,
        'period_type', new.review_period_type,
        'period_start', new.period_start,
        'period_end', new.period_end
      )
    );
  end if;

  if tg_op = 'UPDATE'
     and new.status = 'acknowledged'
     and old.status is distinct from 'acknowledged' then
    insert into public.audit_logs (org_id, actor_id, action, target_type, target_id, details)
    values (
      new.org_id,
      coalesce(auth.uid(), new.member_id),
      'review.acknowledged',
      'performance_review',
      new.id,
      jsonb_build_object(
        'member_id', new.member_id,
        'reviewer_id', new.reviewer_id,
        'period_type', new.review_period_type
      )
    );
  end if;

  return new;
end;
$$;

create trigger trg_performance_reviews_audit
  after insert or update on public.performance_reviews
  for each row execute function public.audit_performance_review_changes();
