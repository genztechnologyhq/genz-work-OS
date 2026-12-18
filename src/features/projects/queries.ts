import { createAvatarUrlMap } from '@/lib/auth/avatars';
import type {
  MilestoneStatus,
  ProjectRole,
  ProjectStatus,
  ProjectType,
  ProjectVisibility,
  TaskStatus,
  WorkPriority,
} from '@/lib/auth/permissions';
import type { Json } from '@/lib/supabase/database.types';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export type PersonSummary = {
  userId: string;
  fullName: string;
  displayName: string | null;
  avatarUrl: string | null;
  jobTitle: string | null;
};

export type ProjectListItem = {
  id: string;
  name: string;
  slug: string;
  code: string;
  projectType: ProjectType;
  status: ProjectStatus;
  priority: WorkPriority;
  visibility: ProjectVisibility;
  projectManagerId: string;
  projectManager: PersonSummary | null;
  startDate: string | null;
  targetCompletionDate: string | null;
  updatedAt: string;
  totalTasks: number;
  completedTasks: number;
  blockedTasks: number;
  memberCount: number;
  members: Array<PersonSummary & { projectRole: ProjectRole }>;
};

export type MilestoneItem = {
  id: string;
  projectId: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  status: MilestoneStatus;
  completionNote: string | null;
  completedAt: string | null;
  ownerId: string;
  owner: PersonSummary | null;
  position: number;
};

export type AttachmentItem = {
  id: string;
  entityType:
    | 'project'
    | 'milestone'
    | 'task'
    | 'task_evidence'
    | 'work_journal'
    | 'personal_note'
    | 'knowledge_article'
    | 'team_session';
  entityId: string;
  kind: 'file' | 'link';
  title: string;
  externalUrl: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  uploadedBy: string;
  uploadedByName: string;
  createdAt: string;
};

export type ProjectDetail = {
  id: string;
  orgId: string;
  name: string;
  slug: string;
  code: string;
  description: Json;
  searchText: string;
  projectType: ProjectType;
  status: ProjectStatus;
  priority: WorkPriority;
  visibility: ProjectVisibility;
  projectManagerId: string;
  projectManager: PersonSummary | null;
  startDate: string | null;
  targetCompletionDate: string | null;
  completedAt: string | null;
  archivedAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  callerProjectRole: ProjectRole | null;
  members: Array<PersonSummary & { projectRole: ProjectRole; addedAt: string }>;
  milestones: MilestoneItem[];
  attachments: AttachmentItem[];
  taskStats: {
    total: number;
    completed: number;
    inProgress: number;
    inReview: number;
    blocked: number;
    byStatus: Record<TaskStatus, number>;
  };
};

export async function listProjects(orgId: string): Promise<ProjectListItem[]> {
  const supabase = await createServerSupabaseClient();
  const [
    { data: projects },
    { data: projectMembers },
    { data: tasks },
    { data: profiles },
    { data: orgMembers },
  ] = await Promise.all([
    supabase
      .from('projects')
      .select(
        'id, name, slug, code, project_type, status, priority, visibility, project_manager_id, start_date, target_completion_date, updated_at',
      )
      .eq('org_id', orgId)
      .order('updated_at', { ascending: false }),
    supabase
      .from('project_members')
      .select('project_id, user_id, project_role')
      .eq('org_id', orgId),
    supabase
      .from('tasks')
      .select('project_id, status')
      .eq('org_id', orgId)
      .is('parent_task_id', null),
    supabase.from('profiles').select('id, full_name, display_name, avatar_path'),
    supabase.from('organization_members').select('user_id, job_title').eq('org_id', orgId),
  ]);

  if (!projects || projects.length === 0) return [];

  const avatarMap = await createAvatarUrlMap(
    supabase,
    (profiles ?? []).map((p) => p.avatar_path),
  );
  const jobMap = new Map((orgMembers ?? []).map((m) => [m.user_id, m.job_title]));
  const personMap = new Map<string, PersonSummary>();
  for (const p of profiles ?? []) {
    personMap.set(p.id, {
      userId: p.id,
      fullName: p.full_name,
      displayName: p.display_name,
      avatarUrl: p.avatar_path ? (avatarMap.get(p.avatar_path) ?? null) : null,
      jobTitle: jobMap.get(p.id) ?? null,
    });
  }

  const membersByProject = new Map<string, Array<PersonSummary & { projectRole: ProjectRole }>>();
  for (const pm of projectMembers ?? []) {
    const person = personMap.get(pm.user_id);
    if (!person) continue;
    const list = membersByProject.get(pm.project_id) ?? [];
    list.push({ ...person, projectRole: pm.project_role });
    membersByProject.set(pm.project_id, list);
  }

  const statsByProject = new Map<string, { total: number; completed: number; blocked: number }>();
  for (const task of tasks ?? []) {
    const current = statsByProject.get(task.project_id) ?? { total: 0, completed: 0, blocked: 0 };
    current.total += 1;
    if (task.status === 'completed') current.completed += 1;
    if (task.status === 'blocked') current.blocked += 1;
    statsByProject.set(task.project_id, current);
  }

  return projects.map((p) => {
    const stats = statsByProject.get(p.id) ?? { total: 0, completed: 0, blocked: 0 };
    const members = membersByProject.get(p.id) ?? [];
    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      code: p.code,
      projectType: p.project_type,
      status: p.status,
      priority: p.priority,
      visibility: p.visibility,
      projectManagerId: p.project_manager_id,
      projectManager: personMap.get(p.project_manager_id) ?? null,
      startDate: p.start_date,
      targetCompletionDate: p.target_completion_date,
      updatedAt: p.updated_at,
      totalTasks: stats.total,
      completedTasks: stats.completed,
      blockedTasks: stats.blocked,
      memberCount: members.length,
      members,
    };
  });
}

