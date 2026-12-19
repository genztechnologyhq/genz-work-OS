'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, MessageSquare, Pencil, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { RichTextEditor } from '@/components/editor/rich-text-editor';
import { RichTextViewer } from '@/components/editor/rich-text-viewer';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { PageHeader } from '@/components/shared/page-header';
import { UserAvatar } from '@/components/shared/user-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  deleteKnowledgeArticleAction,
  saveKnowledgeArticleAction,
} from '@/features/knowledge/actions';
import type { KnowledgeArticleDetail } from '@/features/knowledge/queries';
import { AttachmentsPanel } from '@/features/projects/components/attachments-panel';
import { createCommentAction, deleteCommentAction } from '@/features/tasks/actions';
import {
  ARTICLE_STATUS_LABELS,
  KNOWLEDGE_CATEGORIES,
  KNOWLEDGE_CATEGORY_LABELS,
  type ArticleStatus,
  type KnowledgeCategory,
} from '@/lib/auth/permissions';
import { formatDateTimeInOrgZone, formatRelativeTime } from '@/lib/dates';
import { sanitizeTipTapDoc, type TipTapNode } from '@/lib/tiptap';

interface ArticleDetailClientProps {
  article: KnowledgeArticleDetail;
  projects: Array<{ id: string; name: string; code: string }>;
  currentUserId: string;
  canEdit: boolean;
  canDelete: boolean;
  orgTimezone: string;
  initialEditing?: boolean;
}

