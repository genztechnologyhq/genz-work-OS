'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, Calendar, Flag, Lock } from 'lucide-react';

import { RichTextViewer } from '@/components/editor/rich-text-viewer';
import { PageHeader } from '@/components/shared/page-header';
import { UserAvatar } from '@/components/shared/user-avatar';
import {
  MilestoneStatusBadge,
  PriorityBadge,
  ProjectStatusBadge,
  ProjectTypeBadge,
  TaskStatusBadge,
} from '@/components/shared/work-badges';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ActivityFeedClient } from '@/features/activity/components/activity-feed-client';
import type { ActivityFeedPage } from '@/features/activity/queries';
import { AttachmentsPanel } from '@/features/projects/components/attachments-panel';
import { ProjectMembersPanel } from '@/features/projects/components/project-members-panel';
import { ProjectMilestones } from '@/features/projects/components/project-milestones';
import { ProjectSettingsPanel } from '@/features/projects/components/project-settings-panel';
import type { PersonSummary, ProjectDetail } from '@/features/projects/queries';
import { TasksWorkspaceClient } from '@/features/tasks/components/tasks-workspace-client';
import type { TaskListItem } from '@/features/tasks/queries';
import { TASK_STATUS_LABELS, TASK_STATUSES } from '@/lib/auth/permissions';
import { formatDateOnly, isOverdueDate } from '@/lib/dates';

interface ProjectDetailClientProps {
  project: ProjectDetail;
  tasks: TaskListItem[];
  activityPage: ActivityFeedPage;
  allTeamMembers: PersonSummary[];
  currentUserId: string;
  canManage: boolean;
  canChangeGovernance: boolean;
  canDelete: boolean;
  canContribute: boolean;
  todayIso: string;
  orgTimezone: string;
  initialTab?: string;
  initialTaskId?: string | null;
}

const VALID_TABS = new Set(['overview', 'tasks', 'milestones', 'files', 'activity', 'settings']);

