import type { Metadata } from 'next';
import Link from 'next/link';
import { MailPlus } from 'lucide-react';

import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { TeamDirectoryClient } from '@/features/organization/components/team-directory-client';
import { listTeamMembers } from '@/features/organization/queries';
import { canManageInvitations } from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'Team Directory',
};

export default async function TeamPage() {
  const ctx = await requireActiveMember();
  const isAdmin = canManageInvitations(ctx.membership);
  const members = await listTeamMembers(ctx.organization.id);
  const activeCount = members.filter((m) => m.status === 'active').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team"
        description={`${activeCount} active member${activeCount === 1 ? '' : 's'} at ${ctx.organization.name}. Browse roles, specializations, and skills.`}
        actions={
          isAdmin ? (
            <Button size="sm" asChild>
              <Link href="/settings/admin?tab=invitations">
                <MailPlus className="size-3.5" />
                Invite teammate
              </Link>
            </Button>
          ) : null
        }
      />

      <TeamDirectoryClient members={members} isAdmin={isAdmin} />
    </div>
  );
}
