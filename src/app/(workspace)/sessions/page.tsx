import type { Metadata } from 'next';
import { CalendarDays } from 'lucide-react';

import { PlannedModulePage } from '@/components/shared/planned-module-page';

export const metadata: Metadata = { title: 'Meetings & Sessions' };

export default function SessionsPage() {
  return (
    <PlannedModulePage
      title="Meetings & Sessions"
      description="Schedule and archive weekly team meetings (3+/week) and Friday peer-to-peer knowledge-sharing sessions."
      phase="Phase 4"
      icon={CalendarDays}
      highlights={[
        'Dedicated Friday knowledge-sharing presenter, materials, and outcomes',
        'Weekly meeting cadence tracking across the team',
        'Attendance tracking, agendas, notes, and historical session archive',
        'Topic and external guest recommendations with team upvotes',
      ]}
    />
  );
}
