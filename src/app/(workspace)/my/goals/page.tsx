import type { Metadata } from 'next';
import { Target } from 'lucide-react';

import { PlannedModulePage } from '@/components/shared/planned-module-page';

export const metadata: Metadata = { title: 'My Goals' };

export default function MyGoalsPage() {
  return (
    <PlannedModulePage
      title="My Goals"
      description="Track your personal learning, professional growth, and delivery goals over time."
      phase="Phase 4"
      icon={Target}
      highlights={[
        'Unified goals covering learning, growth, and delivery',
        'Optional links to skills, review dimensions, and feedback reviews',
        'Status tracking across active, paused, and completed goals',
        'Private progress notes shared with your mentor or manager',
      ]}
    />
  );
}
