'use client';

import { useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

import { MemberStatusBadge } from '@/components/shared/role-badge';
import { UserAvatar } from '@/components/shared/user-avatar';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { setMemberStatusAction, updateMemberRoleAction } from '@/features/organization/actions';
import type { TeamMemberRecord } from '@/features/organization/queries';
import { ORG_ROLE_LABELS, ORG_ROLES, type OrgRole } from '@/lib/auth/permissions';
import { formatDateInOrgZone } from '@/lib/dates';

interface MembersAdminPanelProps {
  members: TeamMemberRecord[];
  currentUserId: string;
  orgTimezone: string;
}

export function MembersAdminPanel({ members, currentUserId, orgTimezone }: MembersAdminPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleRoleChange = (memberId: string, fullName: string, role: OrgRole) => {
    startTransition(async () => {
      const result = await updateMemberRoleAction({ memberId, role });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success(`Updated ${fullName} to ${ORG_ROLE_LABELS[role]}.`);
      router.refresh();
    });
  };

  const handleStatusToggle = (member: TeamMemberRecord) => {
    const nextStatus = member.status === 'active' ? 'deactivated' : 'active';
    startTransition(async () => {
      const result = await setMemberStatusAction({
        memberId: member.memberId,
        status: nextStatus,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      if (result.data.warning) {
        toast.warning(result.data.warning);
      } else {
        toast.success(
          nextStatus === 'deactivated'
            ? `${member.fullName} has been deactivated (history preserved).`
            : `${member.fullName} has been reactivated.`,
        );
      }
      router.refresh();
    });
  };

  return (
    <div className="bg-card overflow-hidden rounded-xl border">
      <div className="border-b px-6 py-4">
        <h2 className="text-sm font-semibold tracking-tight">Organization members</h2>
        <p className="text-muted-foreground mt-0.5 text-xs">
          Deactivating a member revokes access immediately while preserving all historical
          attribution. The last active Founder / Admin cannot be removed.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/50 text-muted-foreground border-b text-xs">
            <tr>
              <th className="px-6 py-3 font-medium">Member</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Joined</th>
              <th className="px-6 py-3 text-right font-medium">Access</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {members.map((member) => (
              <tr key={member.memberId} className="hover:bg-muted/30">
                <td className="px-6 py-3">
                  <div className="flex items-center gap-3">
                    <UserAvatar name={member.fullName} src={member.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <Link
                        href={`/team/${member.userId}`}
                        className="hover:text-brand font-medium transition-colors"
                      >
                        {member.fullName}
                        {member.userId === currentUserId ? (
                          <span className="text-muted-foreground ml-1.5 text-xs font-normal">
                            (you)
                          </span>
                        ) : null}
                      </Link>
                      <div className="text-muted-foreground truncate text-xs">{member.email}</div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <Select
                    value={member.role}
                    disabled={isPending}
                    onValueChange={(value) =>
                      handleRoleChange(member.memberId, member.fullName, value as OrgRole)
                    }
                  >
                    <SelectTrigger className="h-8 w-44 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ORG_ROLES.map((role) => (
                        <SelectItem key={role} value={role}>
                          {ORG_ROLE_LABELS[role]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </td>
                <td className="px-4 py-3">
                  <MemberStatusBadge status={member.status} />
                </td>
                <td className="text-muted-foreground px-4 py-3 text-xs tabular-nums">
                  {formatDateInOrgZone(`${member.joinedAt}T00:00:00Z`, orgTimezone)}
                </td>
                <td className="px-6 py-3 text-right">
                  <Button
                    variant={member.status === 'active' ? 'ghost' : 'outline'}
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleStatusToggle(member)}
                    className={
                      member.status === 'active'
                        ? 'text-destructive hover:text-destructive'
                        : undefined
                    }
                  >
                    {member.status === 'active' ? 'Deactivate' : 'Reactivate'}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
