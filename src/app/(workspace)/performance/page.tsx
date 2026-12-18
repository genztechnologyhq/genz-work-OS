import type { Metadata } from 'next';

import { PageHeader } from '@/components/shared/page-header';
import { PerformanceClient } from '@/features/performance/components/performance-client';
import { listPerformanceIndex } from '@/features/performance/queries';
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

  const { reviews, coverage } = await listPerformanceIndex(
    ctx.organization.id,
    ctx.userId,
    ctx.membership.role,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Performance & Growth"
        description="Private, evidence-based weekly and monthly reviews across eight transparent dimensions."
      />
      <PerformanceClient
        reviews={reviews}
        coverage={coverage}
        isManagement={isManagement}
        currentUserId={ctx.userId}
        todayIso={todayIso}
      />
    </div>
  );
}
