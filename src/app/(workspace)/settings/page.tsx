import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ShieldCheck, UserCircle } from 'lucide-react';

import { InstallAppCard } from '@/components/pwa/pwa-install';
import { PageHeader } from '@/components/shared/page-header';
import { RoleBadge } from '@/components/shared/role-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SignOutButton } from '@/features/auth/components/sign-out-button';
import { NotificationPrefsForm } from '@/features/notifications/components/notification-prefs-form';
import { parseNotificationPrefs } from '@/features/notifications/schemas';
import { canManageOrganization, ORG_ROLE_DESCRIPTIONS } from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'Settings',
};

export default async function SettingsPage() {
  const ctx = await requireActiveMember();
  const isAdmin = canManageOrganization(ctx.membership);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage your account preferences and review organization configuration."
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Personal account</CardTitle>
              <UserCircle className="text-muted-foreground size-4" />
            </div>
            <CardDescription>
              Update your name, avatar, bio, location, timezone, and skills.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-2">
            <RoleBadge role={ctx.membership.role} />
            <div className="flex items-center gap-2">
              <SignOutButton />
              <Button variant="outline" size="sm" asChild>
                <Link href="/my/profile">
                  Open My Profile
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        {isAdmin ? (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Organization admin</CardTitle>
                <ShieldCheck className="text-muted-foreground size-4" />
              </div>
              <CardDescription>
                Manage workspace cadence, single-use invitations, member roles, and audit logs.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex justify-end">
              <Button size="sm" asChild>
                <Link href="/settings/admin">
                  Open Admin Console
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Your role scope</CardTitle>
              <CardDescription>{ORG_ROLE_DESCRIPTIONS[ctx.membership.role]}</CardDescription>
            </CardHeader>
            <CardContent className="text-muted-foreground text-xs">
              Need a role update or new project access? Reach out to an Admin.
            </CardContent>
          </Card>
        )}
      </div>

      <NotificationPrefsForm
        initialPrefs={parseNotificationPrefs(ctx.profile.notification_prefs)}
      />

      <InstallAppCard />

      <Card>
        <CardHeader>
          <CardTitle>Security &amp; workspace posture</CardTitle>
          <CardDescription>
            GenZ Work OS enforces closed access and strict database isolation for every member.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-muted-foreground grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <span className="text-foreground font-medium">Authentication:</span> Invite-only (no
            public signup)
          </div>
          <div>
            <span className="text-foreground font-medium">Organization timezone:</span>{' '}
            <span className="font-mono text-xs">{ctx.organization.timezone}</span>
          </div>
          <div>
            <span className="text-foreground font-medium">Weekly meeting target:</span>{' '}
            {ctx.organization.weekly_meeting_target} per week
          </div>
          <div>
            <span className="text-foreground font-medium">Data isolation:</span> PostgreSQL Row
            Level Security enforced
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