export function ProjectDetailClient({
  project,
  tasks,
  activityPage,
  allTeamMembers,
  currentUserId,
  canManage,
  canChangeGovernance,
  canDelete,
  canContribute,
  todayIso,
  orgTimezone,
  initialTab,
  initialTaskId,
}: ProjectDetailClientProps) {
  const [tab, setTab] = useState(
    initialTab && VALID_TABS.has(initialTab) ? initialTab : initialTaskId ? 'tasks' : 'overview',
  );

  const pct =
    project.taskStats.total > 0
      ? Math.round((project.taskStats.completed / project.taskStats.total) * 100)
      : 0;

  const upcomingTasks = tasks
    .filter((t) => t.status !== 'completed' && t.dueDate)
    .sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''))
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <PageHeader
        title={project.name}
        description={
          project.projectManager ? `Managed by ${project.projectManager.fullName}` : undefined
        }
        badge={
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 font-mono text-xs font-medium">
              {project.code}
            </span>
            <ProjectStatusBadge status={project.status} />
            <ProjectTypeBadge type={project.projectType} />
            <PriorityBadge priority={project.priority} />
            {project.visibility === 'restricted' ? (
              <Badge variant="outline" className="gap-1">
                <Lock className="size-3" />
                Members only
              </Badge>
            ) : null}
          </div>
        }
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link href="/projects">
              <ArrowLeft className="size-3.5" />
              All projects
            </Link>
          </Button>
        }
      />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="tasks">Tasks ({project.taskStats.total})</TabsTrigger>
          <TabsTrigger value="milestones">Milestones ({project.milestones.length})</TabsTrigger>
          <TabsTrigger value="files">Files ({project.attachments.length})</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
          <TabsTrigger value="settings">Team &amp; Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="gap-1 p-5">
              <span className="text-muted-foreground text-xs font-medium">Completion</span>
              <div className="text-2xl font-semibold tabular-nums">{pct}%</div>
              <div className="bg-muted mt-1 h-1.5 overflow-hidden rounded-full">
                <div className="bg-primary h-full rounded-full" style={{ width: `${pct}%` }} />
              </div>
            </Card>
            <Card className="gap-1 p-5">
              <span className="text-muted-foreground text-xs font-medium">In progress</span>
              <div className="text-2xl font-semibold tabular-nums">
                {project.taskStats.inProgress}
              </div>
              <span className="text-muted-foreground text-xs">
                {project.taskStats.inReview} in review
              </span>
            </Card>
            <Card className="gap-1 p-5">
              <span className="text-muted-foreground text-xs font-medium">Blocked</span>
              <div className="text-2xl font-semibold tabular-nums">{project.taskStats.blocked}</div>
              <span className="text-muted-foreground text-xs">Needs attention</span>
            </Card>
            <Card className="gap-1 p-5">
              <span className="text-muted-foreground text-xs font-medium">Target date</span>
              <div className="text-lg font-semibold tabular-nums">
                {formatDateOnly(project.targetCompletionDate)}
              </div>
              <span className="text-muted-foreground text-xs">
                Started {formatDateOnly(project.startDate)}
              </span>
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <div className="space-y-5 lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle>About this project</CardTitle>
                </CardHeader>
                <CardContent>
                  <RichTextViewer content={project.description} />
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Task breakdown</CardTitle>
                  <Button variant="ghost" size="sm" onClick={() => setTab('tasks')}>
                    Open board
                  </Button>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {TASK_STATUSES.map((s) => (
                    <div key={s} className="rounded-lg border p-3">
                      <div className="text-muted-foreground text-xs">{TASK_STATUS_LABELS[s]}</div>
                      <div className="mt-1 text-xl font-semibold tabular-nums">
                        {project.taskStats.byStatus[s]}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Recent activity</CardTitle>
                  <Button variant="ghost" size="sm" onClick={() => setTab('activity')}>
                    View all
                  </Button>
                </CardHeader>
                <CardContent>
                  <ActivityFeedClient
                    initialPage={{ items: activityPage.items.slice(0, 6), nextCursor: null }}
                    projects={[{ id: project.id, name: project.name, code: project.code }]}
                    teamMembers={allTeamMembers}
                    orgId={project.orgId}
                    orgTimezone={orgTimezone}
                    lockedProjectId={project.id}
                    compact
                    showFilters={false}
                  />
                </CardContent>
              </Card>
            </div>

            <div className="space-y-5">
              <Card>
                <CardHeader>
                  <CardTitle>Team ({project.members.length})</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {project.members.map((m) => (
                    <Link
                      key={m.userId}
                      href={`/team/${m.userId}`}
                      className="hover:bg-muted/50 flex items-center gap-2.5 rounded-md p-1.5 transition-colors"
                    >
                      <UserAvatar name={m.fullName} src={m.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium">{m.fullName}</div>
                        <div className="text-muted-foreground truncate text-[11px]">
                          {m.jobTitle || m.projectRole}
                        </div>
                      </div>
                    </Link>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Upcoming deadlines</CardTitle>
                  <Calendar className="text-muted-foreground size-4" />
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {upcomingTasks.length === 0 ? (
                    <p className="text-muted-foreground text-xs">No scheduled task deadlines.</p>
                  ) : (
                    upcomingTasks.map((t) => {
                      const overdue = isOverdueDate(t.dueDate, t.status, todayIso);
                      return (
                        <div key={t.id} className="flex items-start justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="truncate font-medium">{t.title}</div>
                            <div className="mt-0.5 flex items-center gap-1.5">
                              <TaskStatusBadge status={t.status} />
                            </div>
                          </div>
                          <span
                            className={
                              overdue
                                ? 'text-destructive inline-flex shrink-0 items-center gap-1 font-medium tabular-nums'
                                : 'text-muted-foreground shrink-0 tabular-nums'
                            }
                          >
                            {overdue ? <AlertCircle className="size-3" /> : null}
                            {formatDateOnly(t.dueDate, 'MMM d')}
                          </span>
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Milestones</CardTitle>
                  <Flag className="text-muted-foreground size-4" />
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {project.milestones.length === 0 ? (
                    <p className="text-muted-foreground text-xs">No milestones added yet.</p>
                  ) : (
                    project.milestones.slice(0, 4).map((m) => (
                      <div key={m.id} className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-medium">{m.title}</span>
                        <MilestoneStatusBadge status={m.status} />
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="tasks">
          <TasksWorkspaceClient
            projectId={project.id}
            initialTasks={tasks}
            milestones={project.milestones}
            teamMembers={allTeamMembers}
            currentUserId={currentUserId}
            canEdit={canContribute}
            canDelete={canManage}
            todayIso={todayIso}
            orgTimezone={orgTimezone}
            initialSelectedTaskId={initialTaskId}
          />
        </TabsContent>

        <TabsContent value="milestones">
          <ProjectMilestones
            projectId={project.id}
            milestones={project.milestones}
            teamMembers={allTeamMembers}
            defaultOwnerId={project.projectManagerId}
            canManage={canManage}
          />
        </TabsContent>

        <TabsContent value="files">
          <div className="bg-card rounded-xl border p-6">
            <AttachmentsPanel
              entityType="project"
              entityId={project.id}
              attachments={project.attachments}
              canEdit={canContribute}
            />
          </div>
        </TabsContent>

        <TabsContent value="activity">
          <ActivityFeedClient
            initialPage={activityPage}
            projects={[{ id: project.id, name: project.name, code: project.code }]}
            teamMembers={allTeamMembers}
            orgId={project.orgId}
            orgTimezone={orgTimezone}
            lockedProjectId={project.id}
          />
        </TabsContent>

        <TabsContent value="settings" className="space-y-6">
          <ProjectMembersPanel
            projectId={project.id}
            projectManagerId={project.projectManagerId}
            members={project.members}
            allTeamMembers={allTeamMembers}
            canManage={canManage}
          />
          {canManage ? (
            <ProjectSettingsPanel
              project={project}
              teamMembers={allTeamMembers}
              canChangeGovernance={canChangeGovernance}
              canDelete={canDelete}
            />
          ) : null}
        </TabsContent>
      </Tabs>
    </div>
  );
}
