'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { canCreateManagerReview, canViewTeamPerformance } from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';
import { fail, mapPostgresError, ok, type ActionResult } from '@/lib/errors';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  addReviewEvidenceSchema,
  createGoalFromReviewSchema,
  createReviewSchema,
  respondToReviewSchema,
  saveReviewSchema,
  type AddReviewEvidenceInput,
  type CreateGoalFromReviewInput,
  type CreateReviewInput,
  type RespondToReviewInput,
  type SaveReviewInput,
} from '@/features/performance/schemas';

function revalidatePerformanceViews(reviewId?: string) {
  revalidatePath('/performance');
  if (reviewId) revalidatePath(`/performance/${reviewId}`);
  revalidatePath('/my/goals');
  revalidatePath('/overview');
}

export async function createReviewAction(
  input: CreateReviewInput,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  const parsed = createReviewSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Check the review period and selected team member.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const supabase = await createServerSupabaseClient();

  if (parsed.data.reviewPeriodType === 'self_reflection') {
    if (parsed.data.memberId !== ctx.userId) {
      return fail('FORBIDDEN', 'Self-reflections can only be created for yourself.');
    }
  } else {
    if (parsed.data.memberId === ctx.userId) {
      return fail('VALIDATION', 'Use Self-Reflection to document your own growth period.');
    }
    const { data: targetMember } = await supabase
      .from('organization_members')
      .select('role, status')
      .eq('org_id', ctx.organization.id)
      .eq('user_id', parsed.data.memberId)
      .maybeSingle();

    if (!targetMember) {
      return fail('NOT_FOUND', 'Team member not found.');
    }
    if (!canCreateManagerReview(ctx.membership, targetMember.role)) {
      return fail(
        'FORBIDDEN',
        'You do not have permission to start a performance review for this member.',
      );
    }
  }

  const { data, error } = await supabase
    .from('performance_reviews')
    .insert({
      org_id: ctx.organization.id,
      member_id: parsed.data.memberId,
      reviewer_id: ctx.userId,
      review_period_type: parsed.data.reviewPeriodType,
      period_start: parsed.data.periodStart,
      period_end: parsed.data.periodEnd,
      status: 'draft',
    })
    .select('id')
    .single();

  if (error || !data) return mapPostgresError(error);
  revalidatePerformanceViews(data.id);
  return ok({ id: data.id });
}

export async function saveReviewAction(
  input: SaveReviewInput,
): Promise<ActionResult<{ id: string; status: 'draft' | 'shared' | 'acknowledged' }>> {
  const ctx = await requireActiveMember();
  const parsed = saveReviewSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Every rated dimension requires written evidence notes.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data: existing } = await supabase
    .from('performance_reviews')
    .select('id, status, reviewer_id, member_id')
    .eq('id', parsed.data.reviewId)
    .eq('org_id', ctx.organization.id)
    .maybeSingle();

  if (!existing) {
    return fail('NOT_FOUND', 'Performance review not found or you do not have access.');
  }

  const isEditor = existing.reviewer_id === ctx.userId || canViewTeamPerformance(ctx.membership);
  if (!isEditor) {
    return fail('FORBIDDEN', 'Only the reviewer or admin can edit this review.');
  }

  if (parsed.data.share && !parsed.data.overallSummary?.trim()) {
    return fail('VALIDATION', 'Write an overall summary before sharing this review.');
  }

  const nextStatus =
    existing.status === 'acknowledged'
      ? 'acknowledged'
      : parsed.data.share
        ? 'shared'
        : existing.status;

  // Save dimension scores first so sharing only succeeds if all rated scores pass DB CHECK
  if (parsed.data.scores.length > 0 && existing.status !== 'acknowledged') {
    const scoreRows = parsed.data.scores.map((s) => ({
      review_id: existing.id,
      dimension_key: s.dimensionKey,
      rating: s.rating,
      evidence_notes: s.evidenceNotes || null,
    }));

    const { error: scoreErr } = await supabase
      .from('performance_review_scores')
      .upsert(scoreRows, { onConflict: 'review_id,dimension_key' });
    if (scoreErr) return mapPostgresError(scoreErr);
  }

  const { data, error } = await supabase
    .from('performance_reviews')
    .update({
      period_start: parsed.data.periodStart,
      period_end: parsed.data.periodEnd,
      overall_summary: parsed.data.overallSummary || null,
      strengths: parsed.data.strengths || null,
      growth_areas: parsed.data.growthAreas || null,
      next_period_focus: parsed.data.nextPeriodFocus || null,
      intern_milestone_status: parsed.data.internMilestoneStatus || null,
      status: nextStatus,
    })
    .eq('id', existing.id)
    .select('id, status')
    .single();

  if (error || !data) return mapPostgresError(error);
  revalidatePerformanceViews(data.id);
  return ok({ id: data.id, status: data.status });
}

