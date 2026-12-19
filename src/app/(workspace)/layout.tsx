import type { ReactNode } from 'react';

import { AppShell } from '@/components/layout/app-shell';
import { QuickJournalButton } from '@/features/journal/components/quick-journal-button';
import { listJournalTaskOptions } from '@/features/journal/queries';
import { NotificationsBell } from '@/features/notifications/components/notifications-bell';
import { listNotifications } from '@/features/notifications/queries';
import { listProjectOptions } from '@/features/projects/queries';
import { CommandPalette } from '@/features/search/components/command-palette';
import { requireActiveMember } from '@/lib/auth/session';
import { getTodayIsoDateInOrgZone } from '@/lib/dates';

export const dynamic = 'force-dynamic';

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const ctx = await requireActiveMember();
  const [projects, tasks, notifData] = await Promise.all([
    listProjectOptions(ctx.organization.id),
    listJournalTaskOptions(ctx.organization.id),
    listNotifications(ctx.userId, 10),
  ]);

  return (
    <AppShell
      organizationName={ctx.organization.name}
      organizationTagline={ctx.organization.tagline}
      headerAction={
        <div className="flex items-center gap-1.5">
          <CommandPalette />
          <QuickJournalButton
            projects={projects}
            tasks={tasks}
            todayIso={getTodayIsoDateInOrgZone(ctx.organization.timezone)}
          />
          <NotificationsBell
            userId={ctx.userId}
            initialItems={notifData.items}
            initialUnreadCount={notifData.unreadCount}
          />
        </div>
      }
      user={{
        id: ctx.userId,
        fullName: ctx.profile.full_name,
        displayName: ctx.profile.display_name,
        email: ctx.email,
        avatarUrl: ctx.avatarUrl,
        role: ctx.membership.role,
        jobTitle: ctx.membership.job_title,
      }}
    >
      {children}
    </AppShell>
  );
}
