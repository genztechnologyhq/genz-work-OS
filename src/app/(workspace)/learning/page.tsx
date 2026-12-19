import type { Metadata } from 'next';
import { format, startOfWeek } from 'date-fns';

import { KNOWLEDGE_TABS } from '@/components/layout/nav-config';
import { PageHeader } from '@/components/shared/page-header';
import { SectionTabs } from '@/components/shared/section-tabs';
import { LearningClient } from '@/features/learning/components/learning-client';
import {
  listLearningRecords,
  listMentorshipRecords,
  listMyGoals,
  listWeeklyReflections,
} from '@/features/learning/queries';
import { listSkillsCatalog, listTeamMembers } from '@/features/organization/queries';
import { listProjectOptions, type PersonSummary } from '@/features/projects/queries';
import { canManageSkillsCatalog } from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';
import { getTodayIsoDateInOrgZone } from '@/lib/dates';

export const metadata: Metadata = {
  title: 'Learning & Development',
};

export default async function LearningPage() {
  const ctx = await requireActiveMember();
  const todayIso = getTodayIsoDateInOrgZone(ctx.organization.timezone);
  const weekStartIso = format(
    startOfWeek(new Date(`${todayIso}T12:00:00Z`), { weekStartsOn: 1 }),
    'yyyy-MM-dd',
  );

  const [records, reflections, mentorships, myGoals, projects, orgMembers, skillsCatalog] =
    await Promise.all([
      listLearningRecords(ctx.organization.id),
      listWeeklyReflections(ctx.organization.id),
      listMentorshipRecords(ctx.organization.id),
      listMyGoals(ctx.organization.id, ctx.userId),
      listProjectOptions(ctx.organization.id),
      listTeamMembers(ctx.organization.id),
      listSkillsCatalog(ctx.organization.id),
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
        title="Learning"
        description="Share what you learned, weekly reflections, and mentorship notes."
      />
      <SectionTabs items={KNOWLEDGE_TABS} />
      <LearningClient
        records={records}
        reflections={reflections}
        mentorships={mentorships}
        myGoals={myGoals}
        projects={projects}
        teamMembers={teamMembers}
        skillsCatalog={skillsCatalog}
        canManageSkills={canManageSkillsCatalog(ctx.membership)}
        currentUserId={ctx.userId}
        todayIso={todayIso}
        currentWeekStartIso={weekStartIso}
      />
    </div>
  );
}
