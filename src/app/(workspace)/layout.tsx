import type { ReactNode } from 'react';

import { AppShell } from '@/components/layout/app-shell';
import { QuickJournalButton } from '@/features/journal/components/quick-journal-button';
import { listJournalTaskOptions } from '@/features/journal/queries';
import { listProjectOptions } from '@/features/projects/queries';
import { requireActiveMember } from '@/lib/auth/session';
import { getTodayIsoDateInOrgZone } from '@/lib/dates';

export const dynamic = 'force-dynamic';

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const ctx = await requireActiveMember();
  const [projects, tasks] = await Promise.all([
    listProjectOptions(ctx.organization.id),
    listJournalTaskOptions(ctx.organization.id),
  ]);

  return (
    <AppShell
      organizationName={ctx.organization.name}
      organizationTagline={ctx.organization.tagline}
      headerAction={
        <QuickJournalButton
          projects={projects}
          tasks={tasks}
          todayIso={getTodayIsoDateInOrgZone(ctx.organization.timezone)}
        />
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
