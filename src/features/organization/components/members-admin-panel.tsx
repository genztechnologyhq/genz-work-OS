'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, Copy, KeyRound, Loader2, Pencil, RefreshCw } from 'lucide-react';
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
  adminSetMemberPasswordAction,
  generateMemberRecoveryLinkAction,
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

  const [resetTarget, setResetTarget] = useState<TeamMemberRecord | null>(null);
  const [recoveryUrl, setRecoveryUrl] = useState<string | null>(null);
  const [tempPassword, setTempPassword] = useState('');
  const [copiedField, setCopiedField] = useState<'link' | 'password' | null>(null);

  const openResetPassword = (member: TeamMemberRecord) => {
    setResetTarget(member);
    setRecoveryUrl(null);
    setTempPassword('');
    setCopiedField(null);
  };

  const generateStrongTempPassword = () => {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghijkmnpqrstuvwxyz';
    const digits = '23456789';
    const all = `${upper}${lower}${digits}!@#$%`;
    const bytes = new Uint32Array(14);
    crypto.getRandomValues(bytes);
    const chars = [
      upper[bytes[0]! % upper.length]!,
      lower[bytes[1]! % lower.length]!,
      digits[bytes[2]! % digits.length]!,
    ];
    for (let i = 3; i < 14; i++) {
      chars.push(all[bytes[i]! % all.length]!);
    }
    setTempPassword(chars.join(''));
    setCopiedField(null);
  };

  const copyValue = async (value: string, field: 'link' | 'password') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      toast.success(field === 'link' ? 'Recovery link copied.' : 'Password copied.');
      window.setTimeout(() => setCopiedField(null), 2000);
    } catch {
      toast.error('Copy failed — select and copy manually.');
    }
  };

  const handleGenerateRecoveryLink = () => {
    if (!resetTarget) return;
    startTransition(async () => {
      const res = await generateMemberRecoveryLinkAction({ memberId: resetTarget.memberId });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      setRecoveryUrl(res.data.recoveryUrl);
      toast.success(`One-time reset link generated for ${res.data.email}.`);
    });
  };

  const handleSetTempPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || !tempPassword.trim()) return;
    startTransition(async () => {
      const res = await adminSetMemberPasswordAction({
        memberId: resetTarget.memberId,
        password: tempPassword,
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success(
        `Password updated for ${res.data.email}. Share it securely and ask them to change it.`,
      );
      setResetTarget(null);
      setTempPassword('');
    });
  };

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
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() => openResetPassword(member)}
                        title="Reset password or generate one-time recovery link"
                      >
                        <KeyRound className="size-3.5" />
                        Reset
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

      <Dialog
        open={resetTarget !== null}
        onOpenChange={(next) => {
          if (!next) {
            setResetTarget(null);
            setRecoveryUrl(null);
            setTempPassword('');
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset password</DialogTitle>
            <DialogDescription>
              {resetTarget
                ? `Help ${resetTarget.fullName} (${resetTarget.email}) regain access.`
                : ''}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5">
            {/* Recommended: One-time recovery link (no email required) */}
            <div className="bg-genz-stone/50 border-genz-border-subtle space-y-3 rounded-xl border p-4">
              <div>
                <div className="text-genz-dark-text text-xs font-semibold">
                  Option 1 · One-time recovery link (Recommended)
                </div>
                <p className="text-genz-muted mt-0.5 text-[11px] leading-relaxed">
                  Works even without SMTP email setup. Share privately — they choose their own new
                  password on any phone or laptop.
                </p>
              </div>
              {recoveryUrl ? (
                <div className="flex items-center gap-2">
                  <Input
                    readOnly
                    value={recoveryUrl}
                    className="bg-genz-surface font-mono text-[11px]"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void copyValue(recoveryUrl, 'link')}
                  >
                    {copiedField === 'link' ? (
                      <Check className="size-3.5" />
                    ) : (
                      <Copy className="size-3.5" />
                    )}
                    {copiedField === 'link' ? 'Copied' : 'Copy'}
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  className="w-full"
                  disabled={isPending}
                  onClick={handleGenerateRecoveryLink}
                >
                  {isPending ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <KeyRound className="size-3.5" />
                  )}
                  Generate one-time reset link
                </Button>
              )}
            </div>

            {/* Direct temporary password override */}
            <form
              onSubmit={handleSetTempPassword}
              className="border-genz-border-subtle space-y-3 border-t pt-4"
            >
              <div>
                <div className="text-genz-dark-text text-xs font-semibold">
                  Option 2 · Set temporary password directly
                </div>
                <p className="text-genz-muted mt-0.5 text-[11px] leading-relaxed">
                  10+ chars with uppercase, lowercase, and a number. Share it privately and ask them
                  to change it afterwards.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Input
                  type="text"
                  value={tempPassword}
                  onChange={(e) => setTempPassword(e.target.value)}
                  placeholder="Enter or generate password"
                  className="font-mono text-xs"
                />
                <Button
                  type="button"
                  size="icon-sm"
                  variant="outline"
                  onClick={generateStrongTempPassword}
                  title="Generate strong password"
                  aria-label="Generate strong password"
                >
                  <RefreshCw className="size-3.5" />
                </Button>
                {tempPassword ? (
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="outline"
                    onClick={() => void copyValue(tempPassword, 'password')}
                    title="Copy password"
                    aria-label="Copy password"
                  >
                    {copiedField === 'password' ? (
                      <Check className="size-3.5" />
                    ) : (
                      <Copy className="size-3.5" />
                    )}
                  </Button>
                ) : null}
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setResetTarget(null)}
                >
                  Close
                </Button>
                <Button type="submit" size="sm" disabled={isPending || tempPassword.length < 10}>
                  {isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
                  Set password
                </Button>
              </DialogFooter>
            </form>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
