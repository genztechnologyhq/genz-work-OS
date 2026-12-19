import * as React from 'react';

import { cn } from '@/lib/utils';

export function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'flex min-h-24 w-full rounded-xl border border-genz-border-subtle bg-genz-surface px-3.5 py-2.5 text-sm text-genz-dark-text transition-[border-color,background-color] duration-150 ease-out placeholder:text-genz-muted disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-genz-error',
        className,
      )}
      {...props}
    />
  );
}
