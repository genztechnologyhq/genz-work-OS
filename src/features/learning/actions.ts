'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { LEARNING_RECORD_TYPE_LABELS } from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';
import { fail, mapPostgresError, ok, type ActionResult } from '@/lib/errors';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  saveGoalSchema,
  saveLearningRecordSchema,
  saveMentorshipRecordSchema,
  saveSharedResourceSchema,
  saveWeeklyReflectionSchema,
  type SaveGoalInput,
  type SaveLearningRecordInput,
  type SaveMentorshipRecordInput,
  type SaveSharedResourceInput,
  type SaveWeeklyReflectionInput,
} from '@/features/learning/schemas';

export async function saveGoalAction(input: SaveGoalInput): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  const parsed = saveGoalSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Please check your goal details.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const supabase = await createServerSupabaseClient();
  const payload = {
    goal_type: parsed.data.goalType,
    title: parsed.data.title,
    description: parsed.data.description || null,
    skill_id: parsed.data.skillId || null,
    dimension_key: parsed.data.dimensionKey || null,
    target_date: parsed.data.targetDate || null,
    status: parsed.data.status,
    progress_note: parsed.data.progressNote || null,
    is_visible_to_managers: parsed.data.isVisibleToManagers,
  };

  if (parsed.data.id) {
    const { data, error } = await supabase
      .from('member_goals')
      .update(payload)
      .eq('id', parsed.data.id)
      .eq('user_id', ctx.userId)
      .select('id')
      .single();
    if (error || !data) return mapPostgresError(error);
    revalidatePath('/my/goals');
    revalidatePath('/overview');
    return ok({ id: data.id });
  }

  const { data, error } = await supabase
    .from('member_goals')
    .insert({
      ...payload,
      org_id: ctx.organization.id,
      user_id: ctx.userId,
      created_by: ctx.userId,
    })
    .select('id')
    .single();
  if (error || !data) return mapPostgresError(error);

  revalidatePath('/my/goals');
  revalidatePath('/overview');
  return ok({ id: data.id });
}

export async function deleteGoalAction(id: string): Promise<ActionResult<{ deleted: true }>> {
  const ctx = await requireActiveMember();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('member_goals')
    .delete()
    .eq('id', id)
    .eq('user_id', ctx.userId);
  if (error) return mapPostgresError(error);
  revalidatePath('/my/goals');
  revalidatePath('/overview');
  return ok({ deleted: true });
}

export async function saveLearningRecordAction(
  input: SaveLearningRecordInput,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  const parsed = saveLearningRecordSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Please check the learning record fields.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const skillTags = Array.from(
    new Set((parsed.data.skillTags ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean)),
  );
  const supabase = await createServerSupabaseClient();
  const payload = {
    title: parsed.data.title,
    record_type: parsed.data.recordType,
    summary: parsed.data.summary,
    key_takeaways: parsed.data.keyTakeaways || null,
    resource_url: parsed.data.resourceUrl || null,
    project_id: parsed.data.projectId || null,
    goal_id: parsed.data.goalId || null,
    skill_tags: skillTags,
    is_shared: parsed.data.isShared,
    learned_on: parsed.data.learnedOn,
  };

  if (parsed.data.id) {
    const { data, error } = await supabase
      .from('learning_records')
      .update(payload)
      .eq('id', parsed.data.id)
      .eq('user_id', ctx.userId)
      .select('id')
      .single();
    if (error || !data) return mapPostgresError(error);
    revalidatePath('/resources');
    revalidatePath('/learning');
    revalidatePath('/activity');
    revalidatePath('/overview');
    return ok({ id: data.id });
  }

  const { data, error } = await supabase
    .from('learning_records')
    .insert({
      ...payload,
      org_id: ctx.organization.id,
      user_id: ctx.userId,
    })
    .select('id')
    .single();
  if (error || !data) return mapPostgresError(error);

  revalidatePath('/resources');
  revalidatePath('/learning');
  revalidatePath('/activity');
  revalidatePath('/overview');
  return ok({ id: data.id });
}

