import type { Metadata } from 'next';
import { BookOpen } from 'lucide-react';

import { PlannedModulePage } from '@/components/shared/planned-module-page';

export const metadata: Metadata = { title: 'Knowledge Hub' };

export default function KnowledgePage() {
  return (
    <PlannedModulePage
      title="Knowledge Hub"
      description="Shared technical documentation, tutorials, troubleshooting logs, ADRs, and best practices."
      phase="Phase 3"
      icon={BookOpen}
      highlights={[
        'TipTap rich-text articles stored safely as structured JSON',
        'Categories, tags, project links, and full-text search',
        'Safe one-way copy from private Personal Notes to shared drafts',
        'Private file attachments delivered via short-lived signed URLs',
      ]}
    />
  );
}
