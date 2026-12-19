import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'bg-genz-surface border-genz-border-lavender/70 flex flex-col items-center justify-center rounded-[20px] border border-dashed px-6 py-14 text-center',
        className,
      )}
    >
      <div className="bg-brand-soft border-genz-border-lavender text-genz-accent mb-4 flex size-11 items-center justify-center rounded-xl border">
        <Icon className="size-5" aria-hidden="true" />
      </div>
      <h3 className="font-display text-genz-dark-text text-sm font-bold tracking-[-0.02em]">
        {title}
      </h3>
      <p className="text-genz-body-secondary mt-1.5 max-w-md text-sm leading-relaxed">
        {description}
      </p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