export async function respondToReviewAction(
  input: RespondToReviewInput,
): Promise<ActionResult<{ acknowledged: boolean }>> {
  const ctx = await requireActiveMember();
  const parsed = respondToReviewSchema.safeParse(input);
  if (!parsed.success) {
    return fail('VALIDATION', 'Check your response details.');
  }

  const supabase = await createServerSupabaseClient();
  const { data: existing } = await supabase
    .from('performance_reviews')
    .select('id, member_id, status')
    .eq('id', parsed.data.reviewId)
    .eq('org_id', ctx.organization.id)
    .maybeSingle();

  if (!existing || existing.member_id !== ctx.userId) {
    return fail('FORBIDDEN', 'Only the reviewed team member can respond to this review.');
  }
  if (existing.status === 'draft') {
    return fail('FORBIDDEN', 'Draft reviews cannot be acknowledged.');
  }

  const { error } = await supabase
    .from('performance_reviews')
    .update({
      member_response: parsed.data.memberResponse || null,
      status: parsed.data.acknowledge ? 'acknowledged' : existing.status,
    })
    .eq('id', existing.id);

  if (error) return mapPostgresError(error);
  revalidatePerformanceViews(existing.id);
  return ok({ acknowledged: parsed.data.acknowledge || existing.status === 'acknowledged' });
}

export async function deleteReviewAction(
  reviewId: string,
): Promise<ActionResult<{ deleted: true }>> {
  const ctx = await requireActiveMember();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('performance_reviews')
    .delete()
    .eq('id', reviewId)
    .eq('org_id', ctx.organization.id);
  if (error) return mapPostgresError(error);
  revalidatePerformanceViews();
  return ok({ deleted: true });
}

export async function addReviewEvidenceAction(
  input: AddReviewEvidenceInput,
): Promise<ActionResult<{ id: string }>> {
  await requireActiveMember();
  const parsed = addReviewEvidenceSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Check the evidence label and URL.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('performance_review_evidence')
    .insert({
      review_id: parsed.data.reviewId,
      dimension_key: parsed.data.dimensionKey || null,
      entity_type: parsed.data.entityType,
      entity_id: parsed.data.entityId ?? null,
      label: parsed.data.label,
      url: parsed.data.url || null,
    })
    .select('id')
    .single();
  if (error || !data) return mapPostgresError(error);

  revalidatePerformanceViews(parsed.data.reviewId);
  return ok({ id: data.id });
}

export async function removeReviewEvidenceAction(
  reviewId: string,
  evidenceId: string,
): Promise<ActionResult<{ deleted: true }>> {
  await requireActiveMember();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('performance_review_evidence')
    .delete()
    .eq('id', evidenceId)
    .eq('review_id', reviewId);
  if (error) return mapPostgresError(error);
  revalidatePerformanceViews(reviewId);
  return ok({ deleted: true });
}

export async function createGrowthGoalFromReviewAction(
  input: CreateGoalFromReviewInput,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  const parsed = createGoalFromReviewSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Check the goal title and target date.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data: review } = await supabase
    .from('performance_reviews')
    .select('id, member_id, reviewer_id')
    .eq('id', parsed.data.reviewId)
    .eq('org_id', ctx.organization.id)
    .maybeSingle();

  if (!review) {
    return fail('NOT_FOUND', 'Review not found or you do not have access.');
  }

  const { data, error } = await supabase
    .from('member_goals')
    .insert({
      org_id: ctx.organization.id,
      user_id: review.member_id,
      created_by: ctx.userId,
      goal_type: 'growth',
      title: parsed.data.title,
      description: parsed.data.description || null,
      dimension_key: parsed.data.dimensionKey || null,
      review_id: review.id,
      target_date: parsed.data.targetDate || null,
      status: 'active',
      is_visible_to_managers: true,
    })
    .select('id')
    .single();

  if (error || !data) return mapPostgresError(error);
  revalidatePerformanceViews(review.id);
  return ok({ id: data.id });
}
