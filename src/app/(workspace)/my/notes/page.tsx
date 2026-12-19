import type { Metadata } from 'next';

import { KNOWLEDGE_TABS } from '@/components/layout/nav-config';
import { PageHeader } from '@/components/shared/page-header';
import { SectionTabs } from '@/components/shared/section-tabs';
import { NotesClient } from '@/features/notes/components/notes-client';
import { listMyPersonalNotes } from '@/features/notes/queries';
import { listProjectOptions } from '@/features/projects/queries';
import { requireActiveMember } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'My Private Notes',
};

export default async function MyNotesPage() {
  const ctx = await requireActiveMember();
  const [notes, projects] = await Promise.all([
    listMyPersonalNotes(ctx.organization.id, ctx.userId),
    listProjectOptions(ctx.organization.id),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Knowledge"
        title="Private Notes"
        description="Strictly private — only you can read or search these notes. Copy any note to Docs when ready."
      />
      <SectionTabs items={KNOWLEDGE_TABS} />
      <NotesClient notes={notes} projects={projects} />
    </div>
  );
}
