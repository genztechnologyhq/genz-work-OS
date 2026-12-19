import type { Metadata } from 'next';
import Link from 'next/link';
import {
  AlertCircle,
  AlertOctagon,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  FolderKanban,
  GraduationCap,
  ListTodo,
  Plus,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';

import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { RoleBadge } from '@/components/shared/role-badge';
import { UserAvatar } from '@/components/shared/user-avatar';
import {
  PriorityBadge,
  ProjectStatusBadge,
  TaskStatusBadge,
} from '@/components/shared/work-badges';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ActivityFeedClient } from '@/features/activity/components/activity-feed-client';
import {
  getManagementDashboardData,
  getMemberDashboardData,
  type DashboardTaskSnapshot,
} from '@/features/dashboard/queries';
import { getJournalOverviewStats } from '@/features/journal/queries';
import { getOverviewPerformanceSnapshot } from '@/features/performance/queries';
import { getOverviewLearningAndCadence } from '@/features/sessions/queries';
import {
  GOAL_TYPE_LABELS,
  LEARNING_RECORD_TYPE_LABELS,
  canAccessManagementOverview,
  canCreateProject,
} from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';
import {
  formatDateOnly,
  formatDateTimeInOrgZone,
  getTodayIsoDateInOrgZone,
  isOverdueDate,
} from '@/lib/dates';

export const metadata: Metadata = {
  title: 'Overview',
};

