import type { Metadata } from 'next';
import { TrendingUp } from 'lucide-react';

import { PlannedModulePage } from '@/components/shared/planned-module-page';

export const metadata: Metadata = { title: 'Performance & Growth' };

export default function PerformancePage() {
  return (
    <PlannedModulePage
      title="Performance & Growth"
      description="Private, evidence-based weekly and monthly reviews across eight transparent dimensions."
      phase="Phase 5"
      icon={TrendingUp}
      highlights={[
        'Qualitative rubric with mandatory written evidence per rated dimension',
        'No rankings, no leaderboards, and no automated employment scoring',
        'Side-by-side evidence drawer linking real tasks, journals, and docs',
        'Draft → Shared → Acknowledged flow with internship checkpoint tracking',
      ]}
    />
  );
}
