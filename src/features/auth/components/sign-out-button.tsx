'use client';

import { useTransition } from 'react';
import { Loader2, LogOut } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { signOutAction } from '@/features/auth/actions';

export function SignOutButton() {
  const [isPending, startTransition] = useTransition();

  const handleSignOut = () => {
    try {
      localStorage.removeItem('genz-work-os:inline-quick-log');
    } catch {
      // ignore storage errors
    }
    startTransition(async () => {
      await signOutAction();
    });
  };

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={isPending}
      onClick={handleSignOut}
      className="text-genz-error hover:text-genz-error hover:border-genz-error/40"
    >
      {isPending ? <Loader2 className="size-3.5 animate-spin" /> : <LogOut className="size-3.5" />}
      {isPending ? 'Signing out...' : 'Sign out'}
    </Button>
  );
}
