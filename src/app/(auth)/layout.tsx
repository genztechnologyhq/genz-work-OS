import type { ReactNode } from 'react';

import { BrandMark } from '@/components/layout/brand-mark';
import { ThemeToggle } from '@/components/layout/theme-toggle';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="bg-genz-soft-white text-genz-dark-text relative grid min-h-screen lg:grid-cols-12">
      {/* Top-right floating theme toggle */}
      <div className="fixed top-5 right-5 z-20">
        <ThemeToggle />
      </div>

      {/* Left architectural brand canvas (exclusive isometric diamond facet tessellation) */}
      <section className="genz-iso-grid border-genz-border-subtle relative hidden flex-col justify-between overflow-hidden border-r p-10 lg:col-span-6 lg:flex xl:col-span-7 xl:p-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(125,0,185,0.18),transparent_62%)] dark:bg-[radial-gradient(circle_at_30%_30%,rgba(125,0,185,0.34),transparent_60%)]"
        />

        <div className="relative z-10">
          <BrandMark size="lg" />
        </div>

        <div className="relative z-10 max-w-xl space-y-6">
          <div className="text-genz-accent font-mono text-[11px] font-semibold tracking-[0.14em] uppercase">
            01 · Internal Operating System · genz.et
          </div>
          <h1 className="font-display text-genz-dark-text text-5xl leading-[0.98] font-extrabold tracking-[-0.048em] text-balance xl:text-6xl">
            Possibility,{' '}
            <span className="font-serif text-genz-accent font-normal italic">Made Real.</span>
          </h1>
          <p className="text-genz-body-secondary max-w-md text-base leading-relaxed">
            One calm workspace where GenZ builders align on work, document daily context, share
            technical knowledge, and grow together — rooted in Ethiopia, engineered to global
            standards.
          </p>
          <div className="border-genz-border-subtle grid grid-cols-2 gap-4 border-t pt-6 sm:grid-cols-4">
            {[
              { idx: '01', label: 'Work' },
              { idx: '02', label: 'Document' },
              { idx: '03', label: 'Learn' },
              { idx: '04', label: 'Grow' },
            ].map((pillar) => (
              <div key={pillar.idx} className="space-y-1">
                <div className="text-genz-accent font-mono text-xs font-semibold tabular-nums">
                  {pillar.idx}
                </div>
                <div className="font-display text-genz-dark-text text-sm font-bold tracking-[-0.02em]">
                  {pillar.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="text-genz-muted relative z-10 flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.12em]">
          <span>Ethiopia · Global Ambition</span>
          <span className="text-genz-accent">✦</span>
          <span>Invite-Only Workspace</span>
        </div>
      </section>

      {/* Right auth card column */}
      <section className="flex flex-col items-center justify-center px-5 py-12 sm:px-8 lg:col-span-6 xl:col-span-5">
        <div className="w-full max-w-md space-y-6">
          <div className="flex justify-center lg:hidden">
            <BrandMark size="md" />
          </div>
          <div className="bg-genz-surface border-genz-border-subtle rounded-[22px] border p-7 sm:p-9">
            {children}
          </div>
          <p className="text-genz-muted text-center font-mono text-[11px] tracking-[0.04em]">
            Exclusive to the GenZ Technology team · No public registration.
          </p>
        </div>
      </section>
    </div>
  );
}
