import { addDays, format, startOfWeek, subDays, subWeeks } from 'date-fns';
import { fromZonedTime } from 'date-fns-tz';

import { createAvatarUrlMap } from '@/lib/auth/avatars';
import type {
  GoalStatus,
  GoalType,
  OrgRole,
  PerformanceRating,
  ReviewPeriodType,
  ReviewStatus,
} from '@/lib/auth/permissions';
import { getTodayIsoDateInOrgZone } from '@/lib/dates';
import type { Database } from '@/lib/supabase/database.types';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export type PerformanceDimensionItem = {
  key: string;
  label: string;
  description: string;
  evidenceGuidance: string;
  sortOrder: number;
};

export type ReviewListItem = {
  id: string;
  memberId: string;
  memberName: string;
  memberAvatarUrl: string | null;
  memberRole: OrgRole;
  memberJobTitle: string | null;
  reviewerId: string;
  reviewerName: string;
  reviewPeriodType: ReviewPeriodType;
  periodStart: string;
  periodEnd: string;
  status: ReviewStatus;
  internMilestoneStatus: string | null;
  sharedAt: string | null;
  acknowledgedAt: string | null;
  updatedAt: string;
};

export type ReviewScoreItem = {
  dimensionKey: string;
  rating: PerformanceRating;
  evidenceNotes: string | null;
};

export type ReviewEvidenceItem = {
  id: string;
  dimensionKey: string | null;
  entityType: Database['public']['Enums']['entity_type'];
  entityId: string | null;
  label: string;
  url: string | null;
  createdAt: string;
};

export type LinkedGoalItem = {
  id: string;
  title: string;
  goalType: GoalType;
  status: GoalStatus;
  dimensionKey: string | null;
  targetDate: string | null;
};

export type ReviewDetail = ReviewListItem & {
  overallSummary: string | null;
  strengths: string | null;
  growthAreas: string | null;
  nextPeriodFocus: string | null;
  memberResponse: string | null;
  dimensions: PerformanceDimensionItem[];
  scores: ReviewScoreItem[];
  evidence: ReviewEvidenceItem[];
  linkedGoals: LinkedGoalItem[];
};

export type EvidenceDrawerItem = {
  entityType:
    | 'task'
    | 'task_evidence'
    | 'work_journal'
    | 'knowledge_article'
    | 'learning_record'
    | 'team_session';
  entityId: string;
  label: string;
  subtitle: string;
  date: string;
  url: string;
};

export type ReviewPeriodEvidence = {
  tasks: EvidenceDrawerItem[];
  journals: EvidenceDrawerItem[];
  articles: EvidenceDrawerItem[];
  learningRecords: EvidenceDrawerItem[];
  sessions: EvidenceDrawerItem[];
  goals: LinkedGoalItem[];
};

export type TeamCoverageRow = {
  userId: string;
  fullName: string;
  avatarUrl: string | null;
  role: OrgRole;
  jobTitle: string | null;
  latestSharedDate: string | null;
  latestStatus: ReviewStatus | null;
  draftCount: number;
  totalReviews: number;
  canStartReview: boolean;
};

export type OverviewPerformanceSnapshot = {
  coveredMembers30d: number;
  totalActiveMembers: number;
  draftReviewsCount: number;
  inReviewTasksCount: number;
  weeklyTrend: Array<{
    weekLabel: string;
    completedTasks: number;
    submittedJournals: number;
  }>;
};

