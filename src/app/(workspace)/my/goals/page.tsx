import type { Metadata } from 'next';

import { MY_WORK_TABS } from '@/components/layout/nav-config';
import { PageHeader } from '@/components/shared/page-header';
import { SectionTabs } from '@/components/shared/section-tabs';
import { GoalsClient } from '@/features/learning/components/goals-client';
import { listMyGoals, listPerformanceDimensions } from '@/features/learning/queries';
import { listSkillsCatalog } from '@/features/organization/queries';
import { requireActiveMember } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'My Goals',
};

export default async function MyGoalsPage() {
  const ctx = await requireActiveMember();
  const [goals, skills, dimensions] = await Promise.all([
    listMyGoals(ctx.organization.id, ctx.userId),
    listSkillsCatalog(ctx.organization.id),
    listPerformanceDimensions(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="My Work"
        title="My Goals"
        description="Simple learning, growth, and delivery goals you want to focus on."
      />
      <SectionTabs items={MY_WORK_TABS} />
      <GoalsClient goals={goals} skills={skills} dimensions={dimensions} />
    </div>
  );
}
