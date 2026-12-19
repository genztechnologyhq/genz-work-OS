import { listActivityFeed, type ActivityFeedItem } from '@/features/activity/queries';
import { createAvatarUrlMap } from '@/lib/auth/avatars';
import type { ProjectStatus, TaskStatus, WorkPriority } from '@/lib/auth/permissions';
import { getFutureIsoDateInOrgZone, getTodayIsoDateInOrgZone, isOverdueDate } from '@/lib/dates';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export type DashboardTaskSnapshot = {
  id: string;
  projectId: string;
  projectName: string;
  projectCode: string;
  taskKey: string;
  title: string;
  status: TaskStatus;
  priority: WorkPriority;
  ownerName: string | null;
  dueDate: string | null;
  blockedReason: string | null;
  position: number;
  version: number;
};

export type DashboardProjectProgress = {
  id: string;
  name: string;
  code: string;
  status: ProjectStatus;
  totalTasks: number;
  completedTasks: number;
  blockedTasks: number;
};

export type TeamWorkloadRow = {
  userId: string;
  fullName: string;
  jobTitle: string | null;
  avatarUrl: string | null;
  activeTasks: number;
  inReviewTasks: number;
  blockedTasks: number;
  completedTasks: number;
};

export type ManagementDashboardData = {
  todayIso: string;
  totalTeamMembers: number;
  activeProjects: number;
  activeTasks: number;
  completedTasks: number;
  overdueTasks: number;
  blockedTasks: number;
  overdueList: DashboardTaskSnapshot[];
  blockedList: DashboardTaskSnapshot[];
  upcomingDeadlines: DashboardTaskSnapshot[];
  projectProgress: DashboardProjectProgress[];
  teamWorkload: TeamWorkloadRow[];
  myActiveTasks: DashboardTaskSnapshot[];
  recentActivities: ActivityFeedItem[];
};

export type MemberDashboardData = {
  todayIso: string;
  myActiveProjects: DashboardProjectProgress[];
  myAssignedTasks: DashboardTaskSnapshot[];
  todaysPriorities: DashboardTaskSnapshot[];
  upcomingDeadlines: DashboardTaskSnapshot[];
  recentlyCompleted: DashboardTaskSnapshot[];
  awaitingMyAction: DashboardTaskSnapshot[];
  recentActivities: ActivityFeedItem[];
};

async function fetchDashboardBase(orgId: string) {
  const supabase = await createServerSupabaseClient();
  const [
    { data: members },
    { data: profiles },
    { data: projects },
    { data: projectMembers },
    { data: tasks },
    { data: collabRows },
  ] = await Promise.all([
    supabase
      .from('organization_members')
      .select('user_id, role, job_title')
      .eq('org_id', orgId)
      .eq('status', 'active'),
    supabase.from('profiles').select('id, full_name, avatar_path'),
    supabase
      .from('projects')
      .select('id, name, code, status')
      .eq('org_id', orgId)
      .neq('status', 'archived'),
    supabase.from('project_members').select('project_id, user_id').eq('org_id', orgId),
    supabase.from('tasks').select('*').eq('org_id', orgId).is('parent_task_id', null),
    supabase.from('task_collaborators').select('task_id, user_id').eq('org_id', orgId),
  ]);

  const avatarMap = await createAvatarUrlMap(
    supabase,
    (profiles ?? []).map((p) => p.avatar_path),
  );
  const profileMap = new Map(
    (profiles ?? []).map((p) => [
      p.id,
      {
        fullName: p.full_name,
        avatarUrl: p.avatar_path ? (avatarMap.get(p.avatar_path) ?? null) : null,
      },
    ]),
  );
  const projectMap = new Map((projects ?? []).map((p) => [p.id, p]));

  return {
    members: members ?? [],
    profileMap,
    projects: projects ?? [],
    projectMap,
    projectMembers: projectMembers ?? [],
    tasks: tasks ?? [],
    collabRows: collabRows ?? [],
  };
}

