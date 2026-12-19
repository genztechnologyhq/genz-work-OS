import { describe, expect, it } from 'vitest';

import { notificationPrefsSchema, parseNotificationPrefs } from '@/features/notifications/schemas';

describe('Phase 6 notification preferences', () => {
  it('parses empty or malformed preference JSON safely to defaults', () => {
    expect(parseNotificationPrefs(null)).toEqual({ enabled: true, mutedTypes: [] });
    expect(parseNotificationPrefs({})).toEqual({ enabled: true, mutedTypes: [] });
    expect(parseNotificationPrefs('invalid')).toEqual({ enabled: true, mutedTypes: [] });
  });

  it('filters unknown muted notification keys', () => {
    expect(
      parseNotificationPrefs({
        enabled: false,
        muted_types: ['task.assigned', 'unknown.type', 123, 'review.shared'],
      }),
    ).toEqual({
      enabled: false,
      mutedTypes: ['task.assigned', 'review.shared'],
    });
  });

  it('validates notificationPrefsSchema strictly', () => {
    expect(
      notificationPrefsSchema.safeParse({
        enabled: true,
        mutedTypes: ['comment.added'],
      }).success,
    ).toBe(true);

    expect(
      notificationPrefsSchema.safeParse({
        enabled: true,
        mutedTypes: ['not.a.real.type'],
      }).success,
    ).toBe(false);
  });
});
