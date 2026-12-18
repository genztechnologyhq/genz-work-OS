import type { Metadata } from 'next';
import { StickyNote } from 'lucide-react';

import { PlannedModulePage } from '@/components/shared/planned-module-page';

export const metadata: Metadata = { title: 'My Private Notes' };

export default function MyNotesPage() {
  return (
    <PlannedModulePage
      title="My Private Notes"
      description="A strictly private space for scratch notes, ideas, research, technical references, and bookmarks."
      phase="Phase 3"
      icon={StickyNote}
      highlights={[
        'Owner-only Postgres RLS — inaccessible even to Founder / Admin',
        'Supports notes, ideas, technical notes, research, and bookmarks',
        'Tags, pinning, TipTap rich text, and private search',
        'Safe one-way copy action to share polished notes to Knowledge Hub',
      ]}
    />
  );
}
