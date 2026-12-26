-- Fix INSERT ... RETURNING RLS self-lookup on `public.documents`
-- Mirrors 202612190018_fix_insert_returning_rls.sql:
-- Evaluating row columns directly avoids querying `public.documents` inside
-- `can_view_document(id)` before the newly inserted row is visible in the command snapshot.

drop policy if exists documents_select on public.documents;
create policy documents_select
  on public.documents
  for select
  to authenticated
  using (
    public.is_active_member(org_id)
    and (
      created_by = auth.uid()
      or public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[])
      or exists (
        select 1 from public.document_signatories ds
         where ds.document_id = documents.id and ds.user_id = auth.uid()
      )
      or exists (
        select 1 from public.document_assignments da
         where da.document_id = documents.id and da.assigned_to_user_id = auth.uid()
      )
      or (
        department is not null
        and public.has_org_role(org_id, array['project_lead']::public.org_role[])
        and exists (
          select 1 from public.organization_members om
           where om.org_id = documents.org_id
             and om.user_id = auth.uid()
             and om.status = 'active'
             and om.department = documents.department
        )
      )
    )
  );
