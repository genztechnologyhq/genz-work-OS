import type { Metadata } from 'next';

import { PageHeader } from '@/components/shared/page-header';
import { KnowledgeClient } from '@/features/knowledge/components/knowledge-client';
import { listKnowledgeArticles } from '@/features/knowledge/queries';
import { listProjectOptions } from '@/features/projects/queries';
import { requireActiveMember } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'Knowledge Hub',
};

export default async function KnowledgePage() {
  const ctx = await requireActiveMember();
  const [articles, projects] = await Promise.all([
    listKnowledgeArticles(ctx.organization.id),
    listProjectOptions(ctx.organization.id),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Knowledge Hub"
        description="Shared technical documentation, tutorials, troubleshooting logs, architecture decisions, and best practices."
      />
      <KnowledgeClient articles={articles} projects={projects} currentUserId={ctx.userId} />
    </div>
  );
}
