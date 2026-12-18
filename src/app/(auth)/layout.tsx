import type { ReactNode } from 'react';

import { BrandMark } from '@/components/layout/brand-mark';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="bg-background flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <BrandMark />
        </div>
        <div className="bg-card rounded-xl border p-6 shadow-xs sm:p-8">{children}</div>
        <p className="text-muted-foreground text-center text-xs">
          Internal workspace exclusively for the GenZ Technology team. No public registration.
        </p>
      </div>
    </div>
  );
}
