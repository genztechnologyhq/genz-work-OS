'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/utils';

export interface SectionTabItem {
  label: string;
  href: string;
}

interface SectionTabsProps {
  items: readonly SectionTabItem[];
  className?: string;
}

export function SectionTabs({ items, className }: SectionTabsProps) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Section navigation"
      className={cn(
        'bg-genz-stone border-genz-border-subtle inline-flex h-10 w-fit max-w-full items-center gap-0.5 overflow-x-auto rounded-full border p-1',
        className,
      )}
    >
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'inline-flex h-8 shrink-0 items-center rounded-full px-4 text-xs font-medium whitespace-nowrap transition-[background-color,color] duration-150 ease-out',
              active
                ? 'bg-genz-surface text-genz-dark-text'
                : 'text-genz-muted hover:text-genz-dark-text',
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
