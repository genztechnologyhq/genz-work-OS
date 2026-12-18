import type { Metadata } from 'next';

import { PageHeader } from '@/components/shared/page-header';
import { listTeamMembers } from '@/features/organization/queries';
import { ProjectsClient } from '@/features/projects/components/projects-client';
import { listProjects, type PersonSummary } from '@/features/projects/queries';
import { canCreateProject } from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'Projects',
};

export default async function ProjectsPage() {
  const ctx = await requireActiveMember();
  const [projects, members] = await Promise.all([
    listProjects(ctx.organization.id),
    listTeamMembers(ctx.organization.id),
  ]);

  const teamPeople: PersonSummary[] = members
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
        title="Projects"
        description="Internal products (including AgriX), client engagements, and research initiatives."
      />
      <ProjectsClient
        projects={projects}
        teamMembers={teamPeople}
        canCreate={canCreateProject(ctx.membership)}
        defaultManagerId={ctx.userId}
      />
    </div>
  );
}
