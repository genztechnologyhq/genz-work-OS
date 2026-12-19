import type { Metadata } from 'next';

import { MY_WORK_TABS } from '@/components/layout/nav-config';
import { PageHeader } from '@/components/shared/page-header';
import { SectionTabs } from '@/components/shared/section-tabs';
import { listTeamMembers } from '@/features/organization/queries';
import { listProjectOptions, type PersonSummary } from '@/features/projects/queries';
import { MyTasksClient } from '@/features/tasks/components/my-tasks-client';
import { listMyTasks } from '@/features/tasks/queries';
import { canAccessManagementOverview } from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';
import { getTodayIsoDateInOrgZone } from '@/lib/dates';

export const metadata: Metadata = {
  title: 'My Tasks',
};

export default async function MyTasksPage() {
  const ctx = await requireActiveMember();
  const [tasks, projects, members] = await Promise.all([
    listMyTasks(ctx.organization.id, ctx.userId),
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
    <div className="space-y-6">
      <PageHeader
        eyebrow="My Work"
        title="My Work"
        description="Your assigned tasks, daily work updates, and personal goals in one place."
      />
      <SectionTabs items={MY_WORK_TABS} />
      <MyTasksClient
        tasks={tasks}
        projects={projects}
        teamMembers={teamMembers}
        currentUserId={ctx.userId}
        todayIso={getTodayIsoDateInOrgZone(ctx.organization.timezone)}
        orgTimezone={ctx.organization.timezone}
        canDelete={canAccessManagementOverview(ctx.membership)}
      />
    </div>
  );
}
