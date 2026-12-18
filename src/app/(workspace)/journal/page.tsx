import type { Metadata } from 'next';

import { PageHeader } from '@/components/shared/page-header';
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
  searchParams: Promise<{ scope?: string }>;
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
        title="Work Journal"
        description="Fast 3–5 minute daily documentation of progress, blockers, learnings, and next steps. Press Cmd/Ctrl+J anywhere to log work."
      />
      <JournalClient
        myEntries={myEntries}
        teamEntries={teamEntries}
        projects={projects}
        tasks={tasks}
        teamMembers={teamMembers}
        currentUserId={ctx.userId}
        todayIso={getTodayIsoDateInOrgZone(ctx.organization.timezone)}
        initialScope={params.scope === 'team' ? 'team' : 'mine'}
      />
    </div>
  );
}
