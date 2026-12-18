import { addDays, format, startOfWeek } from 'date-fns';
import { fromZonedTime } from 'date-fns-tz';

import { createAvatarUrlMap } from '@/lib/auth/avatars';
import type {
  AttendanceStatus,
  GoalStatus,
  GoalType,
  LearningRecordType,
  SessionKind,
  SessionStatus,
  SuggestionStatus,
  SuggestionType,
} from '@/lib/auth/permissions';
import { getTodayIsoDateInOrgZone } from '@/lib/dates';
import type { Json } from '@/lib/supabase/database.types';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { AttachmentItem } from '@/features/projects/queries';
import type { CommentItem } from '@/features/tasks/queries';

export type SessionListItem = {
  id: string;
  title: string;
  sessionKind: SessionKind;
  status: SessionStatus;
  scheduledAt: string;
  durationMinutes: number;
  locationOrLink: string | null;
  projectId: string | null;
  projectName: string | null;
  projectCode: string | null;
  presenterId: string | null;
  presenterName: string | null;
  presenterAvatarUrl: string | null;
  hostId: string;
  hostName: string;
  topicSummary: string | null;
  outcomesPublishedAt: string | null;
  attendeeCount: number;
  presentCount: number;
};

export type SessionAttendeeItem = {
  sessionId: string;
  userId: string;
  fullName: string;
  avatarUrl: string | null;
  jobTitle: string | null;
  attendanceStatus: AttendanceStatus;
  note: string | null;
};

export type SessionDetail = SessionListItem & {
  agenda: string | null;
  notes: Json;
  learningOutcomes: string | null;
  attendees: SessionAttendeeItem[];
  attachments: AttachmentItem[];
  comments: CommentItem[];
};

export type TopicSuggestionItem = {
  id: string;
  suggestedBy: string;
  suggestedByName: string;
  suggestedByAvatarUrl: string | null;
  title: string;
  description: string | null;
  suggestionType: SuggestionType;
  guestName: string | null;
  guestExpertise: string | null;
  guestContact: string | null;
  status: SuggestionStatus;
  convertedSessionId: string | null;
  upvoteCount: number;
  upvotedByMe: boolean;
  createdAt: string;
};

export type SessionsPageData = {
  sessions: SessionListItem[];
  weeklyMeetingsCount: number;
  weeklyMeetingTarget: number;
  nextFridaySession: SessionListItem | null;
};

export type OverviewLearningAndCadence = {
  weeklyMeetingsCount: number;
  weeklyMeetingTarget: number;
  nextFridaySession: {
    id: string;
    title: string;
    scheduledAt: string;
    presenterName: string | null;
  } | null;
  recentSharedLearning: Array<{
    id: string;
    title: string;
    recordType: LearningRecordType;
    authorName: string;
    learnedOn: string;
  }>;
  myActiveGoals: Array<{
    id: string;
    title: string;
    goalType: GoalType;
    status: GoalStatus;
    targetDate: string | null;
  }>;
};

function getCurrentWeekUtcBounds(timezone: string): { startUtc: string; endUtc: string } {
  const todayIso = getTodayIsoDateInOrgZone(timezone);
  const weekStart = startOfWeek(new Date(`${todayIso}T12:00:00Z`), { weekStartsOn: 1 });
  const weekStartIso = format(weekStart, 'yyyy-MM-dd');
  const nextWeekStartIso = format(addDays(weekStart, 7), 'yyyy-MM-dd');
  return {
    startUtc: fromZonedTime(`${weekStartIso}T00:00:00`, timezone).toISOString(),
    endUtc: fromZonedTime(`${nextWeekStartIso}T00:00:00`, timezone).toISOString(),
  };
}

