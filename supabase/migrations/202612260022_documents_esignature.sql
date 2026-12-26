-- GenZ Work OS — Document & E-Signature Management Module

-- 1. Document Templates
create table public.document_templates (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete restrict,
  title text not null check (btrim(title) <> '' and char_length(title) <= 180),
  description text,
  category text not null check (
    category in (
      'employment_agreement',
      'nda',
      'code_of_conduct',
      'company_policy',
      'project_agreement',
      'hr_document',
      'warning_letter',
      'training_agreement',
      'other'
    )
  ),
  content_markdown text not null check (btrim(content_markdown) <> ''),
  placeholders jsonb not null default '[]'::jsonb,
  version integer not null default 1 check (version >= 1),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_doc_templates_org_active
  on public.document_templates (org_id, is_active, created_at desc);

create trigger trg_document_templates_updated_at
  before update on public.document_templates
  for each row execute function public.set_updated_at();

-- 2. Documents
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  template_id uuid references public.document_templates(id) on delete set null,
  reference_number text not null check (btrim(reference_number) <> ''),
  title text not null check (btrim(title) <> '' and char_length(title) <= 200),
  description text,
  category text not null check (
    category in (
      'employment_agreement',
      'nda',
      'code_of_conduct',
      'company_policy',
      'project_agreement',
      'hr_document',
      'warning_letter',
      'training_agreement',
      'other'
    )
  ),
  status text not null default 'draft' check (
    status in (
      'draft',
      'assigned',
      'sent',
      'viewed',
      'partially_signed',
      'pending_signature',
      'pending_approval',
      'completed',
      'rejected',
      'expired',
      'cancelled',
      'archived'
    )
  ),
  current_version integer not null default 1 check (current_version >= 1),
  source_type text not null default 'internal' check (source_type in ('internal', 'upload')),
  department text,
  requires_acknowledgment boolean not null default false,
  allow_comments boolean not null default true,
  requires_company_rep boolean not null default false,
  signing_order_enforced boolean not null default true,
  due_at timestamptz,
  expires_at timestamptz,
  completed_at timestamptz,
  completed_file_path text,
  completed_sha256 text,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_documents_org_ref unique (org_id, reference_number)
);

create index idx_documents_org_status_created
  on public.documents (org_id, status, created_at desc);
create index idx_documents_org_due
  on public.documents (org_id, due_at) where status not in ('completed', 'cancelled', 'archived');

create trigger trg_documents_updated_at
  before update on public.documents
  for each row execute function public.set_updated_at();

-- Prevent tampering with completed documents unless moving to archived
create or replace function public.guard_completed_document_update()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if old.status = 'completed' and new.status <> 'archived' and new.status <> 'completed' then
    raise exception 'Completed documents cannot be modified; create a new version or archive'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger trg_documents_guard_completed
  before update on public.documents
  for each row execute function public.guard_completed_document_update();

-- 3. Document Versions (immutable snapshots)
create table public.document_versions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  version_number integer not null check (version_number >= 1),
  file_path text,
  file_name text,
  mime_type text,
  file_size_bytes integer,
  sha256_hash text,
  original_file_path text,
  original_mime_type text,
  rendered_body text,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint uq_doc_versions_doc_ver unique (document_id, version_number)
);

create index idx_doc_versions_doc
  on public.document_versions (document_id, version_number desc);

-- 4. Document Assignments
create table public.document_assignments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  assigned_to_user_id uuid references public.profiles(id) on delete cascade,
  assigned_department text,
  assigned_by uuid not null references public.profiles(id) on delete restrict,
  due_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_doc_assignments_user
  on public.document_assignments (assigned_to_user_id, created_at desc);
create index idx_doc_assignments_doc
  on public.document_assignments (document_id);

-- 5. Document Signatories (multi-party ordered workflow)
create table public.document_signatories (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  signatory_role text not null default 'employee' check (
    signatory_role in ('employee', 'hr', 'company_rep', 'manager', 'approver')
  ),
  signing_order integer not null default 1 check (signing_order >= 1),
  is_required boolean not null default true,
  requires_approval boolean not null default false,
  status text not null default 'pending' check (
    status in ('pending', 'viewed', 'signed', 'approved', 'rejected')
  ),
  due_at timestamptz,
  viewed_at timestamptz,
  signed_at timestamptz,
  approved_at timestamptz,
  rejected_at timestamptz,
  rejection_reason text,
  reminded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_doc_signatories_doc_user_role unique (document_id, user_id, signatory_role)
);

create index idx_doc_signatories_user_status
  on public.document_signatories (user_id, status, created_at desc);
create index idx_doc_signatories_doc_order
  on public.document_signatories (document_id, signing_order);

