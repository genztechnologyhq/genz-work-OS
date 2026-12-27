import { createAvatarUrlMap } from '@/lib/auth/avatars';
import type { ActivityEventType, ReactionType } from '@/lib/auth/permissions';
import type { Database, Json } from '@/lib/supabase/database.types';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export type ActivityReactionSummary = {
  reaction: ReactionType;
  count: number;
  reactedByMe: boolean;
};

export type ActivityCommentPreview = {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  body: string;
  editedAt?: string | null;
  createdAt: string;
};

export type ActivityAttachmentPreview = {
  id: string;
  kind: 'file' | 'link';
  title: string;
  mimeType: string | null;
  externalUrl: string | null;
};

export type ActivityFeedItem = {
  id: string;
  actorId: string | null;
  actorName: string;
  actorAvatarUrl: string | null;
  eventType: ActivityEventType;
  projectId: string | null;
  projectName: string | null;
  projectCode: string | null;
  entityType: Database['public']['Enums']['entity_type'];
  entityId: string;
  summary: string;
  metadata: Record<string, Json | undefined>;
  createdAt: string;
  href: string | null;
  attachments: ActivityAttachmentPreview[];
  reactions: ActivityReactionSummary[];
  comments: ActivityCommentPreview[];
};

export type ActivityFilterParams = {
  projectId?: string;
  actorId?: string;
  eventType?: ActivityEventType;
  cursorCreatedAt?: string;
  cursorId?: string;
  limit?: number;
};

export type ActivityFeedPage = {
  items: ActivityFeedItem[];
  nextCursor: { createdAt: string; id: string } | null;
};

function computeEntityHref(
  entityType: string,
  entityId: string,
  projectId: string | null,
): string | null {
  if (entityType === 'knowledge_article') {
    return `/knowledge/${entityId}`;
  }
  if (entityType === 'work_journal') {
    return `/journal?scope=team`;
  }
  if (entityType === 'learning_record') {
    return `/learning`;
  }
  if (entityType === 'team_session') {
    return `/sessions/${entityId}`;
  }
  if (entityType === 'session_topic_suggestion') {
    return `/sessions?tab=suggestions`;
  }
  if (projectId && entityType === 'task') {
    return `/projects/${projectId}?tab=tasks&task=${entityId}`;
  }
  if (projectId && entityType === 'milestone') {
    return `/projects/${projectId}?tab=milestones`;
  }
  if (projectId) {
    return `/projects/${projectId}`;
  }
  return null;
}

