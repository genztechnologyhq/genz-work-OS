import type { Metadata } from 'next';

import { PageHeader } from '@/components/shared/page-header';
import { NotificationsPageClient } from '@/features/notifications/components/notifications-page-client';
import { listNotifications } from '@/features/notifications/queries';
import { requireActiveMember } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'Notifications',
};

export default async function NotificationsPage() {
  const ctx = await requireActiveMember();
  const { items, unreadCount } = await listNotifications(ctx.userId, 50);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Updates on tasks, comments, Friday sessions, and private performance reviews."
      />
      <NotificationsPageClient
        items={items}
        unreadCount={unreadCount}
        orgTimezone={ctx.organization.timezone}
      />
    </div>
  );
}
