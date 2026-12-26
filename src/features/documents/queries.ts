import { createAvatarUrlMap } from '@/lib/auth/avatars';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export interface DocumentListItem {
  id: string;
  referenceNumber: string;
  title: string;
  category: string;
  status: string;
  sourceType: string;
  currentVersion: number;
  department: string | null;
  dueAt: string | null;
  completedAt: string | null;
  createdAt: string;
  signatoryCount: number;
  signedCount: number;
  mySignatoryStatus: string | null;
  mySigningOrder: number | null;
}

export interface DocumentTemplateItem {
  id: string;
  title: string;
  description: string | null;
  category: string;
  contentMarkdown: string;
  version: number;
  isActive: boolean;
  createdAt: string;
}

export interface OnboardingRuleItem {
  id: string;
  templateId: string;
  templateTitle: string;
  title: string;
  dueDays: number;
  requiresCompanyRep: boolean;
  isActive: boolean;
}

export interface OrgMemberOption {
  userId: string;
  fullName: string;
  email: string;
  role: string;
  department: string | null;
  jobTitle: string | null;
}

export async function listOrgMembersForDocuments(orgId: string): Promise<OrgMemberOption[]> {
  const supabase = await createServerSupabaseClient();
  const { data: members } = await supabase
    .from('organization_members')
    .select('user_id, role, department, job_title')
    .eq('org_id', orgId)
    .eq('status', 'active');

  if (!members || members.length === 0) return [];
  const ids = members.map((m) => m.user_id);
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, full_name, display_name, email')
    .in('id', ids);

  const pMap = new Map((profiles ?? []).map((p) => [p.id, p]));
  return members
    .map((m) => {
      const p = pMap.get(m.user_id);
      return {
        userId: m.user_id,
        fullName: p?.display_name?.trim() || p?.full_name || 'Member',
        email: p?.email ?? '',
        role: m.role,
        department: m.department,
        jobTitle: m.job_title,
      };
    })
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export async function getDocumentsWorkspaceData(orgId: string, userId: string) {
  const supabase = await createServerSupabaseClient();
  const [{ data: docs }, { data: sigs }, { data: templates }, { data: rules }, members] =
    await Promise.all([
      supabase
        .from('documents')
        .select('*')
        .eq('org_id', orgId)
        .order('created_at', { ascending: false })
        .limit(200),
      supabase
        .from('document_signatories')
        .select('document_id, user_id, status, signing_order, is_required')
        .eq('org_id', orgId),
      supabase
        .from('document_templates')
        .select('*')
        .eq('org_id', orgId)
        .order('created_at', { ascending: false }),
      supabase
        .from('onboarding_document_rules')
        .select('*')
        .eq('org_id', orgId)
        .order('created_at', { ascending: false }),
      listOrgMembersForDocuments(orgId),
    ]);

  const sigsByDoc = new Map<
    string,
    Array<{ user_id: string; status: string; signing_order: number; is_required: boolean }>
  >();
  for (const s of sigs ?? []) {
    const arr = sigsByDoc.get(s.document_id) ?? [];
    arr.push(s);
    sigsByDoc.set(s.document_id, arr);
  }

  const nowMs = Date.now();
  const items: DocumentListItem[] = (docs ?? []).map((d) => {
    const docSigs = sigsByDoc.get(d.id) ?? [];
    const required = docSigs.filter((s) => s.is_required);
    const signed = required.filter((s) => s.status === 'signed' || s.status === 'approved');
    const mine = docSigs.find((s) => s.user_id === userId);
    const isOverdue =
      d.due_at &&
      new Date(d.due_at).getTime() < nowMs &&
      !['completed', 'cancelled', 'archived'].includes(d.status);

    return {
      id: d.id,
      referenceNumber: d.reference_number,
      title: d.title,
      category: d.category,
      status: isOverdue && d.status !== 'expired' ? 'expired' : d.status,
      sourceType: d.source_type,
      currentVersion: d.current_version,
      department: d.department,
      dueAt: d.due_at,
      completedAt: d.completed_at,
      createdAt: d.created_at,
      signatoryCount: required.length,
      signedCount: signed.length,
      mySignatoryStatus: mine?.status ?? null,
      mySigningOrder: mine?.signing_order ?? null,
    };
  });

  const stats = {
    total: items.length,
    pendingSignatures: items.filter((i) =>
      ['assigned', 'sent', 'viewed', 'partially_signed', 'pending_signature'].includes(i.status),
    ).length,
    completed: items.filter((i) => i.status === 'completed').length,
    overdue: items.filter((i) => i.status === 'expired').length,
    pendingApproval: items.filter((i) => i.status === 'pending_approval').length,
  };

  const tplMap = new Map((templates ?? []).map((t) => [t.id, t.title]));
  const departments = Array.from(
    new Set(members.map((m) => m.department?.trim()).filter((d): d is string => Boolean(d))),
  ).sort((a, b) => a.localeCompare(b));

  return {
    items,
    stats,
    templates: (templates ?? []).map(
      (t): DocumentTemplateItem => ({
        id: t.id,
        title: t.title,
        description: t.description,
        category: t.category,
        contentMarkdown: t.content_markdown,
        version: t.version,
        isActive: t.is_active,
        createdAt: t.created_at,
      }),
    ),
    onboardingRules: (rules ?? []).map(
      (r): OnboardingRuleItem => ({
        id: r.id,
        templateId: r.template_id,
        templateTitle: tplMap.get(r.template_id) ?? 'Template',
        title: r.title,
        dueDays: r.due_days,
        requiresCompanyRep: r.requires_company_rep,
        isActive: r.is_active,
      }),
    ),
    members,
    departments,
  };
}

export async function getDocumentDetail(orgId: string, userId: string, documentId: string) {
  const supabase = await createServerSupabaseClient();
  const { data: doc } = await supabase
    .from('documents')
    .select('*')
    .eq('id', documentId)
    .eq('org_id', orgId)
    .maybeSingle();

  if (!doc) return null;

  const [
    { data: versions },
    { data: signatories },
    { data: fields },
    { data: signatures },
    { data: comments },
    { data: activities },
  ] = await Promise.all([
    supabase
      .from('document_versions')
      .select('*')
      .eq('document_id', documentId)
      .order('version_number', { ascending: false }),
    supabase
      .from('document_signatories')
      .select('*')
      .eq('document_id', documentId)
      .order('signing_order', { ascending: true }),
    supabase
      .from('document_signature_fields')
      .select('*')
      .eq('document_id', documentId)
      .order('page_number', { ascending: true }),
    supabase
      .from('document_signatures')
      .select('*')
      .eq('document_id', documentId)
      .order('signed_at', { ascending: true }),
    supabase
      .from('document_comments')
      .select('*')
      .eq('document_id', documentId)
      .order('created_at', { ascending: true }),
    supabase
      .from('document_activities')
      .select('*')
      .eq('document_id', documentId)
      .order('created_at', { ascending: false }),
  ]);

  const userIds = Array.from(
    new Set([
      doc.created_by,
      ...(signatories ?? []).map((s) => s.user_id),
      ...(comments ?? []).map((c) => c.author_id),
      ...(activities ?? []).map((a) => a.actor_id).filter((x): x is string => Boolean(x)),
    ]),
  );

  const { data: profiles } =
    userIds.length > 0
      ? await supabase
          .from('profiles')
          .select('id, full_name, display_name, email, avatar_path')
          .in('id', userIds)
      : { data: [] };

  const avatarMap = await createAvatarUrlMap(
    supabase,
    (profiles ?? []).map((p) => p.avatar_path),
  );
  const pMap = new Map(
    (profiles ?? []).map((p) => [
      p.id,
      {
        name: p.display_name?.trim() || p.full_name,
        email: p.email,
        avatarUrl: p.avatar_path ? (avatarMap.get(p.avatar_path) ?? null) : null,
      },
    ]),
  );

  const latestVersion = (versions ?? [])[0] ?? null;
  let pdfPreviewUrl: string | null = null;
  let completedPdfUrl: string | null = null;
  let originalFileUrl: string | null = null;

  if (latestVersion?.file_path) {
    const { data } = await supabase.storage
      .from('documents-vault')
      .createSignedUrl(latestVersion.file_path, 600);
    pdfPreviewUrl = data?.signedUrl ?? null;
  }
  if (doc.completed_file_path) {
    const { data } = await supabase.storage
      .from('documents-vault')
      .createSignedUrl(doc.completed_file_path, 600);
    completedPdfUrl = data?.signedUrl ?? null;
  }
  if (latestVersion?.original_file_path) {
    const { data } = await supabase.storage
      .from('documents-vault')
      .createSignedUrl(latestVersion.original_file_path, 600);
    originalFileUrl = data?.signedUrl ?? null;
  }

  const mySignatory = (signatories ?? []).find((s) => s.user_id === userId) ?? null;
  const minPendingOrder = Math.min(
    ...(signatories ?? [])
      .filter((s) => s.is_required && !['signed', 'approved'].includes(s.status))
      .map((s) => s.signing_order),
    Number.POSITIVE_INFINITY,
  );
  const canISignNow = Boolean(
    mySignatory &&
      ['pending', 'viewed'].includes(mySignatory.status) &&
      !['completed', 'cancelled', 'archived', 'rejected'].includes(doc.status) &&
      (!doc.signing_order_enforced || mySignatory.signing_order <= minPendingOrder),
  );

  return {
    document: doc,
    versions: versions ?? [],
    latestVersion,
    pdfPreviewUrl,
    completedPdfUrl,
    originalFileUrl,
    signatories: (signatories ?? []).map((s) => ({
      ...s,
      userName: pMap.get(s.user_id)?.name ?? 'User',
      userEmail: pMap.get(s.user_id)?.email ?? '',
      avatarUrl: pMap.get(s.user_id)?.avatarUrl ?? null,
    })),
    fields: fields ?? [],
    signatures: signatures ?? [],
    comments: (comments ?? []).map((c) => ({
      ...c,
      authorName: pMap.get(c.author_id)?.name ?? 'User',
      avatarUrl: pMap.get(c.author_id)?.avatarUrl ?? null,
    })),
    activities: (activities ?? []).map((a) => ({
      ...a,
      actorName: a.actor_id ? (pMap.get(a.actor_id)?.name ?? 'User') : 'System',
    })),
    mySignatory,
    canISignNow,
  };
}

export async function getEmployeeDocumentVault(orgId: string, targetUserId: string) {
  const supabase = await createServerSupabaseClient();
  const { data: sigs } = await supabase
    .from('document_signatories')
    .select('document_id, status, signed_at')
    .eq('org_id', orgId)
    .eq('user_id', targetUserId);

  const docIds = Array.from(new Set((sigs ?? []).map((s) => s.document_id)));
  if (docIds.length === 0) return [];

  const { data: docs } = await supabase
    .from('documents')
    .select('id, reference_number, title, category, status, completed_at, due_at, created_at')
    .eq('org_id', orgId)
    .in('id', docIds)
    .order('created_at', { ascending: false });

  const sigMap = new Map((sigs ?? []).map((s) => [s.document_id, s]));
  return (docs ?? []).map((d) => ({
    ...d,
    myStatus: sigMap.get(d.id)?.status ?? 'pending',
    mySignedAt: sigMap.get(d.id)?.signed_at ?? null,
  }));
}
