import type { Metadata } from 'next';

import { PageHeader } from '@/components/shared/page-header';
import { DocumentsWorkspaceClient } from '@/features/documents/components/documents-workspace-client';
import { getDocumentsWorkspaceData } from '@/features/documents/queries';
import { canManageDocuments } from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'Documents & E-Signatures',
};

export default async function DocumentsPage() {
  const ctx = await requireActiveMember();
  const canManage = canManageDocuments(ctx.membership);
  const data = await getDocumentsWorkspaceData(ctx.organization.id, ctx.userId);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Agreements & Vault"
        title="Document &"
        accentWord="E-Signatures"
        description={
          canManage
            ? 'Create agreements from templates or upload PDF/DOCX files, configure multi-party signing, and track execution.'
            : 'Review, sign, and download your assigned company agreements and documents.'
        }
      />
      <DocumentsWorkspaceClient data={data} canManage={canManage} />
    </div>
  );
}
