'use client';

import { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BookOpen, ChevronDown, Loader2, Plus, Search } from 'lucide-react';
import { toast } from 'sonner';

import { RichTextEditor } from '@/components/editor/rich-text-editor';
import { EmptyState } from '@/components/shared/empty-state';
import { UserAvatar } from '@/components/shared/user-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { saveKnowledgeArticleAction } from '@/features/knowledge/actions';
import type { KnowledgeArticleListItem } from '@/features/knowledge/queries';
import {
  ARTICLE_STATUS_LABELS,
  KNOWLEDGE_CATEGORIES,
  KNOWLEDGE_CATEGORY_LABELS,
  type ArticleStatus,
  type KnowledgeCategory,
} from '@/lib/auth/permissions';
import { formatRelativeTime } from '@/lib/dates';
import { EMPTY_TIPTAP_DOC, type TipTapNode } from '@/lib/tiptap';
import { cn } from '@/lib/utils';

interface KnowledgeClientProps {
  articles: KnowledgeArticleListItem[];
  projects: Array<{ id: string; name: string; code: string }>;
  currentUserId: string;
}

export function KnowledgeClient({ articles, projects, currentUserId }: KnowledgeClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [tab, setTab] = useState<'published' | 'drafts'>('published');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [projectFilter, setProjectFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [showMore, setShowMore] = useState(false);

  // New article state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<KnowledgeCategory>('documentation');
  const [projectId, setProjectId] = useState('none');
  const [excerpt, setExcerpt] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [content, setContent] = useState<TipTapNode>(EMPTY_TIPTAP_DOC);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return articles.filter((a) => {
      if (tab === 'published' && a.status !== 'published') return false;
      if (tab === 'drafts' && !(a.status === 'draft' && a.authorId === currentUserId)) return false;
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      if (projectFilter !== 'all' && a.projectId !== projectFilter) return false;
      if (!needle) return true;
      return (
        a.title.toLowerCase().includes(needle) ||
        (a.excerpt ?? '').toLowerCase().includes(needle) ||
        a.searchText.toLowerCase().includes(needle) ||
        a.tags.some((t) => t.toLowerCase().includes(needle))
      );
    });
  }, [articles, tab, query, categoryFilter, projectFilter, currentUserId]);

  const publishedCount = articles.filter((a) => a.status === 'published').length;
  const myDraftCount = articles.filter(
    (a) => a.status === 'draft' && a.authorId === currentUserId,
  ).length;

  const handleCreate = (status: ArticleStatus) => {
    const tags = tagsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    startTransition(async () => {
      const result = await saveKnowledgeArticleAction({
        title,
        category,
        projectId: projectId === 'none' ? null : projectId,
        excerpt,
        content,
        tags,
        status,
      });

      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      setCreateOpen(false);
      setTitle('');
      setExcerpt('');
      setTagsRaw('');
      setContent(EMPTY_TIPTAP_DOC);
      toast.success(
        status === 'published' ? 'Article published to Knowledge Hub!' : 'Draft saved.',
      );
      router.push(`/knowledge/${result.data.id}`);
      router.refresh();
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={tab} onValueChange={(v) => setTab(v as 'published' | 'drafts')}>
          <TabsList>
            <TabsTrigger value="published">Published ({publishedCount})</TabsTrigger>
            <TabsTrigger value="drafts">My Drafts ({myDraftCount})</TabsTrigger>
          </TabsList>
        </Tabs>

        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="size-4" />
          New article
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1 max-w-sm">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search docs, ADRs, troubleshooting, tags..."
            className="h-9 pl-9"
          />
        </div>

        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="h-9 w-48 text-xs">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {KNOWLEDGE_CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>
                {KNOWLEDGE_CATEGORY_LABELS[c]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={projectFilter} onValueChange={setProjectFilter}>
          <SelectTrigger className="h-9 w-44 text-xs">
            <SelectValue placeholder="Project" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All projects</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={tab === 'published' ? 'No shared articles yet' : 'No drafts yet'}
          description="Document architecture decisions, troubleshooting fixes, tutorials, and best practices so team knowledge compounds."
          action={
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" />
              Write first article
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((article) => (
            <Link
              key={article.id}
              href={`/knowledge/${article.id}`}
              className="bg-card hover:border-foreground/25 group flex h-full flex-col justify-between gap-4 rounded-xl border p-5 transition-colors"
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="brand" className="text-[10px]">
                    {KNOWLEDGE_CATEGORY_LABELS[article.category]}
                  </Badge>
                  {article.status !== 'published' ? (
                    <Badge variant="warning" className="text-[10px]">
                      {ARTICLE_STATUS_LABELS[article.status]}
                    </Badge>
                  ) : null}
                  {article.projectCode ? (
                    <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 font-mono text-[10px]">
                      {article.projectCode}
                    </span>
                  ) : null}
                </div>

                <h2 className="group-hover:text-brand line-clamp-2 text-base font-semibold tracking-tight transition-colors">
                  {article.title}
                </h2>

                {article.excerpt ? (
                  <p className="text-muted-foreground line-clamp-2 text-xs leading-relaxed">
                    {article.excerpt}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2.5 border-t pt-3">
                {article.tags.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {article.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 text-[10px]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                ) : null}

                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <UserAvatar
                      name={article.authorName}
                      src={article.authorAvatarUrl}
                      size="sm"
                      className="size-5 text-[9px]"
                    />
                    {article.authorName}
                  </span>
                  <span>{formatRelativeTime(article.updatedAt)}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New Knowledge Hub article</DialogTitle>
            <DialogDescription>
              Publishing shares this resource across authorized GenZ teammates and highlights it in
              the Activity Feed.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid gap-2.5 sm:grid-cols-3">
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="art-title" className="text-[11px]">
                  Title
                </Label>
                <Input
                  id="art-title"
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Offline Sync Strategy"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">Category</Label>
                <Select value={category} onValueChange={(v) => setCategory(v as KnowledgeCategory)}>
                  <SelectTrigger className="h-10 text-xs">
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
            </div>

            <div className="space-y-1">
              <Label className="text-[11px]">Content</Label>
              <RichTextEditor value={content} onChange={setContent} minHeightClass="min-h-40" />
            </div>

            <button
              type="button"
              onClick={() => setShowMore((prev) => !prev)}
              className="text-genz-accent hover:text-genz-accent-hover inline-flex cursor-pointer items-center gap-1 text-xs font-medium transition-[color] duration-150"
            >
              <ChevronDown
                className={cn(
                  'size-3.5 transition-transform duration-150',
                  showMore && 'rotate-180',
                )}
              />
              {showMore ? 'Hide details' : 'More options (project, summary, tags)'}
            </button>

            {showMore ? (
              <div className="border-genz-border-subtle bg-genz-stone/40 space-y-3 rounded-2xl border p-4">
                <div className="space-y-1">
                  <Label className="text-[11px]">Project (optional)</Label>
                  <Select value={projectId} onValueChange={setProjectId}>
                    <SelectTrigger className="h-9 text-xs">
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

                <div className="space-y-1">
                  <Label htmlFor="art-excerpt" className="text-[11px]">
                    Summary (optional)
                  </Label>
                  <Input
                    id="art-excerpt"
                    value={excerpt}
                    onChange={(e) => setExcerpt(e.target.value)}
                    placeholder="Short summary for cards..."
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="art-tags" className="text-[11px]">
                    Tags (comma-separated)
                  </Label>
                  <Input
                    id="art-tags"
                    value={tagsRaw}
                    onChange={(e) => setTagsRaw(e.target.value)}
                    placeholder="flutter, architecture"
                    className="h-9 text-xs"
                  />
                </div>
              </div>
            ) : null}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button
              variant="secondary"
              disabled={isPending || !title.trim()}
              onClick={() => handleCreate('draft')}
            >
              Save draft
            </Button>
            <Button disabled={isPending || !title.trim()} onClick={() => handleCreate('published')}>
              {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              Publish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
