import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertTriangle, KeyRound, XCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { ResetLinkForm } from '@/features/auth/components/reset-link-form';
import { getPasswordResetTokenPreview } from '@/features/auth/queries';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Reset password',
  robots: { index: false, follow: false },
};

export default async function ResetLinkPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const preview = await getPasswordResetTokenPreview(token);

  if (preview.status === 'unconfigured') {
    return (
      <div className="space-y-4 text-center">
        <AlertTriangle className="text-amber-600 mx-auto size-8" />
        <h1 className="text-lg font-semibold tracking-tight">Server setup incomplete</h1>
        <p className="text-muted-foreground text-sm">
          Configure <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> on the server to
          verify password reset links.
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
        title: 'Reset link not found',
        body: 'This password reset link is invalid. Ask an Admin to generate a fresh link.',
      },
      revoked: {
        title: 'Reset link replaced',
        body: 'A newer reset link was generated for your account. Use the latest link or ask an Admin.',
      },
      used: {
        title: 'Reset link already used',
        body: 'This single-use reset link has already been used. Sign in with your new password below.',
      },
      expired: {
        title: 'Reset link expired',
        body: 'One-time reset links expire after 24 hours. Ask an Admin to generate a fresh link.',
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
        <div className="bg-brand-soft border-genz-border-lavender text-genz-accent mx-auto flex size-11 items-center justify-center rounded-xl border">
          <KeyRound className="size-5" />
        </div>
        <h1 className="font-display text-genz-dark-text text-xl font-bold tracking-[-0.03em]">
          Choose a new password
        </h1>
        <p className="text-genz-body-secondary text-sm">
          Welcome back, {preview.fullName.split(' ')[0] || preview.fullName}. Set a new password to
          sign in.
        </p>
      </div>

      <ResetLinkForm token={token} email={preview.email} />
    </div>
  );
}
