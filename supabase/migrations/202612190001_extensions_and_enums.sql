-- GenZ Work OS — Phase 1: Extensions, Enums, and Shared Triggers
-- Aligned with docs/DATABASE_SCHEMA.md

create extension if not exists pgcrypto;

-- Organization roles (6 initial roles)
create type public.org_role as enum (
  'founder_admin',
  'product_manager',
  'project_lead',
  'developer',
  'designer',
  'intern'
);

-- Organization membership status (soft deactivation preserves history)
create type public.member_status as enum (
  'active',
  'deactivated'
);

-- Skill proficiency levels (used on profiles and team directory)
create type public.skill_proficiency as enum (
  'exploring',
  'working',
  'proficient',
  'strong'
);

-- Shared updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
