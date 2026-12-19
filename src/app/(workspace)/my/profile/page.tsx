import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Target, TrendingUp } from 'lucide-react';

import { PageHeader } from '@/components/shared/page-header';
import { RoleBadge } from '@/components/shared/role-badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AvatarUploader } from '@/features/organization/components/avatar-uploader';
import { ProfileForm } from '@/features/organization/components/profile-form';
import { SkillsEditor } from '@/features/organization/components/skills-editor';
import { listMemberSkills, listSkillsCatalog } from '@/features/organization/queries';
import { requireActiveMember } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'My Profile',
};

export default async function MyProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string }>;
}) {
  const ctx = await requireActiveMember();
  const params = await searchParams;
  const [catalog, mySkills] = await Promise.all([
    listSkillsCatalog(ctx.organization.id),
    listMemberSkills(ctx.organization.id, ctx.userId),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Profile"
        description="Manage how your teammates see you across GenZ Work OS."
        badge={<RoleBadge role={ctx.membership.role} />}
      />

      {params.welcome === '1' ? (
        <div className="border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200 flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          <span>
            Welcome to {ctx.organization.name}! Take a minute to add a short bio, photo, and your
            skills or learning interests.
          </span>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Profile photo</CardTitle>
          <CardDescription>
            Visible only to active members of {ctx.organization.name} via signed URLs.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AvatarUploader name={ctx.profile.full_name} initialAvatarUrl={ctx.avatarUrl} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Basic information</CardTitle>
          <CardDescription>
            Your role and department are managed by the Founder / Admin.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm
            email={ctx.email}
            orgTimezone={ctx.organization.timezone}
            defaultValues={{
              fullName: ctx.profile.full_name,
              displayName: ctx.profile.display_name ?? '',
              bio: ctx.profile.bio ?? '',
              location: ctx.profile.location ?? '',
              timezone: ctx.profile.timezone ?? '',
            }}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Skills &amp; technical interests</CardTitle>
          <CardDescription>
            Select technologies and disciplines you work with or want to grow into.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SkillsEditor catalog={catalog} initialSkills={mySkills} />
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/my/goals"
          className="bg-genz-surface border-genz-border-subtle hover:border-genz-border-lavender group flex items-center justify-between gap-3 rounded-[20px] border p-5 transition-[border-color]"
        >
          <div className="flex items-center gap-3">
            <div className="bg-brand-soft border-genz-border-lavender text-genz-accent flex size-10 items-center justify-center rounded-xl border">
              <Target className="size-4" />
            </div>
            <div>
              <div className="font-display text-sm font-bold">My Goals</div>
              <div className="text-genz-muted text-xs">
                Track learning, growth, and delivery goals
              </div>
            </div>
          </div>
          <ArrowRight className="text-genz-muted group-hover:text-genz-accent size-4 transition-[color]" />
        </Link>

        <Link
          href="/performance"
          className="bg-genz-surface border-genz-border-subtle hover:border-genz-border-lavender group flex items-center justify-between gap-3 rounded-[20px] border p-5 transition-[border-color]"
        >
          <div className="flex items-center gap-3">
            <div className="bg-brand-soft border-genz-border-lavender text-genz-accent flex size-10 items-center justify-center rounded-xl border">
              <TrendingUp className="size-4" />
            </div>
            <div>
              <div className="font-display text-sm font-bold">My Growth &amp; Reviews</div>
              <div className="text-genz-muted text-xs">Private feedback &amp; self-reflections</div>
            </div>
          </div>
          <ArrowRight className="text-genz-muted group-hover:text-genz-accent size-4 transition-[color]" />
        </Link>
      </div>
    </div>
  );
}
