import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertTriangle, ArrowLeft, KeyRound, ShieldCheck } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { isAllowedOtpType } from '@/lib/auth/otp';
import { safeInternalRedirect } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Confirm link',
  robots: { index: false, follow: false },
};

export default async function ConfirmAuthPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; type?: string; next?: string }>;
}) {
  const params = await searchParams;
  const tokenHash = params.token_hash?.trim() ?? '';
  const typeParam = params.type?.trim() ?? '';
  const nextPath = safeInternalRedirect(params.next, '/overview');
  const isValid = Boolean(tokenHash) && isAllowedOtpType(typeParam);

  if (!isValid) {
    return (
      <div className="space-y-5">
        <div className="space-y-2 text-center">
          <div className="bg-amber-500/10 text-amber-600 dark:text-amber-300 mx-auto flex size-11 items-center justify-center rounded-xl border border-amber-500/20">
            <AlertTriangle className="size-5" />
          </div>
          <h1 className="font-display text-genz-dark-text text-xl font-bold tracking-[-0.03em]">
            Link is incomplete
          </h1>
          <p className="text-genz-body-secondary text-sm leading-relaxed">
            This verification link is missing its token or is invalid. Request a fresh reset link or
            ask an Admin to generate a new one-time link.
          </p>
        </div>

        <div className="space-y-2.5">
          <Button asChild className="w-full">
            <Link href="/forgot-password">Request a new reset link</Link>
          </Button>
          <div className="text-center">
            <Link
              href="/login"
              className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-xs"
            >
              <ArrowLeft className="size-3.5" />
              Back to sign in
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isRecovery = typeParam === 'recovery';

  return (
    <div className="space-y-5">
      <div className="space-y-2 text-center">
        <div className="bg-brand-soft border-genz-border-lavender text-genz-accent mx-auto flex size-11 items-center justify-center rounded-xl border">
          {isRecovery ? <KeyRound className="size-5" /> : <ShieldCheck className="size-5" />}
        </div>
        <div className="text-genz-accent font-mono text-[11px] font-semibold tracking-[0.14em] uppercase">
          One-time verification
        </div>
        <h1 className="font-display text-genz-dark-text text-xl font-bold tracking-[-0.03em]">
          {isRecovery ? 'Reset your password' : 'Confirm sign-in link'}
        </h1>
        <p className="text-genz-body-secondary text-sm leading-relaxed">
          {isRecovery
            ? 'Click below to verify your link and choose a new password for GenZ Work OS.'
            : 'Click below to verify your link and continue to GenZ Work OS.'}
        </p>
      </div>

      {/* Explicit POST prevents email and chat link-preview bots from consuming one-time tokens. */}
      <form method="post" action="/auth/callback" className="space-y-3">
        <input type="hidden" name="token_hash" value={tokenHash} />
        <input type="hidden" name="type" value={typeParam} />
        <input type="hidden" name="next" value={nextPath} />
        <Button type="submit" className="w-full">
          {isRecovery ? 'Continue to reset password' : 'Continue to GenZ Work OS'}
        </Button>
      </form>

      <p className="text-genz-muted text-center text-[11px] leading-relaxed">
        This extra click protects your one-time link from being expired automatically by email or
        messaging apps.
      </p>

      <div className="text-center">
        <Link
          href="/login"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-xs"
        >
          <ArrowLeft className="size-3.5" />
          Back to sign in
        </Link>
      </div>
    </div>
  );
}
