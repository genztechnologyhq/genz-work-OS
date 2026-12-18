import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { listTeamMembers } from '@/features/organization/queries';
import { listProjectOptions, type PersonSummary } from '@/features/projects/queries';
import { SessionDetailClient } from '@/features/sessions/components/session-detail-client';
import { getSessionDetail } from '@/features/sessions/queries';
import { canAccessManagementOverview, canManageSessions } from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'Session Details',
};

export default async function SessionDetailPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const ctx = await requireActiveMember();
  const { sessionId } = await params;

  const [session, projects, orgMembers] = await Promise.all([
    getSessionDetail(ctx.organization.id, sessionId),
    listProjectOptions(ctx.organization.id),
    listTeamMembers(ctx.organization.id),
  ]);

  if (!session) notFound();

  const teamMembers: PersonSummary[] = orgMembers
    .filter((m) => m.status === 'active')
    .map((m) => ({
      userId: m.userId,
      fullName: m.fullName,
      displayName: m.displayName,
      avatarUrl: m.avatarUrl,
      jobTitle: m.jobTitle,
    }));

  const isHostOrPresenter = session.hostId === ctx.userId || session.presenterId === ctx.userId;
  const canEdit = canManageSessions(ctx.membership) || isHostOrPresenter;

  return (
    <SessionDetailClient
      session={session}
      projects={projects}
      teamMembers={teamMembers}
      currentUserId={ctx.userId}
      canEdit={canEdit}
      canManageRoster={canEdit}
      canDelete={canAccessManagementOverview(ctx.membership)}
      orgTimezone={ctx.organization.timezone}
    />
  );
}
