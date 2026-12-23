-- GenZ Work OS — Team Announcements (Admin/Founder-only publishing + team notifications)

create table public.team_announcements (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete restrict,
  title text not null check (btrim(title) <> '' and char_length(title) <= 160),
  body text not null check (btrim(body) <> '' and char_length(body) <= 4000),
  target_department text,
  priority text not null default 'normal' check (priority in ('normal', 'important', 'urgent')),
  is_pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_team_announcements_org_pinned_created
  on public.team_announcements (org_id, is_pinned desc, created_at desc);

create trigger trg_team_announcements_updated_at
  before update on public.team_announcements
  for each row execute function public.set_updated_at();

alter table public.team_announcements enable row level security;

-- Active members see org-wide announcements or those targeted to their department; founder_admin sees all
create policy team_announcements_select_member
  on public.team_announcements
  for select
  to authenticated
  using (
    public.is_active_member(org_id)
    and (
      target_department is null
      or public.has_org_role(org_id, array['founder_admin'::public.org_role])
      or exists (
        select 1
          from public.organization_members om
         where om.org_id = team_announcements.org_id
           and om.user_id = auth.uid()
           and om.status = 'active'
           and om.department = team_announcements.target_department
      )
    )
  );

-- Only founder_admin can create, update/pin, or delete announcements
create policy team_announcements_insert_admin
  on public.team_announcements
  for insert
  to authenticated
  with check (
    public.has_org_role(org_id, array['founder_admin'::public.org_role])
    and author_id = auth.uid()
  );

create policy team_announcements_update_admin
  on public.team_announcements
  for update
  to authenticated
  using (public.has_org_role(org_id, array['founder_admin'::public.org_role]))
  with check (public.has_org_role(org_id, array['founder_admin'::public.org_role]));

create policy team_announcements_delete_admin
  on public.team_announcements
  for delete
  to authenticated
  using (public.has_org_role(org_id, array['founder_admin'::public.org_role]));

-- Notify targeted active team members when an announcement is published
create or replace function public.notify_on_team_announcement()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_member record;
  v_preview text;
begin
  v_preview := left(regexp_replace(new.body, '\s+', ' ', 'g'), 140);

  for v_member in
    select om.user_id
      from public.organization_members om
     where om.org_id = new.org_id
       and om.status = 'active'
       and (new.target_department is null or om.department = new.target_department)
  loop
    perform public.emit_notification(
      new.org_id,
      v_member.user_id,
      new.author_id,
      'team_announcement',
      new.title,
      v_preview,
      '/announcements',
      null,
      new.id
    );
  end loop;

  return new;
end;
$$;

create trigger trg_team_announcements_notify
  after insert on public.team_announcements
  for each row execute function public.notify_on_team_announcement();
