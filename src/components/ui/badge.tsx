import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center justify-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 transition-[background-color,border-color,color] duration-150 ease-out',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-genz-cta text-white',
        secondary: 'border-transparent bg-genz-stone text-genz-dark-text',
        outline: 'border-genz-border-subtle text-genz-body-secondary bg-genz-surface',
        brand: 'border-genz-border-lavender bg-brand-soft text-genz-accent',
        success:
          'border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300',
        warning:
          'border-amber-200/80 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300',
        destructive:
          'border-red-200/80 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300',
        muted: 'border-genz-border-subtle bg-genz-stone/70 text-genz-muted',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { badgeVariants };