export async function listTeamSessions(
  orgId: string,
  timezone: string,
  weeklyMeetingTarget: number,
): Promise<SessionsPageData> {
  const supabase = await createServerSupabaseClient();
  const [{ data: rows }, { data: profiles }, { data: projects }, { data: attendees }] =
    await Promise.all([
      supabase
        .from('team_sessions')
        .select(
          'id, title, session_kind, status, scheduled_at, duration_minutes, location_or_link, project_id, presenter_id, host_id, topic_summary, outcomes_published_at',
        )
        .eq('org_id', orgId)
        .order('scheduled_at', { ascending: false }),
      supabase.from('profiles').select('id, full_name, avatar_path'),
      supabase.from('projects').select('id, name, code').eq('org_id', orgId),
      supabase
        .from('session_attendees')
        .select('session_id, attendance_status')
        .eq('org_id', orgId),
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

  const attendeeCounts = new Map<string, { total: number; present: number }>();
  for (const a of attendees ?? []) {
    const cur = attendeeCounts.get(a.session_id) ?? { total: 0, present: 0 };
    cur.total += 1;
    if (a.attendance_status === 'present') cur.present += 1;
    attendeeCounts.set(a.session_id, cur);
  }

  const sessions: SessionListItem[] = (rows ?? []).map((r) => {
    const project = r.project_id ? projectMap.get(r.project_id) : undefined;
    const presenter = r.presenter_id ? profileMap.get(r.presenter_id) : undefined;
    const host = profileMap.get(r.host_id);
    const counts = attendeeCounts.get(r.id) ?? { total: 0, present: 0 };
    return {
      id: r.id,
      title: r.title,
      sessionKind: r.session_kind,
      status: r.status,
      scheduledAt: r.scheduled_at,
      durationMinutes: r.duration_minutes,
      locationOrLink: r.location_or_link,
      projectId: r.project_id,
      projectName: project?.name ?? null,
      projectCode: project?.code ?? null,
      presenterId: r.presenter_id,
      presenterName: presenter?.fullName ?? null,
      presenterAvatarUrl: presenter?.avatarUrl ?? null,
      hostId: r.host_id,
      hostName: host?.fullName ?? 'Team Member',
      topicSummary: r.topic_summary,
      outcomesPublishedAt: r.outcomes_published_at,
      attendeeCount: counts.total,
      presentCount: counts.present,
    };
  });

  const { startUtc, endUtc } = getCurrentWeekUtcBounds(timezone);
  const weeklyMeetingsCount = sessions.filter(
    (s) =>
      s.sessionKind === 'team_meeting' &&
      s.status !== 'cancelled' &&
      s.scheduledAt >= startUtc &&
      s.scheduledAt < endUtc,
  ).length;

  const nowIso = new Date().toISOString();
  const nextFridaySession =
    sessions
      .filter(
        (s) =>
          s.sessionKind === 'friday_sharing' && s.status === 'scheduled' && s.scheduledAt >= nowIso,
      )
      .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0] ?? null;

  return {
    sessions,
    weeklyMeetingsCount,
    weeklyMeetingTarget,
    nextFridaySession,
  };
}

export async function getSessionDetail(
  orgId: string,
  sessionId: string,
): Promise<SessionDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return null;
  const supabase = await createServerSupabaseClient();

  const { data: session } = await supabase
    .from('team_sessions')
    .select('*')
    .eq('id', sessionId)
    .eq('org_id', orgId)
    .maybeSingle();

  if (!session) return null;

  const [
    { data: profiles },
    { data: orgMembers },
    { data: project },
    { data: attendees },
    { data: attachments },
    { data: comments },
  ] = await Promise.all([
    supabase.from('profiles').select('id, full_name, avatar_path'),
    supabase.from('organization_members').select('user_id, job_title').eq('org_id', orgId),
    session.project_id
      ? supabase
          .from('projects')
          .select('id, name, code')
          .eq('id', session.project_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from('session_attendees')
      .select('*')
      .eq('session_id', sessionId)
      .order('updated_at', { ascending: true }),
    supabase
      .from('attachments')
      .select('*')
      .eq('entity_type', 'team_session')
      .eq('entity_id', sessionId)
      .order('created_at', { ascending: false }),
    supabase
      .from('comments')
      .select('*')
      .eq('entity_type', 'team_session')
      .eq('entity_id', sessionId)
      .order('created_at', { ascending: true }),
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
  const jobMap = new Map((orgMembers ?? []).map((m) => [m.user_id, m.job_title]));

  const attendeeItems: SessionAttendeeItem[] = (attendees ?? [])
    .map((a) => {
      const p = profileMap.get(a.user_id);
      return {
        sessionId: a.session_id,
        userId: a.user_id,
        fullName: p?.fullName ?? 'Team Member',
        avatarUrl: p?.avatarUrl ?? null,
        jobTitle: jobMap.get(a.user_id) ?? null,
        attendanceStatus: a.attendance_status,
        note: a.note,
      };
    })
    .sort((a, b) => a.fullName.localeCompare(b.fullName));

  const presenter = session.presenter_id ? profileMap.get(session.presenter_id) : undefined;
  const host = profileMap.get(session.host_id);

  return {
    id: session.id,
    title: session.title,
    sessionKind: session.session_kind,
    status: session.status,
    scheduledAt: session.scheduled_at,
    durationMinutes: session.duration_minutes,
    locationOrLink: session.location_or_link,
    projectId: session.project_id,
    projectName: project?.name ?? null,
    projectCode: project?.code ?? null,
    presenterId: session.presenter_id,
    presenterName: presenter?.fullName ?? null,
    presenterAvatarUrl: presenter?.avatarUrl ?? null,
    hostId: session.host_id,
    hostName: host?.fullName ?? 'Team Member',
    topicSummary: session.topic_summary,
    agenda: session.agenda,
    notes: session.notes,
    learningOutcomes: session.learning_outcomes,
    outcomesPublishedAt: session.outcomes_published_at,
    attendeeCount: attendeeItems.length,
    presentCount: attendeeItems.filter((a) => a.attendanceStatus === 'present').length,
    attendees: attendeeItems,
    attachments: (attachments ?? []).map((a) => ({
      id: a.id,
      entityType: 'team_session',
      entityId: a.entity_id,
      kind: a.kind,
      title: a.title,
      externalUrl: a.external_url,
      mimeType: a.mime_type,
      sizeBytes: a.size_bytes,
      uploadedBy: a.uploaded_by,
      uploadedByName: profileMap.get(a.uploaded_by)?.fullName ?? 'Team Member',
      createdAt: a.created_at,
    })),
    comments: (comments ?? []).map((c) => {
      const cAuthor = profileMap.get(c.author_id);
      return {
        id: c.id,
        entityType: 'team_session',
        entityId: c.entity_id,
        parentCommentId: c.parent_comment_id,
        authorId: c.author_id,
        authorName: cAuthor?.fullName ?? 'Team Member',
        authorAvatarUrl: cAuthor?.avatarUrl ?? null,
        body: c.deleted_at ? 'Comment removed.' : c.body,
        deletedAt: c.deleted_at,
        createdAt: c.created_at,
      };
    }),
  };
}

export async function listTopicSuggestions(
  orgId: string,
  callerUserId: string,
  canSeeGuestContacts: boolean,
): Promise<TopicSuggestionItem[]> {
  const supabase = await createServerSupabaseClient();
  const [{ data: rows }, { data: profiles }] = await Promise.all([
    supabase
      .from('session_topic_suggestions')
      .select(
        'id, suggested_by, title, description, suggestion_type, guest_name, guest_expertise, guest_contact, status, converted_session_id, created_at',
      )
      .eq('org_id', orgId)
      .order('created_at', { ascending: false }),
    supabase.from('profiles').select('id, full_name, avatar_path'),
  ]);

  if (!rows || rows.length === 0) return [];

  const suggestionIds = rows.map((r) => r.id);
  const { data: upvotes } = await supabase
    .from('reactions')
    .select('entity_id, user_id')
    .eq('entity_type', 'session_topic_suggestion')
    .eq('reaction', 'thumbs_up')
    .in('entity_id', suggestionIds);

  const upvoteMap = new Map<string, { count: number; mine: boolean }>();
  for (const u of upvotes ?? []) {
    const cur = upvoteMap.get(u.entity_id) ?? { count: 0, mine: false };
    cur.count += 1;
    if (u.user_id === callerUserId) cur.mine = true;
    upvoteMap.set(u.entity_id, cur);
  }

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

  return rows.map((s) => {
    const author = profileMap.get(s.suggested_by);
    const votes = upvoteMap.get(s.id) ?? { count: 0, mine: false };
    // CRITICAL: Project guest_contact ONLY to the suggester or authorized management roles.
    const visibleGuestContact =
      canSeeGuestContacts || s.suggested_by === callerUserId ? s.guest_contact : null;
    return {
      id: s.id,
      suggestedBy: s.suggested_by,
      suggestedByName: author?.fullName ?? 'Team Member',
      suggestedByAvatarUrl: author?.avatarUrl ?? null,
      title: s.title,
      description: s.description,
      suggestionType: s.suggestion_type,
      guestName: s.guest_name,
      guestExpertise: s.guest_expertise,
      guestContact: visibleGuestContact,
      status: s.status,
      convertedSessionId: s.converted_session_id,
      upvoteCount: votes.count,
      upvotedByMe: votes.mine,
      createdAt: s.created_at,
    };
  });
}

export async function getOverviewLearningAndCadence(
  orgId: string,
  userId: string,
  timezone: string,
  weeklyMeetingTarget: number,
): Promise<OverviewLearningAndCadence> {
  const supabase = await createServerSupabaseClient();
  const { startUtc, endUtc } = getCurrentWeekUtcBounds(timezone);
  const nowIso = new Date().toISOString();

  const [
    { count: weeklyMeetingsCount },
    { data: nextFridayRow },
    { data: learningRows },
    { data: goalRows },
    { data: profiles },
  ] = await Promise.all([
    supabase
      .from('team_sessions')
      .select('id', { count: 'exact', head: true })
      .eq('org_id', orgId)
      .eq('session_kind', 'team_meeting')
      .neq('status', 'cancelled')
      .gte('scheduled_at', startUtc)
      .lt('scheduled_at', endUtc),
    supabase
      .from('team_sessions')
      .select('id, title, scheduled_at, presenter_id')
      .eq('org_id', orgId)
      .eq('session_kind', 'friday_sharing')
      .eq('status', 'scheduled')
      .gte('scheduled_at', nowIso)
      .order('scheduled_at', { ascending: true })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('learning_records')
      .select('id, user_id, title, record_type, learned_on')
      .eq('org_id', orgId)
      .eq('is_shared', true)
      .order('learned_on', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(4),
    supabase
      .from('member_goals')
      .select('id, title, goal_type, status, target_date')
      .eq('org_id', orgId)
      .eq('user_id', userId)
      .eq('status', 'active')
      .order('target_date', { ascending: true, nullsFirst: false })
      .limit(4),
    supabase.from('profiles').select('id, full_name'),
  ]);

  const nameMap = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));

  return {
    weeklyMeetingsCount: weeklyMeetingsCount ?? 0,
    weeklyMeetingTarget,
    nextFridaySession: nextFridayRow
      ? {
          id: nextFridayRow.id,
          title: nextFridayRow.title,
          scheduledAt: nextFridayRow.scheduled_at,
          presenterName: nextFridayRow.presenter_id
            ? (nameMap.get(nextFridayRow.presenter_id) ?? null)
            : null,
        }
      : null,
    recentSharedLearning: (learningRows ?? []).map((l) => ({
      id: l.id,
      title: l.title,
      recordType: l.record_type,
      authorName: nameMap.get(l.user_id) ?? 'Team Member',
      learnedOn: l.learned_on,
    })),
    myActiveGoals: (goalRows ?? []).map((g) => ({
      id: g.id,
      title: g.title,
      goalType: g.goal_type,
      status: g.status,
      targetDate: g.target_date,
    })),
  };
}
