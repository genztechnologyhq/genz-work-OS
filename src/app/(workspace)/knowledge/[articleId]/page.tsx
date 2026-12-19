import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { ArticleDetailClient } from '@/features/knowledge/components/article-detail-client';
import { getKnowledgeArticleById } from '@/features/knowledge/queries';
import { listProjectOptions } from '@/features/projects/queries';
import { canAccessManagementOverview, canManageOrganization } from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'Knowledge Article',
};

export default async function KnowledgeArticlePage({
  params,
  searchParams,
}: {
  params: Promise<{ articleId: string }>;
  searchParams: Promise<{ edit?: string }>;
}) {
  const ctx = await requireActiveMember();
  const [{ articleId }, query] = await Promise.all([params, searchParams]);
  const [article, projects] = await Promise.all([
    getKnowledgeArticleById(ctx.organization.id, articleId),
    listProjectOptions(ctx.organization.id),
  ]);

  if (!article) notFound();

  const isAuthor = article.authorId === ctx.userId;
  const isMgmt = canAccessManagementOverview(ctx.membership);
  const canEdit = isAuthor || (article.status !== 'draft' && isMgmt);
  const canDelete =
    (isAuthor && article.status === 'draft') ||
    (article.status !== 'draft' && canManageOrganization(ctx.membership));

  return (
    <ArticleDetailClient
      article={article}
      projects={projects}
      currentUserId={ctx.userId}
      canEdit={canEdit}
      canDelete={canDelete}
      orgTimezone={ctx.organization.timezone}
      initialEditing={canEdit && query.edit === '1'}
    />
  );
}
