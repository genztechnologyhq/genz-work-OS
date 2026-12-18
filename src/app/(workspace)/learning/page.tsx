import type { Metadata } from 'next';
import { GraduationCap } from 'lucide-react';

import { PlannedModulePage } from '@/components/shared/planned-module-page';

export const metadata: Metadata = { title: 'Learning & Development' };

export default function LearningPage() {
  return (
    <PlannedModulePage
      title="Learning & Development"
      description="Personal learning records, technical growth, weekly reflections, and mentorship notes."
      phase="Phase 4"
      icon={GraduationCap}
      highlights={[
        'Shared and private learning records tied to projects and goals',
        'Weekly reflections with configurable visibility',
        'Mentorship logs restricted to mentor, mentee, and Founder / Admin',
        'Team learning highlights surfaced on the Founder dashboard',
      ]}
    />
  );
}
