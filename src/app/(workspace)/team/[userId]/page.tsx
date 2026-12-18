import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Calendar, Mail, MapPin, Pencil, Sparkles } from 'lucide-react';

import { PageHeader } from '@/components/shared/page-header';
import { MemberStatusBadge, RoleBadge } from '@/components/shared/role-badge';
import { UserAvatar } from '@/components/shared/user-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getTeamMemberById } from '@/features/organization/queries';
import { ORG_ROLE_LABELS, SKILL_PROFICIENCY_LABELS } from '@/lib/auth/permissions';
import { formatDateInOrgZone } from '@/lib/dates';
import { requireActiveMember } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'Team Member',
};

export default async function TeamMemberProfilePage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const ctx = await requireActiveMember();
  const { userId } = await params;
  const result = await getTeamMemberById(ctx.organization.id, userId);

  if (!result) notFound();
  const { member, managerName, mentorName } = result;
  const isSelf = member.userId === ctx.userId;

  const coreSkills = member.skills.filter((s) => !s.isInterest);
  const interests = member.skills.filter((s) => s.isInterest);

  return (
    <div className="space-y-6">
      <PageHeader
        title={member.fullName}
        description={member.jobTitle || member.specialization || ORG_ROLE_LABELS[member.role]}
        badge={
          <div className="flex items-center gap-1.5">
            <RoleBadge role={member.role} />
            <MemberStatusBadge status={member.status} />
          </div>
        }
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <Link href="/team">
                <ArrowLeft className="size-3.5" />
                Back to Team
              </Link>
            </Button>
            {isSelf ? (
              <Button size="sm" asChild>
                <Link href="/my/profile">
                  <Pencil className="size-3.5" />
                  Edit Profile
                </Link>
              </Button>
            ) : null}
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardContent className="space-y-5">
            <div className="flex flex-col items-center gap-3 text-center">
              <UserAvatar name={member.fullName} src={member.avatarUrl} size="xl" />
              <div>
                <div className="font-semibold tracking-tight">{member.fullName}</div>
                {member.displayName && member.displayName !== member.fullName ? (
                  <div className="text-muted-foreground text-xs">Known as {member.displayName}</div>
                ) : null}
              </div>
            </div>

            <div className="space-y-2.5 border-t pt-4 text-sm">
              <div className="text-muted-foreground flex items-center gap-2.5">
                <Mail className="size-4 shrink-0" />
                <span className="truncate">{member.email}</span>
              </div>
              {member.location ? (
                <div className="text-muted-foreground flex items-center gap-2.5">
                  <MapPin className="size-4 shrink-0" />
                  <span>{member.location}</span>
                </div>
              ) : null}
              <div className="text-muted-foreground flex items-center gap-2.5">
                <Calendar className="size-4 shrink-0" />
                <span>
                  Joined{' '}
                  {formatDateInOrgZone(`${member.joinedAt}T00:00:00Z`, ctx.organization.timezone)}
                </span>
              </div>
            </div>

            <div className="space-y-2 border-t pt-4 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Department</span>
                <span className="font-medium">{member.department || '—'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Specialization</span>
                <span className="font-medium">{member.specialization || '—'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Reports to</span>
                <span className="font-medium">{managerName || '—'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Mentor</span>
                <span className="font-medium">{mentorName || '—'}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>About</CardTitle>
            </CardHeader>
            <CardContent>
              {member.bio ? (
                <p className="text-muted-foreground text-sm leading-relaxed whitespace-pre-line">
                  {member.bio}
                </p>
              ) : (
                <p className="text-muted-foreground text-sm">
                  {isSelf
                    ? 'Add a short bio from My Profile so teammates know what you focus on.'
                    : 'No bio added yet.'}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Skills &amp; Technical Interests</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {member.skills.length === 0 ? (
                <p className="text-muted-foreground text-sm">No skills added yet.</p>
              ) : (
                <>
                  {coreSkills.length > 0 ? (
                    <div className="space-y-2">
                      <h3 className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
                        Skills
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {coreSkills.map((skill) => (
                          <Badge key={skill.skillId} variant="secondary">
                            {skill.name}
                            <span className="text-muted-foreground ml-1 font-normal">
                              · {SKILL_PROFICIENCY_LABELS[skill.proficiency]}
                            </span>
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {interests.length > 0 ? (
                    <div className="space-y-2">
                      <h3 className="text-muted-foreground inline-flex items-center gap-1 text-xs font-medium tracking-wider uppercase">
                        <Sparkles className="size-3" />
                        Learning interests
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {interests.map((skill) => (
                          <Badge key={skill.skillId} variant="brand">
                            {skill.name}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
