import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { DocumentDetailClient } from '@/features/documents/components/document-detail-client';
import { getDocumentDetail } from '@/features/documents/queries';
import {
  canApproveDocuments,
  canDeleteDocuments,
  canManageDocuments,
} from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'Document Detail',
};

export default async function DocumentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireActiveMember();
  const { id } = await params;
  const detail = await getDocumentDetail(ctx.organization.id, ctx.userId, id);

  if (!detail) notFound();

  return (
    <DocumentDetailClient
      detail={detail}
      currentUserName={ctx.profile.display_name?.trim() || ctx.profile.full_name}
      todayIso={new Date().toISOString().slice(0, 10)}
      canManage={canManageDocuments(ctx.membership)}
      canDelete={canDeleteDocuments(ctx.membership)}
      canApprove={canApproveDocuments(ctx.membership)}
    />
  );
}
