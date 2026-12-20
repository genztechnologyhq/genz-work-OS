'use client';

import { useState } from 'react';
import { Moon, Sun } from 'lucide-react';

import { cn } from '@/lib/utils';

type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void) => { ready: Promise<void> };
};

interface ThemeToggleProps {
  className?: string;
}

function readIsDarkFromDom(): boolean {
  if (typeof document === 'undefined') return true;
  return document.documentElement.classList.contains('dark');
}

export function ThemeToggle({ className }: ThemeToggleProps) {
  const [isDark, setIsDark] = useState<boolean>(readIsDarkFromDom);

  const toggleTheme = (event: React.MouseEvent<HTMLButtonElement>) => {
    const nextIsDark = !document.documentElement.classList.contains('dark');
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const x = event.clientX;
    const y = event.clientY;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );

    const applyTheme = () => {
      document.documentElement.classList.toggle('dark', nextIsDark);
      document.cookie = `genz-theme=${nextIsDark ? 'dark' : 'light'}; path=/; max-age=31536000; samesite=lax`;
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', nextIsDark ? '#120A19' : '#F7F5FA');
      }
      setIsDark(nextIsDark);
    };

    const doc = document as ViewTransitionDocument;
    if (prefersReducedMotion || typeof doc.startViewTransition !== 'function') {
      applyTheme();
      return;
    }

    const transition = doc.startViewTransition(applyTheme);
    void transition.ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${endRadius}px at ${x}px ${y}px)`],
        },
        {
          duration: 520,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)',
        },
      );
    });
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Daylight Lilac Paper (Light)' : 'Nocturnal Aubergine Velvet (Dark)'}
      className={cn(
        'border-genz-border-subtle bg-genz-surface text-genz-accent hover:border-genz-border-lavender hover:bg-genz-stone inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.98] active:duration-75',
        className,
      )}
    >
      <Sun className="hidden size-4 dark:block" aria-hidden="true" />
      <Moon className="block size-4 dark:hidden" aria-hidden="true" />
    </button>
  );
}