function TaskCompactList({
  tasks,
  todayIso,
  emptyText,
}: {
  tasks: DashboardTaskSnapshot[];
  todayIso: string;
  emptyText: string;
}) {
  if (tasks.length === 0) {
    return <p className="text-muted-foreground text-xs">{emptyText}</p>;
  }
  return (
    <ul className="divide-y">
      {tasks.map((t) => {
        const overdue = isOverdueDate(t.dueDate, t.status, todayIso);
        return (
          <li key={t.id} className="py-2.5 first:pt-0 last:pb-0">
            <Link
              href={`/projects/${t.projectId}?tab=tasks&task=${t.id}`}
              className="group flex items-start justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-muted-foreground font-mono text-[11px]">{t.taskKey}</span>
                  <span className="group-hover:text-brand truncate text-sm font-medium transition-colors">
                    {t.title}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-muted-foreground">{t.projectName}</span>
                  <TaskStatusBadge status={t.status} />
                  <PriorityBadge priority={t.priority} />
                  {t.ownerName ? (
                    <span className="text-muted-foreground">· {t.ownerName}</span>
                  ) : null}
                </div>
                {t.blockedReason ? (
                  <p className="text-destructive text-xs">{t.blockedReason}</p>
                ) : null}
              </div>
              {t.dueDate ? (
                <span
                  className={
                    overdue
                      ? 'text-destructive inline-flex shrink-0 items-center gap-1 text-xs font-medium tabular-nums'
                      : 'text-muted-foreground shrink-0 text-xs tabular-nums'
                  }
                >
                  {overdue ? <AlertCircle className="size-3" /> : null}
                  {formatDateOnly(t.dueDate, 'MMM d')}
                </span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default async function OverviewPage() {
  const ctx = await requireActiveMember();
  const isMgmt = canAccessManagementOverview(ctx.membership);
  const firstName =
    ctx.profile.display_name?.trim() || ctx.profile.full_name.split(' ')[0] || 'Team';

  const todayIso = getTodayIsoDateInOrgZone(ctx.organization.timezone);

  if (isMgmt) {
    const [data, journalStats, rhythm, perf] = await Promise.all([
      getManagementDashboardData(ctx.organization.id, ctx.userId, ctx.organization.timezone),
      getJournalOverviewStats(ctx.organization.id, ctx.userId, todayIso, true),
      getOverviewLearningAndCadence(
        ctx.organization.id,
        ctx.userId,
        ctx.organization.timezone,
        ctx.organization.weekly_meeting_target,
      ),
      getOverviewPerformanceSnapshot(ctx.organization.id, ctx.organization.timezone),
    ]);
    const trendMax = Math.max(
      1,
      ...perf.weeklyTrend.flatMap((w) => [w.completedTasks, w.submittedJournals]),
    );

    const kpis = [
      { label: 'Team members', value: data.totalTeamMembers, href: '/team', icon: Users },
      {
        label: 'Active projects',
        value: data.activeProjects,
        href: '/projects',
        icon: FolderKanban,
      },
      { label: 'Active tasks', value: data.activeTasks, href: '/projects', icon: ListTodo },
      {
        label: 'Completed tasks',
        value: data.completedTasks,
        href: '/projects',
        icon: CheckCircle2,
      },
      {
        label: 'Overdue tasks',
        value: data.overdueTasks,
        href: '/projects',
        icon: AlertCircle,
        alert: data.overdueTasks > 0,
      },
      {
        label: 'Blocked tasks',
        value: data.blockedTasks,
        href: '/projects',
        icon: AlertOctagon,
        alert: data.blockedTasks > 0,
      },
    ];

    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="01 · Workspace Overview"
          title="Welcome back,"
          accentWord={firstName}
          description={`Live workspace pulse for ${ctx.organization.name} — projects, daily journals, sessions, and review coverage.`}
          badge={<RoleBadge role={ctx.membership.role} />}
          actions={
            <>
              <Button variant="outline" size="sm" asChild>
                <Link href="/activity">View activity</Link>
              </Button>
              {canCreateProject(ctx.membership) ? (
                <Button size="sm" asChild>
                  <Link href="/projects">
                    <Plus className="size-3.5" />
                    Projects
                  </Link>
                </Button>
              ) : null}
            </>
          }
        />

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {kpis.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <Link
                key={kpi.label}
                href={kpi.href}
                className="bg-card hover:border-genz-border-lavender flex flex-col gap-1.5 rounded-[20px] border border-black/[0.06] p-4 transition-[border-color,background-color] duration-150 ease-out dark:border-white/[0.07]"
              >
                <div className="text-muted-foreground flex items-center justify-between text-xs font-medium">
                  <span className="truncate">{kpi.label}</span>
                  <Icon className={kpi.alert ? 'text-destructive size-4' : 'size-4'} />
                </div>
                <div
                  className={
                    kpi.alert
                      ? 'text-destructive text-2xl font-semibold tabular-nums'
                      : 'text-2xl font-semibold tabular-nums'
                  }
                >
                  {kpi.value}
                </div>
              </Link>
            );
          })}
        </section>

        <div className="grid gap-5 lg:grid-cols-3">
          {/* Left: Activity + Project Progress */}
          <div className="space-y-5 lg:col-span-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Project progress</CardTitle>
                  <CardDescription>What is active across GenZ right now.</CardDescription>
                </div>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/projects">
                    All projects
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent>
                {data.projectProgress.length === 0 ? (
                  <EmptyState
                    icon={FolderKanban}
                    title="No projects created yet"
                    description="Create your first project (such as AgriX) to see delivery progress here."
                    action={
                      <Button size="sm" asChild>
                        <Link href="/projects">Go to Projects</Link>
                      </Button>
                    }
                  />
                ) : (
                  <div className="space-y-4">
                    {data.projectProgress.map((p) => {
                      const pct =
                        p.totalTasks > 0 ? Math.round((p.completedTasks / p.totalTasks) * 100) : 0;
                      return (
                        <Link
                          key={p.id}
                          href={`/projects/${p.id}`}
                          className="group block space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-sm">
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 font-mono text-[11px]">
                                {p.code}
                              </span>
                              <span className="group-hover:text-brand truncate font-medium transition-colors">
                                {p.name}
                              </span>
                              <ProjectStatusBadge status={p.status} />
                            </div>
                            <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                              {p.completedTasks}/{p.totalTasks} · {pct}%
                            </span>
                          </div>
                          <div className="bg-muted h-1.5 overflow-hidden rounded-full">
                            <div
                              className="bg-genz-cta h-full rounded-full transition-[width] duration-300 ease-out"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Recent team activity</CardTitle>
                  <CardDescription>
                    Meaningful accomplishments and updates across projects.
                  </CardDescription>
                </div>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/activity">
                    Full feed
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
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

          {/* Right: Needs Attention + Deadlines + Team Workload */}
          <div className="space-y-5">
            <Card>
              <CardHeader>
                <CardTitle>Needs attention</CardTitle>
                <CardDescription>
                  Blocked and overdue tasks requiring follow-through.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <h3 className="text-destructive text-xs font-semibold tracking-wider uppercase">
                    Blocked ({data.blockedTasks})
                  </h3>
                  <TaskCompactList
                    tasks={data.blockedList}
                    todayIso={data.todayIso}
                    emptyText="No blocked tasks right now."
                  />
                </div>
                <div className="space-y-2 border-t pt-4">
                  <h3 className="text-amber-700 dark:text-amber-400 text-xs font-semibold tracking-wider uppercase">
                    Overdue ({data.overdueTasks})
                  </h3>
                  <TaskCompactList
                    tasks={data.overdueList}
                    todayIso={data.todayIso}
                    emptyText="Nothing overdue."
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Daily work journals</CardTitle>
                  <CardDescription>Today&apos;s submitted team updates.</CardDescription>
                </div>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/journal?scope=team">Open</Link>
                </Button>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-3 text-center">
                <div className="rounded-lg border p-3">
                  <div className="text-xl font-semibold tabular-nums">
                    {journalStats.teamTodaySubmitted}
                  </div>
                  <div className="text-muted-foreground text-[11px]">Submitted today</div>
                </div>
                <div className="rounded-lg border p-3">
                  <div
                    className={
                      journalStats.teamTodayBlockers > 0
                        ? 'text-destructive text-xl font-semibold tabular-nums'
                        : 'text-xl font-semibold tabular-nums'
                    }
                  >
                    {journalStats.teamTodayBlockers}
                  </div>
                  <div className="text-muted-foreground text-[11px]">With blockers</div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Reviews &amp; 4-week team pulse</CardTitle>
                  <CardDescription>
                    Private review coverage and org-level output (no individual rankings).
                  </CardDescription>
                </div>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/performance">Performance</Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg border p-2.5">
                    <div className="text-lg font-semibold tabular-nums">
                      {perf.coveredMembers30d}/{perf.totalActiveMembers}
                    </div>
                    <div className="text-muted-foreground text-[10px]">Reviewed (30d)</div>
                  </div>
                  <div className="rounded-lg border p-2.5">
                    <div className="text-lg font-semibold tabular-nums">
                      {perf.draftReviewsCount}
                    </div>
                    <div className="text-muted-foreground text-[10px]">Draft reviews</div>
                  </div>
                  <div className="rounded-lg border p-2.5">
                    <div className="text-lg font-semibold tabular-nums">
                      {perf.inReviewTasksCount}
                    </div>
                    <div className="text-muted-foreground text-[10px]">Tasks in review</div>
                  </div>
                </div>

                <div className="space-y-2 border-t pt-3">
                  <div className="text-muted-foreground flex items-center justify-between text-[11px]">
                    <span className="font-medium">Completed tasks vs submitted journals</span>
                    <span className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1">
                        <span className="bg-genz-cta inline-block size-2 rounded-sm" />
                        Tasks
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="bg-genz-accent inline-block size-2 rounded-sm" />
                        Journals
                      </span>
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-2 pt-1">
                    {perf.weeklyTrend.map((w) => {
                      const taskPct = Math.round((w.completedTasks / trendMax) * 100);
                      const journalPct = Math.round((w.submittedJournals / trendMax) * 100);
                      return (
                        <div key={w.weekLabel} className="space-y-1 text-center">
                          <div className="flex h-16 items-end justify-center gap-1">
                            <div
                              title={`${w.completedTasks} completed tasks`}
                              className="bg-genz-cta w-3 rounded-t-sm transition-[height] duration-300 ease-out"
                              style={{ height: `${Math.max(4, taskPct)}%` }}
                            />
                            <div
                              title={`${w.submittedJournals} submitted journals`}
                              className="bg-genz-accent w-3 rounded-t-sm transition-[height] duration-300 ease-out"
                              style={{ height: `${Math.max(4, journalPct)}%` }}
                            />
                          </div>
                          <div className="text-muted-foreground text-[10px] tabular-nums">
                            {w.weekLabel}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Weekly rhythm &amp; learning</CardTitle>
                  <CardDescription>Meetings, Friday sharing, and team learning.</CardDescription>
                </div>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/sessions">Sessions</Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <span className="text-muted-foreground text-xs">Meetings this week</span>
                  <span className="text-sm font-semibold tabular-nums">
                    {rhythm.weeklyMeetingsCount} / {rhythm.weeklyMeetingTarget}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="text-muted-foreground flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase">
                    <Sparkles className="size-3" />
                    Next Friday session
                  </div>
                  {rhythm.nextFridaySession ? (
                    <Link
                      href={`/sessions/${rhythm.nextFridaySession.id}`}
                      className="hover:bg-muted/40 block rounded-lg border p-2.5 transition-colors"
                    >
                      <div className="truncate text-xs font-medium">
                        {rhythm.nextFridaySession.title}
                      </div>
                      <div className="text-muted-foreground mt-0.5 text-[11px] tabular-nums">
                        {formatDateTimeInOrgZone(
                          rhythm.nextFridaySession.scheduledAt,
                          ctx.organization.timezone,
                        )}
                        {rhythm.nextFridaySession.presenterName
                          ? ` · ${rhythm.nextFridaySession.presenterName}`
                          : ''}
                      </div>
                    </Link>
                  ) : (
                    <p className="text-muted-foreground text-xs">
                      No Friday sharing session scheduled yet.
                    </p>
                  )}
                </div>

                <div className="space-y-2 border-t pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase">
                      <GraduationCap className="size-3" />
                      Recent learning
                    </span>
                    <Link href="/learning" className="text-brand text-[11px] hover:underline">
                      View all
                    </Link>
                  </div>
                  {rhythm.recentSharedLearning.length === 0 ? (
                    <p className="text-muted-foreground text-xs">No shared learning records yet.</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {rhythm.recentSharedLearning.map((l) => (
                        <li key={l.id} className="text-xs">
                          <Link
                            href="/learning"
                            className="hover:text-brand font-medium transition-colors"
                          >
                            {l.title}
                          </Link>
                          <div className="text-muted-foreground text-[11px]">
                            {l.authorName} · {LEARNING_RECORD_TYPE_LABELS[l.recordType]} ·{' '}
                            {formatDateOnly(l.learnedOn, 'MMM d')}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Upcoming deadlines</CardTitle>
                <CalendarClock className="text-muted-foreground size-4" />
              </CardHeader>
              <CardContent>
                <TaskCompactList
                  tasks={data.upcomingDeadlines}
                  todayIso={data.todayIso}
                  emptyText="No deadlines in the next 14 days."
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Team workload</CardTitle>
                <CardDescription>Active ownership across members (no rankings).</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.teamWorkload.map((member) => (
                  <Link
                    key={member.userId}
                    href={`/team/${member.userId}`}
                    className="hover:bg-muted/40 flex items-center justify-between gap-2 rounded-md p-1.5 transition-colors"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <UserAvatar name={member.fullName} src={member.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium">{member.fullName}</div>
                        <div className="text-muted-foreground truncate text-[11px]">
                          {member.jobTitle || 'Team Member'}
                        </div>
                      </div>
                    </div>
                    <div className="text-muted-foreground shrink-0 text-right text-[11px] tabular-nums">
                      <div className="text-foreground font-medium">{member.activeTasks} active</div>
                      <div>
                        {member.inReviewTasks} review · {member.blockedTasks} blocked
                      </div>
                    </div>
                  </Link>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  // Team Member Dashboard
  const [data, journalStats, rhythm] = await Promise.all([
    getMemberDashboardData(ctx.organization.id, ctx.userId, ctx.organization.timezone),
    getJournalOverviewStats(ctx.organization.id, ctx.userId, todayIso, false),
    getOverviewLearningAndCadence(
      ctx.organization.id,
      ctx.userId,
      ctx.organization.timezone,
      ctx.organization.weekly_meeting_target,
    ),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="01 · Personal Workspace"
        title="Welcome back,"
        accentWord={firstName}
        description="Your active projects, priorities, upcoming deadlines, goals, and recent team updates."
        badge={<RoleBadge role={ctx.membership.role} />}
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <Link href="/projects">Projects</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/my-tasks">
                My Tasks
                <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </>
        }
      />

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <Card className="gap-1 p-4">
          <span className="text-muted-foreground text-xs font-medium">My active projects</span>
          <div className="text-2xl font-semibold tabular-nums">{data.myActiveProjects.length}</div>
        </Card>
        <Card className="gap-1 p-4">
          <span className="text-muted-foreground text-xs font-medium">My assigned tasks</span>
          <div className="text-2xl font-semibold tabular-nums">{data.myAssignedTasks.length}</div>
        </Card>
        <Card className="gap-1 p-4">
          <span className="text-muted-foreground text-xs font-medium">Awaiting action</span>
          <div className="text-2xl font-semibold tabular-nums">{data.awaitingMyAction.length}</div>
        </Card>
        <Link
          href="/journal"
          className="bg-card hover:border-foreground/25 flex flex-col gap-1 rounded-xl border p-4 transition-colors"
        >
          <span className="text-muted-foreground text-xs font-medium">Journal entries today</span>
          <div className="text-2xl font-semibold tabular-nums">{journalStats.myTodayCount}</div>
          <span className="text-muted-foreground text-[11px]">
            {journalStats.myDraftCount > 0
              ? `${journalStats.myDraftCount} draft saved`
              : 'Press ⌘J to log work'}
          </span>
        </Link>
        <Card className="gap-1 p-4">
          <span className="text-muted-foreground text-xs font-medium">Recently completed</span>
          <div className="text-2xl font-semibold tabular-nums">{data.recentlyCompleted.length}</div>
        </Card>
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Today&apos;s priorities</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/my-tasks">All my tasks</Link>
              </Button>
            </CardHeader>
            <CardContent>
              <TaskCompactList
                tasks={data.todaysPriorities}
                todayIso={data.todayIso}
                emptyText="No urgent or in-progress tasks flagged right now."
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Recent activity</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/activity">Full feed</Link>
              </Button>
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

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>My active projects</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.myActiveProjects.length === 0 ? (
                <p className="text-muted-foreground text-xs">
                  You are not assigned to any active projects yet.
                </p>
              ) : (
                data.myActiveProjects.map((p) => {
                  const pct =
                    p.totalTasks > 0 ? Math.round((p.completedTasks / p.totalTasks) * 100) : 0;
                  return (
                    <Link key={p.id} href={`/projects/${p.id}`} className="group block space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="group-hover:text-brand font-medium transition-colors">
                          {p.name}
                        </span>
                        <span className="text-muted-foreground tabular-nums">{pct}%</span>
                      </div>
                      <div className="bg-muted h-1.5 overflow-hidden rounded-full">
                        <div
                          className="bg-primary h-full rounded-full"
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
              <CardTitle>Goals &amp; Friday session</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/my/goals">Goals</Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <div className="text-muted-foreground flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase">
                  <Sparkles className="size-3" />
                  Next Friday session
                </div>
                {rhythm.nextFridaySession ? (
                  <Link
                    href={`/sessions/${rhythm.nextFridaySession.id}`}
                    className="hover:bg-muted/40 block rounded-lg border p-2.5 transition-colors"
                  >
                    <div className="truncate text-xs font-medium">
                      {rhythm.nextFridaySession.title}
                    </div>
                    <div className="text-muted-foreground mt-0.5 text-[11px] tabular-nums">
                      {formatDateTimeInOrgZone(
                        rhythm.nextFridaySession.scheduledAt,
                        ctx.organization.timezone,
                      )}
                    </div>
                  </Link>
                ) : (
                  <Link
                    href="/sessions?tab=suggestions"
                    className="text-brand inline-block text-xs hover:underline"
                  >
                    Suggest a topic or guest speaker →
                  </Link>
                )}
              </div>

              <div className="space-y-2 border-t pt-3">
                <div className="text-muted-foreground flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase">
                  <Target className="size-3" />
                  My active goals ({rhythm.myActiveGoals.length})
                </div>
                {rhythm.myActiveGoals.length === 0 ? (
                  <p className="text-muted-foreground text-xs">
                    Set a learning, growth, or delivery goal to track progress.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {rhythm.myActiveGoals.map((g) => (
                      <li key={g.id} className="flex items-center justify-between gap-2 text-xs">
                        <Link
                          href="/my/goals"
                          className="hover:text-brand truncate font-medium transition-colors"
                        >
                          {g.title}
                        </Link>
                        <span className="text-muted-foreground shrink-0 text-[10px]">
                          {GOAL_TYPE_LABELS[g.goalType]}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="space-y-2 border-t pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase">
                    <GraduationCap className="size-3" />
                    Shared learning
                  </span>
                  <Link href="/learning" className="text-brand text-[11px] hover:underline">
                    Open
                  </Link>
                </div>
                {rhythm.recentSharedLearning.length === 0 ? (
                  <p className="text-muted-foreground text-xs">No shared learning records yet.</p>
                ) : (
                  <ul className="space-y-1">
                    {rhythm.recentSharedLearning.slice(0, 3).map((l) => (
                      <li key={l.id} className="truncate text-xs">
                        <Link
                          href="/learning"
                          className="hover:text-brand font-medium transition-colors"
                        >
                          {l.title}
                        </Link>{' '}
                        <span className="text-muted-foreground text-[11px]">· {l.authorName}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Tasks awaiting my action</CardTitle>
            </CardHeader>
            <CardContent>
              <TaskCompactList
                tasks={data.awaitingMyAction}
                todayIso={data.todayIso}
                emptyText="Nothing blocked or awaiting review."
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Upcoming deadlines</CardTitle>
            </CardHeader>
            <CardContent>
              <TaskCompactList
                tasks={data.upcomingDeadlines}
                todayIso={data.todayIso}
                emptyText="No deadlines in the next 14 days."
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recently completed</CardTitle>
            </CardHeader>
            <CardContent>
              <TaskCompactList
                tasks={data.recentlyCompleted}
                todayIso={data.todayIso}
                emptyText="Completed tasks will appear here."
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
