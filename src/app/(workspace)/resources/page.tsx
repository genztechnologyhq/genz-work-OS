import type { Metadata } from 'next';

import { KNOWLEDGE_TABS } from '@/components/layout/nav-config';
import { PageHeader } from '@/components/shared/page-header';
import { SectionTabs } from '@/components/shared/section-tabs';
import { ResourcesClient } from '@/features/learning/components/resources-client';
import { listSharedResources } from '@/features/learning/queries';
import { requireActiveMember } from '@/lib/auth/session';
import { getTodayIsoDateInOrgZone } from '@/lib/dates';

export const metadata: Metadata = {
  title: 'Shared Resources',
};

export default async function ResourcesPage() {
  const ctx = await requireActiveMember();
  const todayIso = getTodayIsoDateInOrgZone(ctx.organization.timezone);
  const resources = await listSharedResources(ctx.organization.id);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Knowledge"
        title="Resources"
        description="Shared learning platforms, courses, docs, and links curated by the GenZ team."
      />
      <SectionTabs items={KNOWLEDGE_TABS} />
      <ResourcesClient resources={resources} currentUserId={ctx.userId} todayIso={todayIso} />
    </div>
  );
}