export async function listPerformanceIndex(
  orgId: string,
  callerUserId: string,
  callerRole: OrgRole,
): Promise<{
  reviews: ReviewListItem[];
  coverage: TeamCoverageRow[];
}> {
  const supabase = await createServerSupabaseClient();
  const [{ data: reviewRows }, { data: members }, { data: profiles }] = await Promise.all([
    supabase
      .from('performance_reviews')
      .select(
        'id, member_id, reviewer_id, review_period_type, period_start, period_end, status, intern_milestone_status, shared_at, acknowledged_at, updated_at',
      )
      .eq('org_id', orgId)
      .order('period_end', { ascending: false })
      .order('updated_at', { ascending: false }),
    supabase
      .from('organization_members')
      .select('user_id, role, status, job_title')
      .eq('org_id', orgId),
    supabase.from('profiles').select('id, full_name, avatar_path'),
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
  const memberMap = new Map((members ?? []).map((m) => [m.user_id, m]));

  const reviews: ReviewListItem[] = (reviewRows ?? []).map((r) => {
    const memberProfile = profileMap.get(r.member_id);
    const memberOrg = memberMap.get(r.member_id);
    const reviewerProfile = profileMap.get(r.reviewer_id);
    return {
      id: r.id,
      memberId: r.member_id,
      memberName: memberProfile?.fullName ?? 'Team Member',
      memberAvatarUrl: memberProfile?.avatarUrl ?? null,
      memberRole: memberOrg?.role ?? 'developer',
      memberJobTitle: memberOrg?.job_title ?? null,
      reviewerId: r.reviewer_id,
      reviewerName: reviewerProfile?.fullName ?? 'Manager',
      reviewPeriodType: r.review_period_type,
      periodStart: r.period_start,
      periodEnd: r.period_end,
      status: r.status,
      internMilestoneStatus: r.intern_milestone_status,
      sharedAt: r.shared_at,
      acknowledgedAt: r.acknowledged_at,
      updatedAt: r.updated_at,
    };
  });

  // Coverage list sorted strictly ALPHABETICALLY — never ranked or sorted by rating!
  const activeMembers = (members ?? [])
    .filter((m) => m.status === 'active')
    .sort((a, b) => {
      const nameA = profileMap.get(a.user_id)?.fullName ?? '';
      const nameB = profileMap.get(b.user_id)?.fullName ?? '';
      return nameA.localeCompare(nameB);
    });

  const coverage: TeamCoverageRow[] = activeMembers.map((m) => {
    const p = profileMap.get(m.user_id);
    const memberReviews = reviews.filter(
      (r) => r.memberId === m.user_id && r.reviewPeriodType !== 'self_reflection',
    );
    const sharedOrAck = memberReviews.filter(
      (r) => r.status === 'shared' || r.status === 'acknowledged',
    );
    const latestShared = sharedOrAck[0] ?? null;
    const canStart =
      m.user_id !== callerUserId &&
      (callerRole === 'founder_admin' ||
        (callerRole === 'product_manager' &&
          m.role !== 'founder_admin' &&
          m.role !== 'product_manager'));

    return {
      userId: m.user_id,
      fullName: p?.fullName ?? 'Team Member',
      avatarUrl: p?.avatarUrl ?? null,
      role: m.role,
      jobTitle: m.job_title,
      latestSharedDate: latestShared?.periodEnd ?? null,
      latestStatus: latestShared?.status ?? null,
      draftCount: memberReviews.filter((r) => r.status === 'draft').length,
      totalReviews: memberReviews.length,
      canStartReview: canStart,
    };
  });

  return { reviews, coverage };
}

export async function getPerformanceReviewDetail(
  orgId: string,
  reviewId: string,
): Promise<ReviewDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(reviewId)) return null;
  const supabase = await createServerSupabaseClient();

  const { data: review } = await supabase
    .from('performance_reviews')
    .select('*')
    .eq('id', reviewId)
    .eq('org_id', orgId)
    .maybeSingle();

  if (!review) return null;

  const [
    { data: profiles },
    { data: members },
    { data: dimensions },
    { data: scores },
    { data: evidence },
    { data: goals },
  ] = await Promise.all([
    supabase.from('profiles').select('id, full_name, avatar_path'),
    supabase
      .from('organization_members')
      .select('user_id, role, job_title')
      .eq('org_id', orgId)
      .in('user_id', [review.member_id, review.reviewer_id]),
    supabase
      .from('performance_dimensions')
      .select('key, label, description, evidence_guidance, sort_order')
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    supabase
      .from('performance_review_scores')
      .select('dimension_key, rating, evidence_notes')
      .eq('review_id', reviewId),
    supabase
      .from('performance_review_evidence')
      .select('*')
      .eq('review_id', reviewId)
      .order('created_at', { ascending: false }),
    supabase
      .from('member_goals')
      .select('id, title, goal_type, status, dimension_key, target_date')
      .eq('review_id', reviewId)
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
  const memberMap = new Map((members ?? []).map((m) => [m.user_id, m]));
  const memberProfile = profileMap.get(review.member_id);
  const memberOrg = memberMap.get(review.member_id);
  const reviewerProfile = profileMap.get(review.reviewer_id);

  return {
    id: review.id,
    memberId: review.member_id,
    memberName: memberProfile?.fullName ?? 'Team Member',
    memberAvatarUrl: memberProfile?.avatarUrl ?? null,
    memberRole: memberOrg?.role ?? 'developer',
    memberJobTitle: memberOrg?.job_title ?? null,
    reviewerId: review.reviewer_id,
    reviewerName: reviewerProfile?.fullName ?? 'Manager',
    reviewPeriodType: review.review_period_type,
    periodStart: review.period_start,
    periodEnd: review.period_end,
    status: review.status,
    overallSummary: review.overall_summary,
    strengths: review.strengths,
    growthAreas: review.growth_areas,
    nextPeriodFocus: review.next_period_focus,
    internMilestoneStatus: review.intern_milestone_status,
    memberResponse: review.member_response,
    sharedAt: review.shared_at,
    acknowledgedAt: review.acknowledged_at,
    updatedAt: review.updated_at,
    dimensions: (dimensions ?? []).map((d) => ({
      key: d.key,
      label: d.label,
      description: d.description,
      evidenceGuidance: d.evidence_guidance,
      sortOrder: d.sort_order,
    })),
    scores: (scores ?? []).map((s) => ({
      dimensionKey: s.dimension_key,
      rating: s.rating,
      evidenceNotes: s.evidence_notes,
    })),
    evidence: (evidence ?? []).map((e) => ({
      id: e.id,
      dimensionKey: e.dimension_key,
      entityType: e.entity_type,
      entityId: e.entity_id,
      label: e.label,
      url: e.url,
      createdAt: e.created_at,
    })),
    linkedGoals: (goals ?? []).map((g) => ({
      id: g.id,
      title: g.title,
      goalType: g.goal_type,
      status: g.status,
      dimensionKey: g.dimension_key,
      targetDate: g.target_date,
    })),
  };
}

export async function getReviewPeriodEvidence(
  orgId: string,
  memberId: string,
  periodStart: string,
  periodEnd: string,
  timezone: string,
): Promise<ReviewPeriodEvidence> {
  const supabase = await createServerSupabaseClient();
  const startUtc = fromZonedTime(`${periodStart}T00:00:00`, timezone).toISOString();
  const endNextDayIso = format(addDays(new Date(`${periodEnd}T12:00:00Z`), 1), 'yyyy-MM-dd');
  const endUtc = fromZonedTime(`${endNextDayIso}T00:00:00`, timezone).toISOString();

  const [
    { data: projects },
    { data: tasks },
    { data: journals },
    { data: articles },
    { data: learning },
    { data: sessions },
    { data: goals },
  ] = await Promise.all([
    supabase.from('projects').select('id, name, code').eq('org_id', orgId),
    supabase
      .from('tasks')
      .select('id, project_id, task_number, title, status, updated_at')
      .eq('org_id', orgId)
      .eq('owner_id', memberId)
      .gte('updated_at', startUtc)
      .lt('updated_at', endUtc)
      .order('updated_at', { ascending: false })
      .limit(20),
    supabase
      .from('work_journals')
      .select('id, entry_date, entry_type, worked_on, has_blockers, visibility')
      .eq('org_id', orgId)
      .eq('user_id', memberId)
      .eq('status', 'submitted')
      .gte('entry_date', periodStart)
      .lte('entry_date', periodEnd)
      .order('entry_date', { ascending: false })
      .limit(20),
    supabase
      .from('knowledge_articles')
      .select('id, title, category, published_at')
      .eq('org_id', orgId)
      .eq('author_id', memberId)
      .eq('status', 'published')
      .gte('published_at', startUtc)
      .lt('published_at', endUtc)
      .order('published_at', { ascending: false })
      .limit(12),
    supabase
      .from('learning_records')
      .select('id, title, record_type, learned_on')
      .eq('org_id', orgId)
      .eq('user_id', memberId)
      .gte('learned_on', periodStart)
      .lte('learned_on', periodEnd)
      .order('learned_on', { ascending: false })
      .limit(12),
    supabase
      .from('team_sessions')
      .select('id, title, session_kind, scheduled_at')
      .eq('org_id', orgId)
      .eq('presenter_id', memberId)
      .gte('scheduled_at', startUtc)
      .lt('scheduled_at', endUtc)
      .order('scheduled_at', { ascending: false })
      .limit(10),
    supabase
      .from('member_goals')
      .select('id, title, goal_type, status, dimension_key, target_date')
      .eq('org_id', orgId)
      .eq('user_id', memberId)
      .order('updated_at', { ascending: false })
      .limit(10),
  ]);

  const projectMap = new Map((projects ?? []).map((p) => [p.id, p]));

  return {
    tasks: (tasks ?? []).map((t) => {
      const p = projectMap.get(t.project_id);
      const key = p ? `${p.code}-${t.task_number}` : `#${t.task_number}`;
      return {
        entityType: 'task',
        entityId: t.id,
        label: `${key} ${t.title}`,
        subtitle: `${p?.name ?? 'Project'} · ${t.status.replace('_', ' ')}`,
        date: t.updated_at.slice(0, 10),
        url: `/projects/${t.project_id}?tab=tasks&task=${t.id}`,
      };
    }),
    journals: (journals ?? []).map((j) => ({
      entityType: 'work_journal',
      entityId: j.id,
      label: j.worked_on.slice(0, 80),
      subtitle: `${j.entry_type.replace('_', ' ')}${j.has_blockers ? ' · Blocker noted' : ''}`,
      date: j.entry_date,
      url: j.visibility === 'team' ? '/journal?scope=team' : '/journal',
    })),
    articles: (articles ?? []).map((a) => ({
      entityType: 'knowledge_article',
      entityId: a.id,
      label: a.title,
      subtitle: a.category.replace('_', ' '),
      date: (a.published_at ?? periodEnd).slice(0, 10),
      url: `/knowledge/${a.id}`,
    })),
    learningRecords: (learning ?? []).map((l) => ({
      entityType: 'learning_record',
      entityId: l.id,
      label: l.title,
      subtitle: l.record_type.replace('_', ' '),
      date: l.learned_on,
      url: '/learning',
    })),
    sessions: (sessions ?? []).map((s) => ({
      entityType: 'team_session',
      entityId: s.id,
      label: s.title,
      subtitle: s.session_kind.replace('_', ' '),
      date: s.scheduled_at.slice(0, 10),
      url: `/sessions/${s.id}`,
    })),
    goals: (goals ?? []).map((g) => ({
      id: g.id,
      title: g.title,
      goalType: g.goal_type,
      status: g.status,
      dimensionKey: g.dimension_key,
      targetDate: g.target_date,
    })),
  };
}

export async function getOverviewPerformanceSnapshot(
  orgId: string,
  timezone: string,
): Promise<OverviewPerformanceSnapshot> {
  const supabase = await createServerSupabaseClient();
  const todayIso = getTodayIsoDateInOrgZone(timezone);
  const thirtyDaysAgoIso = format(subDays(new Date(`${todayIso}T12:00:00Z`), 30), 'yyyy-MM-dd');

  const currentWeekStart = startOfWeek(new Date(`${todayIso}T12:00:00Z`), { weekStartsOn: 1 });
  const fourWeeksStart = subWeeks(currentWeekStart, 3);
  const fourWeeksStartIso = format(fourWeeksStart, 'yyyy-MM-dd');
  const fourWeeksStartUtc = fromZonedTime(`${fourWeeksStartIso}T00:00:00`, timezone).toISOString();

  const [
    { data: activeMembers },
    { data: reviews },
    { count: inReviewTasksCount },
    { data: completedTasks },
    { data: submittedJournals },
  ] = await Promise.all([
    supabase
      .from('organization_members')
      .select('user_id')
      .eq('org_id', orgId)
      .eq('status', 'active'),
    supabase
      .from('performance_reviews')
      .select('member_id, status, review_period_type, period_end')
      .eq('org_id', orgId),
    supabase
      .from('tasks')
      .select('id', { count: 'exact', head: true })
      .eq('org_id', orgId)
      .eq('status', 'in_review'),
    supabase
      .from('tasks')
      .select('completed_at')
      .eq('org_id', orgId)
      .eq('status', 'completed')
      .gte('completed_at', fourWeeksStartUtc),
    supabase
      .from('work_journals')
      .select('entry_date')
      .eq('org_id', orgId)
      .eq('status', 'submitted')
      .gte('entry_date', fourWeeksStartIso),
  ]);

  const coveredSet = new Set(
    (reviews ?? [])
      .filter(
        (r) =>
          r.review_period_type !== 'self_reflection' &&
          (r.status === 'shared' || r.status === 'acknowledged') &&
          r.period_end >= thirtyDaysAgoIso,
      )
      .map((r) => r.member_id),
  );

  const draftReviewsCount = (reviews ?? []).filter((r) => r.status === 'draft').length;

  const weeklyTrend = [0, 1, 2, 3].map((offset) => {
    const start = addDays(fourWeeksStart, offset * 7);
    const end = addDays(start, 7);
    const startIso = format(start, 'yyyy-MM-dd');
    const endIso = format(end, 'yyyy-MM-dd');
    const startUtc = fromZonedTime(`${startIso}T00:00:00`, timezone).toISOString();
    const endUtc = fromZonedTime(`${endIso}T00:00:00`, timezone).toISOString();

    return {
      weekLabel: format(start, 'MMM d'),
      completedTasks: (completedTasks ?? []).filter(
        (t) => t.completed_at && t.completed_at >= startUtc && t.completed_at < endUtc,
      ).length,
      submittedJournals: (submittedJournals ?? []).filter(
        (j) => j.entry_date >= startIso && j.entry_date < endIso,
      ).length,
    };
  });

  return {
    coveredMembers30d: coveredSet.size,
    totalActiveMembers: (activeMembers ?? []).length,
    draftReviewsCount,
    inReviewTasksCount: inReviewTasksCount ?? 0,
    weeklyTrend,
  };
}
