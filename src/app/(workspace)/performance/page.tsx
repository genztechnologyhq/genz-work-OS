import type { Metadata } from 'next';

import { PageHeader } from '@/components/shared/page-header';
import { PerformanceClient } from '@/features/performance/components/performance-client';
import { getTeamPerformancePulse, listPerformanceIndex } from '@/features/performance/queries';
import { canAccessManagementOverview } from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';
import { getTodayIsoDateInOrgZone } from '@/lib/dates';

export const metadata: Metadata = {
  title: 'Performance & Growth',
};

export default async function PerformancePage() {
  const ctx = await requireActiveMember();
  const isManagement = canAccessManagementOverview(ctx.membership);
  const todayIso = getTodayIsoDateInOrgZone(ctx.organization.timezone);

  const [{ reviews, coverage }, pulse] = await Promise.all([
    listPerformanceIndex(ctx.organization.id, ctx.userId, ctx.membership.role),
    isManagement
      ? getTeamPerformancePulse(
          ctx.organization.id,
          ctx.userId,
          ctx.membership.role,
          ctx.organization.timezone,
        )
      : Promise.resolve(null),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Performance & Growth"
        description="Track real team output across Today, Week, Month, and Overall — paired with private, evidence-based reviews."
      />
      <PerformanceClient
        reviews={reviews}
        coverage={coverage}
        pulse={pulse}
        isManagement={isManagement}
        currentUserId={ctx.userId}
        todayIso={todayIso}
      />
    </div>
  );
}
