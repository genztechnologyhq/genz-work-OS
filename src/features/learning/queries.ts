import { createAvatarUrlMap } from '@/lib/auth/avatars';
import type {
  GoalStatus,
  GoalType,
  LearningRecordType,
  ReflectionVisibility,
} from '@/lib/auth/permissions';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export type MemberGoalItem = {
  id: string;
  userId: string;
  goalType: GoalType;
  title: string;
  description: string | null;
  skillId: string | null;
  skillName: string | null;
  dimensionKey: string | null;
  dimensionLabel: string | null;
  targetDate: string | null;
  status: GoalStatus;
  progressNote: string | null;
  isVisibleToManagers: boolean;
  updatedAt: string;
};

export type LearningRecordItem = {
  id: string;
  userId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  title: string;
  recordType: LearningRecordType;
  summary: string;
  keyTakeaways: string | null;
  resourceUrl: string | null;
  projectId: string | null;
  projectName: string | null;
  projectCode: string | null;
  goalId: string | null;
  skillTags: string[];
  isShared: boolean;
  learnedOn: string;
  updatedAt: string;
};

export type WeeklyReflectionItem = {
  id: string;
  userId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  weekStartDate: string;
  wins: string | null;
  challenges: string | null;
  keyLearnings: string | null;
  nextWeekFocus: string | null;
  visibility: ReflectionVisibility;
  updatedAt: string;
};

export type MentorshipRecordItem = {
  id: string;
  mentorId: string;
  mentorName: string;
  menteeId: string;
  menteeName: string;
  sessionDate: string;
  topics: string;
  feedbackSummary: string | null;
  actionItems: string | null;
  nextCheckIn: string | null;
};

export async function listMyGoals(orgId: string, userId: string): Promise<MemberGoalItem[]> {
  const supabase = await createServerSupabaseClient();
  const [{ data: rows }, { data: skills }, { data: dimensions }] = await Promise.all([
    supabase
      .from('member_goals')
      .select('*')
      .eq('org_id', orgId)
      .eq('user_id', userId)
      .order('status', { ascending: true })
      .order('target_date', { ascending: true, nullsFirst: false }),
    supabase.from('skills').select('id, name').eq('org_id', orgId),
    supabase.from('performance_dimensions').select('key, label'),
  ]);

  const skillMap = new Map((skills ?? []).map((s) => [s.id, s.name]));
  const dimMap = new Map((dimensions ?? []).map((d) => [d.key, d.label]));

  return (rows ?? []).map((r) => ({
    id: r.id,
    userId: r.user_id,
    goalType: r.goal_type,
    title: r.title,
    description: r.description,
    skillId: r.skill_id,
    skillName: r.skill_id ? (skillMap.get(r.skill_id) ?? null) : null,
    dimensionKey: r.dimension_key,
    dimensionLabel: r.dimension_key ? (dimMap.get(r.dimension_key) ?? null) : null,
    targetDate: r.target_date,
    status: r.status,
    progressNote: r.progress_note,
    isVisibleToManagers: r.is_visible_to_managers,
    updatedAt: r.updated_at,
  }));
}

export async function listPerformanceDimensions() {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from('performance_dimensions')
    .select('key, label')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });
  return data ?? [];
}

