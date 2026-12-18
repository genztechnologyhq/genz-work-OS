-- GenZ Work OS — Phase 5: Performance & Growth Enums
-- Committed in its own migration ahead of tables/triggers referencing these values.

do $$
begin
  if not exists (select 1 from pg_type where typname = 'review_period_type') then
    create type public.review_period_type as enum (
      'weekly',
      'monthly',
      'internship_checkpoint',
      'self_reflection'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'review_status') then
    create type public.review_status as enum (
      'draft',
      'shared',
      'acknowledged'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'performance_rating') then
    create type public.performance_rating as enum (
      'not_observed',
      'developing',
      'meeting',
      'strong',
      'exemplary'
    );
  end if;
end $$;

alter type public.entity_type add value if not exists 'performance_review';
