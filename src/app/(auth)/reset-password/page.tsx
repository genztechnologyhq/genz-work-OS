import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertTriangle, ArrowLeft } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { ResetPasswordForm } from '@/features/auth/components/reset-password-form';
import { isSupabaseConfigured } from '@/lib/env';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Set new password',
};

export default async function ResetPasswordPage() {
  let hasSession = false;
  if (isSupabaseConfigured()) {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    hasSession = Boolean(user);
  }

  if (!hasSession) {
    return (
      <div className="space-y-5">
        <div className="space-y-2 text-center">
          <div className="bg-amber-500/10 text-amber-600 dark:text-amber-300 mx-auto flex size-11 items-center justify-center rounded-xl border border-amber-500/20">
            <AlertTriangle className="size-5" />
          </div>
          <h1 className="font-display text-genz-dark-text text-xl font-bold tracking-[-0.03em]">
            Reset session expired
          </h1>
          <p className="text-genz-body-secondary text-sm leading-relaxed">
            Your reset link is missing, expired, or was already used. Request a fresh link or ask an
            Admin to generate a one-time recovery link.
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

  return (
    <div className="space-y-5">
      <div className="space-y-1 text-center">
        <h1 className="text-xl font-semibold tracking-tight">Choose a new password</h1>
        <p className="text-muted-foreground text-sm">
          Use a strong password you do not share anywhere else.
        </p>
      </div>

      <ResetPasswordForm />
    </div>
  );
}