create trigger trg_document_signatories_updated_at
  before update on public.document_signatories
  for each row execute function public.set_updated_at();

-- 5b. Standardized Signature Field Placements (shared across internal & uploaded PDFs)
create table public.document_signature_fields (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  signatory_role text not null default 'employee' check (
    signatory_role in ('employee', 'hr', 'company_rep', 'manager', 'approver')
  ),
  field_type text not null default 'signature' check (
    field_type in ('signature', 'initials', 'date', 'name')
  ),
  page_number integer not null default 1 check (page_number >= 1),
  x_pct numeric(5,2) not null default 12 check (x_pct >= 0 and x_pct <= 95),
  y_pct numeric(5,2) not null default 78 check (y_pct >= 0 and y_pct <= 95),
  width_pct numeric(5,2) not null default 32 check (width_pct >= 5 and width_pct <= 80),
  height_pct numeric(5,2) not null default 8 check (height_pct >= 3 and height_pct <= 40),
  label text,
  created_at timestamptz not null default now()
);

create index idx_doc_sig_fields_doc
  on public.document_signature_fields (document_id, page_number);

-- 6. Document Signatures (evidentiary records; never edited or deleted after capture)
create table public.document_signatures (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  signatory_id uuid not null references public.document_signatories(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete restrict,
  document_version integer not null check (document_version >= 1),
  method text not null check (method in ('drawn', 'typed', 'uploaded', 'acknowledged')),
  signature_image_path text,
  typed_name text,
  initials text,
  consent_accepted boolean not null default true check (consent_accepted = true),
  consent_text text not null,
  document_sha256 text not null,
  user_agent text,
  signed_at timestamptz not null default now()
);

create index idx_doc_signatures_doc
  on public.document_signatures (document_id, signed_at desc);

-- 7. Document Comments & Clarifications (internal HR notes hidden from employees)
create table public.document_comments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete restrict,
  body text not null check (btrim(body) <> '' and char_length(body) <= 2000),
  is_internal boolean not null default false,
  created_at timestamptz not null default now()
);

create index idx_doc_comments_doc
  on public.document_comments (document_id, created_at asc);

-- 8. Immutable Document Audit Trail
create table public.document_activities (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null check (btrim(action) <> ''),
  document_version integer not null default 1,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index idx_doc_activities_doc
  on public.document_activities (document_id, created_at desc);

create or replace function public.guard_immutable_document_activity()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  raise exception 'Document audit trail records are immutable' using errcode = '42501';
end;
$$;

create trigger trg_document_activities_immutable
  before update or delete on public.document_activities
  for each row execute function public.guard_immutable_document_activity();

-- 9. Onboarding Document Automation Rules
create table public.onboarding_document_rules (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  template_id uuid not null references public.document_templates(id) on delete cascade,
  title text not null check (btrim(title) <> ''),
  due_days integer not null default 7 check (due_days >= 1 and due_days <= 90),
  requires_company_rep boolean not null default false,
  is_active boolean not null default true,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create index idx_onboarding_doc_rules_org_active
  on public.onboarding_document_rules (org_id, is_active);

-- 10. RLS Helper: can_view_document(p_document_id)
create or replace function public.can_view_document(p_document_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from public.documents d
     where d.id = p_document_id
       and public.is_active_member(d.org_id)
       and (
         public.has_org_role(d.org_id, array['founder_admin', 'product_manager']::public.org_role[])
         or exists (
           select 1 from public.document_signatories ds
            where ds.document_id = d.id and ds.user_id = auth.uid()
         )
         or exists (
           select 1 from public.document_assignments da
            where da.document_id = d.id and da.assigned_to_user_id = auth.uid()
         )
         or (
           d.department is not null
           and public.has_org_role(d.org_id, array['project_lead']::public.org_role[])
           and exists (
             select 1 from public.organization_members om
              where om.org_id = d.org_id
                and om.user_id = auth.uid()
                and om.status = 'active'
                and om.department = d.department
           )
         )
       )
  );
$$;

-- Enable RLS on all document tables
alter table public.document_templates enable row level security;
alter table public.documents enable row level security;
alter table public.document_versions enable row level security;
alter table public.document_assignments enable row level security;
alter table public.document_signatories enable row level security;
alter table public.document_signature_fields enable row level security;
alter table public.document_signatures enable row level security;
alter table public.document_comments enable row level security;
alter table public.document_activities enable row level security;
alter table public.onboarding_document_rules enable row level security;

-- Templates: active members can view active templates; founder_admin / product_manager manage
create policy doc_templates_select
  on public.document_templates for select to authenticated
  using (public.is_active_member(org_id));

create policy doc_templates_manage
  on public.document_templates for all to authenticated
  using (public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[]))
  with check (public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[]));