export async function getManagementDashboardData(
  orgId: string,
  callerUserId: string,
  timezone: string,
): Promise<ManagementDashboardData> {
  const todayIso = getTodayIsoDateInOrgZone(timezone);
  const soonIso = getFutureIsoDateInOrgZone(14, timezone);

  const [base, feed] = await Promise.all([
    fetchDashboardBase(orgId),
    listActivityFeed(orgId, callerUserId, { limit: 10 }),
  ]);

  const toSnapshot = (t: (typeof base.tasks)[number]): DashboardTaskSnapshot => {
    const proj = base.projectMap.get(t.project_id);
    const code = proj?.code ?? 'TSK';
    return {
      id: t.id,
      projectId: t.project_id,
      projectName: proj?.name ?? 'Project',
      projectCode: code,
      taskKey: `${code}-${t.task_number}`,
      title: t.title,
      status: t.status,
      priority: t.priority,
      ownerName: t.owner_id ? (base.profileMap.get(t.owner_id)?.fullName ?? null) : null,
      dueDate: t.due_date,
      blockedReason: t.blocked_reason,
      position: t.position,
      version: t.version,
    };
  };

  const activeProjectsList = base.projects.filter((p) => p.status === 'active');
  const myCollabIds = new Set(
    base.collabRows.filter((c) => c.user_id === callerUserId).map((c) => c.task_id),
  );
  const myActiveTasks = base.tasks
    .filter(
      (t) => t.status !== 'completed' && (t.owner_id === callerUserId || myCollabIds.has(t.id)),
    )
    .slice(0, 6)
    .map(toSnapshot);
  const activeTasksList = base.tasks.filter((t) => t.status !== 'completed');
  const completedTasksList = base.tasks.filter((t) => t.status === 'completed');
  const overdueList = activeTasksList
    .filter((t) => isOverdueDate(t.due_date, t.status, todayIso))
    .sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? ''))
    .map(toSnapshot);
  const blockedList = activeTasksList.filter((t) => t.status === 'blocked').map(toSnapshot);
  const upcomingDeadlines = activeTasksList
    .filter((t) => t.due_date && t.due_date >= todayIso && t.due_date <= soonIso)
    .sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? ''))
    .slice(0, 8)
    .map(toSnapshot);

  const projectProgress: DashboardProjectProgress[] = base.projects.map((p) => {
    const pTasks = base.tasks.filter((t) => t.project_id === p.id);
    return {
      id: p.id,
      name: p.name,
      code: p.code,
      status: p.status,
      totalTasks: pTasks.length,
      completedTasks: pTasks.filter((t) => t.status === 'completed').length,
      blockedTasks: pTasks.filter((t) => t.status === 'blocked').length,
    };
  });

  const teamWorkload: TeamWorkloadRow[] = base.members
    .map((m) => {
      const owned = base.tasks.filter((t) => t.owner_id === m.user_id);
      const profile = base.profileMap.get(m.user_id);
      return {
        userId: m.user_id,
        fullName: profile?.fullName ?? 'Team Member',
        jobTitle: m.job_title,
        avatarUrl: profile?.avatarUrl ?? null,
        activeTasks: owned.filter((t) => t.status !== 'completed').length,
        inReviewTasks: owned.filter((t) => t.status === 'in_review').length,
        blockedTasks: owned.filter((t) => t.status === 'blocked').length,
        completedTasks: owned.filter((t) => t.status === 'completed').length,
      };
    })
    .sort((a, b) => a.fullName.localeCompare(b.fullName));

  return {
    todayIso,
    totalTeamMembers: base.members.length,
    activeProjects: activeProjectsList.length,
    activeTasks: activeTasksList.length,
    completedTasks: completedTasksList.length,
    overdueTasks: overdueList.length,
    blockedTasks: blockedList.length,
    overdueList: overdueList.slice(0, 6),
    blockedList: blockedList.slice(0, 6),
    upcomingDeadlines,
    projectProgress: projectProgress.slice(0, 6),
    teamWorkload,
    myActiveTasks,
    recentActivities: feed.items,
  };
}

export async function getMemberDashboardData(
  orgId: string,
  userId: string,
  timezone: string,
): Promise<MemberDashboardData> {
  const todayIso = getTodayIsoDateInOrgZone(timezone);
  const soonIso = getFutureIsoDateInOrgZone(14, timezone);

  const [base, feed] = await Promise.all([
    fetchDashboardBase(orgId),
    listActivityFeed(orgId, userId, { limit: 10 }),
  ]);

  const myProjectIds = new Set(
    base.projectMembers.filter((pm) => pm.user_id === userId).map((pm) => pm.project_id),
  );
  const myCollabIds = new Set(
    base.collabRows.filter((c) => c.user_id === userId).map((c) => c.task_id),
  );

  const toSnapshot = (t: (typeof base.tasks)[number]): DashboardTaskSnapshot => {
    const proj = base.projectMap.get(t.project_id);
    const code = proj?.code ?? 'TSK';
    return {
      id: t.id,
      projectId: t.project_id,
      projectName: proj?.name ?? 'Project',
      projectCode: code,
      taskKey: `${code}-${t.task_number}`,
      title: t.title,
      status: t.status,
      priority: t.priority,
      ownerName: t.owner_id ? (base.profileMap.get(t.owner_id)?.fullName ?? null) : null,
      dueDate: t.due_date,
      blockedReason: t.blocked_reason,
      position: t.position,
      version: t.version,
    };
  };

  const myActiveProjects: DashboardProjectProgress[] = base.projects
    .filter((p) => myProjectIds.has(p.id) && p.status !== 'completed')
    .map((p) => {
      const pTasks = base.tasks.filter((t) => t.project_id === p.id);
      return {
        id: p.id,
        name: p.name,
        code: p.code,
        status: p.status,
        totalTasks: pTasks.length,
        completedTasks: pTasks.filter((t) => t.status === 'completed').length,
        blockedTasks: pTasks.filter((t) => t.status === 'blocked').length,
      };
    });

  const myTasks = base.tasks.filter((t) => t.owner_id === userId || myCollabIds.has(t.id));
  const myActive = myTasks.filter((t) => t.status !== 'completed');

  const priorityRank: Record<WorkPriority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };
  const todaysPriorities = myActive
    .filter(
      (t) =>
        isOverdueDate(t.due_date, t.status, todayIso) ||
        t.due_date === todayIso ||
        t.status === 'in_progress' ||
        t.priority === 'urgent',
    )
    .sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority])
    .slice(0, 6)
    .map(toSnapshot);

  const upcomingDeadlines = myActive
    .filter((t) => t.due_date && t.due_date >= todayIso && t.due_date <= soonIso)
    .sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? ''))
    .slice(0, 6)
    .map(toSnapshot);

  const recentlyCompleted = myTasks
    .filter((t) => t.status === 'completed')
    .sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? ''))
    .slice(0, 5)
    .map(toSnapshot);

  const awaitingMyAction = myActive
    .filter((t) => t.status === 'blocked' || t.status === 'in_review')
    .slice(0, 6)
    .map(toSnapshot);

  return {
    todayIso,
    myActiveProjects,
    myAssignedTasks: myActive.map(toSnapshot),
    todaysPriorities,
    upcomingDeadlines,
    recentlyCompleted,
    awaitingMyAction,
    recentActivities: feed.items,
  };
}
