-- GenZ Work OS — Phase 6: Notifications RLS & Search RPC Grants

revoke all on public.notifications from anon;
alter table public.notifications enable row level security;
alter table public.notifications force row level security;

create policy "notifications_select_own"
  on public.notifications for select to authenticated
  using (recipient_id = auth.uid() and public.is_active_member(org_id));

create policy "notifications_update_own"
  on public.notifications for update to authenticated
  using (recipient_id = auth.uid() and public.is_active_member(org_id))
  with check (recipient_id = auth.uid() and public.is_active_member(org_id));

create policy "notifications_delete_own"
  on public.notifications for delete to authenticated
  using (recipient_id = auth.uid() and public.is_active_member(org_id));

-- Lock down search_workspace to authenticated callers only
revoke all on function public.search_workspace(text, integer) from public, anon;
grant execute on function public.search_workspace(text, integer) to authenticated;
