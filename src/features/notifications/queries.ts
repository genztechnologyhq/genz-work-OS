import { createServerSupabaseClient } from '@/lib/supabase/server';

export type NotificationItem = {
  id: string;
  notificationType: string;
  title: string;
  body: string | null;
  href: string;
  readAt: string | null;
  createdAt: string;
};

export async function listNotifications(
  userId: string,
  limit = 40,
): Promise<{ items: NotificationItem[]; unreadCount: number }> {
  const supabase = await createServerSupabaseClient();
  const [{ data: rows }, { count }] = await Promise.all([
    supabase
      .from('notifications')
      .select('id, notification_type, title, body, href, read_at, created_at')
      .eq('recipient_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit),
    supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('recipient_id', userId)
      .is('read_at', null),
  ]);

  return {
    items: (rows ?? []).map((r) => ({
      id: r.id,
      notificationType: r.notification_type,
      title: r.title,
      body: r.body,
      href: r.href,
      readAt: r.read_at,
      createdAt: r.created_at,
    })),
    unreadCount: count ?? 0,
  };
}
