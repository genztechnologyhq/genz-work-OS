'use client';

import { AlertTriangle } from 'lucide-react';

import { Button } from '@/components/ui/button';

export default function WorkspaceError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="bg-card flex flex-col items-center justify-center rounded-xl border px-6 py-16 text-center">
      <div className="bg-destructive/10 text-destructive mb-4 flex size-11 items-center justify-center rounded-lg">
        <AlertTriangle className="size-5" />
      </div>
      <h2 className="text-base font-semibold tracking-tight">Could not load this view</h2>
      <p className="text-muted-foreground mt-1.5 max-w-md text-sm">
        An unexpected error occurred while loading data. Try refreshing or retry below.
      </p>
      <Button onClick={reset} size="sm" className="mt-5">
        Retry
      </Button>
    </div>
  );
}
