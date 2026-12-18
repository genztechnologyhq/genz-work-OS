import { createAvatarUrlMap } from '@/lib/auth/avatars';
import type { ActivityEventType, TaskStatus, WorkPriority } from '@/lib/auth/permissions';
import type { Json } from '@/lib/supabase/database.types';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { AttachmentItem, PersonSummary } from '@/features/projects/queries';

export type TaskListItem = {
  id: string;
  projectId: string;
  projectName: string;
  projectCode: string;
  milestoneId: string | null;
  parentTaskId: string | null;
  taskNumber: number;
  taskKey: string;
  title: string;
  status: TaskStatus;
  priority: WorkPriority;
  ownerId: string | null;
  owner: PersonSummary | null;
  collaboratorIds: string[];
  labels: string[];
  blockedReason: string | null;
  startDate: string | null;
  dueDate: string | null;
  position: number;
  subtaskCount: number;
  completedSubtaskCount: number;
  unresolvedBlockerCount: number;
  version: number;
  createdAt: string;
  updatedAt: string;
};

export type CommentItem = {
  id: string;
  entityType:
    'task' | 'milestone' | 'activity_event' | 'knowledge_article' | 'work_journal' | 'team_session';
  entityId: string;
  parentCommentId: string | null;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  body: string;
  deletedAt: string | null;
  createdAt: string;
};

export type TaskEvidenceItem = {
  id: string;
  taskId: string;
  submittedBy: string;
  submittedByName: string;
  summary: string;
  evidenceUrl: string | null;
  createdAt: string;
};

export type TaskHistoryItem = {
  id: string;
  eventType: ActivityEventType;
  actorName: string;
  summary: string;
  createdAt: string;
};

export type TaskDetail = TaskListItem & {
  description: Json;
  completionSummary: string | null;
  createdBy: string;
  createdByName: string;
  collaborators: PersonSummary[];
  subtasks: TaskListItem[];
  blockers: Array<{
    id: string;
    taskKey: string;
    title: string;
    status: TaskStatus;
    dependencyId: string;
  }>;
  blocking: Array<{
    id: string;
    taskKey: string;
    title: string;
    status: TaskStatus;
    dependencyId: string;
  }>;
  evidence: TaskEvidenceItem[];
  attachments: AttachmentItem[];
  comments: CommentItem[];
  history: TaskHistoryItem[];
};

async function buildPersonMap(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  orgId: string,
) {
  const [{ data: profiles }, { data: orgMembers }] = await Promise.all([
    supabase.from('profiles').select('id, full_name, display_name, avatar_path'),
    supabase.from('organization_members').select('user_id, job_title').eq('org_id', orgId),
  ]);
  const avatarMap = await createAvatarUrlMap(
    supabase,
    (profiles ?? []).map((p) => p.avatar_path),
  );
  const jobMap = new Map((orgMembers ?? []).map((m) => [m.user_id, m.job_title]));
  const map = new Map<string, PersonSummary>();
  for (const p of profiles ?? []) {
    map.set(p.id, {
      userId: p.id,
      fullName: p.full_name,
      displayName: p.display_name,
      avatarUrl: p.avatar_path ? (avatarMap.get(p.avatar_path) ?? null) : null,
      jobTitle: jobMap.get(p.id) ?? null,
    });
  }
  return map;
}

