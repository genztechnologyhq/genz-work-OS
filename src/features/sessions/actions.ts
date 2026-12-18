'use server';

import { revalidatePath } from 'next/cache';
import { fromZonedTime } from 'date-fns-tz';
import { z } from 'zod';

import { canAccessManagementOverview, canManageSessions } from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';
import { fail, mapPostgresError, ok, type ActionResult } from '@/lib/errors';
import type { Json } from '@/lib/supabase/database.types';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { extractPlainTextFromTipTap, sanitizeTipTapDoc } from '@/lib/tiptap';
import {
  convertSuggestionSchema,
  createSuggestionSchema,
  saveSessionSchema,
  updateAttendanceSchema,
  updateSuggestionStatusSchema,
  type ConvertSuggestionInput,
  type CreateSuggestionInput,
  type SaveSessionInput,
  type UpdateAttendanceInput,
  type UpdateSuggestionStatusInput,
} from '@/features/sessions/schemas';

function revalidateSessionViews(sessionId?: string) {
  revalidatePath('/sessions');
  if (sessionId) revalidatePath(`/sessions/${sessionId}`);
  revalidatePath('/activity');
  revalidatePath('/overview');
}

export async function saveSessionAction(
  input: SaveSessionInput,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  const parsed = saveSessionSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Please check the session details.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const scheduledAtIso = fromZonedTime(
    `${parsed.data.scheduledDate}T${parsed.data.scheduledTime}:00`,
    ctx.organization.timezone,
  ).toISOString();

  const supabase = await createServerSupabaseClient();
  const cleanNotes =
    parsed.data.notes !== undefined ? sanitizeTipTapDoc(parsed.data.notes) : undefined;

  if (parsed.data.id) {
    const { data: existing } = await supabase
      .from('team_sessions')
      .select('id, host_id, presenter_id, outcomes_published_at, notes, search_text')
      .eq('id', parsed.data.id)
      .eq('org_id', ctx.organization.id)
      .maybeSingle();

    if (!existing) {
      return fail('NOT_FOUND', 'Session not found or you do not have access.');
    }

    const canEdit =
      canManageSessions(ctx.membership) ||
      existing.host_id === ctx.userId ||
      existing.presenter_id === ctx.userId;
    if (!canEdit) {
      return fail('FORBIDDEN', 'Only hosts, presenters, or leads can update this session.');
    }

    const shouldPublish =
      parsed.data.publishOutcomes === true &&
      !existing.outcomes_published_at &&
      Boolean(parsed.data.learningOutcomes?.trim());

    if (parsed.data.publishOutcomes === true && !parsed.data.learningOutcomes?.trim()) {
      return fail('VALIDATION', 'Write learning outcomes before publishing them to the feed.');
    }

    const notesToStore = cleanNotes ?? sanitizeTipTapDoc(existing.notes);
    const searchText = [parsed.data.agenda ?? '', extractPlainTextFromTipTap(notesToStore)]
      .filter(Boolean)
      .join(' ')
      .trim();

    const { data, error } = await supabase
      .from('team_sessions')
      .update({
        title: parsed.data.title,
        session_kind: parsed.data.sessionKind,
        status: shouldPublish ? 'completed' : parsed.data.status,
        scheduled_at: scheduledAtIso,
        duration_minutes: parsed.data.durationMinutes,
        location_or_link: parsed.data.locationOrLink || null,
        project_id: parsed.data.projectId || null,
        presenter_id: parsed.data.presenterId || null,
        topic_summary: parsed.data.topicSummary || null,
        agenda: parsed.data.agenda || null,
        notes: notesToStore as unknown as Json,
        search_text: searchText,
        learning_outcomes: parsed.data.learningOutcomes || null,
        ...(shouldPublish ? { outcomes_published_at: new Date().toISOString() } : {}),
      })
      .eq('id', existing.id)
      .select('id')
      .single();

    if (error || !data) return mapPostgresError(error);
    revalidateSessionViews(data.id);
    return ok({ id: data.id });
  }

  if (!canManageSessions(ctx.membership)) {
    return fail(
      'FORBIDDEN',
      'Only founders, product managers, or project leads can schedule sessions.',
    );
  }

  const notesDoc = cleanNotes ?? sanitizeTipTapDoc(null);
  const searchText = [parsed.data.agenda ?? '', extractPlainTextFromTipTap(notesDoc)]
    .filter(Boolean)
    .join(' ')
    .trim();

  const { data, error } = await supabase
    .from('team_sessions')
    .insert({
      org_id: ctx.organization.id,
      title: parsed.data.title,
      session_kind: parsed.data.sessionKind,
      status: parsed.data.status,
      scheduled_at: scheduledAtIso,
      duration_minutes: parsed.data.durationMinutes,
      location_or_link: parsed.data.locationOrLink || null,
      project_id: parsed.data.projectId || null,
      presenter_id: parsed.data.presenterId || null,
      host_id: ctx.userId,
      topic_summary: parsed.data.topicSummary || null,
      agenda: parsed.data.agenda || null,
      notes: notesDoc as unknown as Json,
      search_text: searchText,
      learning_outcomes: parsed.data.learningOutcomes || null,
    })
    .select('id')
    .single();

  if (error || !data) return mapPostgresError(error);

  // Add host (and presenter when distinct) automatically to attendance roster
  const initialAttendees = new Set<string>([ctx.userId]);
  if (parsed.data.presenterId) initialAttendees.add(parsed.data.presenterId);
  await supabase.from('session_attendees').upsert(
    Array.from(initialAttendees).map((userId) => ({
      session_id: data.id,
      user_id: userId,
      org_id: ctx.organization.id,
      attendance_status: 'attending' as const,
    })),
    { onConflict: 'session_id,user_id', ignoreDuplicates: true },
  );

  revalidateSessionViews(data.id);
  return ok({ id: data.id });
}

