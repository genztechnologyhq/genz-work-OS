import type { Metadata } from 'next';

import { PageHeader } from '@/components/shared/page-header';
import { AnnouncementsClient } from '@/features/announcements/components/announcements-client';
import { listAnnouncements, listOrgDepartments } from '@/features/announcements/queries';
import { canManageAnnouncements } from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'Announcements',
};

export default async function AnnouncementsPage() {
  const ctx = await requireActiveMember();
  const canManage = canManageAnnouncements(ctx.membership);

  const [items, departments] = await Promise.all([
    listAnnouncements(ctx.organization.id),
    listOrgDepartments(ctx.organization.id),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Team Updates"
        title="Team"
        accentWord="Announcements"
        description={
          canManage
            ? 'Publish org-wide or team-specific announcements. Only Admins can post, pin, or delete.'
            : 'Important updates and announcements from organization Admins.'
        }
      />
      <AnnouncementsClient items={items} departments={departments} canManage={canManage} />
    </div>
  );
}