export async function listProjectTasks(orgId: string, projectId: string): Promise<TaskListItem[]> {
  const supabase = await createServerSupabaseClient();
  const [{ data: project }, { data: rows }, { data: collabs }, { data: deps }, personMap] =
    await Promise.all([
      supabase.from('projects').select('id, name, code').eq('id', projectId).maybeSingle(),
      supabase
        .from('tasks')
        .select('*')
        .eq('project_id', projectId)
        .order('position', { ascending: true })
        .order('created_at', { ascending: true }),
      supabase.from('task_collaborators').select('task_id, user_id').eq('org_id', orgId),
      supabase
        .from('task_dependencies')
        .select('blocker_task_id, blocked_task_id')
        .eq('org_id', orgId),
      buildPersonMap(supabase, orgId),
    ]);

  if (!project || !rows) return [];

  const statusById = new Map(rows.map((r) => [r.id, r.status]));
  const collabByTask = new Map<string, string[]>();
  for (const c of collabs ?? []) {
    const list = collabByTask.get(c.task_id) ?? [];
    list.push(c.user_id);
    collabByTask.set(c.task_id, list);
  }

  const subtaskStats = new Map<string, { total: number; done: number }>();
  for (const r of rows) {
    if (!r.parent_task_id) continue;
    const current = subtaskStats.get(r.parent_task_id) ?? { total: 0, done: 0 };
    current.total += 1;
    if (r.status === 'completed') current.done += 1;
    subtaskStats.set(r.parent_task_id, current);
  }

  const unresolvedBlockers = new Map<string, number>();
  for (const d of deps ?? []) {
    if (!statusById.has(d.blocked_task_id)) continue;
    const blockerStatus = statusById.get(d.blocker_task_id);
    if (blockerStatus && blockerStatus !== 'completed') {
      unresolvedBlockers.set(
        d.blocked_task_id,
        (unresolvedBlockers.get(d.blocked_task_id) ?? 0) + 1,
      );
    }
  }

  return rows
    .filter((r) => !r.parent_task_id)
    .map((r) => {
      const sub = subtaskStats.get(r.id) ?? { total: 0, done: 0 };
      return {
        id: r.id,
        projectId: r.project_id,
        projectName: project.name,
        projectCode: project.code,
        milestoneId: r.milestone_id,
        parentTaskId: r.parent_task_id,
        taskNumber: r.task_number,
        taskKey: `${project.code}-${r.task_number}`,
        title: r.title,
        status: r.status,
        priority: r.priority,
        ownerId: r.owner_id,
        owner: r.owner_id ? (personMap.get(r.owner_id) ?? null) : null,
        collaboratorIds: collabByTask.get(r.id) ?? [],
        labels: r.labels,
        blockedReason: r.blocked_reason,
        startDate: r.start_date,
        dueDate: r.due_date,
        position: r.position,
        subtaskCount: sub.total,
        completedSubtaskCount: sub.done,
        unresolvedBlockerCount: unresolvedBlockers.get(r.id) ?? 0,
        version: r.version,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      };
    });
}

export async function listMyTasks(orgId: string, userId: string): Promise<TaskListItem[]> {
  const supabase = await createServerSupabaseClient();
  const [{ data: collabRows }, { data: projects }, { data: tasks }, personMap] = await Promise.all([
    supabase.from('task_collaborators').select('task_id').eq('org_id', orgId).eq('user_id', userId),
    supabase.from('projects').select('id, name, code').eq('org_id', orgId),
    supabase
      .from('tasks')
      .select('*')
      .eq('org_id', orgId)
      .order('due_date', { ascending: true, nullsFirst: false })
      .order('updated_at', { ascending: false }),
    buildPersonMap(supabase, orgId),
  ]);

  if (!tasks || !projects) return [];
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const collabTaskIds = new Set((collabRows ?? []).map((c) => c.task_id));

  return tasks
    .filter((t) => t.owner_id === userId || collabTaskIds.has(t.id))
    .map((t) => {
      const proj = projectMap.get(t.project_id);
      const code = proj?.code ?? 'TSK';
      return {
        id: t.id,
        projectId: t.project_id,
        projectName: proj?.name ?? 'Project',
        projectCode: code,
        milestoneId: t.milestone_id,
        parentTaskId: t.parent_task_id,
        taskNumber: t.task_number,
        taskKey: `${code}-${t.task_number}`,
        title: t.title,
        status: t.status,
        priority: t.priority,
        ownerId: t.owner_id,
        owner: t.owner_id ? (personMap.get(t.owner_id) ?? null) : null,
        collaboratorIds: [],
        labels: t.labels,
        blockedReason: t.blocked_reason,
        startDate: t.start_date,
        dueDate: t.due_date,
        position: t.position,
        subtaskCount: 0,
        completedSubtaskCount: 0,
        unresolvedBlockerCount: 0,
        version: t.version,
        createdAt: t.created_at,
        updatedAt: t.updated_at,
      };
    });
}

