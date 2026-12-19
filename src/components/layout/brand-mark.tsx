import { cn } from '@/lib/utils';

type BrandSize = 'sm' | 'md' | 'lg';

interface BrandMarkProps {
  className?: string;
  compact?: boolean;
  size?: BrandSize;
  subtitle?: string;
}

const SIZE_MAP: Record<BrandSize, { height: number; wordmark: string }> = {
  sm: { height: 24, wordmark: 'text-lg' },
  md: { height: 28, wordmark: 'text-xl' },
  lg: { height: 34, wordmark: 'text-2xl' },
};

/**
 * Architectural beveled GZ emblem + GenZ display wordmark.
 * Separate Light and Dark SVG gradients (no CSS variable <stop> hacks) so
 * gradients repaint crisply on theme toggle.
 */
export function BrandMark({ className, compact = false, size = 'md', subtitle }: BrandMarkProps) {
  const { height, wordmark } = SIZE_MAP[size];
  const width = Math.round(height * (124 / 78));

  return (
    <div className={cn('inline-flex items-center gap-2.5', className)}>
      {/* Dark Mode Emblem (Default) */}
      <svg
        viewBox="-1 -1 126 80"
        width={width}
        height={height}
        aria-hidden="true"
        className="hidden shrink-0 drop-shadow-[0_0_12px_rgba(125,0,185,0.65)] dark:block"
      >
        <defs>
          <linearGradient id="gz-dark-rim" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="48%" stopColor="#F3E2FF" />
            <stop offset="100%" stopColor="#D79BFF" />
          </linearGradient>
          <linearGradient id="gz-dark-facet" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#C99BE8" />
            <stop offset="52%" stopColor="#A62CE8" />
            <stop offset="100%" stopColor="#7D00B9" />
          </linearGradient>
        </defs>
        {/* Outer architectural G */}
        <path
          d="M52 6H18L6 18V60L18 72H56V38H34V50H42V58H24L20 54V24L24 20H52V6Z"
          fill="url(#gz-dark-rim)"
        />
        {/* Inner beveled facet */}
        <path d="M52 20H24L20 24L32 34H52V20Z" fill="url(#gz-dark-facet)" opacity="0.92" />
        {/* Architectural Z */}
        <path d="M64 6H118V20L84 58H118V72H64V58L98 20H64V6Z" fill="url(#gz-dark-rim)" />
        {/* Z inner diagonal bevel */}
        <path d="M98 20H118L84 58H64L98 20Z" fill="url(#gz-dark-facet)" opacity="0.72" />
      </svg>

      {/* Light Mode Emblem (Flat Matte) */}
      <svg
        viewBox="-1 -1 126 80"
        width={width}
        height={height}
        aria-hidden="true"
        className="block shrink-0 dark:hidden"
      >
        <defs>
          <linearGradient id="gz-light-facet" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#D7B2F2" />
            <stop offset="100%" stopColor="#B985DE" />
          </linearGradient>
        </defs>
        <path d="M52 6H18L6 18V60L18 72H56V38H34V50H42V58H24L20 54V24L24 20H52V6Z" fill="#7D00B9" />
        <path d="M52 20H24L20 24L32 34H52V20Z" fill="url(#gz-light-facet)" opacity="0.88" />
        <path d="M64 6H118V20L84 58H118V72H64V58L98 20H64V6Z" fill="#7D00B9" />
        <path d="M98 20H118L84 58H64L98 20Z" fill="url(#gz-light-facet)" opacity="0.78" />
      </svg>

      {!compact ? (
        <div className="min-w-0 leading-none">
          <div className="flex items-baseline gap-1.5">
            <span
              className={cn(
                'font-display bg-clip-text font-extrabold tracking-[-0.035em] text-transparent',
                'bg-gradient-to-r from-[#211629] via-[#54007D] to-[#7D00B9]',
                'dark:from-white dark:via-[#D79BFF] dark:to-[#A83EE8]',
                wordmark,
              )}
            >
              GenZ
            </span>
            <span className="text-genz-muted font-mono text-[10px] font-semibold tracking-[0.14em] uppercase">
              Work OS
            </span>
          </div>
          {subtitle ? (
            <div className="text-genz-muted mt-0.5 truncate text-[10px]">{subtitle}</div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
