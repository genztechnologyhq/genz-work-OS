'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import {
  createAnnouncementSchema,
  type CreateAnnouncementInput,
} from '@/features/announcements/schemas';
import { canManageAnnouncements } from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';
import { fail, mapPostgresError, ok, type ActionResult } from '@/lib/errors';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function createAnnouncementAction(
  input: CreateAnnouncementInput,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  if (!canManageAnnouncements(ctx.membership)) {
    return fail('FORBIDDEN', 'Only Admins can publish team announcements.');
  }

  const parsed = createAnnouncementSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Please check the announcement title and message.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const targetDept = parsed.data.targetDepartment?.trim() || null;
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('team_announcements')
    .insert({
      org_id: ctx.organization.id,
      author_id: ctx.userId,
      title: parsed.data.title,
      body: parsed.data.body,
      target_department: targetDept,
      priority: parsed.data.priority,
      is_pinned: parsed.data.isPinned,
    })
    .select('id')
    .single();

  if (error || !data) {
    return mapPostgresError(error);
  }

  revalidatePath('/announcements');
  revalidatePath('/overview');
  revalidatePath('/notifications');
  return ok({ id: data.id });
}

export async function togglePinAnnouncementAction(
  id: string,
  isPinned: boolean,
): Promise<ActionResult<{ id: string; isPinned: boolean }>> {
  const ctx = await requireActiveMember();
  if (!canManageAnnouncements(ctx.membership)) {
    return fail('FORBIDDEN', 'Only Admins can pin or unpin announcements.');
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('team_announcements')
    .update({ is_pinned: isPinned })
    .eq('id', id)
    .eq('org_id', ctx.organization.id)
    .select('id, is_pinned')
    .single();

  if (error || !data) {
    return mapPostgresError(error);
  }

  revalidatePath('/announcements');
  revalidatePath('/overview');
  return ok({ id: data.id, isPinned: data.is_pinned });
}

export async function deleteAnnouncementAction(
  id: string,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  if (!canManageAnnouncements(ctx.membership)) {
    return fail('FORBIDDEN', 'Only Admins can delete announcements.');
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('team_announcements')
    .delete()
    .eq('id', id)
    .eq('org_id', ctx.organization.id);

  if (error) {
    return mapPostgresError(error);
  }

  revalidatePath('/announcements');
  revalidatePath('/overview');
  return ok({ id });
}
