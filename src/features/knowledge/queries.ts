import { createAvatarUrlMap } from '@/lib/auth/avatars';
import type { ArticleStatus, KnowledgeCategory } from '@/lib/auth/permissions';
import type { Json } from '@/lib/supabase/database.types';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { AttachmentItem } from '@/features/projects/queries';
import type { CommentItem } from '@/features/tasks/queries';

export type KnowledgeArticleListItem = {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  projectId: string | null;
  projectName: string | null;
  projectCode: string | null;
  title: string;
  slug: string;
  category: KnowledgeCategory;
  tags: string[];
  excerpt: string | null;
  searchText: string;
  status: ArticleStatus;
  publishedAt: string | null;
  updatedAt: string;
};

export type KnowledgeArticleDetail = KnowledgeArticleListItem & {
  content: Json;
  updatedByName: string;
  attachments: AttachmentItem[];
  comments: CommentItem[];
};

export async function listKnowledgeArticles(orgId: string): Promise<KnowledgeArticleListItem[]> {
  const supabase = await createServerSupabaseClient();
  // Explicitly omit source_note_id so private note provenance is never leaked to other members
  const [{ data: rows }, { data: profiles }, { data: projects }] = await Promise.all([
    supabase
      .from('knowledge_articles')
      .select(
        'id, author_id, project_id, title, slug, category, tags, excerpt, search_text, status, published_at, updated_at',
      )
      .eq('org_id', orgId)
      .order('updated_at', { ascending: false }),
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
    const author = profileMap.get(r.author_id);
    const project = r.project_id ? projectMap.get(r.project_id) : undefined;
    return {
      id: r.id,
      authorId: r.author_id,
      authorName: author?.fullName ?? 'Team Member',
      authorAvatarUrl: author?.avatarUrl ?? null,
      projectId: r.project_id,
      projectName: project?.name ?? null,
      projectCode: project?.code ?? null,
      title: r.title,
      slug: r.slug,
      category: r.category,
      tags: r.tags,
      excerpt: r.excerpt,
      searchText: r.search_text,
      status: r.status,
      publishedAt: r.published_at,
      updatedAt: r.updated_at,
    };
  });
}

export async function getKnowledgeArticleById(
  orgId: string,
  articleId: string,
): Promise<KnowledgeArticleDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(articleId)) return null;
  const supabase = await createServerSupabaseClient();

  const { data: article } = await supabase
    .from('knowledge_articles')
    .select(
      'id, author_id, updated_by, project_id, title, slug, category, tags, excerpt, content, search_text, status, published_at, updated_at',
    )
    .eq('id', articleId)
    .eq('org_id', orgId)
    .maybeSingle();

  if (!article) return null;

  const [{ data: profiles }, { data: project }, { data: attachments }, { data: comments }] =
    await Promise.all([
      supabase.from('profiles').select('id, full_name, avatar_path'),
      article.project_id
        ? supabase
            .from('projects')
            .select('id, name, code')
            .eq('id', article.project_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      supabase
        .from('attachments')
        .select('*')
        .eq('entity_type', 'knowledge_article')
        .eq('entity_id', articleId)
        .order('created_at', { ascending: false }),
      supabase
        .from('comments')
        .select('*')
        .eq('entity_type', 'knowledge_article')
        .eq('entity_id', articleId)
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

  const author = profileMap.get(article.author_id);

  return {
    id: article.id,
    authorId: article.author_id,
    authorName: author?.fullName ?? 'Team Member',
    authorAvatarUrl: author?.avatarUrl ?? null,
    updatedByName: profileMap.get(article.updated_by)?.fullName ?? 'Team Member',
    projectId: article.project_id,
    projectName: project?.name ?? null,
    projectCode: project?.code ?? null,
    title: article.title,
    slug: article.slug,
    category: article.category,
    tags: article.tags,
    excerpt: article.excerpt,
    content: article.content,
    searchText: article.search_text,
    status: article.status,
    publishedAt: article.published_at,
    updatedAt: article.updated_at,
    attachments: (attachments ?? []).map((a) => ({
      id: a.id,
      entityType: 'knowledge_article',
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
        entityType: 'knowledge_article',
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
