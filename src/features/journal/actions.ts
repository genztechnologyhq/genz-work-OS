'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { requireActiveMember } from '@/lib/auth/session';
import { fail, mapPostgresError, ok, type ActionResult } from '@/lib/errors';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { saveJournalSchema, type SaveJournalInput } from '@/features/journal/schemas';

export async function saveJournalEntryAction(
  input: SaveJournalInput,
): Promise<ActionResult<{ id: string; status: 'draft' | 'submitted'; updatedAt: string }>> {
  const ctx = await requireActiveMember();
  const parsed = saveJournalSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Please check your journal entry.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const supabase = await createServerSupabaseClient();
  const payload = {
    entry_date: parsed.data.entryDate,
    project_id: parsed.data.projectId || null,
    task_id: parsed.data.taskId || null,
    entry_type: parsed.data.entryType,
    worked_on: parsed.data.workedOn,
    accomplished: parsed.data.accomplished || null,
    remaining: parsed.data.remaining || null,
    blockers: parsed.data.blockers || null,
    learned: parsed.data.learned || null,
    next_steps: parsed.data.nextSteps || null,
    visibility: parsed.data.visibility,
    status: parsed.data.status,
  };

  if (parsed.data.id) {
    const { data, error } = await supabase
      .from('work_journals')
      .update(payload)
      .eq('id', parsed.data.id)
      .eq('user_id', ctx.userId)
      .select('id, status, updated_at')
      .single();

    if (error || !data) return mapPostgresError(error);
    revalidatePath('/journal');
    revalidatePath('/overview');
    if (data.status === 'submitted' && parsed.data.visibility === 'team') {
      revalidatePath('/activity');
    }
    return ok({ id: data.id, status: data.status, updatedAt: data.updated_at });
  }

  const { data, error } = await supabase
    .from('work_journals')
    .insert({
      ...payload,
      org_id: ctx.organization.id,
      user_id: ctx.userId,
    })
    .select('id, status, updated_at')
    .single();

  if (error || !data) return mapPostgresError(error);

  revalidatePath('/journal');
  revalidatePath('/overview');
  if (data.status === 'submitted' && parsed.data.visibility === 'team') {
    revalidatePath('/activity');
  }
  return ok({ id: data.id, status: data.status, updatedAt: data.updated_at });
}

export async function deleteJournalEntryAction(
  id: string,
): Promise<ActionResult<{ deleted: true }>> {
  const ctx = await requireActiveMember();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('work_journals')
    .delete()
    .eq('id', id)
    .eq('user_id', ctx.userId);

  if (error) return mapPostgresError(error);

  revalidatePath('/journal');
  revalidatePath('/overview');
  return ok({ deleted: true });
}