export async function listLearningRecords(
  orgId: string,
  limit = 60,
): Promise<LearningRecordItem[]> {
  const supabase = await createServerSupabaseClient();
  const [{ data: rows }, { data: profiles }, { data: projects }] = await Promise.all([
    supabase
      .from('learning_records')
      .select('*')
      .eq('org_id', orgId)
      .order('learned_on', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(limit),
    supabase.from('profiles').select('id, full_name, avatar_path'),
    supabase.from('projects').select('id, name, code').eq('org_id', orgId),
  ]);

  if (!rows || rows.length === 0) return [];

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

  return rows.map((r) => {
    const author = profileMap.get(r.user_id);
    const project = r.project_id ? projectMap.get(r.project_id) : undefined;
    return {
      id: r.id,
      userId: r.user_id,
      authorName: author?.fullName ?? 'Team Member',
      authorAvatarUrl: author?.avatarUrl ?? null,
      title: r.title,
      recordType: r.record_type,
      summary: r.summary,
      keyTakeaways: r.key_takeaways,
      resourceUrl: r.resource_url,
      projectId: r.project_id,
      projectName: project?.name ?? null,
      projectCode: project?.code ?? null,
      goalId: r.goal_id,
      skillTags: r.skill_tags,
      isShared: r.is_shared,
      learnedOn: r.learned_on,
      updatedAt: r.updated_at,
    };
  });
}

export async function listSharedResources(
  orgId: string,
  limit = 200,
): Promise<LearningRecordItem[]> {
  const supabase = await createServerSupabaseClient();
  const [{ data: rows }, { data: profiles }, { data: projects }] = await Promise.all([
    supabase
      .from('learning_records')
      .select('*')
      .eq('org_id', orgId)
      .eq('is_shared', true)
      .not('resource_url', 'is', null)
      .order('created_at', { ascending: false })
      .limit(limit),
    supabase.from('profiles').select('id, full_name, avatar_path'),
    supabase.from('projects').select('id, name, code').eq('org_id', orgId),
  ]);

  if (!rows || rows.length === 0) return [];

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

  return rows.map((r) => {
    const author = profileMap.get(r.user_id);
    const project = r.project_id ? projectMap.get(r.project_id) : undefined;
    return {
      id: r.id,
      userId: r.user_id,
      authorName: author?.fullName ?? 'Team Member',
      authorAvatarUrl: author?.avatarUrl ?? null,
      title: r.title,
      recordType: r.record_type,
      summary: r.summary,
      keyTakeaways: r.key_takeaways,
      resourceUrl: r.resource_url,
      projectId: r.project_id,
      projectName: project?.name ?? null,
      projectCode: project?.code ?? null,
      goalId: r.goal_id,
      skillTags: r.skill_tags,
      isShared: r.is_shared,
      learnedOn: r.learned_on,
      updatedAt: r.updated_at,
    };
  });
}

export async function listWeeklyReflections(orgId: string): Promise<WeeklyReflectionItem[]> {
  const supabase = await createServerSupabaseClient();
  const [{ data: rows }, { data: profiles }] = await Promise.all([
    supabase
      .from('weekly_reflections')
      .select('*')
      .eq('org_id', orgId)
      .order('week_start_date', { ascending: false })
      .limit(40),
    supabase.from('profiles').select('id, full_name, avatar_path'),
  ]);

  if (!rows || rows.length === 0) return [];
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

  return rows.map((r) => {
    const author = profileMap.get(r.user_id);
    return {
      id: r.id,
      userId: r.user_id,
      authorName: author?.fullName ?? 'Team Member',
      authorAvatarUrl: author?.avatarUrl ?? null,
      weekStartDate: r.week_start_date,
      wins: r.wins,
      challenges: r.challenges,
      keyLearnings: r.key_learnings,
      nextWeekFocus: r.next_week_focus,
      visibility: r.visibility,
      updatedAt: r.updated_at,
    };
  });
}

export async function listMentorshipRecords(orgId: string): Promise<MentorshipRecordItem[]> {
  const supabase = await createServerSupabaseClient();
  const [{ data: rows }, { data: profiles }] = await Promise.all([
    supabase
      .from('mentorship_records')
      .select('*')
      .eq('org_id', orgId)
      .order('session_date', { ascending: false })
      .limit(40),
    supabase.from('profiles').select('id, full_name'),
  ]);

  if (!rows || rows.length === 0) return [];
  const names = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));

  return rows.map((r) => ({
    id: r.id,
    mentorId: r.mentor_id,
    mentorName: names.get(r.mentor_id) ?? 'Mentor',
    menteeId: r.mentee_id,
    menteeName: names.get(r.mentee_id) ?? 'Mentee',
    sessionDate: r.session_date,
    topics: r.topics,
    feedbackSummary: r.feedback_summary,
    actionItems: r.action_items,
    nextCheckIn: r.next_check_in,
  }));
}
