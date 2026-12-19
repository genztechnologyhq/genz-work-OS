import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface PageHeaderProps {
  title: string;
  accentWord?: string;
  eyebrow?: string;
  description?: string;
  badge?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  accentWord,
  eyebrow,
  description,
  badge,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        'border-genz-border-subtle flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-end sm:justify-between',
        className,
      )}
    >
      <div className="min-w-0 space-y-1.5">
        {eyebrow ? (
          <div className="text-genz-accent font-mono text-[11px] font-semibold tracking-[0.14em] uppercase tabular-nums">
            {eyebrow}
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-genz-dark-text text-2xl leading-[1.08] font-extrabold tracking-[-0.035em] text-balance sm:text-3xl">
            {title}
            {accentWord ? (
              <>
                {' '}
                <span className="font-serif text-genz-accent font-normal italic">{accentWord}</span>
              </>
            ) : null}
          </h1>
          {badge}
        </div>
        {description ? (
          <p className="text-genz-body-secondary max-w-2xl text-sm leading-relaxed">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