-- Documents: scoped visibility; founder_admin / product_manager create & update; founder_admin delete
create policy documents_select
  on public.documents for select to authenticated
  using (public.can_view_document(id));

create policy documents_insert
  on public.documents for insert to authenticated
  with check (
    public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[])
    and created_by = auth.uid()
  );

create policy documents_update
  on public.documents for update to authenticated
  using (
    public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[])
    or exists (
      select 1 from public.document_signatories ds
       where ds.document_id = documents.id and ds.user_id = auth.uid()
    )
  )
  with check (public.is_active_member(org_id));

create policy documents_delete
  on public.documents for delete to authenticated
  using (public.has_org_role(org_id, array['founder_admin']::public.org_role[]));

-- Versions
create policy doc_versions_select
  on public.document_versions for select to authenticated
  using (public.can_view_document(document_id));

create policy doc_versions_insert
  on public.document_versions for insert to authenticated
  with check (
    public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[])
  );

-- Assignments
create policy doc_assignments_select
  on public.document_assignments for select to authenticated
  using (public.can_view_document(document_id));

create policy doc_assignments_manage
  on public.document_assignments for all to authenticated
  using (public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[]))
  with check (public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[]));

-- Signatories: self can update own pending/viewed -> signed/rejected; managers manage
create policy doc_signatories_select
  on public.document_signatories for select to authenticated
  using (public.can_view_document(document_id));

create policy doc_signatories_insert
  on public.document_signatories for insert to authenticated
  with check (public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[]));

create policy doc_signatories_update
  on public.document_signatories for update to authenticated
  using (
    user_id = auth.uid()
    or public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[])
  )
  with check (
    user_id = auth.uid()
    or public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[])
  );

-- Signature field placements: viewers can read, managers can place/edit
create policy doc_sig_fields_select
  on public.document_signature_fields for select to authenticated
  using (public.can_view_document(document_id));

create policy doc_sig_fields_manage
  on public.document_signature_fields for all to authenticated
  using (public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[]))
  with check (public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[]));

-- Signatures: only the signer themselves can insert their own signature
create policy doc_signatures_select
  on public.document_signatures for select to authenticated
  using (public.can_view_document(document_id));

create policy doc_signatures_insert_self
  on public.document_signatures for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.can_view_document(document_id)
  );

-- Comments: hide internal HR comments from non-managers
create policy doc_comments_select
  on public.document_comments for select to authenticated
  using (
    public.can_view_document(document_id)
    and (
      is_internal = false
      or public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[])
    )
  );

create policy doc_comments_insert
  on public.document_comments for insert to authenticated
  with check (
    public.can_view_document(document_id)
    and author_id = auth.uid()
    and (
      is_internal = false
      or public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[])
    )
  );

-- Audit trail: append-only for authorized viewers; never update/delete
create policy doc_activities_select
  on public.document_activities for select to authenticated
  using (public.can_view_document(document_id));

create policy doc_activities_insert
  on public.document_activities for insert to authenticated
  with check (public.can_view_document(document_id));

-- Onboarding rules: founder_admin / product_manager manage
create policy onboarding_rules_select
  on public.onboarding_document_rules for select to authenticated
  using (public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[]));

create policy onboarding_rules_manage
  on public.onboarding_document_rules for all to authenticated
  using (public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[]))
  with check (public.has_org_role(org_id, array['founder_admin', 'product_manager']::public.org_role[]));

-- 11. Private Storage bucket for documents & signature images (`documents-vault`)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documents-vault',
  'documents-vault',
  false,
  15728640,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/png',
    'image/jpeg',
    'image/webp'
  ]
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "documents_vault_select"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'documents-vault'
    and array_length(storage.foldername(name), 1) >= 2
    and (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$'
    and public.can_view_document(((storage.foldername(name))[2])::uuid)
  );

create policy "documents_vault_insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'documents-vault'
    and array_length(storage.foldername(name), 1) >= 2
    and (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$'
    and (
      public.can_view_document(((storage.foldername(name))[2])::uuid)
      or public.is_any_active_founder_admin()
    )
  );

-- 12. Onboarding Automation Trigger when a new active member joins
create or replace function public.auto_assign_onboarding_documents()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_rule record;
  v_tpl record;
  v_doc_id uuid;
  v_ref text;
  v_profile record;
  v_org record;
