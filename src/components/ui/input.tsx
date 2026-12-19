import * as React from 'react';

import { cn } from '@/lib/utils';

export function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'flex h-10 w-full min-w-0 rounded-xl border border-genz-border-subtle bg-genz-surface px-3.5 py-1 text-sm text-genz-dark-text transition-[border-color,box-shadow,background-color] duration-150 ease-out placeholder:text-genz-muted focus-visible:outline-none focus-visible:border-genz-accent focus-visible:ring-3 focus-visible:ring-genz-accent/15 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-genz-error',
        className,
      )}
      {...props}
    />
  );
}
