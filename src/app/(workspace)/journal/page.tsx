import type { Metadata } from 'next';

import { MY_WORK_TABS } from '@/components/layout/nav-config';
import { PageHeader } from '@/components/shared/page-header';
import { SectionTabs } from '@/components/shared/section-tabs';
import { JournalClient } from '@/features/journal/components/journal-client';
import { listJournalEntries, listJournalTaskOptions } from '@/features/journal/queries';
import { listTeamMembers } from '@/features/organization/queries';
import { listProjectOptions, type PersonSummary } from '@/features/projects/queries';
import { requireActiveMember } from '@/lib/auth/session';
import { getTodayIsoDateInOrgZone } from '@/lib/dates';

export const metadata: Metadata = {
  title: 'Work Journal',
};

export default async function JournalPage({
  searchParams,
}: {
  searchParams: Promise<{ scope?: string; edit?: string }>;
}) {
  const ctx = await requireActiveMember();
  const params = await searchParams;
  const [myEntries, teamEntries, projects, tasks, orgMembers] = await Promise.all([
    listJournalEntries(ctx.organization.id, ctx.userId, 'mine'),
    listJournalEntries(ctx.organization.id, ctx.userId, 'team'),
    listProjectOptions(ctx.organization.id),
    listJournalTaskOptions(ctx.organization.id),
    listTeamMembers(ctx.organization.id),
  ]);

  const teamMembers: PersonSummary[] = orgMembers
    .filter((m) => m.status === 'active')
    .map((m) => ({
      userId: m.userId,
      fullName: m.fullName,
      displayName: m.displayName,
      avatarUrl: m.avatarUrl,
      jobTitle: m.jobTitle,
    }));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="My Work"
        title="Work Journal"
        description="Quick daily updates, blockers, and team progress history. Press ⌘J anywhere to log work."
      />
      <SectionTabs items={MY_WORK_TABS} />
      <JournalClient
        myEntries={myEntries}
        teamEntries={teamEntries}
        projects={projects}
        tasks={tasks}
        teamMembers={teamMembers}
        currentUserId={ctx.userId}
        todayIso={getTodayIsoDateInOrgZone(ctx.organization.timezone)}
        initialScope={params.scope === 'team' ? 'team' : 'mine'}
        initialEditId={params.edit}
      />
    </div>
  );
}
