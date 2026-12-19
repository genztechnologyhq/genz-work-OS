import type { Metadata } from 'next';
import Link from 'next/link';
import {
  AlertCircle,
  AlertOctagon,
  ArrowRight,
  CalendarClock,
  FolderKanban,
  Sparkles,
} from 'lucide-react';

import { PageHeader } from '@/components/shared/page-header';
import { UserAvatar } from '@/components/shared/user-avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ActivityFeedClient } from '@/features/activity/components/activity-feed-client';
import { HomeTaskList } from '@/features/dashboard/components/home-task-list';
import { getManagementDashboardData, getMemberDashboardData } from '@/features/dashboard/queries';
import { InlineQuickLog } from '@/features/journal/components/inline-quick-log';
import { getJournalOverviewStats, listJournalTaskOptions } from '@/features/journal/queries';
import { listProjectOptions } from '@/features/projects/queries';
import { getOverviewLearningAndCadence } from '@/features/sessions/queries';
import { canAccessManagementOverview, canCreateProject } from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';
import { formatDateOnly, formatDateTimeInOrgZone, getTodayIsoDateInOrgZone } from '@/lib/dates';

export const metadata: Metadata = {
  title: 'Home',
};

export default async function HomePage() {
  const ctx = await requireActiveMember();
  const isMgmt = canAccessManagementOverview(ctx.membership);
  const firstName =
    ctx.profile.display_name?.trim() || ctx.profile.full_name.split(' ')[0] || 'Team';
  const todayIso = getTodayIsoDateInOrgZone(ctx.organization.timezone);

  const [projects, taskOptions, journalStats, rhythm] = await Promise.all([
    listProjectOptions(ctx.organization.id),
    listJournalTaskOptions(ctx.organization.id),
    getJournalOverviewStats(ctx.organization.id, ctx.userId, todayIso, isMgmt),
    getOverviewLearningAndCadence(
      ctx.organization.id,
      ctx.userId,
      ctx.organization.timezone,
      ctx.organization.weekly_meeting_target,
    ),
  ]);

  if (isMgmt) {
    const data = await getManagementDashboardData(
      ctx.organization.id,
      ctx.userId,
      ctx.organization.timezone,
    );
    const attentionCount = data.blockedTasks + data.overdueTasks;

    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow={formatDateOnly(todayIso, 'EEEE, MMM d')}
          title="Welcome back,"
          accentWord={firstName}
          actions={
            canCreateProject(ctx.membership) ? (
              <Button variant="outline" size="sm" asChild>
                <Link href="/projects">
                  <FolderKanban className="size-3.5" />
                  Projects
                </Link>
              </Button>
            ) : null
          }
        />

        {/* Quiet 1-row team pulse strip (no giant card wall) */}
        <div className="bg-genz-stone/50 border-genz-border-subtle flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border px-5 py-3 text-xs">
          <Link href="/projects" className="hover:text-genz-accent transition-[color]">
            <span className="text-genz-dark-text font-semibold tabular-nums">
              {data.activeProjects}
            </span>{' '}
            <span className="text-genz-muted">active projects</span>
          </Link>
          <Link href="/team" className="hover:text-genz-accent transition-[color]">
            <span className="text-genz-dark-text font-semibold tabular-nums">
              {data.totalTeamMembers}
            </span>{' '}
            <span className="text-genz-muted">team</span>
          </Link>
          <Link href="/journal?scope=team" className="hover:text-genz-accent transition-[color]">
            <span className="text-genz-dark-text font-semibold tabular-nums">
              {journalStats.teamTodaySubmitted}
            </span>{' '}
            <span className="text-genz-muted">updates today</span>
          </Link>
          <Link href="/sessions" className="hover:text-genz-accent transition-[color]">
            <span className="text-genz-dark-text font-semibold tabular-nums">
              {rhythm.weeklyMeetingsCount}/{rhythm.weeklyMeetingTarget}
            </span>{' '}
            <span className="text-genz-muted">meetings</span>
          </Link>
          {attentionCount > 0 ? (
            <span className="text-genz-error inline-flex items-center gap-1.5 font-medium tabular-nums">
              <AlertCircle className="size-3.5" />
              {data.blockedTasks} blocked · {data.overdueTasks} overdue
            </span>
          ) : (
            <span className="text-genz-muted">All clear — nothing blocked or overdue</span>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Primary column: Quick Update -> My Work -> Activity */}
          <div className="space-y-6 lg:col-span-2">
            <InlineQuickLog projects={projects} tasks={taskOptions} todayIso={todayIso} />

            {data.myActiveTasks.length > 0 ? (
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>My current work</CardTitle>
                  <Link href="/my-tasks" className="genz-link-wipe text-[10px]">
                    All work
                    <ArrowRight className="size-3" />
                  </Link>
                </CardHeader>
                <CardContent>
                  <HomeTaskList
                    tasks={data.myActiveTasks}
                    todayIso={data.todayIso}
                    emptyText="No active tasks assigned."
                  />
                </CardContent>
              </Card>
            ) : null}

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Team activity</CardTitle>
                <Link href="/activity" className="genz-link-wipe text-[10px]">
                  Full feed
                  <ArrowRight className="size-3" />
                </Link>
              </CardHeader>
              <CardContent>
                <ActivityFeedClient
                  initialPage={{ items: data.recentActivities, nextCursor: null }}
                  projects={[]}
                  teamMembers={[]}
                  orgId={ctx.organization.id}
                  orgTimezone={ctx.organization.timezone}
                  compact
                  showFilters={false}
                />
              </CardContent>
            </Card>
          </div>

          {/* Right column: Attention -> Projects -> Upcoming */}
          <div className="space-y-6">
            {attentionCount > 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <AlertOctagon className="text-genz-error size-4" />
                    Needs attention
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <HomeTaskList
                    tasks={[...data.blockedList, ...data.overdueList].slice(0, 5)}
                    todayIso={data.todayIso}
                    emptyText="All clear."
                    allowStatusChange={false}
                  />
                </CardContent>
              </Card>
            ) : null}

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-sm">Projects</CardTitle>
                <Link href="/projects" className="text-genz-accent text-xs hover:underline">
                  View all
                </Link>
              </CardHeader>
              <CardContent className="space-y-3.5">
                {data.projectProgress.length === 0 ? (
                  <p className="text-genz-muted text-xs">No projects yet.</p>
                ) : (
                  data.projectProgress.map((p) => {
                    const pct =
                      p.totalTasks > 0 ? Math.round((p.completedTasks / p.totalTasks) * 100) : 0;
                    return (
                      <Link
                        key={p.id}
                        href={`/projects/${p.id}`}
                        className="group block space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-genz-dark-text group-hover:text-genz-accent truncate font-medium transition-[color]">
                            {p.name}
                          </span>
                          <span className="text-genz-muted shrink-0 tabular-nums">{pct}%</span>
                        </div>
                        <div className="bg-genz-stone h-1.5 overflow-hidden rounded-full">
                          <div
                            className="bg-genz-cta h-full rounded-full transition-[width] duration-300 ease-out"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </Link>
                    );
                  })
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-sm">Upcoming</CardTitle>
                <CalendarClock className="text-genz-muted size-4" />
              </CardHeader>
              <CardContent className="space-y-4">
                {rhythm.nextFridaySession ? (
                  <Link
                    href={`/sessions/${rhythm.nextFridaySession.id}`}
                    className="bg-genz-stone/50 hover:border-genz-border-lavender block rounded-xl border border-transparent p-3 transition-[border-color]"
                  >
                    <div className="text-genz-accent flex items-center gap-1 font-mono text-[10px] font-semibold uppercase">
                      <Sparkles className="size-3" />
                      Friday sharing
                    </div>
                    <div className="mt-1 truncate text-xs font-medium">
                      {rhythm.nextFridaySession.title}
                    </div>
                    <div className="text-genz-muted mt-0.5 text-[11px] tabular-nums">
                      {formatDateTimeInOrgZone(
                        rhythm.nextFridaySession.scheduledAt,
                        ctx.organization.timezone,
                      )}
                    </div>
                  </Link>
                ) : (
                  <Link
                    href="/sessions"
                    className="text-genz-muted hover:text-genz-accent block text-xs"
                  >
                    Schedule Friday knowledge sharing →
                  </Link>
                )}

                <HomeTaskList
                  tasks={data.upcomingDeadlines.slice(0, 4)}
                  todayIso={data.todayIso}
                  emptyText="No deadlines in the next 14 days."
                  allowStatusChange={false}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-sm">Team</CardTitle>
                <Link href="/performance" className="text-genz-accent text-xs hover:underline">
                  Reviews
                </Link>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {data.teamWorkload.map((member) => (
                  <Link
                    key={member.userId}
                    href={`/team/${member.userId}`}
                    className="hover:bg-accent flex items-center justify-between gap-2 rounded-xl p-1.5 transition-[background-color]"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <UserAvatar name={member.fullName} src={member.avatarUrl} size="sm" />
                      <span className="truncate text-xs font-medium">{member.fullName}</span>
                    </div>
                    <span className="text-genz-muted shrink-0 text-[11px] tabular-nums">
                      {member.activeTasks} active
                    </span>
                  </Link>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  // Calm, focused Team Member Home
  const data = await getMemberDashboardData(
    ctx.organization.id,
    ctx.userId,
    ctx.organization.timezone,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={formatDateOnly(todayIso, 'EEEE, MMM d')}
        title="Welcome back,"
        accentWord={firstName}
        description={
          journalStats.myTodayCount > 0
            ? `You've logged ${journalStats.myTodayCount} update${journalStats.myTodayCount === 1 ? '' : 's'} today.`
            : 'Share a quick update below when you hit a milestone or wrap up.'
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Flagship always-open inline quick work logger */}
          <InlineQuickLog projects={projects} tasks={taskOptions} todayIso={todayIso} />

          {/* My Current Work with 1-click inline status switching */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>My current work</CardTitle>
              <Link href="/my-tasks" className="genz-link-wipe text-[10px]">
                All my work
                <ArrowRight className="size-3" />
              </Link>
            </CardHeader>
            <CardContent>
              <HomeTaskList
                tasks={
                  data.todaysPriorities.length > 0
                    ? data.todaysPriorities
                    : data.myAssignedTasks.slice(0, 6)
                }
                todayIso={data.todayIso}
                emptyText="No active tasks assigned yet. Enjoy the clear queue!"
              />
            </CardContent>
          </Card>

          {/* Team Activity Preview */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Team activity</CardTitle>
              <Link href="/activity" className="genz-link-wipe text-[10px]">
                Full feed
                <ArrowRight className="size-3" />
              </Link>
            </CardHeader>
            <CardContent>
              <ActivityFeedClient
                initialPage={{ items: data.recentActivities, nextCursor: null }}
                projects={[]}
                teamMembers={[]}
                orgId={ctx.organization.id}
                orgTimezone={ctx.organization.timezone}
                compact
                showFilters={false}
              />
            </CardContent>
          </Card>
        </div>

        {/* Calm right column: Upcoming -> Active Projects -> Recently Done */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-sm">Upcoming</CardTitle>
              <CalendarClock className="text-genz-muted size-4" />
            </CardHeader>
            <CardContent className="space-y-4">
              {rhythm.nextFridaySession ? (
                <Link
                  href={`/sessions/${rhythm.nextFridaySession.id}`}
                  className="bg-genz-stone/50 hover:border-genz-border-lavender block rounded-xl border border-transparent p-3 transition-[border-color]"
                >
                  <div className="text-genz-accent flex items-center gap-1 font-mono text-[10px] font-semibold uppercase">
                    <Sparkles className="size-3" />
                    Friday sharing
                  </div>
                  <div className="mt-1 truncate text-xs font-medium">
                    {rhythm.nextFridaySession.title}
                  </div>
                  <div className="text-genz-muted mt-0.5 text-[11px] tabular-nums">
                    {formatDateTimeInOrgZone(
                      rhythm.nextFridaySession.scheduledAt,
                      ctx.organization.timezone,
                    )}
                  </div>
                </Link>
              ) : (
                <Link
                  href="/sessions?tab=suggestions"
                  className="text-genz-muted hover:text-genz-accent block text-xs"
                >
                  Suggest a Friday session topic →
                </Link>
              )}

              <HomeTaskList
                tasks={data.upcomingDeadlines.slice(0, 4)}
                todayIso={data.todayIso}
                emptyText="No deadlines in the next 14 days."
                allowStatusChange={false}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-sm">My projects</CardTitle>
              <Link href="/projects" className="text-genz-accent text-xs hover:underline">
                All
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.myActiveProjects.length === 0 ? (
                <p className="text-genz-muted text-xs">Not assigned to any active projects yet.</p>
              ) : (
                data.myActiveProjects.map((p) => {
                  const pct =
                    p.totalTasks > 0 ? Math.round((p.completedTasks / p.totalTasks) * 100) : 0;
                  return (
                    <Link key={p.id} href={`/projects/${p.id}`} className="group block space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="group-hover:text-genz-accent font-medium transition-[color]">
                          {p.name}
                        </span>
                        <span className="text-genz-muted tabular-nums">{pct}%</span>
                      </div>
                      <div className="bg-genz-stone h-1.5 overflow-hidden rounded-full">
                        <div
                          className="bg-genz-cta h-full rounded-full transition-[width] duration-300 ease-out"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </Link>
                  );
                })
              )}
            </CardContent>
          </Card>

          {data.recentlyCompleted.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Recently done</CardTitle>
              </CardHeader>
              <CardContent>
                <HomeTaskList
                  tasks={data.recentlyCompleted}
                  todayIso={data.todayIso}
                  emptyText=""
                  allowStatusChange={false}
                />
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
