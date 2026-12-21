'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { completePasswordResetTokenAction } from '@/features/auth/actions';
import {
  resetPasswordWithTokenSchema,
  type ResetPasswordWithTokenInput,
} from '@/features/auth/schemas';

export function ResetLinkForm({ token, email }: { token: string; email: string }) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordWithTokenInput>({
    resolver: zodResolver(resetPasswordWithTokenSchema),
    defaultValues: { token, password: '', confirmPassword: '' },
  });

  const onSubmit = (values: ResetPasswordWithTokenInput) => {
    setServerError(null);
    startTransition(async () => {
      const result = await completePasswordResetTokenAction(values);
      if (!result.ok) {
        setServerError(result.error.message);
        return;
      }
      router.replace(result.data.redirectTo);
      router.refresh();
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <input type="hidden" {...register('token')} />

      {serverError ? (
        <div
          role="alert"
          className="border-destructive/30 bg-destructive/10 text-destructive flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{serverError}</span>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="reset-link-email">Account email</Label>
        <Input id="reset-link-email" type="email" value={email} readOnly className="opacity-80" />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="reset-link-password">New password</Label>
        <Input
          id="reset-link-password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 10 characters"
          aria-invalid={Boolean(errors.password)}
          {...register('password')}
        />
        {errors.password ? (
          <p className="text-destructive text-xs">{errors.password.message}</p>
        ) : (
          <p className="text-muted-foreground text-xs">
            Use 10+ characters with upper, lower, and a number.
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="reset-link-confirm">Confirm password</Label>
        <Input
          id="reset-link-confirm"
          type="password"
          autoComplete="new-password"
          aria-invalid={Boolean(errors.confirmPassword)}
          {...register('confirmPassword')}
        />
        {errors.confirmPassword ? (
          <p className="text-destructive text-xs">{errors.confirmPassword.message}</p>
        ) : null}
      </div>

      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
        {isPending ? 'Updating password...' : 'Save new password'}
      </Button>
    </form>
  );
}
