'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { acceptInvitationAction } from '@/features/auth/actions';
import { acceptInviteSchema, type AcceptInviteInput } from '@/features/auth/schemas';

export function AcceptInviteForm({ token, email }: { token: string; email: string }) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AcceptInviteInput>({
    resolver: zodResolver(acceptInviteSchema),
    defaultValues: {
      token,
      fullName: '',
      displayName: '',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = (values: AcceptInviteInput) => {
    setServerError(null);
    startTransition(async () => {
      const result = await acceptInvitationAction(values);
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
        <Label htmlFor="invite-email">Email</Label>
        <Input id="invite-email" type="email" value={email} disabled />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="full-name">Full name</Label>
        <Input
          id="full-name"
          placeholder="Your full name"
          aria-invalid={Boolean(errors.fullName)}
          {...register('fullName')}
        />
        {errors.fullName ? (
          <p className="text-destructive text-xs">{errors.fullName.message}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="display-name">
          Display name <span className="text-muted-foreground font-normal">(optional)</span>
        </Label>
        <Input
          id="display-name"
          placeholder="What teammates call you"
          {...register('displayName')}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="invite-password">Create password</Label>
        <Input
          id="invite-password"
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
            Include upper &amp; lowercase letters and a number.
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="invite-confirm-password">Confirm password</Label>
        <Input
          id="invite-confirm-password"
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
        {isPending ? 'Creating account...' : 'Accept invitation & join'}
      </Button>
    </form>
  );
}
