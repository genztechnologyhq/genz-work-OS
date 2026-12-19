import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface EmptyStateProps {
  /** Optional Lucide icon; rendered subtly only when provided for clear visual context. */
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'bg-genz-surface border-genz-border-subtle flex flex-col items-center justify-center rounded-2xl border px-6 py-12 text-center',
        className,
      )}
    >
      {Icon ? (
        <div className="bg-brand-soft text-genz-accent mb-3 flex size-10 items-center justify-center rounded-xl">
          <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
        </div>
      ) : null}
      <h3 className="font-display text-genz-dark-text text-sm font-bold tracking-[-0.02em]">
        {title}
      </h3>
      <p className="text-genz-body-secondary mt-1 max-w-md text-[13px] leading-relaxed">
        {description}
      </p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
