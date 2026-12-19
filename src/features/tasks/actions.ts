'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { requireActiveMember } from '@/lib/auth/session';
import { fail, mapPostgresError, ok, type ActionResult } from '@/lib/errors';
import type { Json } from '@/lib/supabase/database.types';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { extractPlainTextFromTipTap, sanitizeTipTapDoc } from '@/lib/tiptap';
import { getTaskDetail, type TaskDetail } from '@/features/tasks/queries';
import {
  addTaskEvidenceSchema,
  createCommentSchema,
  createTaskSchema,
  moveTaskSchema,
  updateTaskSchema,
  type AddTaskEvidenceInput,
  type CreateCommentInput,
  type CreateTaskInput,
  type MoveTaskInput,
  type UpdateTaskInput,
} from '@/features/tasks/schemas';

export async function getTaskDetailAction(taskId: string): Promise<ActionResult<TaskDetail>> {
  const ctx = await requireActiveMember();
  const detail = await getTaskDetail(ctx.organization.id, taskId);
  if (!detail) return fail('NOT_FOUND', 'Task not found or you do not have access.');
  return ok(detail);
}

export async function createTaskAction(
  input: CreateTaskInput,
): Promise<ActionResult<{ id: string; taskNumber: number }>> {
  const ctx = await requireActiveMember();
  const parsed = createTaskSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Please check the task details.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const supabase = await createServerSupabaseClient();
  // Determine bottom Kanban position in target column
  const { data: tail } = await supabase
    .from('tasks')
    .select('position')
    .eq('project_id', parsed.data.projectId)
    .eq('status', parsed.data.status)
    .is('parent_task_id', null)
    .order('position', { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextPosition = (tail?.position ?? 0) + 1000;
  const cleanDoc = sanitizeTipTapDoc(parsed.data.description);
  const searchText = extractPlainTextFromTipTap(cleanDoc);
  const cleanLabels = Array.from(
    new Set((parsed.data.labels ?? []).map((l) => l.trim()).filter(Boolean)),
  );

  const { data: task, error } = await supabase
    .from('tasks')
    .insert({
      org_id: ctx.organization.id,
      project_id: parsed.data.projectId,
      milestone_id: parsed.data.milestoneId || null,
      parent_task_id: parsed.data.parentTaskId || null,
      title: parsed.data.title,
      description: cleanDoc as unknown as Json,
      search_text: searchText,
      status: parsed.data.status,
      priority: parsed.data.priority,
      owner_id: parsed.data.ownerId || null,
      created_by: ctx.userId,
      labels: cleanLabels,
      start_date: parsed.data.startDate || null,
      due_date: parsed.data.dueDate || null,
      position: nextPosition,
    })
    .select('id, task_number')
    .single();

  if (error || !task) return mapPostgresError(error);

  const collabIds = Array.from(new Set(parsed.data.collaboratorIds ?? [])).filter(
    (id) => id !== parsed.data.ownerId,
  );
  if (collabIds.length > 0) {
    await supabase.from('task_collaborators').insert(
      collabIds.map((userId) => ({
        task_id: task.id,
        user_id: userId,
        org_id: ctx.organization.id,
        added_by: ctx.userId,
      })),
    );
  }

  revalidatePath(`/projects/${parsed.data.projectId}`);
  revalidatePath('/projects');
  revalidatePath('/my-tasks');
  revalidatePath('/overview');
  revalidatePath('/activity');
  return ok({ id: task.id, taskNumber: task.task_number });
}

export async function updateTaskAction(
  input: UpdateTaskInput,
): Promise<ActionResult<{ version: number }>> {
  const ctx = await requireActiveMember();
  const parsed = updateTaskSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Please check the task details.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const supabase = await createServerSupabaseClient();
  const cleanDoc =
    parsed.data.description !== undefined ? sanitizeTipTapDoc(parsed.data.description) : undefined;
  const cleanLabels =
    parsed.data.labels !== undefined
      ? Array.from(new Set(parsed.data.labels.map((l) => l.trim()).filter(Boolean)))
      : undefined;

  let query = supabase
    .from('tasks')
    .update({
      title: parsed.data.title,
      ...(cleanDoc !== undefined
        ? {
            description: cleanDoc as unknown as Json,
            search_text: extractPlainTextFromTipTap(cleanDoc),
          }
        : {}),
      milestone_id: parsed.data.milestoneId || null,
      status: parsed.data.status,
      priority: parsed.data.priority,
      owner_id: parsed.data.ownerId || null,
      ...(cleanLabels !== undefined ? { labels: cleanLabels } : {}),
      blocked_reason: parsed.data.blockedReason?.trim() || null,
      completion_summary: parsed.data.completionSummary?.trim() || null,
      start_date: parsed.data.startDate || null,
      due_date: parsed.data.dueDate || null,
    })
    .eq('id', parsed.data.taskId)
    .eq('org_id', ctx.organization.id);

  if (parsed.data.expectedVersion !== undefined) {
    query = query.eq('version', parsed.data.expectedVersion);
  }

  const { data, error } = await query.select('id, project_id, version').maybeSingle();
  if (error) return mapPostgresError(error);
  if (!data) {
    return fail(
      'CONFLICT',
      parsed.data.expectedVersion !== undefined
        ? 'This task was updated by someone else. Refreshing the latest version.'
        : 'Task not found or you do not have permission to edit it.',
    );
  }

  revalidatePath(`/projects/${data.project_id}`);
  revalidatePath('/projects');
  revalidatePath('/my-tasks');
  revalidatePath('/overview');
  revalidatePath('/activity');
  return ok({ version: data.version });
}

export async function moveTaskAction(
  input: MoveTaskInput,
): Promise<ActionResult<{ version: number }>> {
  const ctx = await requireActiveMember();
  const parsed = moveTaskSchema.safeParse(input);
  if (!parsed.success) {
    return fail('VALIDATION', 'Invalid task move request.');
  }

  const supabase = await createServerSupabaseClient();
  // Ensure active status transitions always have an owner
  const { data: existing } = await supabase
    .from('tasks')
    .select('id, owner_id, project_id')
    .eq('id', parsed.data.taskId)
    .eq('org_id', ctx.organization.id)
    .maybeSingle();

  if (!existing) return fail('NOT_FOUND', 'Task not found or access denied.');
  if (parsed.data.status !== 'backlog' && !existing.owner_id) {
    return fail('VALIDATION', 'Assign a responsible owner before moving out of Backlog.');
  }

  let query = supabase
    .from('tasks')
    .update({
      status: parsed.data.status,
      position: parsed.data.position,
      ...(parsed.data.blockedReason !== undefined
        ? { blocked_reason: parsed.data.blockedReason || null }
        : {}),
    })
    .eq('id', parsed.data.taskId)
    .eq('org_id', ctx.organization.id);

  if (parsed.data.expectedVersion !== undefined) {
    query = query.eq('version', parsed.data.expectedVersion);
  }

  const { data, error } = await query.select('id, version').maybeSingle();
  if (error) return mapPostgresError(error);
  if (!data) {
    return fail(
      'CONFLICT',
      'This task was updated by someone else. Board refreshed with the latest state.',
    );
  }

  revalidatePath(`/projects/${existing.project_id}`);
  revalidatePath('/my-tasks');
  revalidatePath('/overview');
  revalidatePath('/activity');
  return ok({ version: data.version });
}

export async function deleteTaskAction(taskId: string): Promise<ActionResult<{ deleted: true }>> {
  const ctx = await requireActiveMember();
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', taskId)
    .eq('org_id', ctx.organization.id)
    .select('project_id')
    .maybeSingle();

  if (error) return mapPostgresError(error);
  if (!data) {
    return fail('FORBIDDEN', 'Only project leads, Product Managers, or Admins can delete tasks.');
  }

  revalidatePath(`/projects/${data.project_id}`);
  revalidatePath('/projects');
  revalidatePath('/my-tasks');
  revalidatePath('/overview');
  return ok({ deleted: true });
}

export async function addCollaboratorAction(input: {
  taskId: string;
  userId: string;
}): Promise<ActionResult<{ added: true }>> {
  const ctx = await requireActiveMember();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from('task_collaborators').insert({
    task_id: input.taskId,
    user_id: input.userId,
    org_id: ctx.organization.id,
    added_by: ctx.userId,
  });
  if (error) return mapPostgresError(error);
  revalidatePath('/projects', 'layout');
  revalidatePath('/my-tasks');
  return ok({ added: true });
}

export async function removeCollaboratorAction(input: {
  taskId: string;
  userId: string;
}): Promise<ActionResult<{ removed: true }>> {
  await requireActiveMember();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('task_collaborators')
    .delete()
    .eq('task_id', input.taskId)
    .eq('user_id', input.userId);
  if (error) return mapPostgresError(error);
  revalidatePath('/projects', 'layout');
  return ok({ removed: true });
}

export async function addDependencyAction(input: {
  blockerTaskId: string;
  blockedTaskId: string;
}): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('task_dependencies')
    .insert({
      org_id: ctx.organization.id,
      blocker_task_id: input.blockerTaskId,
      blocked_task_id: input.blockedTaskId,
      created_by: ctx.userId,
    })
    .select('id')
    .single();
  if (error || !data) return mapPostgresError(error);
  revalidatePath('/projects', 'layout');
  return ok({ id: data.id });
}

export async function removeDependencyAction(
  dependencyId: string,
): Promise<ActionResult<{ removed: true }>> {
  await requireActiveMember();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from('task_dependencies').delete().eq('id', dependencyId);
  if (error) return mapPostgresError(error);
  revalidatePath('/projects', 'layout');
  return ok({ removed: true });
}

export async function addTaskEvidenceAction(
  input: AddTaskEvidenceInput,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  const parsed = addTaskEvidenceSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Provide a summary and valid URL if included.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('task_evidence')
    .insert({
      org_id: ctx.organization.id,
      task_id: parsed.data.taskId,
      submitted_by: ctx.userId,
      summary: parsed.data.summary,
      evidence_url: parsed.data.evidenceUrl || null,
    })
    .select('id')
    .single();
  if (error || !data) return mapPostgresError(error);
  revalidatePath('/projects', 'layout');
  return ok({ id: data.id });
}

export async function deleteTaskEvidenceAction(
  evidenceId: string,
): Promise<ActionResult<{ deleted: true }>> {
  await requireActiveMember();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from('task_evidence').delete().eq('id', evidenceId);
  if (error) return mapPostgresError(error);
  revalidatePath('/projects', 'layout');
  return ok({ deleted: true });
}

export async function createCommentAction(
  input: CreateCommentInput,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  const parsed = createCommentSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Enter a comment before posting.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('comments')
    .insert({
      org_id: ctx.organization.id,
      entity_type: parsed.data.entityType,
      entity_id: parsed.data.entityId,
      parent_comment_id: parsed.data.parentCommentId ?? null,
      author_id: ctx.userId,
      body: parsed.data.body,
    })
    .select('id')
    .single();

  if (error || !data) return mapPostgresError(error);

  revalidatePath('/activity');
  revalidatePath('/projects', 'layout');
  revalidatePath('/knowledge', 'layout');
  revalidatePath('/sessions', 'layout');
  revalidatePath('/overview');
  return ok({ id: data.id });
}

export async function updateCommentAction(input: {
  commentId: string;
  body: string;
}): Promise<ActionResult<{ id: string; body: string; editedAt: string }>> {
  const ctx = await requireActiveMember();
  const body = input.body.trim();
  if (!/^[0-9a-f-]{36}$/i.test(input.commentId)) {
    return fail('VALIDATION', 'Invalid comment ID.');
  }
  if (!body || body.length > 4000) {
    return fail('VALIDATION', 'Comment must be between 1 and 4000 characters.');
  }

  const supabase = await createServerSupabaseClient();
  const editedAt = new Date().toISOString();
  const { data, error } = await supabase
    .from('comments')
    .update({ body, edited_at: editedAt })
    .eq('id', input.commentId)
    .eq('author_id', ctx.userId)
    .is('deleted_at', null)
    .select('id, body, edited_at')
    .maybeSingle();

  if (error) return mapPostgresError(error);
  if (!data) return fail('FORBIDDEN', 'You can only edit your own comments.');

  revalidatePath('/activity');
  revalidatePath('/overview');
  revalidatePath('/projects', 'layout');
  revalidatePath('/knowledge', 'layout');
  revalidatePath('/sessions', 'layout');
  return ok({ id: data.id, body: data.body, editedAt: data.edited_at ?? editedAt });
}

export async function deleteCommentAction(
  commentId: string,
): Promise<ActionResult<{ deleted: true }>> {
  await requireActiveMember();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('comments')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', commentId);
  if (error) return mapPostgresError(error);
  revalidatePath('/activity');
  revalidatePath('/overview');
  revalidatePath('/projects', 'layout');
  revalidatePath('/knowledge', 'layout');
  revalidatePath('/sessions', 'layout');
  return ok({ deleted: true });
}
