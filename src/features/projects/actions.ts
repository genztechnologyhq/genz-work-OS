'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { canCreateProject, canDeleteProject } from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';
import { fail, mapPostgresError, ok, type ActionResult } from '@/lib/errors';
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  MAX_ATTACHMENT_BYTES,
  sanitizeFileName,
  slugifyProjectName,
} from '@/lib/files';
import type { Json } from '@/lib/supabase/database.types';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { extractPlainTextFromTipTap, sanitizeTipTapDoc } from '@/lib/tiptap';
import {
  addAttachmentLinkSchema,
  addProjectMemberSchema,
  createMilestoneSchema,
  createProjectSchema,
  updateMilestoneSchema,
  updateProjectMemberRoleSchema,
  updateProjectSchema,
  type AddAttachmentLinkInput,
  type CreateMilestoneInput,
  type CreateProjectInput,
  type UpdateMilestoneInput,
  type UpdateProjectInput,
} from '@/features/projects/schemas';

export async function createProjectAction(
  input: CreateProjectInput,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  if (!canCreateProject(ctx.membership)) {
    return fail('FORBIDDEN', 'Only Admins or Product Managers can create projects.');
  }

  const parsed = createProjectSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Please check the project details.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const cleanDoc = sanitizeTipTapDoc(parsed.data.description);
  const searchText = extractPlainTextFromTipTap(cleanDoc);
  const baseSlug = slugifyProjectName(parsed.data.name) || parsed.data.code.toLowerCase();
  const slug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;

  const supabase = await createServerSupabaseClient();
  const { data: project, error } = await supabase
    .from('projects')
    .insert({
      org_id: ctx.organization.id,
      name: parsed.data.name,
      slug,
      code: parsed.data.code,
      description: cleanDoc as unknown as Json,
      search_text: searchText,
      project_type: parsed.data.projectType,
      status: parsed.data.status,
      priority: parsed.data.priority,
      visibility: parsed.data.visibility,
      project_manager_id: parsed.data.projectManagerId,
      created_by: ctx.userId,
      start_date: parsed.data.startDate || null,
      target_completion_date: parsed.data.targetCompletionDate || null,
    })
    .select('id')
    .single();

  if (error || !project) {
    if (error?.code === '23505') {
      return fail('CONFLICT', `Project code "${parsed.data.code}" is already in use.`);
    }
    return mapPostgresError(error);
  }

  // Add optional additional team members (PM is auto-added as lead by Postgres trigger)
  const extraIds = Array.from(new Set(parsed.data.memberIds ?? [])).filter(
    (id) => id !== parsed.data.projectManagerId,
  );
  if (extraIds.length > 0) {
    await supabase.from('project_members').insert(
      extraIds.map((userId) => ({
        project_id: project.id,
        user_id: userId,
        org_id: ctx.organization.id,
        project_role: 'member' as const,
        added_by: ctx.userId,
      })),
    );
  }

  revalidatePath('/projects');
  revalidatePath('/overview');
  revalidatePath('/activity');
  return ok({ id: project.id });
}

export async function updateProjectAction(
  input: UpdateProjectInput,
): Promise<ActionResult<{ version: number }>> {
  const ctx = await requireActiveMember();
  const parsed = updateProjectSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Please check the project details.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const cleanDoc = sanitizeTipTapDoc(parsed.data.description);
  const searchText = extractPlainTextFromTipTap(cleanDoc);
  const supabase = await createServerSupabaseClient();

  let query = supabase
    .from('projects')
    .update({
      name: parsed.data.name,
      description: cleanDoc as unknown as Json,
      search_text: searchText,
      project_type: parsed.data.projectType,
      status: parsed.data.status,
      priority: parsed.data.priority,
      visibility: parsed.data.visibility,
      project_manager_id: parsed.data.projectManagerId,
      start_date: parsed.data.startDate || null,
      target_completion_date: parsed.data.targetCompletionDate || null,
    })
    .eq('id', parsed.data.projectId)
    .eq('org_id', ctx.organization.id);

  if (parsed.data.expectedVersion !== undefined) {
    query = query.eq('version', parsed.data.expectedVersion);
  }

  const { data, error } = await query.select('id, version').maybeSingle();
  if (error) return mapPostgresError(error);
  if (!data) {
    return fail(
      'CONFLICT',
      parsed.data.expectedVersion !== undefined
        ? 'This project was updated by someone else. Refresh to load the latest version.'
        : 'Project not found or you do not have permission to edit it.',
    );
  }

  revalidatePath('/projects');
  revalidatePath(`/projects/${parsed.data.projectId}`);
  revalidatePath('/overview');
  revalidatePath('/activity');
  return ok({ version: data.version });
}

