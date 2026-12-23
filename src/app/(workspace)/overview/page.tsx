import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, CalendarDays, FolderKanban } from 'lucide-react';

import { PageHeader } from '@/components/shared/page-header';
import { UserAvatar } from '@/components/shared/user-avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ActivityFeedClient } from '@/features/activity/components/activity-feed-client';
import { listActivityFeed } from '@/features/activity/queries';
import { HomeAnnouncementsStrip } from '@/features/announcements/components/home-announcements-strip';
import { listAnnouncements } from '@/features/announcements/queries';
import { HomeTaskList } from '@/features/dashboard/components/home-task-list';
import { getManagementDashboardData, getMemberDashboardData } from '@/features/dashboard/queries';
import { InlineQuickLog } from '@/features/journal/components/inline-quick-log';
import { getJournalOverviewStats, listJournalTaskOptions } from '@/features/journal/queries';
import { listProjectOptions } from '@/features/projects/queries';
import { getOverviewLearningAndCadence } from '@/features/sessions/queries';
import {
  canAccessManagementOverview,
  canCreateProject,
  canViewTeamPerformance,
} from '@/lib/auth/permissions';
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

  const [projects, taskOptions, journalStats, rhythm, activityPage, announcements] =
    await Promise.all([
      listProjectOptions(ctx.organization.id),
      listJournalTaskOptions(ctx.organization.id),
      getJournalOverviewStats(ctx.organization.id, ctx.userId, todayIso, isMgmt),
      getOverviewLearningAndCadence(
        ctx.organization.id,
        ctx.userId,
        ctx.organization.timezone,
        ctx.organization.weekly_meeting_target,
      ),
      listActivityFeed(ctx.organization.id, ctx.userId, { limit: 15 }),
      listAnnouncements(ctx.organization.id, 3),
    ]);

  const currentUser = {
    id: ctx.userId,
    name: ctx.profile.display_name?.trim() || ctx.profile.full_name,
    avatarUrl: ctx.avatarUrl,
  };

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

        <HomeAnnouncementsStrip items={announcements} />

        {/* Refined 1-row team summary bar */}
        <div className="bg-genz-surface border-genz-border-subtle flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border px-5 py-3 text-xs shadow-[0_1px_2px_rgba(33,22,41,0.03)] dark:shadow-none">
          <Link href="/projects" className="group transition-[color]">
            <span className="text-genz-dark-text group-hover:text-genz-accent text-sm font-bold tabular-nums">
              {data.activeProjects}
            </span>{' '}
            <span className="text-genz-muted">active projects</span>
          </Link>
          <span
            className="bg-genz-border-subtle hidden h-4 w-px sm:inline-block"
            aria-hidden="true"
          />

        <HomeAnnouncementsStrip items={announcements} />
          <Link href="/team" className="group transition-[color]">
            <span className="text-genz-dark-text group-hover:text-genz-accent text-sm font-bold tabular-nums">
              {data.totalTeamMembers}
            </span>{' '}
            <span className="text-genz-muted">team</span>
          </Link>
          <span
            className="bg-genz-border-subtle hidden h-4 w-px sm:inline-block"
            aria-hidden="true"
          />

        <HomeAnnouncementsStrip items={announcements} />
          <Link href="/journal?scope=team" className="group transition-[color]">
            <span className="text-genz-dark-text group-hover:text-genz-accent text-sm font-bold tabular-nums">
              {journalStats.teamTodaySubmitted}
            </span>{' '}
            <span className="text-genz-muted">updates today</span>
          </Link>
          <span
            className="bg-genz-border-subtle hidden h-4 w-px sm:inline-block"
            aria-hidden="true"
          />

        <HomeAnnouncementsStrip items={announcements} />
          <Link href="/sessions" className="group transition-[color]">
            <span className="text-genz-dark-text group-hover:text-genz-accent text-sm font-bold tabular-nums">
              {rhythm.weeklyMeetingsCount}/{rhythm.weeklyMeetingTarget}
            </span>{' '}
            <span className="text-genz-muted">meetings</span>
          </Link>
          <span className="ml-auto text-xs tabular-nums">
            {attentionCount > 0 ? (
              <span className="text-genz-error font-semibold">
                {data.blockedTasks} blocked · {data.overdueTasks} overdue
              </span>
            ) : (
              <span className="text-genz-muted">All clear</span>
            )}
          </span>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Primary column: Quick Update -> My Work -> Activity */}
          <div className="space-y-6 lg:col-span-8">
            <InlineQuickLog projects={projects} tasks={taskOptions} todayIso={todayIso} />

            {data.myActiveTasks.length > 0 ? (
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>My current work</CardTitle>
                  <Link href="/my-tasks" className="genz-link-wipe text-[11px]">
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

        <HomeAnnouncementsStrip items={announcements} />
                </CardContent>
              </Card>
            ) : null}

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Team activity</CardTitle>
                <Link href="/activity" className="genz-link-wipe text-[11px]">
                  Full feed
                  <ArrowRight className="size-3" />
                </Link>
              </CardHeader>
              <CardContent>
                <ActivityFeedClient
                  initialPage={activityPage}
                  projects={[]}
                  teamMembers={[]}
                  orgId={ctx.organization.id}
                  orgTimezone={ctx.organization.timezone}
                  currentUser={currentUser}
                  compact
                  scrollable
                  showFilters={false}
                />

        <HomeAnnouncementsStrip items={announcements} />
              </CardContent>
            </Card>
          </div>

          {/* Balanced right column */}
          <aside className="space-y-6 lg:col-span-4">
            {attentionCount > 0 ? (
              <Card className="border-genz-error/25">
                <CardHeader>
                  <CardTitle className="text-genz-error text-sm">Needs attention</CardTitle>
                </CardHeader>
                <CardContent>
                  <HomeTaskList
                    tasks={[...data.blockedList, ...data.overdueList].slice(0, 5)}
                    todayIso={data.todayIso}
                    emptyText="All clear."
                    allowStatusChange={false}
                  />

        <HomeAnnouncementsStrip items={announcements} />
                </CardContent>
              </Card>
            ) : null}

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-sm">Projects</CardTitle>
                <Link
                  href="/projects"
                  className="text-genz-accent text-xs font-medium hover:underline"
                >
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
                            className="bg-genz-cta dark:bg-genz-accent h-full rounded-full transition-[width] duration-300 ease-out"
                            style={{ width: `${pct}%` }}
                          />

        <HomeAnnouncementsStrip items={announcements} />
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
                <CalendarDays className="text-genz-muted size-4" strokeWidth={1.75} />
              </CardHeader>
              <CardContent className="space-y-4">
                {rhythm.nextFridaySession ? (
                  <Link
                    href={`/sessions/${rhythm.nextFridaySession.id}`}
                    className="bg-genz-stone/70 border-genz-border-subtle hover:border-genz-border-lavender block rounded-xl border p-3 transition-[border-color]"
                  >
                    <div className="text-genz-accent font-mono text-[10px] font-semibold tracking-[0.08em] uppercase">
                      Friday sharing
                    </div>
                    <div className="text-genz-dark-text mt-1 truncate text-xs font-semibold">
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
                    className="text-genz-accent block text-xs font-medium hover:underline"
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

        <HomeAnnouncementsStrip items={announcements} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-sm">Team</CardTitle>
                {canViewTeamPerformance(ctx.membership) ? (
                  <Link
                    href="/performance"
                    className="text-genz-accent text-xs font-medium hover:underline"
                  >
                    Reviews
                  </Link>
                ) : (
                  <Link
                    href="/team"
                    className="text-genz-accent text-xs font-medium hover:underline"
                  >
                    Directory
                  </Link>
                )}
              </CardHeader>
              <CardContent className="space-y-1.5">
                {data.teamWorkload.map((member) => (
                  <Link
                    key={member.userId}
                    href={`/team/${member.userId}`}
                    className="hover:bg-genz-stone/70 -mx-1.5 flex items-center justify-between gap-2 rounded-lg px-1.5 py-1.5 transition-[background-color]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <UserAvatar name={member.fullName} src={member.avatarUrl} size="sm" />
                      <span className="text-genz-dark-text truncate text-xs font-medium">
                        {member.fullName}
                      </span>
                    </div>
                    <span className="text-genz-muted shrink-0 text-[11px] tabular-nums">
                      {member.activeTasks} active
                    </span>
                  </Link>
                ))}
              </CardContent>
            </Card>
          </aside>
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

      <HomeAnnouncementsStrip items={announcements} />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <InlineQuickLog projects={projects} tasks={taskOptions} todayIso={todayIso} />

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>My current work</CardTitle>
              <Link href="/my-tasks" className="genz-link-wipe text-[11px]">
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

        <HomeAnnouncementsStrip items={announcements} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Team activity</CardTitle>
              <Link href="/activity" className="genz-link-wipe text-[11px]">
                Full feed
                <ArrowRight className="size-3" />
              </Link>
            </CardHeader>
            <CardContent>
              <ActivityFeedClient
                initialPage={activityPage}
                projects={[]}
                teamMembers={[]}
                orgId={ctx.organization.id}
                orgTimezone={ctx.organization.timezone}
                currentUser={currentUser}
                compact
                scrollable
                showFilters={false}
              />

        <HomeAnnouncementsStrip items={announcements} />
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-6 lg:col-span-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-sm">Upcoming</CardTitle>
              <CalendarDays className="text-genz-muted size-4" strokeWidth={1.75} />
            </CardHeader>
            <CardContent className="space-y-4">
              {rhythm.nextFridaySession ? (
                <Link
                  href={`/sessions/${rhythm.nextFridaySession.id}`}
                  className="bg-genz-stone/70 border-genz-border-subtle hover:border-genz-border-lavender block rounded-xl border p-3 transition-[border-color]"
                >
                  <div className="text-genz-accent font-mono text-[10px] font-semibold tracking-[0.08em] uppercase">
                    Friday sharing
                  </div>
                  <div className="text-genz-dark-text mt-1 truncate text-xs font-semibold">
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
                  className="text-genz-accent block text-xs font-medium hover:underline"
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

        <HomeAnnouncementsStrip items={announcements} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-sm">My projects</CardTitle>
              <Link
                href="/projects"
                className="text-genz-accent text-xs font-medium hover:underline"
              >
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
                        <span className="text-genz-dark-text group-hover:text-genz-accent font-medium transition-[color]">
                          {p.name}
                        </span>
                        <span className="text-genz-muted tabular-nums">{pct}%</span>
                      </div>
                      <div className="bg-genz-stone h-1.5 overflow-hidden rounded-full">
                        <div
                          className="bg-genz-cta dark:bg-genz-accent h-full rounded-full transition-[width] duration-300 ease-out"
                          style={{ width: `${pct}%` }}
                        />

        <HomeAnnouncementsStrip items={announcements} />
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

        <HomeAnnouncementsStrip items={announcements} />
              </CardContent>
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