export async function getProjectDetail(
  projectId: string,
  callerUserId: string,
): Promise<ProjectDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) return null;
  const supabase = await createServerSupabaseClient();

  const { data: project } = await supabase
    .from('projects')
    .select('*')
    .eq('id', projectId)
    .maybeSingle();

  if (!project) return null;

  const [
    { data: projectMembers },
    { data: milestones },
    { data: attachments },
    { data: taskRows },
    { data: profiles },
    { data: orgMembers },
  ] = await Promise.all([
    supabase
      .from('project_members')
      .select('user_id, project_role, added_at')
      .eq('project_id', projectId)
      .order('added_at', { ascending: true }),
    supabase
      .from('project_milestones')
      .select('*')
      .eq('project_id', projectId)
      .order('due_date', { ascending: true, nullsFirst: false })
      .order('position', { ascending: true }),
    supabase
      .from('attachments')
      .select('*')
      .eq('entity_type', 'project')
      .eq('entity_id', projectId)
      .order('created_at', { ascending: false }),
    supabase.from('tasks').select('status, parent_task_id').eq('project_id', projectId),
    supabase.from('profiles').select('id, full_name, display_name, avatar_path'),
    supabase.from('organization_members').select('user_id, job_title').eq('org_id', project.org_id),
  ]);

  const avatarMap = await createAvatarUrlMap(
    supabase,
    (profiles ?? []).map((p) => p.avatar_path),
  );
  const jobMap = new Map((orgMembers ?? []).map((m) => [m.user_id, m.job_title]));
  const personMap = new Map<string, PersonSummary>();
  for (const p of profiles ?? []) {
    personMap.set(p.id, {
      userId: p.id,
      fullName: p.full_name,
      displayName: p.display_name,
      avatarUrl: p.avatar_path ? (avatarMap.get(p.avatar_path) ?? null) : null,
      jobTitle: jobMap.get(p.id) ?? null,
    });
  }

  const byStatus: Record<TaskStatus, number> = {
    backlog: 0,
    todo: 0,
    in_progress: 0,
    in_review: 0,
    blocked: 0,
    completed: 0,
  };
  let total = 0;
  for (const t of taskRows ?? []) {
    if (t.parent_task_id) continue;
    total += 1;
    byStatus[t.status] += 1;
  }

  const members = (projectMembers ?? [])
    .map((pm) => {
      const person = personMap.get(pm.user_id);
      if (!person) return null;
      return { ...person, projectRole: pm.project_role, addedAt: pm.added_at };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const callerMember = members.find((m) => m.userId === callerUserId);

  return {
    id: project.id,
    orgId: project.org_id,
    name: project.name,
    slug: project.slug,
    code: project.code,
    description: project.description,
    searchText: project.search_text,
    projectType: project.project_type,
    status: project.status,
    priority: project.priority,
    visibility: project.visibility,
    projectManagerId: project.project_manager_id,
    projectManager: personMap.get(project.project_manager_id) ?? null,
    startDate: project.start_date,
    targetCompletionDate: project.target_completion_date,
    completedAt: project.completed_at,
    archivedAt: project.archived_at,
    version: project.version,
    createdAt: project.created_at,
    updatedAt: project.updated_at,
    callerProjectRole: callerMember?.projectRole ?? null,
    members,
    milestones: (milestones ?? []).map((m) => ({
      id: m.id,
      projectId: m.project_id,
      title: m.title,
      description: m.description,
      dueDate: m.due_date,
      status: m.status,
      completionNote: m.completion_note,
      completedAt: m.completed_at,
      ownerId: m.owner_id,
      owner: personMap.get(m.owner_id) ?? null,
      position: m.position,
    })),
    attachments: (attachments ?? []).map((a) => ({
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
    taskStats: {
      total,
      completed: byStatus.completed,
      inProgress: byStatus.in_progress,
      inReview: byStatus.in_review,
      blocked: byStatus.blocked,
      byStatus,
    },
  };
}

export async function listProjectOptions(orgId: string) {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from('projects')
    .select('id, name, code, status')
    .eq('org_id', orgId)
    .neq('status', 'archived')
    .order('name', { ascending: true });
  return data ?? [];
}