export async function saveSharedResourceAction(
  input: SaveSharedResourceInput,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  const parsed = saveSharedResourceSchema.safeParse(input);
  if (!parsed.success) {
    const firstErr = parsed.error.issues[0]?.message ?? 'Please check the title and link.';
    return fail('VALIDATION', firstErr, z.flattenError(parsed.error).fieldErrors);
  }

  const skillTags = Array.from(
    new Set((parsed.data.skillTags ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean)),
  );
  const typeLabel = LEARNING_RECORD_TYPE_LABELS[parsed.data.recordType].toLowerCase();
  const summary = parsed.data.description?.trim() || `Shared ${typeLabel} resource.`;
  const supabase = await createServerSupabaseClient();

  const payload = {
    title: parsed.data.title,
    record_type: parsed.data.recordType,
    summary,
    resource_url: parsed.data.resourceUrl,
    skill_tags: skillTags,
    is_shared: true,
    learned_on: parsed.data.learnedOn,
  };

  if (parsed.data.id) {
    const { data, error } = await supabase
      .from('learning_records')
      .update(payload)
      .eq('id', parsed.data.id)
      .eq('user_id', ctx.userId)
      .select('id')
      .single();
    if (error || !data) return mapPostgresError(error);
    revalidatePath('/resources');
    revalidatePath('/learning');
    revalidatePath('/activity');
    revalidatePath('/overview');
    return ok({ id: data.id });
  }

  const { data, error } = await supabase
    .from('learning_records')
    .insert({
      ...payload,
      org_id: ctx.organization.id,
      user_id: ctx.userId,
    })
    .select('id')
    .single();
  if (error || !data) return mapPostgresError(error);

  revalidatePath('/resources');
  revalidatePath('/learning');
  revalidatePath('/activity');
  revalidatePath('/overview');
  return ok({ id: data.id });
}

export async function deleteLearningRecordAction(
  id: string,
): Promise<ActionResult<{ deleted: true }>> {
  const ctx = await requireActiveMember();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('learning_records')
    .delete()
    .eq('id', id)
    .eq('user_id', ctx.userId);
  if (error) return mapPostgresError(error);
  revalidatePath('/resources');
  revalidatePath('/learning');
  revalidatePath('/activity');
  return ok({ deleted: true });
}

export async function saveWeeklyReflectionAction(
  input: SaveWeeklyReflectionInput,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  const parsed = saveWeeklyReflectionSchema.safeParse(input);
  if (!parsed.success) {
    return fail('VALIDATION', 'Please check your weekly reflection.');
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('weekly_reflections')
    .upsert(
      {
        org_id: ctx.organization.id,
        user_id: ctx.userId,
        week_start_date: parsed.data.weekStartDate,
        wins: parsed.data.wins || null,
        challenges: parsed.data.challenges || null,
        key_learnings: parsed.data.keyLearnings || null,
        next_week_focus: parsed.data.nextWeekFocus || null,
        visibility: parsed.data.visibility,
      },
      { onConflict: 'user_id,week_start_date' },
    )
    .select('id')
    .single();

  if (error || !data) return mapPostgresError(error);
  revalidatePath('/learning');
  return ok({ id: data.id });
}

export async function createMentorshipRecordAction(
  input: SaveMentorshipRecordInput,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  const parsed = saveMentorshipRecordSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Please check the mentorship session details.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }
  if (parsed.data.menteeId === ctx.userId) {
    return fail('VALIDATION', 'Select another teammate as mentee.');
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('mentorship_records')
    .insert({
      org_id: ctx.organization.id,
      mentor_id: ctx.userId,
      mentee_id: parsed.data.menteeId,
      session_date: parsed.data.sessionDate,
      topics: parsed.data.topics,
      feedback_summary: parsed.data.feedbackSummary || null,
      action_items: parsed.data.actionItems || null,
      next_check_in: parsed.data.nextCheckIn || null,
    })
    .select('id')
    .single();

  if (error || !data) return mapPostgresError(error);
  revalidatePath('/learning');
  return ok({ id: data.id });
}