export async function deleteSessionAction(
  sessionId: string,
): Promise<ActionResult<{ deleted: true }>> {
  const ctx = await requireActiveMember();
  if (!canAccessManagementOverview(ctx.membership)) {
    return fail('FORBIDDEN', 'Only founders or product managers can delete sessions.');
  }
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('team_sessions')
    .delete()
    .eq('id', sessionId)
    .eq('org_id', ctx.organization.id);
  if (error) return mapPostgresError(error);
  revalidateSessionViews();
  return ok({ deleted: true });
}

export async function upsertAttendanceAction(
  input: UpdateAttendanceInput,
): Promise<ActionResult<{ updated: true }>> {
  const ctx = await requireActiveMember();
  const parsed = updateAttendanceSchema.safeParse(input);
  if (!parsed.success) {
    return fail('VALIDATION', 'Invalid attendance update.');
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from('session_attendees').upsert(
    {
      session_id: parsed.data.sessionId,
      user_id: parsed.data.userId,
      org_id: ctx.organization.id,
      attendance_status: parsed.data.attendanceStatus,
      note: parsed.data.note || null,
    },
    { onConflict: 'session_id,user_id' },
  );
  if (error) return mapPostgresError(error);

  revalidateSessionViews(parsed.data.sessionId);
  return ok({ updated: true });
}

export async function inviteAllActiveMembersAction(
  sessionId: string,
): Promise<ActionResult<{ added: number }>> {
  const ctx = await requireActiveMember();
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) {
    return fail('VALIDATION', 'Invalid session.');
  }

  const supabase = await createServerSupabaseClient();
  const { data: session } = await supabase
    .from('team_sessions')
    .select('id, host_id, presenter_id')
    .eq('id', sessionId)
    .eq('org_id', ctx.organization.id)
    .maybeSingle();
  if (!session) return fail('NOT_FOUND', 'Session not found.');

  if (
    !canManageSessions(ctx.membership) &&
    session.host_id !== ctx.userId &&
    session.presenter_id !== ctx.userId
  ) {
    return fail('FORBIDDEN', 'Only hosts, presenters, or leads can invite the team.');
  }

  const [{ data: activeMembers }, { data: existing }] = await Promise.all([
    supabase
      .from('organization_members')
      .select('user_id')
      .eq('org_id', ctx.organization.id)
      .eq('status', 'active'),
    supabase.from('session_attendees').select('user_id').eq('session_id', sessionId),
  ]);

  const existingIds = new Set((existing ?? []).map((e) => e.user_id));
  const missing = (activeMembers ?? []).filter((m) => !existingIds.has(m.user_id));
  if (missing.length === 0) return ok({ added: 0 });

  const { error } = await supabase.from('session_attendees').insert(
    missing.map((m) => ({
      session_id: sessionId,
      user_id: m.user_id,
      org_id: ctx.organization.id,
      attendance_status: 'invited' as const,
    })),
  );
  if (error) return mapPostgresError(error);

  revalidateSessionViews(sessionId);
  return ok({ added: missing.length });
}

export async function createSuggestionAction(
  input: CreateSuggestionInput,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  const parsed = createSuggestionSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Please check the suggestion details.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('session_topic_suggestions')
    .insert({
      org_id: ctx.organization.id,
      suggested_by: ctx.userId,
      title: parsed.data.title,
      description: parsed.data.description || null,
      suggestion_type: parsed.data.suggestionType,
      guest_name:
        parsed.data.suggestionType === 'external_guest' ? parsed.data.guestName || null : null,
      guest_expertise:
        parsed.data.suggestionType === 'external_guest' ? parsed.data.guestExpertise || null : null,
      guest_contact:
        parsed.data.suggestionType === 'external_guest' ? parsed.data.guestContact || null : null,
    })
    .select('id')
    .single();
  if (error || !data) return mapPostgresError(error);

  revalidatePath('/sessions');
  return ok({ id: data.id });
}

