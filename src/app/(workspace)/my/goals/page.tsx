import type { Metadata } from 'next';

import { PageHeader } from '@/components/shared/page-header';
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
        title="My Goals"
        description="Unified learning, professional growth, and delivery goals tracked across your journey at GenZ."
      />
      <GoalsClient goals={goals} skills={skills} dimensions={dimensions} />
    </div>
  );
}
