import { cn } from '@/lib/utils';

interface BrandMarkProps {
  className?: string;
  compact?: boolean;
  subtitle?: string;
}

export function BrandMark({ className, compact = false, subtitle }: BrandMarkProps) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div
        aria-hidden="true"
        className="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold tracking-tight"
      >
        GZ
      </div>
      {!compact ? (
        <div className="min-w-0 leading-tight">
          <div className="truncate text-sm font-semibold tracking-tight text-foreground">
            GenZ Work OS
          </div>
          <div className="text-muted-foreground truncate text-[11px]">
            {subtitle ?? 'Work. Document. Learn. Grow.'}
          </div>
        </div>
      ) : null}
    </div>
  );
}