export async function toggleSuggestionUpvoteAction(
  suggestionId: string,
): Promise<ActionResult<{ active: boolean }>> {
  const ctx = await requireActiveMember();
  if (!/^[0-9a-f-]{36}$/i.test(suggestionId)) {
    return fail('VALIDATION', 'Invalid suggestion.');
  }

  const supabase = await createServerSupabaseClient();
  const { data: existing } = await supabase
    .from('reactions')
    .select('id')
    .eq('entity_type', 'session_topic_suggestion')
    .eq('entity_id', suggestionId)
    .eq('user_id', ctx.userId)
    .eq('reaction', 'thumbs_up')
    .maybeSingle();

  if (existing) {
    const { error } = await supabase.from('reactions').delete().eq('id', existing.id);
    if (error) return mapPostgresError(error);
    revalidatePath('/sessions');
    return ok({ active: false });
  }

  const { error } = await supabase.from('reactions').insert({
    org_id: ctx.organization.id,
    entity_type: 'session_topic_suggestion',
    entity_id: suggestionId,
    user_id: ctx.userId,
    reaction: 'thumbs_up',
  });
  if (error) return mapPostgresError(error);

  revalidatePath('/sessions');
  return ok({ active: true });
}

export async function updateSuggestionStatusAction(
  input: UpdateSuggestionStatusInput,
): Promise<ActionResult<{ updated: true }>> {
  const ctx = await requireActiveMember();
  if (!canAccessManagementOverview(ctx.membership)) {
    return fail('FORBIDDEN', 'Only founders or product managers can triage topic suggestions.');
  }
  const parsed = updateSuggestionStatusSchema.safeParse(input);
  if (!parsed.success) return fail('VALIDATION', 'Invalid suggestion status.');

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('session_topic_suggestions')
    .update({ status: parsed.data.status })
    .eq('id', parsed.data.id)
    .eq('org_id', ctx.organization.id);
  if (error) return mapPostgresError(error);

  revalidatePath('/sessions');
  return ok({ updated: true });
}

export async function deleteSuggestionAction(
  suggestionId: string,
): Promise<ActionResult<{ deleted: true }>> {
  const ctx = await requireActiveMember();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('session_topic_suggestions')
    .delete()
    .eq('id', suggestionId)
    .eq('org_id', ctx.organization.id);
  if (error) return mapPostgresError(error);
  revalidatePath('/sessions');
  return ok({ deleted: true });
}

export async function convertSuggestionToSessionAction(
  input: ConvertSuggestionInput,
): Promise<ActionResult<{ sessionId: string }>> {
  const ctx = await requireActiveMember();
  if (!canAccessManagementOverview(ctx.membership)) {
    return fail(
      'FORBIDDEN',
      'Only founders or product managers can convert suggestions into scheduled sessions.',
    );
  }
  const parsed = convertSuggestionSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Check the session schedule details.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data: suggestion } = await supabase
    .from('session_topic_suggestions')
    .select('*')
    .eq('id', parsed.data.suggestionId)
    .eq('org_id', ctx.organization.id)
    .maybeSingle();

  if (!suggestion) return fail('NOT_FOUND', 'Suggestion not found.');
  if (suggestion.converted_session_id) {
    return ok({ sessionId: suggestion.converted_session_id });
  }

  const scheduledAtIso = fromZonedTime(
    `${parsed.data.scheduledDate}T${parsed.data.scheduledTime}:00`,
    ctx.organization.timezone,
  ).toISOString();

  const summaryParts = [
    suggestion.description?.trim(),
    suggestion.suggestion_type === 'external_guest' && suggestion.guest_name
      ? `Guest speaker: ${suggestion.guest_name}${suggestion.guest_expertise ? ` (${suggestion.guest_expertise})` : ''}`
      : null,
  ].filter(Boolean);

  const { data: session, error: sessionErr } = await supabase
    .from('team_sessions')
    .insert({
      org_id: ctx.organization.id,
      title: suggestion.title,
      session_kind: 'friday_sharing',
      status: 'scheduled',
      scheduled_at: scheduledAtIso,
      duration_minutes: parsed.data.durationMinutes,
      location_or_link: parsed.data.locationOrLink || null,
      presenter_id: parsed.data.presenterId || null,
      host_id: ctx.userId,
      topic_summary: summaryParts.join('\n') || null,
    })
    .select('id')
    .single();
  if (sessionErr || !session) return mapPostgresError(sessionErr);

  const { error: updateErr } = await supabase
    .from('session_topic_suggestions')
    .update({ status: 'scheduled', converted_session_id: session.id })
    .eq('id', suggestion.id);
  if (updateErr) return mapPostgresError(updateErr);

  revalidateSessionViews(session.id);
  return ok({ sessionId: session.id });
}
