'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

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
import { Textarea } from '@/components/ui/textarea';
import { deleteLearningRecordAction, saveSharedResourceAction } from '@/features/learning/actions';
import type { LearningRecordItem } from '@/features/learning/queries';
import {
  LEARNING_RECORD_TYPE_LABELS,
  LEARNING_RECORD_TYPES,
  type LearningRecordType,
} from '@/lib/auth/permissions';
import { formatDateOnly } from '@/lib/dates';
import { cn } from '@/lib/utils';

const QUICK_TOPIC_TAGS = [
  'backend',
  'frontend',
  'mobile',
  'ui/ux',
  'full-stack',
  'ivr',
  'agronomy',
  'product',
] as const;

function getHostnameLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'link';
  }
}

function isAutoFallbackSummary(summary: string): boolean {
  return /^Shared .+ resource\.$/i.test(summary.trim());
}

interface ResourcesClientProps {
  resources: LearningRecordItem[];
  currentUserId: string;
  todayIso: string;
}

export function ResourcesClient({ resources, currentUserId, todayIso }: ResourcesClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Quick-share form
  const [title, setTitle] = useState('');
  const [resourceUrl, setResourceUrl] = useState('');
  const [recordType, setRecordType] = useState<LearningRecordType>('course');
  const [description, setDescription] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [customTag, setCustomTag] = useState('');

  // Filtering
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | LearningRecordType>('all');
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Edit dialog
  const [editing, setEditing] = useState<LearningRecordItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editType, setEditType] = useState<LearningRecordType>('course');
  const [editDesc, setEditDesc] = useState('');
  const [editTagsRaw, setEditTagsRaw] = useState('');

  const availableTypes = useMemo(() => {
    const counts = new Map<LearningRecordType, number>();
    for (const r of resources) {
      counts.set(r.recordType, (counts.get(r.recordType) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [resources]);

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    for (const r of resources) {
      for (const tag of r.skillTags) set.add(tag.toLowerCase());
    }
    return Array.from(set).sort();
  }, [resources]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return resources.filter((r) => {
      if (typeFilter !== 'all' && r.recordType !== typeFilter) return false;
      if (tagFilter && !r.skillTags.some((t) => t.toLowerCase() === tagFilter)) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q) ||
        (r.resourceUrl ?? '').toLowerCase().includes(q) ||
        r.authorName.toLowerCase().includes(q) ||
        r.skillTags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [resources, query, typeFilter, tagFilter]);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag],
    );
  };

  const addCustomTag = () => {
    const cleaned = customTag.trim().toLowerCase();
    if (!cleaned) return;
    if (!selectedTags.includes(cleaned) && selectedTags.length < 12) {
      setSelectedTags((prev) => [...prev, cleaned]);
    }
    setCustomTag('');
  };

  const handleShare = (e: React.FormEvent) => {
    e.preventDefault();
    const extraTags = customTag
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    const mergedTags = Array.from(new Set([...selectedTags, ...extraTags])).slice(0, 12);

    startTransition(async () => {
      const result = await saveSharedResourceAction({
        title,
        resourceUrl,
        recordType,
        description,
        skillTags: mergedTags,
        learnedOn: todayIso,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setTitle('');
      setResourceUrl('');
      setDescription('');
      setSelectedTags([]);
      setCustomTag('');
      toast.success('Shared with the team.');
      router.refresh();
    });
  };

  const openEdit = (item: LearningRecordItem) => {
    setEditing(item);
    setEditTitle(item.title);
    setEditUrl(item.resourceUrl ?? '');
    setEditType(item.recordType);
    setEditDesc(isAutoFallbackSummary(item.summary) ? '' : item.summary);
    setEditTagsRaw(item.skillTags.join(', '));
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const tags = editTagsRaw
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 12);

    startTransition(async () => {
      const result = await saveSharedResourceAction({
        id: editing.id,
        title: editTitle,
        resourceUrl: editUrl,
        recordType: editType,
        description: editDesc,
        skillTags: tags,
        learnedOn: editing.learnedOn,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setEditing(null);
      toast.success('Resource updated.');
      router.refresh();
    });
  };

  const handleDelete = (item: LearningRecordItem) => {
    startTransition(async () => {
      const result = await deleteLearningRecordAction(item.id);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success('Resource removed.');
      router.refresh();
    });
  };

  const copyLink = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      toast.success('Link copied.');
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      toast.error('Copy failed — copy from the Open link instead.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Inline Quick-Share Form */}
      <form
        onSubmit={handleShare}
        className="bg-genz-surface border-genz-border-subtle space-y-3.5 rounded-2xl border p-5"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-genz-dark-text text-base font-bold tracking-[-0.02em]">
              Share a learning resource
            </h2>
            <p className="text-genz-muted text-xs">
              Drop a platform, course, doc, or video link so everyone finds it here instead of chat.
            </p>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <Label htmlFor="resource-title" className="sr-only">
              Title
            </Label>
            <Input
              id="resource-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title (e.g. Roadmap.sh, Flutter Docs)"
              required
            />
          </div>
          <div className="relative sm:col-span-5">
            <Label htmlFor="resource-url" className="sr-only">
              Link
            </Label>
            <Link2 className="text-genz-muted pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2" />
            <Input
              id="resource-url"
              type="text"
              inputMode="url"
              value={resourceUrl}
              onChange={(e) => setResourceUrl(e.target.value)}
              placeholder="https://..."
              className="pl-8 font-mono text-xs"
              required
            />
          </div>
          <div className="sm:col-span-2">
            <Button
              type="submit"
              className="w-full"
              disabled={isPending || !title.trim() || !resourceUrl.trim()}
            >
              {isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Plus className="size-4" />
              )}
              Share
            </Button>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-12">
          <div className="sm:col-span-3">
            <Select
              value={recordType}
              onValueChange={(v) => setRecordType(v as LearningRecordType)}
            >
              <SelectTrigger className="h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LEARNING_RECORD_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {LEARNING_RECORD_TYPE_LABELS[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-6">
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short note — why is this helpful? (optional)"
              className="h-9 text-xs"
            />
          </div>
          <div className="sm:col-span-3">
            <Input
              value={customTag}
              onChange={(e) => setCustomTag(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault();
                  addCustomTag();
                }
              }}
              placeholder="Add tag + Enter (optional)"
              className="h-9 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-genz-muted mr-1 text-[11px] font-medium">Topics:</span>
          {QUICK_TOPIC_TAGS.map((tag) => {
            const active = selectedTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                className={cn(
                  'cursor-pointer rounded-md border px-2 py-0.5 text-[11px] font-medium transition-[background-color,border-color,color]',
                  active
                    ? 'bg-brand-soft border-genz-border-lavender text-genz-accent'
                    : 'border-genz-border-subtle text-genz-body-secondary hover:border-genz-border-lavender hover:text-genz-dark-text',
                )}
              >
                {tag}
              </button>
            );
          })}
          {selectedTags
            .filter((t) => !(QUICK_TOPIC_TAGS as readonly string[]).includes(t))
            .map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                className="bg-brand-soft border-genz-border-lavender text-genz-accent inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium"
              >
                {tag}
                <X className="size-3" />
              </button>
            ))}
        </div>
      </form>

      {/* Search & Filters */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="text-genz-muted pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, link, note, tag, or who shared..."
              className="pl-8 text-xs"
            />
          </div>
          <div className="text-genz-muted font-mono text-[11px] tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'resource' : 'resources'}
          </div>
        </div>

        {(availableTypes.length > 0 || availableTags.length > 0) && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setTypeFilter('all');
                setTagFilter(null);
              }}
              className={cn(
                'cursor-pointer rounded-md border px-2.5 py-1 text-[11px] font-medium transition-[background-color,border-color,color]',
                typeFilter === 'all' && !tagFilter
                  ? 'bg-brand-soft border-genz-border-lavender text-genz-accent'
                  : 'border-genz-border-subtle text-genz-body-secondary hover:text-genz-dark-text',
              )}
            >
              All ({resources.length})
            </button>

            {availableTypes.map(([type, count]) => (
              <button
                key={type}
                type="button"
                onClick={() => setTypeFilter((prev) => (prev === type ? 'all' : type))}
                className={cn(
                  'cursor-pointer rounded-md border px-2.5 py-1 text-[11px] font-medium transition-[background-color,border-color,color]',
                  typeFilter === type
                    ? 'bg-brand-soft border-genz-border-lavender text-genz-accent'
                    : 'border-genz-border-subtle text-genz-body-secondary hover:text-genz-dark-text',
                )}
              >
                {LEARNING_RECORD_TYPE_LABELS[type]} ({count})
              </button>
            ))}

            {availableTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setTagFilter((prev) => (prev === tag ? null : tag))}
                className={cn(
                  'cursor-pointer rounded-md border px-2 py-1 font-mono text-[10px] transition-[background-color,border-color,color]',
                  tagFilter === tag
                    ? 'bg-brand-soft border-genz-border-lavender text-genz-accent'
                    : 'border-genz-border-subtle text-genz-muted hover:text-genz-dark-text',
                )}
              >
                #{tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Resource Library Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title={resources.length === 0 ? 'No shared resources yet' : 'No matching resources'}
          description={
            resources.length === 0
              ? 'Use the box above to share the first learning platform, course, documentation site, or video link with the team.'
              : 'Try clearing your search or filter pills.'
          }
        />
      ) : (
        <div className="grid gap-3.5 md:grid-cols-2">
          {filtered.map((item) => {
            const url = item.resourceUrl ?? '';
            const hostname = getHostnameLabel(url);
            const isOwner = item.userId === currentUserId;
            const showSummary =
              Boolean(item.summary.trim()) && !isAutoFallbackSummary(item.summary);

            return (
              <article
                key={item.id}
                className="bg-genz-surface border-genz-border-subtle hover:border-genz-border-lavender flex flex-col justify-between gap-3 rounded-xl border p-4 transition-[border-color]"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="brand" className="text-[10px]">
                        {LEARNING_RECORD_TYPE_LABELS[item.recordType]}
                      </Badge>
                      <span className="border-genz-border-subtle text-genz-muted inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px]">
                        <Globe className="size-2.5" />
                        {hostname}
                      </span>
                    </div>

                    {isOwner ? (
                      <div className="flex shrink-0 items-center gap-0.5">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-genz-muted hover:text-genz-dark-text size-7"
                          onClick={() => openEdit(item)}
                          aria-label="Edit resource"
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-genz-muted hover:text-destructive size-7"
                          disabled={isPending}
                          onClick={() => handleDelete(item)}
                          aria-label="Delete resource"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    ) : null}
                  </div>

                  <div>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-display text-genz-dark-text hover:text-genz-accent text-[15px] leading-snug font-bold tracking-[-0.02em] transition-[color]"
                    >
                      {item.title}
                    </a>
                    {showSummary ? (
                      <p className="text-genz-body-secondary mt-1 line-clamp-2 text-xs leading-relaxed">
                        {item.summary}
                      </p>
                    ) : null}
                  </div>

                  {item.skillTags.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {item.skillTags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setTagFilter((prev) => (prev === tag ? null : tag))}
                          className="bg-genz-stone/60 text-genz-muted hover:text-genz-accent cursor-pointer rounded px-1.5 py-0.5 font-mono text-[10px] transition-[color]"
                        >
                          #{tag}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="border-genz-border-subtle flex items-center justify-between gap-2 border-t pt-3">
                  <div className="text-genz-muted flex min-w-0 items-center gap-1.5 text-[11px]">
                    <UserAvatar
                      name={item.authorName}
                      src={item.authorAvatarUrl}
                      size="sm"
                      className="size-5 text-[9px]"
                    />
                    <span className="truncate">{item.authorName}</span>
                    <span>·</span>
                    <span className="shrink-0 tabular-nums">{formatDateOnly(item.learnedOn)}</span>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="text-genz-muted hover:text-genz-dark-text size-7"
                      onClick={() => void copyLink(item.id, url)}
                      aria-label="Copy link"
                      title="Copy link"
                    >
                      {copiedId === item.id ? (
                        <Check className="size-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="size-3.5" />
                      )}
                    </Button>
                    <Button variant="outline" size="sm" asChild className="h-7 px-2.5 text-xs">
                      <a href={url} target="_blank" rel="noopener noreferrer">
                        Open
                        <ExternalLink className="size-3" />
                      </a>
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Edit Resource Dialog */}
      <Dialog
        open={editing !== null}
        onOpenChange={(next) => (!next ? setEditing(null) : undefined)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit shared resource</DialogTitle>
            <DialogDescription>Update the title, link, type, note, or tags.</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveEdit} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="edit-res-title">Title</Label>
              <Input
                id="edit-res-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="edit-res-url">Link</Label>
              <Input
                id="edit-res-url"
                type="text"
                inputMode="url"
                value={editUrl}
                onChange={(e) => setEditUrl(e.target.value)}
                className="font-mono text-xs"
                required
              />
            </div>

            <div className="space-y-1">
              <Label>Type</Label>
              <Select value={editType} onValueChange={(v) => setEditType(v as LearningRecordType)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LEARNING_RECORD_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {LEARNING_RECORD_TYPE_LABELS[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="edit-res-desc">Short note (optional)</Label>
              <Textarea
                id="edit-res-desc"
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="min-h-20 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="edit-res-tags">Tags (comma-separated)</Label>
              <Input
                id="edit-res-tags"
                value={editTagsRaw}
                onChange={(e) => setEditTagsRaw(e.target.value)}
                placeholder="backend, flutter, ui/ux"
                className="text-xs"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isPending || !editTitle.trim() || !editUrl.trim()}
              >
                {isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Save changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
