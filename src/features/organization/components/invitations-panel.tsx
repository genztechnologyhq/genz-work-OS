'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Copy, Loader2, MailPlus, XCircle } from 'lucide-react';
import { toast } from 'sonner';

import { RoleBadge } from '@/components/shared/role-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { createInvitationAction, revokeInvitationAction } from '@/features/organization/actions';
import type { InvitationListItem } from '@/features/organization/queries';
import { inviteMemberSchema, type InviteMemberInput } from '@/features/organization/schemas';
import { ORG_ROLE_LABELS, ORG_ROLES, type OrgRole } from '@/lib/auth/permissions';
import { GENZ_TEAM_PRESETS, SUGGESTED_DEPARTMENTS } from '@/lib/auth/team-presets';
import { formatDateInOrgZone } from '@/lib/dates';

interface InvitationsPanelProps {
  invitations: InvitationListItem[];
  orgTimezone: string;
  canInviteAdmin?: boolean;
}

export function InvitationsPanel({
  invitations,
  orgTimezone,
  canInviteAdmin = false,
}: InvitationsPanelProps) {
  const availableRoles = canInviteAdmin
    ? ORG_ROLES
    : ORG_ROLES.filter((role) => role !== 'founder_admin');
  const availablePresets = canInviteAdmin
    ? GENZ_TEAM_PRESETS
    : GENZ_TEAM_PRESETS.filter((preset) => preset.role !== 'founder_admin');
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [generatedLink, setGeneratedLink] = useState<{ email: string; url: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    control,
    reset,
    formState: { errors },
  } = useForm<InviteMemberInput>({
    resolver: zodResolver(inviteMemberSchema),
    defaultValues: {
      email: '',
      role: 'developer',
      department: '',
      jobTitle: '',
    },
  });

  const selectedRole = useWatch({ control, name: 'role' });

  const onSubmit = (values: InviteMemberInput) => {
    setCopied(false);
    startTransition(async () => {
      const result = await createInvitationAction(values);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setGeneratedLink({ email: result.data.email, url: result.data.inviteUrl });
      toast.success(`Invitation created for ${result.data.email}.`);
      reset({ email: '', role: 'developer', department: '', jobTitle: '' });
      router.refresh();
    });
  };

  const handleCopy = async () => {
    if (!generatedLink) return;
    try {
      await navigator.clipboard.writeText(generatedLink.url);
      setCopied(true);
      toast.success('One-time invite link copied.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Copy failed — select and copy the link manually.');
    }
  };

  const handleRevoke = (invitationId: string, email: string) => {
    startTransition(async () => {
      const result = await revokeInvitationAction({ invitationId });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success(`Revoked invitation for ${email}.`);
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <div className="bg-genz-surface border-genz-border-subtle rounded-2xl border p-6">
        <div className="mb-4">
          <h2 className="font-display text-base font-bold tracking-[-0.02em]">Invite a teammate</h2>
          <p className="text-genz-muted mt-1 text-sm">
            Public signup is disabled. Pick a team preset or type any custom role for future teams —
            each invite creates a single-use link valid for 7 days.
          </p>
        </div>

        <div className="mb-5 space-y-2">
          <div className="text-genz-muted text-[11px] font-medium">Quick team presets</div>
          <div className="flex flex-wrap gap-1.5">
            {availablePresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setValue('role', preset.role, { shouldValidate: true });
                  setValue('department', preset.department, { shouldValidate: true });
                  setValue('jobTitle', preset.jobTitle, { shouldValidate: true });
                }}
                className="border-genz-border-subtle bg-genz-stone/50 text-genz-body-secondary hover:border-genz-border-lavender hover:bg-brand-soft hover:text-genz-accent cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium transition-[background-color,border-color,color] duration-150"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="invite-member-email">Email address</Label>
            <Input
              id="invite-member-email"
              type="email"
              placeholder="teammate@genz.et"
              aria-invalid={Boolean(errors.email)}
              {...register('email')}
            />
            {errors.email ? (
              <p className="text-destructive text-xs">{errors.email.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="invite-member-role">Organization role</Label>
            <Select
              value={selectedRole}
              onValueChange={(value) => setValue('role', value as OrgRole)}
            >
              <SelectTrigger id="invite-member-role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {availableRoles.map((role) => (
                  <SelectItem key={role} value={role}>
                    {ORG_ROLE_LABELS[role]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="invite-member-dept">Team / Department</Label>
            <Input
              id="invite-member-dept"
              list="genz-departments-list"
              placeholder="Engineering, Mobile, Voice & IVR, Agronomy..."
              {...register('department')}
            />
            <datalist id="genz-departments-list">
              {SUGGESTED_DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept} />
              ))}
            </datalist>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="invite-member-title">Job title</Label>
            <Input
              id="invite-member-title"
              placeholder="e.g. IVR Developer, Agronomist, Full-Stack Developer"
              {...register('jobTitle')}
            />
          </div>

          <div className="flex justify-end sm:col-span-2">
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <MailPlus className="size-4" />
              )}
              {isPending ? 'Creating invite...' : 'Generate invite link'}
            </Button>
          </div>
        </form>

        {generatedLink ? (
          <div className="border-genz-border-lavender bg-brand-soft mt-5 rounded-xl border p-4">
            <p className="text-genz-dark-text text-sm font-medium">
              One-time link ready for {generatedLink.email}
            </p>
            <p className="text-genz-body-secondary mt-1 text-xs">
              Only a SHA-256 hash is stored in the database, so this link is shown once. Configure
              Resend / SMTP in Supabase Auth when you want automated email delivery.
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <Input
                readOnly
                value={generatedLink.url}
                className="bg-background font-mono text-xs"
              />
              <Button variant="outline" size="sm" onClick={handleCopy} className="shrink-0">
                {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                {copied ? 'Copied' : 'Copy link'}
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="bg-genz-surface border-genz-border-subtle overflow-hidden rounded-2xl border">
        <div className="border-b px-6 py-4">
          <h3 className="text-sm font-semibold tracking-tight">Invitation history</h3>
        </div>
        {invitations.length === 0 ? (
          <p className="text-muted-foreground px-6 py-10 text-center text-sm">
            No invitations issued yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-muted-foreground border-b text-xs">
                <tr>
                  <th className="px-6 py-3 font-medium">Email</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Expires</th>
                  <th className="px-4 py-3 font-medium">Invited by</th>
                  <th className="px-6 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {invitations.map((inv) => {
                  const statusVariant =
                    inv.derivedStatus === 'accepted'
                      ? 'success'
                      : inv.derivedStatus === 'pending'
                        ? 'brand'
                        : 'muted';
                  return (
                    <tr key={inv.id} className="hover:bg-muted/30">
                      <td className="px-6 py-3">
                        <div className="font-medium">{inv.email}</div>
                        {inv.jobTitle ? (
                          <div className="text-muted-foreground text-xs">{inv.jobTitle}</div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <RoleBadge role={inv.role} />
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={statusVariant} className="capitalize">
                          {inv.derivedStatus}
                        </Badge>
                      </td>
                      <td className="text-muted-foreground px-4 py-3 text-xs tabular-nums">
                        {formatDateInOrgZone(inv.expiresAt, orgTimezone)}
                      </td>
                      <td className="text-muted-foreground px-4 py-3 text-xs">
                        {inv.invitedByName}
                      </td>
                      <td className="px-6 py-3 text-right">
                        {inv.derivedStatus === 'pending' ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleRevoke(inv.id, inv.email)}
                            className="text-destructive hover:text-destructive"
                          >
                            <XCircle className="size-3.5" />
                            Revoke
                          </Button>
                        ) : (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
