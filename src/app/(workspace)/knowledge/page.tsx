import type { Metadata } from 'next';

import { KNOWLEDGE_TABS } from '@/components/layout/nav-config';
import { PageHeader } from '@/components/shared/page-header';
import { SectionTabs } from '@/components/shared/section-tabs';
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
        eyebrow="Knowledge"
        title="Knowledge"
        description="Shared docs, learning notes, Friday sessions, and your private scratchpad."
      />
      <SectionTabs items={KNOWLEDGE_TABS} />
      <KnowledgeClient articles={articles} projects={projects} currentUserId={ctx.userId} />
    </div>
  );
}
