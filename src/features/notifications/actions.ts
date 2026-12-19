'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveMember } from '@/lib/auth/session';
import { fail, mapPostgresError, ok, type ActionResult } from '@/lib/errors';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { listNotifications, type NotificationItem } from '@/features/notifications/queries';
import { notificationPrefsSchema, type NotificationPrefs } from '@/features/notifications/schemas';

export async function refreshNotificationsAction(): Promise<
  ActionResult<{ items: NotificationItem[]; unreadCount: number }>
> {
  const ctx = await requireActiveMember();
  const data = await listNotifications(ctx.userId, 10);
  return ok(data);
}

export async function markNotificationReadAction(
  notificationId: string,
): Promise<ActionResult<{ updated: true }>> {
  const ctx = await requireActiveMember();
  if (!/^[0-9a-f-]{36}$/i.test(notificationId)) {
    return fail('VALIDATION', 'Invalid notification.');
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', notificationId)
    .eq('recipient_id', ctx.userId);
  if (error) return mapPostgresError(error);

  revalidatePath('/notifications');
  return ok({ updated: true });
}

export async function markAllNotificationsReadAction(): Promise<ActionResult<{ updated: true }>> {
  const ctx = await requireActiveMember();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('recipient_id', ctx.userId)
    .is('read_at', null);
  if (error) return mapPostgresError(error);

  revalidatePath('/notifications');
  return ok({ updated: true });
}

export async function deleteNotificationAction(
  notificationId: string,
): Promise<ActionResult<{ deleted: true }>> {
  const ctx = await requireActiveMember();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('notifications')
    .delete()
    .eq('id', notificationId)
    .eq('recipient_id', ctx.userId);
  if (error) return mapPostgresError(error);

  revalidatePath('/notifications');
  return ok({ deleted: true });
}

export async function saveNotificationPrefsAction(
  input: NotificationPrefs,
): Promise<ActionResult<{ saved: true }>> {
  const ctx = await requireActiveMember();
  const parsed = notificationPrefsSchema.safeParse(input);
  if (!parsed.success) {
    return fail('VALIDATION', 'Invalid notification preferences.');
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('profiles')
    .update({
      notification_prefs: {
        enabled: parsed.data.enabled,
        muted_types: parsed.data.mutedTypes,
      },
    })
    .eq('id', ctx.userId);

  if (error) return mapPostgresError(error);
  revalidatePath('/settings');
  return ok({ saved: true });
}