export async function archiveProjectAction(
  projectId: string,
): Promise<ActionResult<{ archived: true }>> {
  const ctx = await requireActiveMember();
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('projects')
    .update({ status: 'archived' })
    .eq('id', projectId)
    .eq('org_id', ctx.organization.id)
    .select('id')
    .maybeSingle();

  if (error) return mapPostgresError(error);
  if (!data) return fail('FORBIDDEN', 'You do not have permission to archive this project.');

  revalidatePath('/projects');
  revalidatePath(`/projects/${projectId}`);
  revalidatePath('/overview');
  revalidatePath('/activity');
  return ok({ archived: true });
}

export async function deleteProjectAction(
  projectId: string,
): Promise<ActionResult<{ deleted: true }>> {
  const ctx = await requireActiveMember();
  if (!canDeleteProject(ctx.membership)) {
    return fail('FORBIDDEN', 'Only Admins can permanently delete projects.');
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('projects')
    .delete()
    .eq('id', projectId)
    .eq('org_id', ctx.organization.id);

  if (error) return mapPostgresError(error);

  revalidatePath('/projects');
  revalidatePath('/overview');
  revalidatePath('/activity');
  return ok({ deleted: true });
}

export async function addProjectMemberAction(input: {
  projectId: string;
  userId: string;
  projectRole: 'lead' | 'member' | 'viewer';
}): Promise<ActionResult<{ added: true }>> {
  const ctx = await requireActiveMember();
  const parsed = addProjectMemberSchema.safeParse(input);
  if (!parsed.success) {
    return fail('VALIDATION', 'Select a teammate and project role.');
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from('project_members').insert({
    project_id: parsed.data.projectId,
    user_id: parsed.data.userId,
    org_id: ctx.organization.id,
    project_role: parsed.data.projectRole,
    added_by: ctx.userId,
  });

  if (error) return mapPostgresError(error);

  revalidatePath(`/projects/${parsed.data.projectId}`);
  revalidatePath('/projects');
  revalidatePath('/activity');
  return ok({ added: true });
}

export async function updateProjectMemberRoleAction(input: {
  projectId: string;
  userId: string;
  projectRole: 'lead' | 'member' | 'viewer';
}): Promise<ActionResult<{ updated: true }>> {
  await requireActiveMember();
  const parsed = updateProjectMemberRoleSchema.safeParse(input);
  if (!parsed.success) return fail('VALIDATION', 'Invalid role update.');

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('project_members')
    .update({ project_role: parsed.data.projectRole })
    .eq('project_id', parsed.data.projectId)
    .eq('user_id', parsed.data.userId);

  if (error) return mapPostgresError(error);

  revalidatePath(`/projects/${parsed.data.projectId}`);
  return ok({ updated: true });
}

export async function removeProjectMemberAction(input: {
  projectId: string;
  userId: string;
}): Promise<ActionResult<{ removed: true }>> {
  await requireActiveMember();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('project_members')
    .delete()
    .eq('project_id', input.projectId)
    .eq('user_id', input.userId);

  if (error) return mapPostgresError(error);

  revalidatePath(`/projects/${input.projectId}`);
  revalidatePath('/projects');
  return ok({ removed: true });
}

export async function createMilestoneAction(
  input: CreateMilestoneInput,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  const parsed = createMilestoneSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Check the milestone details.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('project_milestones')
    .insert({
      org_id: ctx.organization.id,
      project_id: parsed.data.projectId,
      title: parsed.data.title,
      description: parsed.data.description || null,
      due_date: parsed.data.dueDate || null,
      owner_id: parsed.data.ownerId,
      status: parsed.data.status ?? 'pending',
    })
    .select('id')
    .single();

  if (error || !data) return mapPostgresError(error);

  revalidatePath(`/projects/${parsed.data.projectId}`);
  revalidatePath('/overview');
  return ok({ id: data.id });
}

export async function updateMilestoneAction(
  input: UpdateMilestoneInput,
): Promise<ActionResult<{ updated: true }>> {
  await requireActiveMember();
  const parsed = updateMilestoneSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Check the milestone details.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('project_milestones')
    .update({
      title: parsed.data.title,
      description: parsed.data.description || null,
      due_date: parsed.data.dueDate || null,
      owner_id: parsed.data.ownerId,
      status: parsed.data.status,
      completion_note: parsed.data.completionNote || null,
    })
    .eq('id', parsed.data.milestoneId)
    .eq('project_id', parsed.data.projectId);

  if (error) return mapPostgresError(error);

  revalidatePath(`/projects/${parsed.data.projectId}`);
  revalidatePath('/activity');
  revalidatePath('/overview');
  return ok({ updated: true });
}

export async function deleteMilestoneAction(input: {
  milestoneId: string;
  projectId: string;
}): Promise<ActionResult<{ deleted: true }>> {
  await requireActiveMember();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('project_milestones')
    .delete()
    .eq('id', input.milestoneId)
    .eq('project_id', input.projectId);

  if (error) return mapPostgresError(error);

  revalidatePath(`/projects/${input.projectId}`);
  return ok({ deleted: true });
}

export async function addEntityLinkAction(
  input: AddAttachmentLinkInput,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  const parsed = addAttachmentLinkSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Provide a valid title and http(s) URL.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('attachments')
    .insert({
      org_id: ctx.organization.id,
      entity_type: parsed.data.entityType,
      entity_id: parsed.data.entityId,
      kind: 'link',
      title: parsed.data.title,
      external_url: parsed.data.url,
      uploaded_by: ctx.userId,
    })
    .select('id')
    .single();

  if (error || !data) return mapPostgresError(error);

  revalidatePath('/projects', 'layout');
  revalidatePath('/my-tasks');
  revalidatePath('/journal');
  revalidatePath('/knowledge', 'layout');
  revalidatePath('/my/notes');
  return ok({ id: data.id });
}

export async function uploadEntityFileAction(
  formData: FormData,
): Promise<ActionResult<{ id: string; title: string }>> {
  const ctx = await requireActiveMember();
  const entityType = formData.get('entityType');
  const entityId = formData.get('entityId');
  const file = formData.get('file');

  const allowedEntities = new Set([
    'project',
    'task',
    'milestone',
    'task_evidence',
    'work_journal',
    'personal_note',
    'knowledge_article',
    'team_session',
  ]);

  if (
    typeof entityType !== 'string' ||
    !allowedEntities.has(entityType) ||
    typeof entityId !== 'string' ||
    !/^[0-9a-f-]{36}$/i.test(entityId)
  ) {
    return fail('VALIDATION', 'Invalid attachment target.');
  }

  const typedEntity = entityType as
    | 'project'
    | 'task'
    | 'milestone'
    | 'task_evidence'
    | 'work_journal'
    | 'personal_note'
    | 'knowledge_article'
    | 'team_session';

  if (!(file instanceof File)) {
    return fail('VALIDATION', 'Choose a file to upload.');
  }
  if (!(ALLOWED_ATTACHMENT_MIME_TYPES as readonly string[]).includes(file.type)) {
    return fail(
      'VALIDATION',
      'Unsupported file type. Allowed: images, PDF, Office docs, text/markdown, JSON, or ZIP.',
    );
  }
  if (file.size === 0 || file.size > MAX_ATTACHMENT_BYTES) {
    return fail('VALIDATION', 'File must be 15 MB or smaller.');
  }

  const bucket: 'workspace-files' | 'private-files' =
    typedEntity === 'work_journal' || typedEntity === 'personal_note'
      ? 'private-files'
      : 'workspace-files';

  const safeName = sanitizeFileName(file.name);
  const storagePath = `${ctx.organization.id}/${typedEntity}/${entityId}/${crypto.randomUUID()}-${safeName}`;
  const buffer = new Uint8Array(await file.arrayBuffer());

  const supabase = await createServerSupabaseClient();
  const { error: uploadError } = await supabase.storage.from(bucket).upload(storagePath, buffer, {
    contentType: file.type,
    upsert: false,
  });

  if (uploadError) {
    return fail(
      'FORBIDDEN',
      'You do not have permission to upload to this item, or upload failed.',
    );
  }

  const { data: attachment, error: dbError } = await supabase
    .from('attachments')
    .insert({
      org_id: ctx.organization.id,
      entity_type: typedEntity,
      entity_id: entityId,
      kind: 'file',
      bucket,
      storage_path: storagePath,
      title: safeName,
      mime_type: file.type,
      size_bytes: file.size,
      uploaded_by: ctx.userId,
    })
    .select('id, title')
    .single();

  if (dbError || !attachment) {
    await supabase.storage.from(bucket).remove([storagePath]);
    return mapPostgresError(dbError);
  }

  revalidatePath('/projects', 'layout');
  revalidatePath('/my-tasks');
  revalidatePath('/journal');
  revalidatePath('/activity');
  revalidatePath('/overview');
  revalidatePath('/knowledge', 'layout');
  revalidatePath('/my/notes');
  revalidatePath('/sessions', 'layout');
  return ok({ id: attachment.id, title: attachment.title });
}

export async function deleteAttachmentAction(
  attachmentId: string,
): Promise<ActionResult<{ deleted: true }>> {
  await requireActiveMember();
  const supabase = await createServerSupabaseClient();

  const { data: row } = await supabase
    .from('attachments')
    .select('id, bucket, storage_path')
    .eq('id', attachmentId)
    .maybeSingle();

  if (!row) return fail('NOT_FOUND', 'Attachment not found.');

  const { error } = await supabase.from('attachments').delete().eq('id', attachmentId);
  if (error) return mapPostgresError(error);

  if (row.bucket && row.storage_path) {
    await supabase.storage.from(row.bucket).remove([row.storage_path]);
  }

  revalidatePath('/projects', 'layout');
  revalidatePath('/my-tasks');
  revalidatePath('/journal');
  revalidatePath('/activity');
  revalidatePath('/overview');
  return ok({ deleted: true });
}
