import type { ReactNode } from 'react';

import { AppShell } from '@/components/layout/app-shell';
import { requireActiveMember } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const ctx = await requireActiveMember();

  return (
    <AppShell
      organizationName={ctx.organization.name}
      organizationTagline={ctx.organization.tagline}
      user={{
        id: ctx.userId,
        fullName: ctx.profile.full_name,
        displayName: ctx.profile.display_name,
        email: ctx.email,
        avatarUrl: ctx.avatarUrl,
        role: ctx.membership.role,
        jobTitle: ctx.membership.job_title,
      }}
    >
      {children}
    </AppShell>
  );
}
