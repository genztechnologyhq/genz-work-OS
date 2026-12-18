import type { Metadata } from 'next';

import { PageHeader } from '@/components/shared/page-header';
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
        title="My Private Notes"
        description="Your personal space for scratch notes, technical thoughts, ideas, research, and bookmarks."
      />
      <NotesClient notes={notes} projects={projects} />
    </div>
  );
}