export async function listActivityFeed(
  orgId: string,
  callerUserId: string,
  filters: ActivityFilterParams = {},
): Promise<ActivityFeedPage> {
  const limit = Math.min(Math.max(filters.limit ?? 20, 1), 50);
  const supabase = await createServerSupabaseClient();

  let query = supabase
    .from('activity_events')
    .select('*')
    .eq('org_id', orgId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit + 1);

  if (filters.projectId) query = query.eq('project_id', filters.projectId);
  if (filters.actorId) query = query.eq('actor_id', filters.actorId);
  if (filters.eventType) query = query.eq('event_type', filters.eventType);
  if (filters.cursorCreatedAt && filters.cursorId) {
    query = query.or(
      `created_at.lt.${filters.cursorCreatedAt},and(created_at.eq.${filters.cursorCreatedAt},id.lt.${filters.cursorId})`,
    );
  }

  const { data: rows } = await query;
  if (!rows || rows.length === 0) {
    return { items: [], nextCursor: null };
  }

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const eventIds = pageRows.map((r) => r.id);

  const journalIds = pageRows
    .filter((r) => r.entity_type === 'work_journal')
    .map((r) => r.entity_id);
  const articleIds = pageRows
    .filter((r) => r.entity_type === 'knowledge_article')
    .map((r) => r.entity_id);

  const [
    { data: profiles },
    { data: projects },
    { data: reactions },
    { data: comments },
    liveJournalsRes,
    liveArticlesRes,
    journalAttachmentsRes,
  ] = await Promise.all([
    supabase.from('profiles').select('id, full_name, avatar_path'),
    supabase.from('projects').select('id, name, code').eq('org_id', orgId),
    supabase
      .from('reactions')
      .select('entity_id, user_id, reaction')
      .eq('entity_type', 'activity_event')
      .in('entity_id', eventIds),
    supabase
      .from('comments')
      .select('id, entity_id, author_id, body, edited_at, created_at, deleted_at')
      .eq('entity_type', 'activity_event')
      .in('entity_id', eventIds)
      .is('deleted_at', null)
      .order('created_at', { ascending: true }),
    journalIds.length > 0
      ? supabase.from('work_journals').select('id, worked_on, accomplished').in('id', journalIds)
      : Promise.resolve({
          data: [] as Array<{ id: string; worked_on: string; accomplished: string | null }>,
        }),
    articleIds.length > 0
      ? supabase
          .from('knowledge_articles')
          .select('id, title, excerpt, search_text')
          .in('id', articleIds)
      : Promise.resolve({
          data: [] as Array<{
            id: string;
            title: string;
            excerpt: string | null;
            search_text: string;
          }>,
        }),
    journalIds.length > 0
      ? supabase
          .from('attachments')
          .select('id, entity_id, kind, title, mime_type, external_url')
          .eq('entity_type', 'work_journal')
          .in('entity_id', journalIds)
          .order('created_at', { ascending: true })
      : Promise.resolve({
          data: [] as Array<{
            id: string;
            entity_id: string;
            kind: 'file' | 'link';
            title: string;
            mime_type: string | null;
            external_url: string | null;
          }>,
        }),
  ]);

  const attachmentsByJournal = new Map<string, ActivityAttachmentPreview[]>();
  for (const att of journalAttachmentsRes.data ?? []) {
    const list = attachmentsByJournal.get(att.entity_id) ?? [];
    list.push({
      id: att.id,
      kind: att.kind,
      title: att.title,
      mimeType: att.mime_type,
      externalUrl: att.external_url,
    });
    attachmentsByJournal.set(att.entity_id, list);
  }

  const liveJournalMap = new Map(
    (liveJournalsRes.data ?? []).map((j) => [
      j.id,
      (j.accomplished?.trim() || j.worked_on.trim()).slice(0, 180),
    ]),
  );
  const liveArticleMap = new Map(
    (liveArticlesRes.data ?? []).map((a) => [
      a.id,
      {
        title: a.title,
        excerpt: (a.excerpt?.trim() || a.search_text.trim()).slice(0, 180),
      },
    ]),
  );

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

  const reactionsByEvent = new Map<string, Map<ReactionType, { count: number; mine: boolean }>>();
  for (const r of reactions ?? []) {
    const inner = reactionsByEvent.get(r.entity_id) ?? new Map();
    const cur = inner.get(r.reaction) ?? { count: 0, mine: false };
    cur.count += 1;
    if (r.user_id === callerUserId) cur.mine = true;
    inner.set(r.reaction, cur);
    reactionsByEvent.set(r.entity_id, inner);
  }

  const commentsByEvent = new Map<string, ActivityCommentPreview[]>();
  for (const c of comments ?? []) {
    const author = profileMap.get(c.author_id);
    const list = commentsByEvent.get(c.entity_id) ?? [];
    list.push({
      id: c.id,
      authorId: c.author_id,
      authorName: author?.fullName ?? 'Team Member',
      authorAvatarUrl: author?.avatarUrl ?? null,
      body: c.body,
      editedAt: c.edited_at,
      createdAt: c.created_at,
    });
    commentsByEvent.set(c.entity_id, list);
  }

  const items: ActivityFeedItem[] = pageRows.map((row) => {
    const metadata =
      row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
        ? (row.metadata as Record<string, Json | undefined>)
        : {};
    const actor = row.actor_id ? profileMap.get(row.actor_id) : undefined;
    const project = row.project_id ? projectMap.get(row.project_id) : undefined;
    const reactionMap = reactionsByEvent.get(row.id);

    const metaProjectName =
      typeof metadata.project_name === 'string' ? metadata.project_name : null;
    const metaProjectCode =
      typeof metadata.project_code === 'string' ? metadata.project_code : null;

    const liveJournalExcerpt =
      row.entity_type === 'work_journal' ? liveJournalMap.get(row.entity_id) : undefined;
    const liveArticle =
      row.entity_type === 'knowledge_article' ? liveArticleMap.get(row.entity_id) : undefined;
    const mergedMetadata: Record<string, Json | undefined> = { ...metadata };
    if (liveJournalExcerpt) {
      mergedMetadata.excerpt = liveJournalExcerpt;
    } else if (liveArticle?.excerpt) {
      mergedMetadata.excerpt = liveArticle.excerpt;
    }
    const displaySummary =
      liveArticle && row.event_type === 'knowledge.published'
        ? `${actor?.fullName ?? row.actor_name_snapshot} published "${liveArticle.title}" in the Knowledge Hub.`
        : row.summary;

    return {
      id: row.id,
      actorId: row.actor_id,
      actorName: actor?.fullName ?? row.actor_name_snapshot,
      actorAvatarUrl: actor?.avatarUrl ?? null,
      eventType: row.event_type,
      projectId: row.project_id,
      projectName: project?.name ?? metaProjectName,
      projectCode: project?.code ?? metaProjectCode,
      entityType: row.entity_type,
      entityId: row.entity_id,
      summary: displaySummary,
      metadata: mergedMetadata,
      createdAt: row.created_at,
      href: computeEntityHref(row.entity_type, row.entity_id, row.project_id),
      attachments:
        row.entity_type === 'work_journal'
          ? (attachmentsByJournal.get(row.entity_id) ?? [])
          : [],
      reactions: reactionMap
        ? Array.from(reactionMap.entries()).map(([reaction, info]) => ({
            reaction,
            count: info.count,
            reactedByMe: info.mine,
          }))
        : [],
      comments: commentsByEvent.get(row.id) ?? [],
    };
  });

  const last = pageRows[pageRows.length - 1];
  return {
    items,
    nextCursor: hasMore && last ? { createdAt: last.created_at, id: last.id } : null,
  };
}
