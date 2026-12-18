import { createAvatarUrlMap } from '@/lib/auth/avatars';
import type { JournalEntryType, JournalStatus, JournalVisibility } from '@/lib/auth/permissions';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { AttachmentItem } from '@/features/projects/queries';

export type JournalEntryItem = {
  id: string;
  userId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  entryDate: string;
  projectId: string | null;
  projectName: string | null;
  projectCode: string | null;
  taskId: string | null;
  taskKey: string | null;
  taskTitle: string | null;
  entryType: JournalEntryType;
  workedOn: string;
  accomplished: string | null;
  remaining: string | null;
  blockers: string | null;
  learned: string | null;
  nextSteps: string | null;
  status: JournalStatus;
  visibility: JournalVisibility;
  hasBlockers: boolean;
  submittedAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  attachments: AttachmentItem[];
};

export type JournalTaskOption = {
  id: string;
  projectId: string;
  taskKey: string;
  title: string;
};

export async function listJournalEntries(
  orgId: string,
  callerUserId: string,
  scope: 'mine' | 'team',
): Promise<JournalEntryItem[]> {
  const supabase = await createServerSupabaseClient();

  let query = supabase
    .from('work_journals')
    .select('*')
    .eq('org_id', orgId)
    .order('entry_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(120);

  if (scope === 'mine') {
    query = query.eq('user_id', callerUserId);
  } else {
    query = query.eq('status', 'submitted');
  }

  const { data: rows } = await query;
  if (!rows || rows.length === 0) return [];

  const journalIds = rows.map((r) => r.id);
  const projectIds = Array.from(
    new Set(rows.map((r) => r.project_id).filter((id): id is string => Boolean(id))),
  );
  const taskIds = Array.from(
    new Set(rows.map((r) => r.task_id).filter((id): id is string => Boolean(id))),
  );

  const [{ data: profiles }, { data: projects }, { data: tasks }, { data: attachments }] =
    await Promise.all([
      supabase.from('profiles').select('id, full_name, avatar_path'),
      projectIds.length > 0
        ? supabase.from('projects').select('id, name, code').in('id', projectIds)
        : Promise.resolve({ data: [] }),
      taskIds.length > 0
        ? supabase.from('tasks').select('id, project_id, task_number, title').in('id', taskIds)
        : Promise.resolve({ data: [] }),
      supabase
        .from('attachments')
        .select('*')
        .eq('entity_type', 'work_journal')
        .in('entity_id', journalIds)
        .order('created_at', { ascending: false }),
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
  const taskMap = new Map((tasks ?? []).map((t) => [t.id, t]));

  const attachmentsByJournal = new Map<string, AttachmentItem[]>();
  for (const a of attachments ?? []) {
    const list = attachmentsByJournal.get(a.entity_id) ?? [];
    list.push({
      id: a.id,
      entityType: 'work_journal',
      entityId: a.entity_id,
      kind: a.kind,
      title: a.title,
      externalUrl: a.external_url,
      mimeType: a.mime_type,
      sizeBytes: a.size_bytes,
      uploadedBy: a.uploaded_by,
      uploadedByName: profileMap.get(a.uploaded_by)?.fullName ?? 'Team Member',
      createdAt: a.created_at,
    });
    attachmentsByJournal.set(a.entity_id, list);
  }

  return rows.map((r) => {
    const author = profileMap.get(r.user_id);
    const project = r.project_id ? projectMap.get(r.project_id) : undefined;
    const task = r.task_id ? taskMap.get(r.task_id) : undefined;
    const taskProjCode = task
      ? (projectMap.get(task.project_id)?.code ?? project?.code ?? 'TSK')
      : null;

    return {
      id: r.id,
      userId: r.user_id,
      authorName: author?.fullName ?? 'Team Member',
      authorAvatarUrl: author?.avatarUrl ?? null,
      entryDate: r.entry_date,
      projectId: r.project_id,
      projectName: project?.name ?? null,
      projectCode: project?.code ?? null,
      taskId: r.task_id,
      taskKey: task && taskProjCode ? `${taskProjCode}-${task.task_number}` : null,
      taskTitle: task?.title ?? null,
      entryType: r.entry_type,
      workedOn: r.worked_on,
      accomplished: r.accomplished,
      remaining: r.remaining,
      blockers: r.blockers,
      learned: r.learned,
      nextSteps: r.next_steps,
      status: r.status,
      visibility: r.visibility,
      hasBlockers: r.has_blockers,
      submittedAt: r.submitted_at,
      publishedAt: r.published_at,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      attachments: attachmentsByJournal.get(r.id) ?? [],
    };
  });
}

export async function listJournalTaskOptions(orgId: string): Promise<JournalTaskOption[]> {
  const supabase = await createServerSupabaseClient();
  const [{ data: projects }, { data: tasks }] = await Promise.all([
    supabase.from('projects').select('id, code').eq('org_id', orgId),
    supabase
      .from('tasks')
      .select('id, project_id, task_number, title')
      .eq('org_id', orgId)
      .neq('status', 'completed')
      .order('updated_at', { ascending: false })
      .limit(150),
  ]);

  const codeMap = new Map((projects ?? []).map((p) => [p.id, p.code]));
  return (tasks ?? []).map((t) => ({
    id: t.id,
    projectId: t.project_id,
    taskKey: `${codeMap.get(t.project_id) ?? 'TSK'}-${t.task_number}`,
    title: t.title,
  }));
}

export async function getJournalOverviewStats(
  orgId: string,
  userId: string,
  todayIso: string,
  isMgmt: boolean,
) {
  const supabase = await createServerSupabaseClient();
  const [{ count: myTodayCount }, { count: myDraftCount }] = await Promise.all([
    supabase
      .from('work_journals')
      .select('*', { count: 'exact', head: true })
      .eq('org_id', orgId)
      .eq('user_id', userId)
      .eq('entry_date', todayIso)
      .eq('status', 'submitted'),
    supabase
      .from('work_journals')
      .select('*', { count: 'exact', head: true })
      .eq('org_id', orgId)
      .eq('user_id', userId)
      .eq('status', 'draft'),
  ]);

  let teamTodaySubmitted = 0;
  let teamTodayBlockers = 0;
  if (isMgmt) {
    const [{ count: submitted }, { count: blockers }] = await Promise.all([
      supabase
        .from('work_journals')
        .select('*', { count: 'exact', head: true })
        .eq('org_id', orgId)
        .eq('entry_date', todayIso)
        .eq('status', 'submitted'),
      supabase
        .from('work_journals')
        .select('*', { count: 'exact', head: true })
        .eq('org_id', orgId)
        .eq('entry_date', todayIso)
        .eq('status', 'submitted')
        .eq('has_blockers', true),
    ]);
    teamTodaySubmitted = submitted ?? 0;
    teamTodayBlockers = blockers ?? 0;
  }

  return {
    myTodayCount: myTodayCount ?? 0,
    myDraftCount: myDraftCount ?? 0,
    teamTodaySubmitted,
    teamTodayBlockers,
  };
}