export async function getTaskDetail(orgId: string, taskId: string): Promise<TaskDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(taskId)) return null;
  const supabase = await createServerSupabaseClient();

  const { data: task } = await supabase.from('tasks').select('*').eq('id', taskId).maybeSingle();
  if (!task) return null;

  const [
    { data: project },
    { data: subtaskRows },
    { data: collabRows },
    { data: depBlockers },
    { data: depBlocking },
    { data: evidenceRows },
    { data: attachmentRows },
    { data: commentRows },
    { data: historyRows },
    personMap,
  ] = await Promise.all([
    supabase.from('projects').select('id, name, code').eq('id', task.project_id).maybeSingle(),
    supabase
      .from('tasks')
      .select('*')
      .eq('parent_task_id', taskId)
      .order('created_at', { ascending: true }),
    supabase.from('task_collaborators').select('user_id').eq('task_id', taskId),
    supabase.from('task_dependencies').select('id, blocker_task_id').eq('blocked_task_id', taskId),
    supabase.from('task_dependencies').select('id, blocked_task_id').eq('blocker_task_id', taskId),
    supabase
      .from('task_evidence')
      .select('*')
      .eq('task_id', taskId)
      .order('created_at', { ascending: false }),
    supabase
      .from('attachments')
      .select('*')
      .eq('entity_type', 'task')
      .eq('entity_id', taskId)
      .order('created_at', { ascending: false }),
    supabase
      .from('comments')
      .select('*')
      .eq('entity_type', 'task')
      .eq('entity_id', taskId)
      .order('created_at', { ascending: true }),
    supabase
      .from('activity_events')
      .select('id, event_type, actor_name_snapshot, summary, created_at')
      .eq('entity_type', 'task')
      .eq('entity_id', taskId)
      .order('created_at', { ascending: false })
      .limit(40),
    buildPersonMap(supabase, orgId),
  ]);

  if (!project) return null;

  const relatedDepIds = Array.from(
    new Set([
      ...(depBlockers ?? []).map((d) => d.blocker_task_id),
      ...(depBlocking ?? []).map((d) => d.blocked_task_id),
    ]),
  );

  let relatedTaskMap = new Map<string, { taskKey: string; title: string; status: TaskStatus }>();
  if (relatedDepIds.length > 0) {
    const [{ data: relTasks }, { data: relProjects }] = await Promise.all([
      supabase
        .from('tasks')
        .select('id, project_id, task_number, title, status')
        .in('id', relatedDepIds),
      supabase.from('projects').select('id, code').eq('org_id', orgId),
    ]);
    const codeMap = new Map((relProjects ?? []).map((p) => [p.id, p.code]));
    relatedTaskMap = new Map(
      (relTasks ?? []).map((rt) => [
        rt.id,
        {
          taskKey: `${codeMap.get(rt.project_id) ?? 'TSK'}-${rt.task_number}`,
          title: rt.title,
          status: rt.status,
        },
      ]),
    );
  }

  const blockers = (depBlockers ?? [])
    .map((d) => {
      const info = relatedTaskMap.get(d.blocker_task_id);
      if (!info) return null;
      return { id: d.blocker_task_id, dependencyId: d.id, ...info };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const blocking = (depBlocking ?? [])
    .map((d) => {
      const info = relatedTaskMap.get(d.blocked_task_id);
      if (!info) return null;
      return { id: d.blocked_task_id, dependencyId: d.id, ...info };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const collaborators = (collabRows ?? [])
    .map((c) => personMap.get(c.user_id))
    .filter((item): item is PersonSummary => Boolean(item));

  const subtasks: TaskListItem[] = (subtaskRows ?? []).map((s) => ({
    id: s.id,
    projectId: s.project_id,
    projectName: project.name,
    projectCode: project.code,
    milestoneId: s.milestone_id,
    parentTaskId: s.parent_task_id,
    taskNumber: s.task_number,
    taskKey: `${project.code}-${s.task_number}`,
    title: s.title,
    status: s.status,
    priority: s.priority,
    ownerId: s.owner_id,
    owner: s.owner_id ? (personMap.get(s.owner_id) ?? null) : null,
    collaboratorIds: [],
    labels: s.labels,
    blockedReason: s.blocked_reason,
    startDate: s.start_date,
    dueDate: s.due_date,
    position: s.position,
    subtaskCount: 0,
    completedSubtaskCount: 0,
    unresolvedBlockerCount: 0,
    version: s.version,
    createdAt: s.created_at,
    updatedAt: s.updated_at,
  }));

  return {
    id: task.id,
    projectId: task.project_id,
    projectName: project.name,
    projectCode: project.code,
    milestoneId: task.milestone_id,
    parentTaskId: task.parent_task_id,
    taskNumber: task.task_number,
    taskKey: `${project.code}-${task.task_number}`,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    ownerId: task.owner_id,
    owner: task.owner_id ? (personMap.get(task.owner_id) ?? null) : null,
    collaboratorIds: collaborators.map((c) => c.userId),
    collaborators,
    labels: task.labels,
    blockedReason: task.blocked_reason,
    completionSummary: task.completion_summary,
    startDate: task.start_date,
    dueDate: task.due_date,
    position: task.position,
    subtaskCount: subtasks.length,
    completedSubtaskCount: subtasks.filter((s) => s.status === 'completed').length,
    unresolvedBlockerCount: blockers.filter((b) => b.status !== 'completed').length,
    version: task.version,
    createdBy: task.created_by,
    createdByName: personMap.get(task.created_by)?.fullName ?? 'Team Member',
    createdAt: task.created_at,
    updatedAt: task.updated_at,
    subtasks,
    blockers,
    blocking,
    evidence: (evidenceRows ?? []).map((e) => ({
      id: e.id,
      taskId: e.task_id,
      submittedBy: e.submitted_by,
      submittedByName: personMap.get(e.submitted_by)?.fullName ?? 'Team Member',
      summary: e.summary,
      evidenceUrl: e.evidence_url,
      createdAt: e.created_at,
    })),
    attachments: (attachmentRows ?? []).map((a) => ({
      id: a.id,
      entityType: a.entity_type as AttachmentItem['entityType'],
      entityId: a.entity_id,
      kind: a.kind,
      title: a.title,
      externalUrl: a.external_url,
      mimeType: a.mime_type,
      sizeBytes: a.size_bytes,
      uploadedBy: a.uploaded_by,
      uploadedByName: personMap.get(a.uploaded_by)?.fullName ?? 'Team Member',
      createdAt: a.created_at,
    })),
    comments: (commentRows ?? []).map((c) => {
      const author = personMap.get(c.author_id);
      return {
        id: c.id,
        entityType: c.entity_type as CommentItem['entityType'],
        entityId: c.entity_id,
        parentCommentId: c.parent_comment_id,
        authorId: c.author_id,
        authorName: author?.fullName ?? 'Team Member',
        authorAvatarUrl: author?.avatarUrl ?? null,
        body: c.deleted_at ? 'Comment removed.' : c.body,
        deletedAt: c.deleted_at,
        createdAt: c.created_at,
      };
    }),
    history: (historyRows ?? []).map((h) => ({
      id: h.id,
      eventType: h.event_type,
      actorName: h.actor_name_snapshot,
      summary: h.summary,
      createdAt: h.created_at,
    })),
  };
}
