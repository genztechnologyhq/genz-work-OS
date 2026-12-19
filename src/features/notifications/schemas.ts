import { z } from 'zod';

export const NOTIFICATION_TYPES = [
  'task.assigned',
  'task.in_review',
  'task.blocked',
  'session.presenter_assigned',
  'review.shared',
  'comment.added',
] as const;

export type NotificationTypeKey = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_TYPE_LABELS: Record<NotificationTypeKey, string> = {
  'task.assigned': 'Task assignments',
  'task.in_review': 'Tasks submitted for review',
  'task.blocked': 'Tasks marked blocked',
  'session.presenter_assigned': 'Session presenter assignments',
  'review.shared': 'Performance reviews & reflections',
  'comment.added': 'Comments on items you own',
};

export const notificationPrefsSchema = z.object({
  enabled: z.boolean(),
  mutedTypes: z.array(z.enum(NOTIFICATION_TYPES)).max(20),
});

export type NotificationPrefs = z.infer<typeof notificationPrefsSchema>;

export function parseNotificationPrefs(raw: unknown): NotificationPrefs {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { enabled: true, mutedTypes: [] };
  }
  const obj = raw as Record<string, unknown>;
  const enabled = typeof obj.enabled === 'boolean' ? obj.enabled : true;
  const mutedRaw = Array.isArray(obj.muted_types) ? obj.muted_types : [];
  const allowed = new Set<string>(NOTIFICATION_TYPES);
  const mutedTypes = mutedRaw.filter(
    (v): v is NotificationTypeKey => typeof v === 'string' && allowed.has(v),
  );
  return { enabled, mutedTypes };
}
