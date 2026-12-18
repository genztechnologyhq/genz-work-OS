import type { Metadata } from 'next';

import { ResetPasswordForm } from '@/features/auth/components/reset-password-form';

export const metadata: Metadata = {
  title: 'Set new password',
};

export default function ResetPasswordPage() {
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