export function ArticleDetailClient({
  article,
  projects,
  currentUserId,
  canEdit,
  canDelete,
  orgTimezone,
  initialEditing = false,
}: ArticleDetailClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editing, setEditing] = useState(initialEditing);
  const [title, setTitle] = useState(article.title);
  const [category, setCategory] = useState<KnowledgeCategory>(article.category);
  const [projectId, setProjectId] = useState(article.projectId ?? 'none');
  const [excerpt, setExcerpt] = useState(article.excerpt ?? '');
  const [tagsRaw, setTagsRaw] = useState(article.tags.join(', '));
  const [content, setContent] = useState<TipTapNode>(sanitizeTipTapDoc(article.content));
  const [status, setStatus] = useState<ArticleStatus>(article.status);
  const [commentBody, setCommentBody] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);

  const handleSave = (overrideStatus?: ArticleStatus) => {
    const nextStatus = overrideStatus ?? status;
    const tags = tagsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    startTransition(async () => {
      const result = await saveKnowledgeArticleAction({
        id: article.id,
        title,
        category,
        projectId: projectId === 'none' ? null : projectId,
        excerpt,
        content,
        tags,
        status: nextStatus,
      });

      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      setStatus(nextStatus);
      setEditing(false);
      toast.success(
        nextStatus === 'published' && article.status !== 'published'
          ? 'Article published!'
          : 'Article saved.',
      );
      router.refresh();
    });
  };

  const handleDelete = () => {
    startTransition(async () => {
      const result = await deleteKnowledgeArticleAction(article.id);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success('Article deleted.');
      router.push('/knowledge');
      router.refresh();
    });
  };

  const handleComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentBody.trim()) return;
    startTransition(async () => {
      const result = await createCommentAction({
        entityType: 'knowledge_article',
        entityId: article.id,
        body: commentBody,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setCommentBody('');
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={article.title}
        description={`By ${article.authorName} · Last updated by ${article.updatedByName} (${formatDateTimeInOrgZone(article.updatedAt, orgTimezone)})`}
        badge={
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="brand">{KNOWLEDGE_CATEGORY_LABELS[article.category]}</Badge>
            <Badge variant={article.status === 'published' ? 'success' : 'warning'}>
              {ARTICLE_STATUS_LABELS[article.status]}
            </Badge>
            {article.projectCode ? (
              <Link href={`/projects/${article.projectId}`}>
                <Badge variant="outline" className="font-mono">
                  {article.projectCode}
                </Badge>
              </Link>
            ) : null}
          </div>
        }
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <Link href="/knowledge">
                <ArrowLeft className="size-3.5" />
                Knowledge Hub
              </Link>
            </Button>
            {canEdit && article.status === 'draft' ? (
              <Button size="sm" disabled={isPending} onClick={() => handleSave('published')}>
                Publish now
              </Button>
            ) : null}
            {canEdit ? (
              <Button variant="outline" size="sm" onClick={() => setEditing((prev) => !prev)}>
                <Pencil className="size-3.5" />
                {editing ? 'Cancel' : 'Edit'}
              </Button>
            ) : null}
            {canDelete ? (
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground hover:text-destructive"
                onClick={() => setDeleteOpen(true)}
                aria-label="Delete article"
              >
                <Trash2 className="size-4" />
              </Button>
            ) : null}
          </>
        }
      />

      {editing ? (
        <div className="bg-card space-y-4 rounded-xl border p-6">
          <div className="space-y-1.5">
            <Label htmlFor="ea-title">Title</Label>
            <Input id="ea-title" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={category} onValueChange={(v) => setCategory(v as KnowledgeCategory)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {KNOWLEDGE_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {KNOWLEDGE_CATEGORY_LABELS[c]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Project</Label>
              <Select value={projectId} onValueChange={setProjectId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">General / Org-wide</SelectItem>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.code} · {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as ArticleStatus)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="published">Published</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ea-excerpt">Summary</Label>
            <Input id="ea-excerpt" value={excerpt} onChange={(e) => setExcerpt(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Content</Label>
            <RichTextEditor value={content} onChange={setContent} minHeightClass="min-h-64" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ea-tags">Tags</Label>
            <Input id="ea-tags" value={tagsRaw} onChange={(e) => setTagsRaw(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button onClick={() => handleSave()} disabled={isPending}>
              {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              Save changes
            </Button>
          </div>
        </div>
      ) : (
        <article className="bg-card space-y-5 rounded-xl border p-6 sm:p-8">
          {article.excerpt ? (
            <p className="text-muted-foreground border-l-2 pl-4 text-sm leading-relaxed italic">
              {article.excerpt}
            </p>
          ) : null}
          <RichTextViewer content={article.content} emptyLabel="No content written yet." />
          {article.tags.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 border-t pt-4">
              {article.tags.map((tag) => (
                <Badge key={tag} variant="outline" className="text-xs">
                  #{tag}
                </Badge>
              ))}
            </div>
          ) : null}
        </article>
      )}

      <div className="bg-card rounded-xl border p-6">
        <AttachmentsPanel
          entityType="knowledge_article"
          entityId={article.id}
          attachments={article.attachments}
          canEdit={article.status === 'published' || article.authorId === currentUserId}
        />
      </div>

      <section className="bg-card space-y-4 rounded-xl border p-6">
        <div className="flex items-center gap-1.5">
          <MessageSquare className="text-muted-foreground size-4" />
          <h2 className="text-sm font-semibold">Discussion ({article.comments.length})</h2>
        </div>

        <div className="space-y-2.5">
          {article.comments.map((c) => (
            <div key={c.id} className="flex gap-2.5 rounded-lg border p-3">
              <UserAvatar name={c.authorName} src={c.authorAvatarUrl} size="sm" />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium">{c.authorName}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground text-[11px]">
                      {formatRelativeTime(c.createdAt)}
                    </span>
                    {!c.deletedAt && c.authorId === currentUserId ? (
                      <button
                        type="button"
                        onClick={() => {
                          startTransition(async () => {
                            await deleteCommentAction(c.id);
                            router.refresh();
                          });
                        }}
                        className="text-muted-foreground hover:text-destructive cursor-pointer"
                        aria-label="Delete comment"
                      >
                        <Trash2 className="size-3" />
                      </button>
                    ) : null}
                  </div>
                </div>
                <p className="text-sm whitespace-pre-wrap">{c.body}</p>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={handleComment} className="flex gap-2">
          <Input
            value={commentBody}
            onChange={(e) => setCommentBody(e.target.value)}
            placeholder="Ask a question or add a note..."
          />
          <Button type="submit" size="sm" disabled={isPending || !commentBody.trim()}>
            <Send className="size-3.5" />
            Post
          </Button>
        </form>
      </section>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete article?"
        description={`"${article.title}" will be permanently removed.`}
        confirmLabel="Delete"
        destructive
        pending={isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
