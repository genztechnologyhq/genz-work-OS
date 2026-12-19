import type { Metadata } from 'next';

import { PageHeader } from '@/components/shared/page-header';
import { ActivityFeedClient } from '@/features/activity/components/activity-feed-client';
import { listActivityFeed } from '@/features/activity/queries';
import { listTeamMembers } from '@/features/organization/queries';
import { listProjectOptions, type PersonSummary } from '@/features/projects/queries';
import { requireActiveMember } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'Activity Feed',
};

export default async function ActivityPage() {
  const ctx = await requireActiveMember();
  const [initialPage, projects, members] = await Promise.all([
    listActivityFeed(ctx.organization.id, ctx.userId, { limit: 20 }),
    listProjectOptions(ctx.organization.id),
    listTeamMembers(ctx.organization.id),
  ]);

  const teamMembers: PersonSummary[] = members
    .filter((m) => m.status === 'active')
    .map((m) => ({
      userId: m.userId,
      fullName: m.fullName,
      displayName: m.displayName,
      avatarUrl: m.avatarUrl,
      jobTitle: m.jobTitle,
    }));

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader
        title="Activity Feed"
        description="Scroll through live updates as projects, tasks, journals, and docs move forward across GenZ."
      />
      <ActivityFeedClient
        initialPage={initialPage}
        projects={projects}
        teamMembers={teamMembers}
        orgId={ctx.organization.id}
        orgTimezone={ctx.organization.timezone}
        currentUser={{
          id: ctx.userId,
          name: ctx.profile.display_name?.trim() || ctx.profile.full_name,
          avatarUrl: ctx.avatarUrl,
        }}
      />
    </div>
  );
}
