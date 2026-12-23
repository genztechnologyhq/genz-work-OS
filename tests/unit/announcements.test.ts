import { describe, expect, it } from 'vitest';

import { createAnnouncementSchema } from '@/features/announcements/schemas';
import { canManageAnnouncements } from '@/lib/auth/permissions';

describe('Team Announcements permissions & validation', () => {
  it('allows only active founder_admin to manage announcements', () => {
    expect(canManageAnnouncements({ role: 'founder_admin', status: 'active' })).toBe(true);
    expect(canManageAnnouncements({ role: 'founder_admin', status: 'deactivated' })).toBe(false);
    expect(canManageAnnouncements({ role: 'product_manager', status: 'active' })).toBe(false);
    expect(canManageAnnouncements({ role: 'project_lead', status: 'active' })).toBe(false);
    expect(canManageAnnouncements({ role: 'developer', status: 'active' })).toBe(false);
    expect(canManageAnnouncements({ role: 'designer', status: 'active' })).toBe(false);
    expect(canManageAnnouncements({ role: 'intern', status: 'active' })).toBe(false);
    expect(canManageAnnouncements(null)).toBe(false);
  });

  it('validates announcement title, body, priority, and optional department', () => {
    expect(
      createAnnouncementSchema.safeParse({
        title: 'Sprint Kickoff',
        body: 'Meet at 10:00 AM EAT.',
        priority: 'important',
        targetDepartment: 'Engineering',
        isPinned: true,
      }).success,
    ).toBe(true);

    expect(
      createAnnouncementSchema.safeParse({
        title: 'A',
        body: 'Too short title',
      }).success,
    ).toBe(false);
  });
});
