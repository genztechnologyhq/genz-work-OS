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
        'border-border flex w-full items-center gap-5 overflow-x-auto border-b',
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
              '-mb-px inline-flex h-9 shrink-0 items-center border-b-2 px-0.5 text-[13px] whitespace-nowrap transition-[color,border-color] duration-150 ease-out',
              active
                ? 'border-genz-accent text-foreground font-medium'
                : 'text-muted-foreground hover:text-foreground border-transparent font-normal',
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
