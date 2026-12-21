import type { Metadata } from 'next';

import { PageHeader } from '@/components/shared/page-header';
import { PerformanceClient } from '@/features/performance/components/performance-client';
import { getTeamPerformancePulse, listPerformanceIndex } from '@/features/performance/queries';
import { canViewTeamPerformance } from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';
import { getTodayIsoDateInOrgZone } from '@/lib/dates';

export const metadata: Metadata = {
  title: 'Performance & Growth',
};

export default async function PerformancePage() {
  const ctx = await requireActiveMember();
  const hasTeamPerformance = canViewTeamPerformance(ctx.membership);
  const todayIso = getTodayIsoDateInOrgZone(ctx.organization.timezone);

  const [{ reviews, coverage }, pulse] = await Promise.all([
    listPerformanceIndex(ctx.organization.id, ctx.userId, hasTeamPerformance),
    hasTeamPerformance
      ? getTeamPerformancePulse(
          ctx.organization.id,
          ctx.userId,
          hasTeamPerformance,
          ctx.organization.timezone,
        )
      : Promise.resolve(null),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Performance & Growth"
        description={
          hasTeamPerformance
            ? 'Track real team output across Today, Week, Month, and Overall — paired with private, evidence-based reviews.'
            : 'Your private growth timeline, shared feedback, and self-reflections.'
        }
      />
      <PerformanceClient
        reviews={reviews}
        coverage={hasTeamPerformance ? coverage : []}
        pulse={pulse}
        isManagement={hasTeamPerformance}
        currentUserId={ctx.userId}
        todayIso={todayIso}
      />
    </div>
  );
}
