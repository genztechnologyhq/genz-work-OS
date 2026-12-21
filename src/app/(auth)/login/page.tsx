import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';

import { LoginForm } from '@/features/auth/components/login-form';
import { isSupabaseConfigured } from '@/lib/env';
import { safeInternalRedirect } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Sign in',
};

function getCallbackMessage(detail: string | undefined): string {
  if (detail === 'pkce_mismatch') {
    return 'This reset link must be opened in the same browser where you requested it. Try opening it there, request a new link, or ask an Admin for a one-time link.';
  }
  if (detail === 'missing_token') {
    return 'This authentication link was missing its verification token. Request a fresh link or ask an Admin for a one-time recovery link.';
  }
  return 'That authentication link expired or was already used. Request a new link or ask an Admin for a one-time recovery link.';
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    next?: string;
    reason?: string;
    detail?: string;
    joined?: string;
    reset?: string;
  }>;
}) {
  const params = await searchParams;
  const configured = isSupabaseConfigured();
  const nextPath = safeInternalRedirect(params.next, '/overview');

  return (
    <div className="space-y-5">
      <div className="space-y-1.5 text-left">
        <div className="text-genz-accent font-mono text-[11px] font-semibold tracking-[0.14em] uppercase">
          Member Access
        </div>
        <h1 className="font-display text-genz-dark-text text-2xl font-extrabold tracking-[-0.035em]">
          Sign in to{' '}
          <span className="font-serif text-genz-accent font-normal italic">GenZ Work OS</span>
        </h1>
        <p className="text-genz-body-secondary text-sm">Work. Document. Learn. Grow.</p>
      </div>

      {!configured || params.reason === 'setup' ? (
        <div className="border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200 space-y-2 rounded-lg border px-4 py-3 text-xs leading-relaxed">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="size-4 shrink-0" />
            Supabase configuration required
          </div>
          <p>
            Copy <code className="font-mono">.env.example</code> to{' '}
            <code className="font-mono">.env.local</code>, add{' '}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code>,{' '}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and{' '}
            <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code>, apply the migrations in{' '}
            <code className="font-mono">supabase/migrations/</code>, and restart the server.
          </p>
        </div>
      ) : null}

      {params.reason === 'inactive' ? (
        <div className="border-destructive/30 bg-destructive/10 text-destructive flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" />
          <span>
            Your account does not have an active membership in GenZ Work OS. Contact an Admin if you
            believe this is a mistake.
          </span>
        </div>
      ) : null}

      {params.reason === 'callback' ? (
        <div className="border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200 flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm">
          <Info className="mt-0.5 size-4 shrink-0" />
          <div className="space-y-1.5">
            <p>{getCallbackMessage(params.detail)}</p>
            <Link
              href="/forgot-password"
              className="inline-block text-xs font-semibold underline underline-offset-4 hover:opacity-80"
            >
              Request a new reset link
            </Link>
          </div>
        </div>
      ) : null}

      {params.reset === '1' ? (
        <div className="border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200 flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          <span>Password updated! Sign in with your new password.</span>
        </div>
      ) : null}

      {params.joined === '1' ? (
        <div className="border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200 flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          <span>Account created! Sign in with your email and new password to continue.</span>
        </div>
      ) : null}

      <LoginForm nextPath={nextPath} />
    </div>
  );
}