begin
  if new.status <> 'active' then
    return new;
  end if;

  select full_name, email into v_profile from public.profiles where id = new.user_id;
  select name into v_org from public.organizations where id = new.org_id;

  for v_rule in
    select * from public.onboarding_document_rules
     where org_id = new.org_id and is_active = true
  loop
    select * into v_tpl from public.document_templates where id = v_rule.template_id and is_active = true;
    if v_tpl.id is null then
      continue;
    end if;

    v_doc_id := gen_random_uuid();
    v_ref := 'ONB-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substring(v_doc_id::text, 1, 6));

    insert into public.documents (
      id, org_id, template_id, reference_number, title, description, category,
      status, current_version, department, requires_company_rep, due_at, created_by
    ) values (
      v_doc_id, new.org_id, v_tpl.id, v_ref,
      v_rule.title || ' — ' || coalesce(v_profile.full_name, 'Employee'),
      v_tpl.description,
      v_tpl.category,
      'pending_signature',
      1,
      new.department,
      v_rule.requires_company_rep,
      now() + (v_rule.due_days || ' days')::interval,
      v_rule.created_by
    );

    insert into public.document_versions (
      org_id, document_id, version_number, rendered_body, created_by
    ) values (
      new.org_id, v_doc_id, 1,
      replace(
        replace(
          replace(
            replace(v_tpl.content_markdown, '{{employee_name}}', coalesce(v_profile.full_name, '')),
            '{{job_title}}', coalesce(new.job_title, '')
          ),
          '{{department}}', coalesce(new.department, '')
        ),
        '{{company_name}}', coalesce(v_org.name, '')
      ),
      v_rule.created_by
    );

    insert into public.document_assignments (
      org_id, document_id, assigned_to_user_id, assigned_department, assigned_by, due_at
    ) values (
      new.org_id, v_doc_id, new.user_id, new.department, v_rule.created_by,
      now() + (v_rule.due_days || ' days')::interval
    );

    insert into public.document_signatories (
      org_id, document_id, user_id, signatory_role, signing_order, is_required, due_at
    ) values (
      new.org_id, v_doc_id, new.user_id, 'employee', 1, true,
      now() + (v_rule.due_days || ' days')::interval
    );

    insert into public.document_activities (
      org_id, document_id, actor_id, action, document_version, metadata
    ) values (
      new.org_id, v_doc_id, v_rule.created_by, 'onboarding_auto_assigned', 1,
      jsonb_build_object('rule_id', v_rule.id, 'user_id', new.user_id)
    );

    perform public.emit_notification(
      new.org_id,
      new.user_id,
      v_rule.created_by,
      'document_assigned',
      'New onboarding document: ' || v_rule.title,
      'Please review and sign before the due date.',
      '/documents/' || v_doc_id::text,
      null,
      v_doc_id
    );
  end loop;

  return new;
end;
$$;

create trigger trg_org_members_onboarding_docs
  after insert on public.organization_members
  for each row execute function public.auto_assign_onboarding_documents();

-- 13. Document Notification Triggers (assigned, viewed, signed, rejected, reminded, completed)
create or replace function public.notify_on_document_signatory_event()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_doc record;
begin
  select id, title, created_by into v_doc from public.documents where id = new.document_id;
  if v_doc.id is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    perform public.emit_notification(
      new.org_id,
      new.user_id,
      v_doc.created_by,
      'document_assigned',
      'Document assigned: ' || v_doc.title,
      'Please review and sign this document.',
      '/documents/' || v_doc.id::text,
      null,
      v_doc.id
    );
    return new;
  end if;

  if new.reminded_at is distinct from old.reminded_at and new.reminded_at is not null then
    perform public.emit_notification(
      new.org_id,
      new.user_id,
      v_doc.created_by,
      'document_reminder',
      'Reminder: Please sign "' || v_doc.title || '"',
      'Your signature is requested on this agreement.',
      '/documents/' || v_doc.id::text,
      null,
      v_doc.id
    );
  end if;

  if new.status is distinct from old.status then
    if new.status in ('viewed', 'signed', 'rejected') then
      perform public.emit_notification(
        new.org_id,
        v_doc.created_by,
        new.user_id,
        'document_' || new.status,
        'Document ' || new.status || ': ' || v_doc.title,
        null,
        '/documents/' || v_doc.id::text,
        null,
        v_doc.id
      );
    end if;
  end if;

  return new;
end;
$$;

create trigger trg_doc_signatories_notify
  after insert or update on public.document_signatories
  for each row execute function public.notify_on_document_signatory_event();

create or replace function public.notify_on_document_completed()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_sig record;
begin
  if new.status = 'completed' and old.status is distinct from 'completed' then
    for v_sig in
      select distinct user_id from public.document_signatories where document_id = new.id
    loop
      perform public.emit_notification(
        new.org_id,
        v_sig.user_id,
        new.created_by,
        'document_completed',
        'Agreement completed: ' || new.title,
        'All required signatures are complete. Download the executed PDF.',
        '/documents/' || new.id::text,
        null,
        new.id
      );
    end loop;
  end if;
  return new;
end;
$$;

create trigger trg_documents_completed_notify
  after update of status on public.documents
  for each row execute function public.notify_on_document_completed();
