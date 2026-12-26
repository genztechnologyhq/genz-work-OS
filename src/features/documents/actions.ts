'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import {
  convertDocxToPdf,
  computeSha256,
  extractDocxTextFallback,
  renderTextDocumentToPdf,
  resolveTemplatePlaceholders,
  stampSignaturesOnPdf,
} from '@/features/documents/pdf';
import {
  assignDocumentSchema,
  createInternalDocumentSchema,
  createOnboardingRuleSchema,
  createTemplateSchema,
  DOCUMENT_CATEGORY_LABELS,
  documentCommentSchema,
  reviewSignatorySchema,
  signDocumentSchema,
  type AssignDocumentInput,
  type CreateInternalDocumentInput,
  type CreateTemplateInput,
  type DocumentCategory,
  type SignDocumentInput,
} from '@/features/documents/schemas';
import {
  canApproveDocuments,
  canDeleteDocuments,
  canManageDocuments,
} from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';
import { fail, mapPostgresError, ok, type ActionResult } from '@/lib/errors';
import { sanitizeFileName } from '@/lib/files';
import { createServerSupabaseClient } from '@/lib/supabase/server';

const MAX_DOC_BYTES = 15 * 1024 * 1024;
const PDF_MIME = 'application/pdf';
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

function makeReferenceNumber(prefix = 'DOC'): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${date}-${rand}`;
}

function sniffDocumentMime(bytes: Uint8Array): 'pdf' | 'docx' | null {
  if (bytes.length < 4) return null;
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return 'pdf';
  }
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
    return 'docx';
  }
  return null;
}

function parseDataUrl(dataUrl: string): { bytes: Uint8Array; mime: string } | null {
  const match = /^data:(image\/png|image\/jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) return null;
  return {
    mime: match[1]!,
    bytes: Buffer.from(match[2]!, 'base64'),
  };
}

export async function createTemplateAction(
  input: CreateTemplateInput,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  if (!canManageDocuments(ctx.membership)) {
    return fail('FORBIDDEN', 'Only Admins or HR/Product Managers can create templates.');
  }

  const parsed = createTemplateSchema.safeParse(input);
  if (!parsed.success) {
    return fail('VALIDATION', 'Check template details.', z.flattenError(parsed.error).fieldErrors);
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('document_templates')
    .insert({
      org_id: ctx.organization.id,
      created_by: ctx.userId,
      title: parsed.data.title,
      description: parsed.data.description || null,
      category: parsed.data.category,
      content_markdown: parsed.data.contentMarkdown,
    })
    .select('id')
    .single();

  if (error || !data) return mapPostgresError(error);
  revalidatePath('/documents');
  return ok({ id: data.id });
}

export async function createInternalDocumentAction(
  input: CreateInternalDocumentInput,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  if (!canManageDocuments(ctx.membership)) {
    return fail('FORBIDDEN', 'Only Admins or HR/Product Managers can create documents.');
  }

  const parsed = createInternalDocumentSchema.safeParse(input);
  if (!parsed.success) {
    return fail('VALIDATION', 'Check document fields.', z.flattenError(parsed.error).fieldErrors);
  }

  const supabase = await createServerSupabaseClient();
  const firstUserId = parsed.data.signatories[0]?.userId;
  let resolvedBody = parsed.data.bodyText;

  if (firstUserId) {
    const [{ data: profile }, { data: member }] = await Promise.all([
      supabase.from('profiles').select('id, full_name').eq('id', firstUserId).maybeSingle(),
      supabase
        .from('organization_members')
        .select('department, job_title, joined_at')
        .eq('org_id', ctx.organization.id)
        .eq('user_id', firstUserId)
        .maybeSingle(),
    ]);

    resolvedBody = resolveTemplatePlaceholders(resolvedBody, {
      employee_name: profile?.full_name ?? '',
      employee_id: firstUserId.slice(0, 8).toUpperCase(),
      job_title: member?.job_title ?? '',
      department: member?.department ?? parsed.data.department ?? '',
      start_date: member?.joined_at ?? '',
      company_name: ctx.organization.name,
      agreement_date: new Date().toISOString().slice(0, 10),
    });
  } else {
    resolvedBody = resolveTemplatePlaceholders(resolvedBody, {
      company_name: ctx.organization.name,
      agreement_date: new Date().toISOString().slice(0, 10),
    });
  }

  const ref = makeReferenceNumber('DOC');
  const pdfBytes = await renderTextDocumentToPdf({
    title: parsed.data.title,
    referenceNumber: ref,
    categoryLabel: DOCUMENT_CATEGORY_LABELS[parsed.data.category as DocumentCategory],
    bodyText: resolvedBody,
    companyName: ctx.organization.name,
  });
  const sha256 = computeSha256(pdfBytes);

  const status =
    parsed.data.signatories.length > 0 && parsed.data.publishImmediately
      ? 'pending_signature'
      : parsed.data.signatories.length > 0
        ? 'assigned'
        : 'draft';

  const docId = crypto.randomUUID();
  const { error } = await supabase.from('documents').insert({
    id: docId,
    org_id: ctx.organization.id,
    template_id: parsed.data.templateId || null,
    reference_number: ref,
    title: parsed.data.title,
    description: parsed.data.description || null,
    category: parsed.data.category,
    status,
    source_type: 'internal',
    department: parsed.data.department || null,
    requires_acknowledgment: parsed.data.requiresAcknowledgment,
    allow_comments: parsed.data.allowComments,
    requires_company_rep: parsed.data.requiresCompanyRep,
    signing_order_enforced: parsed.data.signingOrderEnforced,
    due_at: parsed.data.dueAt || null,
    expires_at: parsed.data.expiresAt || null,
    created_by: ctx.userId,
  });

  if (error) return mapPostgresError(error);

  const filePath = `${ctx.organization.id}/${docId}/v1-${sanitizeFileName(parsed.data.title)}.pdf`;
  const { error: uploadErr } = await supabase.storage
    .from('documents-vault')
    .upload(filePath, pdfBytes, { contentType: PDF_MIME, upsert: false });

  if (uploadErr) {
    await supabase.from('documents').delete().eq('id', docId);
    return fail('INTERNAL', `Storage upload failed: ${uploadErr.message}`);
  }

  const { error: verErr } = await supabase.from('document_versions').insert({
    org_id: ctx.organization.id,
    document_id: docId,
    version_number: 1,
    file_path: filePath,
    file_name: `${ref}.pdf`,
    mime_type: PDF_MIME,
    file_size_bytes: pdfBytes.length,
    sha256_hash: sha256,
    rendered_body: resolvedBody,
    created_by: ctx.userId,
  });

  if (verErr) {
    await supabase.storage.from('documents-vault').remove([filePath]);
    await supabase.from('documents').delete().eq('id', docId);
    return mapPostgresError(verErr);
  }

  if (parsed.data.fields.length > 0) {
    const { error: fieldsErr } = await supabase.from('document_signature_fields').insert(
      parsed.data.fields.map((f) => ({
        org_id: ctx.organization.id,
        document_id: docId,
        signatory_role: f.signatoryRole,
        field_type: f.fieldType,
        page_number: f.pageNumber,
        x_pct: f.xPct,
        y_pct: f.yPct,
        width_pct: f.widthPct,
        height_pct: f.heightPct,
        label: f.label || null,
      })),
    );
    if (fieldsErr) {
      await supabase.storage.from('documents-vault').remove([filePath]);
      await supabase.from('documents').delete().eq('id', docId);
      return mapPostgresError(fieldsErr);
    }
  }

  if (parsed.data.signatories.length > 0) {
    const { error: assignErr } = await supabase.from('document_assignments').insert(
      parsed.data.signatories.map((s) => ({
        org_id: ctx.organization.id,
        document_id: docId,
        assigned_to_user_id: s.userId,
        assigned_department: parsed.data.department || null,
        assigned_by: ctx.userId,
        due_at: s.dueAt || parsed.data.dueAt || null,
      })),
    );
    if (assignErr) {
      await supabase.storage.from('documents-vault').remove([filePath]);
      await supabase.from('documents').delete().eq('id', docId);
      return mapPostgresError(assignErr);
    }

    const { error: sigErr } = await supabase.from('document_signatories').insert(
      parsed.data.signatories.map((s) => ({
        org_id: ctx.organization.id,
        document_id: docId,
        user_id: s.userId,
        signatory_role: s.signatoryRole,
        signing_order: s.signingOrder,
        is_required: s.isRequired,
        requires_approval: s.requiresApproval,
        due_at: s.dueAt || parsed.data.dueAt || null,
      })),
    );
    if (sigErr) {
      await supabase.storage.from('documents-vault').remove([filePath]);
      await supabase.from('documents').delete().eq('id', docId);
      return mapPostgresError(sigErr);
    }
  }

  const { error: actErr } = await supabase.from('document_activities').insert({
    org_id: ctx.organization.id,
    document_id: docId,
    actor_id: ctx.userId,
    action: 'document_created_internal',
    document_version: 1,
    metadata: { reference_number: ref, sha256 },
  });
  if (actErr) return mapPostgresError(actErr);

  revalidatePath('/documents');
  return ok({ id: docId });
}

export async function uploadExternalDocumentAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  if (!canManageDocuments(ctx.membership)) {
    return fail('FORBIDDEN', 'Only Admins or HR/Product Managers can upload documents.');
  }

  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) {
    return fail('VALIDATION', 'Please select a PDF or DOCX file.');
  }
  if (file.size > MAX_DOC_BYTES) {
    return fail('VALIDATION', 'File exceeds the 15 MB upload limit.');
  }

  const rawBytes = new Uint8Array(await file.arrayBuffer());
  const detected = sniffDocumentMime(rawBytes);
  if (!detected) {
    return fail('VALIDATION', 'Only valid PDF or DOCX files are supported.');
  }

  const title = String(formData.get('title') ?? '').trim() || file.name.replace(/\.[^.]+$/, '');
  const category = (String(formData.get('category') ?? 'other') || 'other') as DocumentCategory;
  const description = String(formData.get('description') ?? '').trim() || null;
  const department = String(formData.get('department') ?? '').trim() || null;
  const dueAt = String(formData.get('dueAt') ?? '').trim() || null;
  const signatoriesJson = String(formData.get('signatoriesJson') ?? '[]');
  const fieldsJson = String(formData.get('fieldsJson') ?? '[]');

  let signatories: AssignDocumentInput['signatories'] = [];
  let fields: CreateInternalDocumentInput['fields'] = [];
  try {
    signatories = JSON.parse(signatoriesJson) as AssignDocumentInput['signatories'];
    fields = JSON.parse(fieldsJson) as CreateInternalDocumentInput['fields'];
  } catch {
    return fail('VALIDATION', 'Invalid signatories or signature fields payload.');
  }

  const ref = makeReferenceNumber('UPL');
  const supabase = await createServerSupabaseClient();
  const status = signatories.length > 0 ? 'pending_signature' : 'draft';

  const docId = crypto.randomUUID();
  const { error } = await supabase.from('documents').insert({
    id: docId,
    org_id: ctx.organization.id,
    reference_number: ref,
    title,
    description,
    category,
    status,
    source_type: 'upload',
    department,
    due_at: dueAt,
    created_by: ctx.userId,
  });

  if (error) return mapPostgresError(error);

  const safeName = sanitizeFileName(file.name);
  const origPath = `${ctx.organization.id}/${docId}/v1-orig-${safeName}`;
  const origMime = detected === 'pdf' ? PDF_MIME : DOCX_MIME;

  const { error: origErr } = await supabase.storage
    .from('documents-vault')
    .upload(origPath, rawBytes, { contentType: origMime, upsert: false });

  if (origErr) {
    await supabase.from('documents').delete().eq('id', docId);
    return fail('INTERNAL', `Storage upload failed: ${origErr.message}`);
  }

  let pdfBytes: Uint8Array = rawBytes;
  let pdfPath = origPath;
  const uploadedPaths = [origPath];
  if (detected === 'docx') {
    pdfBytes = await convertDocxToPdf({
      title,
      referenceNumber: ref,
      categoryLabel: DOCUMENT_CATEGORY_LABELS[category] ?? 'Document',
      companyName: ctx.organization.name,
      docxBytes: rawBytes,
    });
    pdfPath = `${ctx.organization.id}/${docId}/v1-converted.pdf`;
    const { error: pdfErr } = await supabase.storage
      .from('documents-vault')
      .upload(pdfPath, pdfBytes, { contentType: PDF_MIME, upsert: false });
    if (pdfErr) {
      await supabase.storage.from('documents-vault').remove(uploadedPaths);
      await supabase.from('documents').delete().eq('id', docId);
      return fail('INTERNAL', `Converted PDF upload failed: ${pdfErr.message}`);
    }
    uploadedPaths.push(pdfPath);
  }

  const sha256 = computeSha256(pdfBytes);

  const { error: verErr } = await supabase.from('document_versions').insert({
    org_id: ctx.organization.id,
    document_id: docId,
    version_number: 1,
    file_path: pdfPath,
    file_name: `${ref}.pdf`,
    mime_type: PDF_MIME,
    file_size_bytes: pdfBytes.length,
    sha256_hash: sha256,
    original_file_path: origPath,
    original_mime_type: origMime,
    created_by: ctx.userId,
  });
  if (verErr) {
    await supabase.storage.from('documents-vault').remove(uploadedPaths);
    await supabase.from('documents').delete().eq('id', docId);
    return mapPostgresError(verErr);
  }

  if (fields.length > 0) {
    const { error: fieldsErr } = await supabase.from('document_signature_fields').insert(
      fields.map((f) => ({
        org_id: ctx.organization.id,
        document_id: docId,
        signatory_role: f.signatoryRole,
        field_type: f.fieldType,
        page_number: f.pageNumber,
        x_pct: f.xPct,
        y_pct: f.yPct,
        width_pct: f.widthPct,
        height_pct: f.heightPct,
        label: f.label || null,
      })),
    );
    if (fieldsErr) {
      await supabase.storage.from('documents-vault').remove(uploadedPaths);
      await supabase.from('documents').delete().eq('id', docId);
      return mapPostgresError(fieldsErr);
    }
  }

  if (signatories.length > 0) {
    const { error: assignErr } = await supabase.from('document_assignments').insert(
      signatories.map((s) => ({
        org_id: ctx.organization.id,
        document_id: docId,
        assigned_to_user_id: s.userId,
        assigned_department: department,
        assigned_by: ctx.userId,
        due_at: s.dueAt || dueAt,
      })),
    );
    if (assignErr) {
      await supabase.storage.from('documents-vault').remove(uploadedPaths);
      await supabase.from('documents').delete().eq('id', docId);
      return mapPostgresError(assignErr);
    }

    const { error: sigErr } = await supabase.from('document_signatories').insert(
      signatories.map((s) => ({
        org_id: ctx.organization.id,
        document_id: docId,
        user_id: s.userId,
        signatory_role: s.signatoryRole,
        signing_order: s.signingOrder,
        is_required: s.isRequired,
        requires_approval: s.requiresApproval,
        due_at: s.dueAt || dueAt,
      })),
    );
    if (sigErr) {
      await supabase.storage.from('documents-vault').remove(uploadedPaths);
      await supabase.from('documents').delete().eq('id', docId);
      return mapPostgresError(sigErr);
    }
  }

  const { error: actErr } = await supabase.from('document_activities').insert({
    org_id: ctx.organization.id,
    document_id: docId,
    actor_id: ctx.userId,
    action: 'document_uploaded_external',
    document_version: 1,
    metadata: { format: detected, original_name: safeName, sha256 },
  });
  if (actErr) return mapPostgresError(actErr);

  revalidatePath('/documents');
  return ok({ id: docId });
}

export async function assignDocumentAction(
  input: AssignDocumentInput,
): Promise<ActionResult<{ assigned: number }>> {
  const ctx = await requireActiveMember();
  if (!canManageDocuments(ctx.membership)) {
    return fail('FORBIDDEN', 'Only Admins or HR/Product Managers can assign documents.');
  }

  const parsed = assignDocumentSchema.safeParse(input);
  if (!parsed.success) {
    return fail('VALIDATION', 'Check assignment details.', z.flattenError(parsed.error).fieldErrors);
  }

  const supabase = await createServerSupabaseClient();
  const { error: assignErr } = await supabase.from('document_assignments').insert(
    parsed.data.signatories.map((s) => ({
      org_id: ctx.organization.id,
      document_id: parsed.data.documentId,
      assigned_to_user_id: s.userId,
      assigned_department: parsed.data.department || null,
      assigned_by: ctx.userId,
      due_at: s.dueAt || parsed.data.dueAt || null,
    })),
  );
  if (assignErr) return mapPostgresError(assignErr);

  const { error: sigErr } = await supabase.from('document_signatories').upsert(
    parsed.data.signatories.map((s) => ({
      org_id: ctx.organization.id,
      document_id: parsed.data.documentId,
      user_id: s.userId,
      signatory_role: s.signatoryRole,
      signing_order: s.signingOrder,
      is_required: s.isRequired,
      requires_approval: s.requiresApproval,
      due_at: s.dueAt || parsed.data.dueAt || null,
    })),
    { onConflict: 'document_id,user_id,signatory_role' },
  );
  if (sigErr) return mapPostgresError(sigErr);

  const { error: docErr } = await supabase
    .from('documents')
    .update({ status: 'pending_signature', due_at: parsed.data.dueAt || null })
    .eq('id', parsed.data.documentId)
    .eq('org_id', ctx.organization.id);
  if (docErr) return mapPostgresError(docErr);

  const { error: actErr } = await supabase.from('document_activities').insert({
    org_id: ctx.organization.id,
    document_id: parsed.data.documentId,
    actor_id: ctx.userId,
    action: 'document_assigned',
    metadata: { count: parsed.data.signatories.length },
  });
  if (actErr) return mapPostgresError(actErr);

  revalidatePath(`/documents/${parsed.data.documentId}`);
  revalidatePath('/documents');
  return ok({ assigned: parsed.data.signatories.length });
}

export async function markDocumentViewedAction(documentId: string): Promise<void> {
  const ctx = await requireActiveMember();
  const supabase = await createServerSupabaseClient();
  const { data: sig } = await supabase
    .from('document_signatories')
    .select('id, status')
    .eq('document_id', documentId)
    .eq('user_id', ctx.userId)
    .maybeSingle();

  if (!sig || sig.status !== 'pending') return;

  await supabase
    .from('document_signatories')
    .update({ status: 'viewed', viewed_at: new Date().toISOString() })
    .eq('id', sig.id);

  await supabase.from('document_activities').insert({
    org_id: ctx.organization.id,
    document_id: documentId,
    actor_id: ctx.userId,
    action: 'document_viewed',
  });
}

export async function signDocumentAction(
  input: SignDocumentInput,
): Promise<ActionResult<{ completed: boolean }>> {
  const ctx = await requireActiveMember();
  const parsed = signDocumentSchema.safeParse(input);
  if (!parsed.success) {
    return fail('VALIDATION', 'Electronic signature and consent are required.');
  }
  if (parsed.data.method === 'typed' && (parsed.data.typedName ?? '').trim().length < 2) {
    return fail('VALIDATION', 'Please enter your full name to sign this agreement.');
  }

  const supabase = await createServerSupabaseClient();
  const { data: doc } = await supabase
    .from('documents')
    .select('*')
    .eq('id', parsed.data.documentId)
    .eq('org_id', ctx.organization.id)
    .maybeSingle();

  if (!doc) return fail('NOT_FOUND', 'Document not found.');
  if (['completed', 'cancelled', 'archived', 'rejected'].includes(doc.status)) {
    return fail('CONFLICT', `Document cannot be signed in status "${doc.status}".`);
  }

  const { data: allSigs } = await supabase
    .from('document_signatories')
    .select('*')
    .eq('document_id', doc.id)
    .order('signing_order', { ascending: true });

  const mySig = (allSigs ?? []).find((s) => s.user_id === ctx.userId);
  if (!mySig) return fail('FORBIDDEN', 'You are not a designated signatory on this document.');
  if (!['pending', 'viewed'].includes(mySig.status)) {
    return fail('CONFLICT', 'You have already completed your signature action.');
  }

  if (doc.signing_order_enforced) {
    const blocking = (allSigs ?? []).find(
      (s) =>
        s.is_required &&
        s.signing_order < mySig.signing_order &&
        !['signed', 'approved'].includes(s.status),
    );
    if (blocking) {
      return fail('CONFLICT', 'Waiting for an earlier signatory in the signing order.');
    }
  }

  const { data: latestVersion } = await supabase
    .from('document_versions')
    .select('*')
    .eq('document_id', doc.id)
    .eq('version_number', doc.current_version)
    .maybeSingle();

  let sigImagePath: string | null = null;
  if (parsed.data.signatureDataUrl) {
    const img = parseDataUrl(parsed.data.signatureDataUrl);
    if (!img) return fail('VALIDATION', 'Invalid signature image format (PNG or JPEG required).');
    sigImagePath = `${ctx.organization.id}/${doc.id}/sig-${mySig.id}-${Date.now()}.${img.mime === 'image/jpeg' ? 'jpg' : 'png'}`;
    const { error: sigUpErr } = await supabase.storage
      .from('documents-vault')
      .upload(sigImagePath, img.bytes, { contentType: img.mime, upsert: false });
    if (sigUpErr) return fail('INTERNAL', `Signature upload failed: ${sigUpErr.message}`);
  }

  const nowIso = new Date().toISOString();
  const resolvedTypedName = parsed.data.typedName?.trim() || ctx.profile.full_name;
  const resolvedFilledDate = parsed.data.filledDate?.trim() || nowIso.slice(0, 10);

  const { error: insertSigErr } = await supabase.from('document_signatures').insert({
    org_id: ctx.organization.id,
    document_id: doc.id,
    signatory_id: mySig.id,
    user_id: ctx.userId,
    document_version: doc.current_version,
    method: parsed.data.method,
    signature_image_path: sigImagePath,
    typed_name: resolvedTypedName,
    initials: parsed.data.initials?.trim() || null,
    consent_accepted: true,
    consent_text: parsed.data.consentText,
    document_sha256: latestVersion?.sha256_hash ?? 'unhashed',
  });

  if (insertSigErr) return mapPostgresError(insertSigErr);

  const { error: updSigErr } = await supabase
    .from('document_signatories')
    .update({ status: 'signed', signed_at: nowIso })
    .eq('id', mySig.id);
  if (updSigErr) return mapPostgresError(updSigErr);

  const { error: actSigErr } = await supabase.from('document_activities').insert({
    org_id: ctx.organization.id,
    document_id: doc.id,
    actor_id: ctx.userId,
    action: 'document_signed',
    document_version: doc.current_version,
    metadata: {
      method: parsed.data.method,
      signatory_role: mySig.signatory_role,
      signatory_id: mySig.id,
      typed_name: resolvedTypedName,
      filled_date: resolvedFilledDate,
    },
  });
  if (actSigErr) return mapPostgresError(actSigErr);

  // Check if all required signatories have now signed/approved
  const remaining = (allSigs ?? []).filter(
    (s) => s.id !== mySig.id && s.is_required && !['signed', 'approved'].includes(s.status),
  );

  if (remaining.length === 0 && latestVersion?.file_path) {
    const { data: baseBlob } = await supabase.storage
      .from('documents-vault')
      .download(latestVersion.file_path);

    if (baseBlob) {
      const [{ data: sigRecords }, { data: fields }, { data: profiles }, { data: signActivities }] =
        await Promise.all([
          supabase
            .from('document_signatures')
            .select('*')
            .eq('document_id', doc.id)
            .order('signed_at', { ascending: true }),
          supabase.from('document_signature_fields').select('*').eq('document_id', doc.id),
          supabase
            .from('profiles')
            .select('id, full_name')
            .in(
              'id',
              (allSigs ?? []).map((s) => s.user_id),
            ),
          supabase
            .from('document_activities')
            .select('actor_id, metadata')
            .eq('document_id', doc.id)
            .eq('action', 'document_signed'),
        ]);

      const pMap = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));
      const sigRoleMap = new Map((allSigs ?? []).map((s) => [s.id, s.signatory_role]));
      const filledDateBySignatory = new Map<string, string>();
      const filledDateByActor = new Map<string, string>();
      for (const act of signActivities ?? []) {
        const meta = (act.metadata ?? {}) as Record<string, unknown>;
        const fd = typeof meta.filled_date === 'string' ? meta.filled_date : null;
        if (!fd) continue;
        if (typeof meta.signatory_id === 'string') {
          filledDateBySignatory.set(meta.signatory_id, fd);
        }
        if (act.actor_id) {
          filledDateByActor.set(act.actor_id, fd);
        }
      }

      const stampInputs = await Promise.all(
        (sigRecords ?? []).map(async (rec) => {
          let signatureImageBytes: Uint8Array | null = null;
          let signatureImageMime: string | null = null;
          if (rec.signature_image_path) {
            const { data: imgBlob } = await supabase.storage
              .from('documents-vault')
              .download(rec.signature_image_path);
            if (imgBlob) {
              signatureImageBytes = new Uint8Array(await imgBlob.arrayBuffer());
              signatureImageMime = rec.signature_image_path.endsWith('.jpg')
                ? 'image/jpeg'
                : 'image/png';
            }
          }
          const filledDate =
            filledDateBySignatory.get(rec.signatory_id) ??
            filledDateByActor.get(rec.user_id) ??
            (rec.signatory_id === mySig.id ? resolvedFilledDate : rec.signed_at.slice(0, 10));
          return {
            signerName: pMap.get(rec.user_id) ?? 'Signer',
            signatoryRole: sigRoleMap.get(rec.signatory_id) ?? 'employee',
            method: rec.method,
            typedName: rec.typed_name,
            initials: rec.initials,
            filledDate,
            signedAtIso: rec.signed_at,
            signatureImageBytes,
            signatureImageMime,
          };
        }),
      );

      const { pdfBytes, sha256 } = await stampSignaturesOnPdf({
        basePdfBytes: new Uint8Array(await baseBlob.arrayBuffer()),
        documentTitle: doc.title,
        referenceNumber: doc.reference_number,
        version: doc.current_version,
        signatures: stampInputs,
        fields: (fields ?? []).map((f) => ({
          signatoryRole: f.signatory_role,
          fieldType: f.field_type,
          pageNumber: f.page_number,
          xPct: Number(f.x_pct),
          yPct: Number(f.y_pct),
          widthPct: Number(f.width_pct),
          heightPct: Number(f.height_pct),
        })),
      });

      const completedPath = `${ctx.organization.id}/${doc.id}/executed-v${doc.current_version}.pdf`;
      const { error: compUpErr } = await supabase.storage
        .from('documents-vault')
        .upload(completedPath, pdfBytes, { contentType: PDF_MIME, upsert: true });
      if (compUpErr) return fail('INTERNAL', `Final PDF upload failed: ${compUpErr.message}`);

      const { error: compDocErr } = await supabase
        .from('documents')
        .update({
          status: 'completed',
          completed_at: nowIso,
          completed_file_path: completedPath,
          completed_sha256: sha256,
        })
        .eq('id', doc.id);
      if (compDocErr) return mapPostgresError(compDocErr);

      await supabase.from('document_activities').insert({
        org_id: ctx.organization.id,
        document_id: doc.id,
        actor_id: ctx.userId,
        action: 'document_completed',
        document_version: doc.current_version,
        metadata: { completed_sha256: sha256 },
      });

      revalidatePath(`/documents/${doc.id}`);
      revalidatePath('/documents');
      return ok({ completed: true });
    }
  }

  const nextStatus = remaining.some((s) => s.requires_approval)
    ? 'pending_approval'
    : 'partially_signed';
  await supabase.from('documents').update({ status: nextStatus }).eq('id', doc.id);

  revalidatePath(`/documents/${doc.id}`);
  revalidatePath('/documents');
  return ok({ completed: false });
}

export async function reviewSignatoryAction(
  input: z.infer<typeof reviewSignatorySchema>,
): Promise<ActionResult<{ status: string }>> {
  const ctx = await requireActiveMember();
  if (!canApproveDocuments(ctx.membership)) {
    return fail('FORBIDDEN', 'Only Managers or Admins can approve or reject documents.');
  }

  const parsed = reviewSignatorySchema.safeParse(input);
  if (!parsed.success) return fail('VALIDATION', 'Invalid review request.');

  const supabase = await createServerSupabaseClient();
  const nextStatus = parsed.data.decision === 'approve' ? 'approved' : 'rejected';

  if (parsed.data.decision === 'reject') {
    await supabase
      .from('documents')
      .update({ status: 'rejected' })
      .eq('id', parsed.data.documentId)
      .eq('org_id', ctx.organization.id);
  }

  await supabase.from('document_activities').insert({
    org_id: ctx.organization.id,
    document_id: parsed.data.documentId,
    actor_id: ctx.userId,
    action: parsed.data.decision === 'approve' ? 'document_approved' : 'document_rejected',
    metadata: { reason: parsed.data.reason || null },
  });

  revalidatePath(`/documents/${parsed.data.documentId}`);
  revalidatePath('/documents');
  return ok({ status: nextStatus });
}

export async function addDocumentCommentAction(
  input: z.infer<typeof documentCommentSchema>,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  const parsed = documentCommentSchema.safeParse(input);
  if (!parsed.success) return fail('VALIDATION', 'Comment cannot be empty.');

  const isInternal = parsed.data.isInternal && canManageDocuments(ctx.membership);
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('document_comments')
    .insert({
      org_id: ctx.organization.id,
      document_id: parsed.data.documentId,
      author_id: ctx.userId,
      body: parsed.data.body,
      is_internal: isInternal,
    })
    .select('id')
    .single();

  if (error || !data) return mapPostgresError(error);
  revalidatePath(`/documents/${parsed.data.documentId}`);
  return ok({ id: data.id });
}

export async function sendDocumentReminderAction(
  documentId: string,
): Promise<ActionResult<{ reminded: number }>> {
  const ctx = await requireActiveMember();
  if (!canManageDocuments(ctx.membership)) {
    return fail('FORBIDDEN', 'Only Admins or HR/Product Managers can send reminders.');
  }

  const supabase = await createServerSupabaseClient();
  const { data: doc } = await supabase
    .from('documents')
    .select('id, title')
    .eq('id', documentId)
    .eq('org_id', ctx.organization.id)
    .maybeSingle();
  if (!doc) return fail('NOT_FOUND', 'Document not found.');

  const { data: pending } = await supabase
    .from('document_signatories')
    .select('id, user_id')
    .eq('document_id', documentId)
    .in('status', ['pending', 'viewed']);

  for (const s of pending ?? []) {
    await supabase
      .from('document_signatories')
      .update({ reminded_at: new Date().toISOString() })
      .eq('id', s.id);
  }

  await supabase.from('document_activities').insert({
    org_id: ctx.organization.id,
    document_id: documentId,
    actor_id: ctx.userId,
    action: 'reminder_sent',
    metadata: { count: (pending ?? []).length },
  });

  revalidatePath(`/documents/${documentId}`);
  return ok({ reminded: (pending ?? []).length });
}

export async function cancelOrArchiveDocumentAction(
  documentId: string,
  action: 'cancel' | 'archive',
): Promise<ActionResult<{ status: string }>> {
  const ctx = await requireActiveMember();
  if (!canDeleteDocuments(ctx.membership)) {
    return fail('FORBIDDEN', 'Only Admins can cancel or archive documents.');
  }

  const nextStatus = action === 'cancel' ? 'cancelled' : 'archived';
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('documents')
    .update({ status: nextStatus })
    .eq('id', documentId)
    .eq('org_id', ctx.organization.id);

  if (error) return mapPostgresError(error);

  await supabase.from('document_activities').insert({
    org_id: ctx.organization.id,
    document_id: documentId,
    actor_id: ctx.userId,
    action: action === 'cancel' ? 'document_cancelled' : 'document_archived',
  });

  revalidatePath(`/documents/${documentId}`);
  revalidatePath('/documents');
  return ok({ status: nextStatus });
}

export async function deleteDocumentAction(
  documentId: string,
): Promise<ActionResult<{ deleted: true }>> {
  const ctx = await requireActiveMember();
  if (!canDeleteDocuments(ctx.membership)) {
    return fail('FORBIDDEN', 'Only Admins can delete documents.');
  }

  const supabase = await createServerSupabaseClient();
  const { data: doc } = await supabase
    .from('documents')
    .select('id, status')
    .eq('id', documentId)
    .eq('org_id', ctx.organization.id)
    .maybeSingle();

  if (!doc) return fail('NOT_FOUND', 'Document not found.');
  if (doc.status === 'completed') {
    return fail('CONFLICT', 'Completed agreements cannot be deleted; archive them instead.');
  }

  const { data: versions } = await supabase
    .from('document_versions')
    .select('file_path, original_file_path')
    .eq('document_id', documentId);

  const paths = (versions ?? [])
    .flatMap((v) => [v.file_path, v.original_file_path])
    .filter((p): p is string => Boolean(p));

  if (paths.length > 0) {
    await supabase.storage.from('documents-vault').remove(paths);
  }

  const { error } = await supabase
    .from('documents')
    .delete()
    .eq('id', documentId)
    .eq('org_id', ctx.organization.id);

  if (error) return mapPostgresError(error);

  revalidatePath('/documents');
  return ok({ deleted: true });
}

export async function createOnboardingRuleAction(
  input: z.infer<typeof createOnboardingRuleSchema>,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  if (!canManageDocuments(ctx.membership)) {
    return fail('FORBIDDEN', 'Only Admins or HR/Product Managers can configure onboarding rules.');
  }

  const parsed = createOnboardingRuleSchema.safeParse(input);
  if (!parsed.success) return fail('VALIDATION', 'Check onboarding rule fields.');

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('onboarding_document_rules')
    .insert({
      org_id: ctx.organization.id,
      template_id: parsed.data.templateId,
      title: parsed.data.title,
      due_days: parsed.data.dueDays,
      requires_company_rep: parsed.data.requiresCompanyRep,
      created_by: ctx.userId,
    })
    .select('id')
    .single();

  if (error || !data) return mapPostgresError(error);
  revalidatePath('/documents');
  return ok({ id: data.id });
}

export async function previewDocxAction(
  formData: FormData,
): Promise<ActionResult<{ pdfBase64: string; previewText: string | null }>> {
  const ctx = await requireActiveMember();
  if (!canManageDocuments(ctx.membership)) {
    return fail('FORBIDDEN', 'Only Admins or HR/Product Managers can preview documents.');
  }

  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) {
    return fail('VALIDATION', 'Please select a DOCX file.');
  }
  if (file.size > MAX_DOC_BYTES) {
    return fail('VALIDATION', 'File exceeds the 15 MB upload limit.');
  }

  const rawBytes = new Uint8Array(await file.arrayBuffer());
  const detected = sniffDocumentMime(rawBytes);
  if (detected === 'pdf') {
    return ok({ pdfBase64: Buffer.from(rawBytes).toString('base64'), previewText: null });
  }
  if (detected !== 'docx') {
    return fail('VALIDATION', 'Only valid PDF or DOCX files are supported.');
  }

  const title = String(formData.get('title') ?? '').trim() || file.name.replace(/\.[^.]+$/, '');
  const category = (String(formData.get('category') ?? 'other') || 'other') as DocumentCategory;
  const previewText = await extractDocxTextFallback(rawBytes);
  const pdfBytes = await convertDocxToPdf({
    title,
    referenceNumber: 'PREVIEW',
    categoryLabel: DOCUMENT_CATEGORY_LABELS[category] ?? 'Document',
    companyName: ctx.organization.name,
    docxBytes: rawBytes,
  });

  return ok({ pdfBase64: Buffer.from(pdfBytes).toString('base64'), previewText });
}
