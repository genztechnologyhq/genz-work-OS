import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertTriangle, XCircle } from 'lucide-react';

import { RoleBadge } from '@/components/shared/role-badge';
import { Button } from '@/components/ui/button';
import { AcceptInviteForm } from '@/features/auth/components/accept-invite-form';
import { getInvitationPreview } from '@/features/auth/queries';

export const metadata: Metadata = {
  title: 'Accept invitation',
};

export default async function InviteAcceptPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const preview = await getInvitationPreview(token);

  if (preview.status === 'unconfigured') {
    return (
      <div className="space-y-4 text-center">
        <AlertTriangle className="text-amber-600 mx-auto size-8" />
        <h1 className="text-lg font-semibold tracking-tight">Server setup incomplete</h1>
        <p className="text-muted-foreground text-sm">
          Configure <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> on the server to
          verify invitation tokens.
        </p>
      </div>
    );
  }

  if (preview.status !== 'valid') {
    const messages: Record<
      'not_found' | 'revoked' | 'used' | 'expired',
      { title: string; body: string }
    > = {
      not_found: {
        title: 'Invitation not found',
        body: 'This invitation link is invalid. Double-check the URL or ask the Founder / Admin for a fresh invite.',
      },
      revoked: {
        title: 'Invitation revoked',
        body: 'This invitation has been cancelled by an administrator. Contact the Founder / Admin for a new one.',
      },
      used: {
        title: 'Invitation already used',
        body: 'This single-use invitation has already been accepted. Sign in with your account below.',
      },
      expired: {
        title: 'Invitation expired',
        body: 'Invitations expire after 7 days for security. Ask the Founder / Admin to send a new link.',
      },
    };

    const msg = messages[preview.status];
    return (
      <div className="space-y-4 text-center">
        <XCircle className="text-destructive mx-auto size-8" />
        <div className="space-y-1.5">
          <h1 className="text-lg font-semibold tracking-tight">{msg.title}</h1>
          <p className="text-muted-foreground text-sm leading-relaxed">{msg.body}</p>
        </div>
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">Go to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-2 text-center">
        <h1 className="text-xl font-semibold tracking-tight">Join {preview.orgName}</h1>
        <p className="text-muted-foreground text-sm">You have been invited to GenZ Work OS as:</p>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
          <RoleBadge role={preview.role} />
          {preview.jobTitle ? (
            <span className="text-muted-foreground text-xs">· {preview.jobTitle}</span>
          ) : null}
        </div>
      </div>

      <AcceptInviteForm token={token} email={preview.email} />
    </div>
  );
}
