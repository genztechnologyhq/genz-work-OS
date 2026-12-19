import type { Metadata } from 'next';
import { addDays, format, getDay } from 'date-fns';

import { KNOWLEDGE_TABS } from '@/components/layout/nav-config';
import { PageHeader } from '@/components/shared/page-header';
import { SectionTabs } from '@/components/shared/section-tabs';
import { listTeamMembers } from '@/features/organization/queries';
import { listProjectOptions, type PersonSummary } from '@/features/projects/queries';
import { SessionsClient } from '@/features/sessions/components/sessions-client';
import { listTeamSessions, listTopicSuggestions } from '@/features/sessions/queries';
import {
  canAccessManagementOverview,
  canManageOrganization,
  canManageSessions,
} from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';
import { getTodayIsoDateInOrgZone } from '@/lib/dates';

export const metadata: Metadata = {
  title: 'Meetings & Sessions',
};

function computeNextFridayIso(todayIso: string): string {
  const base = new Date(`${todayIso}T12:00:00Z`);
  const day = getDay(base); // 0 = Sun ... 5 = Fri
  const daysUntilFriday = (5 - day + 7) % 7;
  return format(addDays(base, daysUntilFriday), 'yyyy-MM-dd');
}

export default async function SessionsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const ctx = await requireActiveMember();
  const { tab } = await searchParams;

  const canManageSuggestions = canAccessManagementOverview(ctx.membership);
  const todayIso = getTodayIsoDateInOrgZone(ctx.organization.timezone);
  const nextFridayIso = computeNextFridayIso(todayIso);

  const [sessionData, suggestions, projects, orgMembers] = await Promise.all([
    listTeamSessions(
      ctx.organization.id,
      ctx.organization.timezone,
      ctx.organization.weekly_meeting_target,
    ),
    listTopicSuggestions(ctx.organization.id, ctx.userId, canManageSuggestions),
    listProjectOptions(ctx.organization.id),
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
        eyebrow="Knowledge"
        title="Sessions"
        description="Weekly team meetings, Friday knowledge-sharing talks, materials, and topic ideas."
      />
      <SectionTabs items={KNOWLEDGE_TABS} />
      <SessionsClient
        sessions={sessionData.sessions}
        suggestions={suggestions}
        weeklyMeetingsCount={sessionData.weeklyMeetingsCount}
        weeklyMeetingTarget={sessionData.weeklyMeetingTarget}
        nextFridaySession={sessionData.nextFridaySession}
        projects={projects}
        teamMembers={teamMembers}
        canScheduleSessions={canManageSessions(ctx.membership)}
        canManageSuggestions={canManageSuggestions}
        isFounderAdmin={canManageOrganization(ctx.membership)}
        currentUserId={ctx.userId}
        orgTimezone={ctx.organization.timezone}
        todayIso={todayIso}
        nextFridayIso={nextFridayIso}
        initialTab={tab}
      />
    </div>
  );
}
