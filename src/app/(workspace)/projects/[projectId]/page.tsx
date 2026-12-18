import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { listActivityFeed } from '@/features/activity/queries';
import { listTeamMembers } from '@/features/organization/queries';
import { ProjectDetailClient } from '@/features/projects/components/project-detail-client';
import { getProjectDetail, type PersonSummary } from '@/features/projects/queries';
import { listProjectTasks } from '@/features/tasks/queries';
import {
  canAccessManagementOverview,
  canContributeByRole,
  canDeleteProject,
  canManageProjectByRole,
} from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';
import { getTodayIsoDateInOrgZone } from '@/lib/dates';

export const metadata: Metadata = {
  title: 'Project Workspace',
};

export default async function ProjectDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ tab?: string; task?: string }>;
}) {
  const ctx = await requireActiveMember();
  const { projectId } = await params;
  const query = await searchParams;

  const project = await getProjectDetail(projectId, ctx.userId);
  if (!project) notFound();

  const [tasks, activityPage, orgMembers] = await Promise.all([
    listProjectTasks(ctx.organization.id, projectId),
    listActivityFeed(ctx.organization.id, ctx.userId, { projectId, limit: 20 }),
    listTeamMembers(ctx.organization.id),
  ]);

  const allTeamMembers: PersonSummary[] = orgMembers
    .filter((m) => m.status === 'active')
    .map((m) => ({
      userId: m.userId,
      fullName: m.fullName,
      displayName: m.displayName,
      avatarUrl: m.avatarUrl,
      jobTitle: m.jobTitle,
    }));

  const canManage = canManageProjectByRole(ctx.membership, project.callerProjectRole);
  const canChangeGovernance = canAccessManagementOverview(ctx.membership);
  const canDelete = canDeleteProject(ctx.membership);
  const canContribute = canContributeByRole(ctx.membership, project.callerProjectRole);

  return (
    <ProjectDetailClient
      project={project}
      tasks={tasks}
      activityPage={activityPage}
      allTeamMembers={allTeamMembers}
      currentUserId={ctx.userId}
      canManage={canManage}
      canChangeGovernance={canChangeGovernance}
      canDelete={canDelete}
      canContribute={canContribute}
      todayIso={getTodayIsoDateInOrgZone(ctx.organization.timezone)}
      orgTimezone={ctx.organization.timezone}
      initialTab={query.tab}
      initialTaskId={query.task ?? null}
    />
  );
}
