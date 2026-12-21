import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';

import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AuditLogTable } from '@/features/organization/components/audit-log-table';
import { DimensionsAdminPanel } from '@/features/organization/components/dimensions-admin-panel';
import { InvitationsPanel } from '@/features/organization/components/invitations-panel';
import { MembersAdminPanel } from '@/features/organization/components/members-admin-panel';
import { OrgSettingsForm } from '@/features/organization/components/org-settings-form';
import { SkillsAdminPanel } from '@/features/organization/components/skills-admin-panel';
import {
  listAuditLogs,
  listInvitations,
  listSkillsCatalog,
  listTeamMembers,
} from '@/features/organization/queries';
import { canManageOrganization, canViewTeamPerformance } from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Admin Console',
};

const VALID_TABS = new Set([
  'invitations',
  'members',
  'skills',
  'organization',
  'dimensions',
  'audit',
]);

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const ctx = await requireActiveMember();

  if (!canManageOrganization(ctx.membership)) {
    return (
      <div className="space-y-6">
        <PageHeader title="Admin Console" description="Restricted to Admins." />
        <EmptyState
          icon={ShieldAlert}
          title="Administrator access required"
          description="Only active Admins can manage organization settings, invitations, member roles, and audit logs."
          action={
            <Button variant="outline" size="sm" asChild>
              <Link href="/overview">Return to Overview</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const isOwner = canViewTeamPerformance(ctx.membership);
  const params = await searchParams;
  const activeTab =
    params.tab && VALID_TABS.has(params.tab) && (params.tab !== 'dimensions' || isOwner)
      ? params.tab
      : 'invitations';

  const supabase = await createServerSupabaseClient();
  const [invitations, members, skillsCatalog, logs, { data: dimensionRows }] = await Promise.all([
    listInvitations(ctx.organization.id),
    listTeamMembers(ctx.organization.id),
    listSkillsCatalog(ctx.organization.id),
    listAuditLogs(ctx.organization.id, 75),
    supabase
      .from('performance_dimensions')
      .select('key, label, description, evidence_guidance, sort_order')
      .order('sort_order', { ascending: true }),
  ]);

  const dimensions = (dimensionRows ?? []).map((d) => ({
    key: d.key,
    label: d.label,
    description: d.description,
    evidenceGuidance: d.evidence_guidance,
    sortOrder: d.sort_order,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Console"
        description={`Governance, invitations, roles, and audit trail for ${ctx.organization.name}.`}
      />

      <Tabs defaultValue={activeTab}>
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="invitations">Invitations ({invitations.length})</TabsTrigger>
          <TabsTrigger value="members">Members ({members.length})</TabsTrigger>
          <TabsTrigger value="skills">Skills ({skillsCatalog.length})</TabsTrigger>
          <TabsTrigger value="organization">Organization</TabsTrigger>
          {isOwner ? (
            <TabsTrigger value="dimensions">Dimensions ({dimensions.length})</TabsTrigger>
          ) : null}
          <TabsTrigger value="audit">Audit Log ({logs.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="invitations">
          <InvitationsPanel
            invitations={invitations}
            orgTimezone={ctx.organization.timezone}
            canInviteAdmin={isOwner}
          />
        </TabsContent>

        <TabsContent value="members">
          <MembersAdminPanel
            members={members}
            currentUserId={ctx.userId}
            orgTimezone={ctx.organization.timezone}
            canEditRoles={isOwner}
          />
        </TabsContent>

        <TabsContent value="skills">
          <SkillsAdminPanel catalog={skillsCatalog} />
        </TabsContent>

        <TabsContent value="organization">
          <OrgSettingsForm
            defaultValues={{
              name: ctx.organization.name,
              tagline: ctx.organization.tagline,
              timezone: ctx.organization.timezone,
              weekStartDay: ctx.organization.week_start_day,
              weeklyMeetingTarget: ctx.organization.weekly_meeting_target,
              fridaySessionDefaultTime: ctx.organization.friday_session_default_time
                ? ctx.organization.friday_session_default_time.slice(0, 5)
                : '',
            }}
          />
        </TabsContent>

        {isOwner ? (
          <TabsContent value="dimensions">
            <DimensionsAdminPanel dimensions={dimensions} />
          </TabsContent>
        ) : null}

        <TabsContent value="audit">
          <AuditLogTable logs={logs} orgTimezone={ctx.organization.timezone} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
