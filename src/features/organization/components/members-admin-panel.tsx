'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, Pencil } from 'lucide-react';
import { toast } from 'sonner';

import { MemberStatusBadge, RoleBadge } from '@/components/shared/role-badge';
import { UserAvatar } from '@/components/shared/user-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  setMemberStatusAction,
  updateMemberDetailsAction,
  updateMemberRoleAction,
} from '@/features/organization/actions';
import type { TeamMemberRecord } from '@/features/organization/queries';
import { ORG_ROLE_LABELS, ORG_ROLES, type OrgRole } from '@/lib/auth/permissions';
import { GENZ_TEAM_PRESETS, SUGGESTED_DEPARTMENTS } from '@/lib/auth/team-presets';
import { formatDateInOrgZone } from '@/lib/dates';

interface MembersAdminPanelProps {
  members: TeamMemberRecord[];
  currentUserId: string;
  orgTimezone: string;
  canEditRoles: boolean;
}

export function MembersAdminPanel({
  members,
  currentUserId,
  orgTimezone,
  canEditRoles,
}: MembersAdminPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editing, setEditing] = useState<TeamMemberRecord | null>(null);
  const [jobTitle, setJobTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [specialization, setSpecialization] = useState('');

  const openEdit = (member: TeamMemberRecord) => {
    setEditing(member);
    setJobTitle(member.jobTitle ?? '');
    setDepartment(member.department ?? '');
    setSpecialization(member.specialization ?? '');
  };

  const handleSaveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    startTransition(async () => {
      const res = await updateMemberDetailsAction({
        memberId: editing.memberId,
        jobTitle: jobTitle.trim(),
        department: department.trim(),
        specialization: specialization.trim(),
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success(`Updated details for ${editing.fullName}.`);
      setEditing(null);
      router.refresh();
    });
  };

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
    <div className="bg-genz-surface border-genz-border-subtle overflow-hidden rounded-2xl border">
      <div className="border-genz-border-subtle border-b px-6 py-4">
        <h2 className="font-display text-sm font-bold tracking-[-0.02em]">Organization members</h2>
        <p className="text-genz-muted mt-0.5 text-xs">
          {canEditRoles
            ? 'Edit roles, titles, and teams anytime. Promoting a teammate to Admin grants operational rights without team performance visibility.'
            : 'You can edit non-owner job titles and teams. Only the primary Admin can change roles, deactivate members, or view team performance.'}
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-genz-stone/50 text-genz-muted border-genz-border-subtle border-b text-xs">
            <tr>
              <th className="px-6 py-3 font-medium">Member</th>
              <th className="px-4 py-3 font-medium">Title / Team</th>
              <th className="px-4 py-3 font-medium">Access role</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Joined</th>
              <th className="px-6 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-genz-border-subtle divide-y">
            {members.map((member) => (
              <tr key={member.memberId} className="hover:bg-genz-stone/35">
                <td className="px-6 py-3">
                  <div className="flex items-center gap-3">
                    <UserAvatar name={member.fullName} src={member.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <Link
                        href={`/team/${member.userId}`}
                        className="hover:text-genz-accent font-medium transition-colors"
                      >
                        {member.fullName}
                        {member.userId === currentUserId ? (
                          <span className="text-genz-muted ml-1.5 text-xs font-normal">(you)</span>
                        ) : null}
                      </Link>
                      {member.canViewTeamPerformance ? (
                        <Badge variant="brand" className="ml-2 text-[10px]">
                          Owner · Team Performance
                        </Badge>
                      ) : member.role === 'founder_admin' ? (
                        <Badge variant="secondary" className="ml-2 text-[10px]">
                          Delegated Admin
                        </Badge>
                      ) : null}
                      <div className="text-genz-muted truncate text-xs">{member.email}</div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="text-genz-dark-text text-xs font-medium">
                    {member.jobTitle || '—'}
                  </div>
                  <div className="text-genz-muted text-[11px]">
                    {member.department || 'Unassigned'}
                  </div>
                </td>
                <td className="px-4 py-3">
                  {canEditRoles ? (
                    <Select
                      value={member.role}
                      disabled={isPending}
                      onValueChange={(value) =>
                        handleRoleChange(member.memberId, member.fullName, value as OrgRole)
                      }
                    >
                      <SelectTrigger className="h-8 w-40 text-xs">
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
                  ) : (
                    <RoleBadge role={member.role} />
                  )}
                </td>
                <td className="px-4 py-3">
                  <MemberStatusBadge status={member.status} />
                </td>
                <td className="text-genz-muted px-4 py-3 text-xs tabular-nums">
                  {formatDateInOrgZone(`${member.joinedAt}T00:00:00Z`, orgTimezone)}
                </td>
                <td className="px-6 py-3 text-right">
                  <div className="inline-flex items-center gap-1">
                    {canEditRoles || !member.canViewTeamPerformance ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() => openEdit(member)}
                      >
                        <Pencil className="size-3.5" />
                        Edit
                      </Button>
                    ) : null}
                    {canEditRoles ? (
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
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog
        open={editing !== null}
        onOpenChange={(next) => (!next ? setEditing(null) : undefined)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit teammate details</DialogTitle>
            <DialogDescription>
              {editing ? `Update team, title, and specialization for ${editing.fullName}.` : ''}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveDetails} className="space-y-4">
            <div className="space-y-1.5">
              <div className="text-genz-muted text-[11px] font-medium">Quick preset</div>
              <div className="flex flex-wrap gap-1.5">
                {GENZ_TEAM_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setJobTitle(preset.jobTitle);
                      setDepartment(preset.department);
                      setSpecialization(preset.specialization);
                    }}
                    className="border-genz-border-subtle bg-genz-stone/50 text-genz-body-secondary hover:border-genz-border-lavender hover:bg-brand-soft hover:text-genz-accent cursor-pointer rounded-md border px-2 py-0.5 text-[11px] font-medium transition-[background-color,border-color,color]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-member-title">Job title</Label>
              <Input
                id="edit-member-title"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g. IVR Developer, Agronomist, Admin"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-member-dept">Team / Department</Label>
              <Input
                id="edit-member-dept"
                list="edit-member-dept-list"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Engineering, Mobile, Voice & IVR, Agronomy..."
              />
              <datalist id="edit-member-dept-list">
                {SUGGESTED_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-member-spec">Specialization</Label>
              <Input
                id="edit-member-spec"
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
                placeholder="e.g. Crop advisory, SIP call flows, Flutter"
              />
            </div>

            <DialogFooter>
              <Button variant="outline" size="sm" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={isPending}>
                {isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Save details
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
