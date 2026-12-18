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
import { formatDateInOrgZone } from '@/lib/dates';

interface InvitationsPanelProps {
  invitations: InvitationListItem[];
  orgTimezone: string;
}

export function InvitationsPanel({ invitations, orgTimezone }: InvitationsPanelProps) {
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
      <div className="bg-card rounded-xl border p-6">
        <div className="mb-4">
          <h2 className="text-base font-semibold tracking-tight">Invite a teammate</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Public signup is disabled. Each invite generates a hashed, single-use link valid for 7
            days.
          </p>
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
                {ORG_ROLES.map((role) => (
                  <SelectItem key={role} value={role}>
                    {ORG_ROLE_LABELS[role]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="invite-member-dept">Department</Label>
            <Input
              id="invite-member-dept"
              placeholder="Engineering, Design, Product..."
              {...register('department')}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="invite-member-title">Job title</Label>
            <Input
              id="invite-member-title"
              placeholder="Backend / Flutter Developer"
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
          <div className="border-blue-200 bg-brand-soft mt-5 rounded-lg border p-4 dark:border-blue-900">
            <p className="text-sm font-medium text-blue-900 dark:text-blue-200">
              One-time link ready for {generatedLink.email}
            </p>
            <p className="mt-1 text-xs text-blue-800/80 dark:text-blue-300/80">
              Only a SHA-256 hash is stored in the database, so this link is shown once. Automated
              email delivery can be connected in Phase 6 (Resend / SMTP).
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

      <div className="bg-card overflow-hidden rounded-xl border">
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
