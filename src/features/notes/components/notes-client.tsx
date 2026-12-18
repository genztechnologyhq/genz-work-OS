'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  BookOpen,
  ExternalLink,
  Loader2,
  Lock,
  Pin,
  Plus,
  Search,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';

import { RichTextEditor } from '@/components/editor/rich-text-editor';
import { RichTextViewer } from '@/components/editor/rich-text-viewer';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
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
import {
  copyNoteToKnowledgeDraftAction,
  deletePersonalNoteAction,
  savePersonalNoteAction,
  togglePinPersonalNoteAction,
} from '@/features/notes/actions';
import type { PersonalNoteItem } from '@/features/notes/queries';
import { AttachmentsPanel } from '@/features/projects/components/attachments-panel';
import {
  KNOWLEDGE_CATEGORIES,
  KNOWLEDGE_CATEGORY_LABELS,
  NOTE_TYPE_LABELS,
  NOTE_TYPES,
  type KnowledgeCategory,
  type NoteType,
} from '@/lib/auth/permissions';
import { formatRelativeTime } from '@/lib/dates';
import { EMPTY_TIPTAP_DOC, sanitizeTipTapDoc, type TipTapNode } from '@/lib/tiptap';

interface NotesClientProps {
  notes: PersonalNoteItem[];
  projects: Array<{ id: string; name: string; code: string }>;
}

export function NotesClient({ notes, projects }: NotesClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(notes[0]?.id ?? null);
  const [creating, setCreating] = useState(false);

  // Editor state
  const activeNote = notes.find((n) => n.id === selectedId) ?? null;
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState('');
  const [noteType, setNoteType] = useState<NoteType>('note');
  const [content, setContent] = useState<TipTapNode>(EMPTY_TIPTAP_DOC);
  const [bookmarkUrl, setBookmarkUrl] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');

  // Dialogs
  const [deleteTarget, setDeleteTarget] = useState<PersonalNoteItem | null>(null);
  const [publishOpen, setPublishOpen] = useState(false);
  const [pubCategory, setPubCategory] = useState<KnowledgeCategory>('documentation');
  const [pubProjectId, setPubProjectId] = useState('none');
  const [pubExcerpt, setPubExcerpt] = useState('');

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return notes.filter((n) => {
      if (typeFilter !== 'all' && n.noteType !== typeFilter) return false;
      if (!needle) return true;
      return (
        n.title.toLowerCase().includes(needle) ||
        n.searchText.toLowerCase().includes(needle) ||
        n.tags.some((t) => t.toLowerCase().includes(needle))
      );
    });
  }, [notes, query, typeFilter]);

  const startNewNote = () => {
    setCreating(true);
    setEditing(true);
    setTitle('');
    setNoteType('note');
    setContent(EMPTY_TIPTAP_DOC);
    setBookmarkUrl('');
    setTagsRaw('');
  };

  const startEditNote = (note: PersonalNoteItem) => {
    setCreating(false);
    setSelectedId(note.id);
    setEditing(true);
    setTitle(note.title);
    setNoteType(note.noteType);
    setContent(sanitizeTipTapDoc(note.content));
    setBookmarkUrl(note.bookmarkUrl ?? '');
    setTagsRaw(note.tags.join(', '));
  };

  const handleSave = () => {
    const tags = tagsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    startTransition(async () => {
      const result = await savePersonalNoteAction({
        id: creating ? undefined : (activeNote?.id ?? undefined),
        title,
        noteType,
        content,
        bookmarkUrl,
        tags,
      });

      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      toast.success(creating ? 'Private note created.' : 'Private note saved.');
      setCreating(false);
      setEditing(false);
      setSelectedId(result.data.id);
      router.refresh();
    });
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    startTransition(async () => {
      const result = await deletePersonalNoteAction(deleteTarget.id);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setDeleteTarget(null);
      if (selectedId === deleteTarget.id) setSelectedId(null);
      setEditing(false);
      toast.success('Private note deleted.');
      router.refresh();
    });
  };

  const handlePublishCopy = () => {
    if (!activeNote) return;
    startTransition(async () => {
      const result = await copyNoteToKnowledgeDraftAction({
        noteId: activeNote.id,
        category: pubCategory,
        projectId: pubProjectId === 'none' ? null : pubProjectId,
        excerpt: pubExcerpt,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setPublishOpen(false);
      setPubExcerpt('');
      toast.success('Copied to a new Knowledge Hub draft. Your original note remains private.');
      router.push(`/knowledge/${result.data.articleId}`);
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-muted/40 text-muted-foreground flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs">
        <span className="inline-flex items-center gap-2">
          <Lock className="size-3.5 shrink-0" />
          Strictly private — enforced by owner-only Postgres RLS. Not even Founder / Admin can read
          your personal notes.
        </span>
        <Button size="sm" onClick={startNewNote}>
          <Plus className="size-3.5" />
          New note
        </Button>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Sidebar list */}
        <div className="space-y-3 lg:col-span-1">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2" />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search private notes..."
                className="h-8 pl-8 text-xs"
              />
            </div>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="h-8 w-28 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {NOTE_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {NOTE_TYPE_LABELS[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {filtered.length === 0 ? (
            <div className="bg-card rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground">
              {notes.length === 0
                ? 'Create your first scratch note, technical note, idea, or bookmark.'
                : 'No notes match your search.'}
            </div>
          ) : (
            <div className="space-y-1.5">
              {filtered.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    setCreating(false);
                    setEditing(false);
                    setSelectedId(n.id);
                  }}
                  className={
                    selectedId === n.id && !creating
                      ? 'border-primary bg-card w-full cursor-pointer space-y-1 rounded-lg border p-3 text-left shadow-xs'
                      : 'bg-card hover:border-foreground/25 w-full cursor-pointer space-y-1 rounded-lg border p-3 text-left transition-colors'
                  }
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="truncate text-sm font-medium">{n.title}</span>
                    {n.isPinned ? <Pin className="text-brand size-3.5 shrink-0" /> : null}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Badge variant="muted" className="text-[10px]">
                      {NOTE_TYPE_LABELS[n.noteType]}
                    </Badge>
                    <span>{formatRelativeTime(n.updatedAt)}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Main reading / editing pane */}
        <div className="lg:col-span-2">
          {editing ? (
            <div className="bg-card space-y-4 rounded-xl border p-6">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor="note-title" className="text-xs">
                    Title
                  </Label>
                  <Input
                    id="note-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Debugging Supabase RLS recursion..."
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Type</Label>
                  <Select value={noteType} onValueChange={(v) => setNoteType(v as NoteType)}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {NOTE_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {NOTE_TYPE_LABELS[t]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {noteType === 'bookmark' ? (
                <div className="space-y-1">
                  <Label htmlFor="note-url" className="text-xs">
                    Bookmark URL
                  </Label>
                  <Input
                    id="note-url"
                    type="url"
                    value={bookmarkUrl}
                    onChange={(e) => setBookmarkUrl(e.target.value)}
                    placeholder="https://..."
                  />
                </div>
              ) : null}

              <div className="space-y-1">
                <Label className="text-xs">Notes</Label>
                <RichTextEditor
                  value={content}
                  onChange={setContent}
                  minHeightClass="min-h-56"
                  placeholder="Write freely — only you can see this note..."
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="note-tags" className="text-xs">
                  Tags (comma-separated)
                </Label>
                <Input
                  id="note-tags"
                  value={tagsRaw}
                  onChange={(e) => setTagsRaw(e.target.value)}
                  placeholder="postgres, rls, flutter"
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setEditing(false);
                    setCreating(false);
                  }}
                >
                  Cancel
                </Button>
                <Button onClick={handleSave} disabled={isPending || !title.trim()}>
                  {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
                  Save note
                </Button>
              </div>
            </div>
          ) : activeNote ? (
            <div className="bg-card space-y-5 rounded-xl border p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Badge variant="muted">{NOTE_TYPE_LABELS[activeNote.noteType]}</Badge>
                    <span className="text-muted-foreground text-xs">
                      Updated {formatRelativeTime(activeNote.updatedAt)}
                    </span>
                  </div>
                  <h2 className="text-xl font-semibold tracking-tight">{activeNote.title}</h2>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      startTransition(async () => {
                        await togglePinPersonalNoteAction({
                          id: activeNote.id,
                          isPinned: !activeNote.isPinned,
                        });
                        router.refresh();
                      });
                    }}
                  >
                    <Pin className="size-3.5" />
                    {activeNote.isPinned ? 'Unpin' : 'Pin'}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setPublishOpen(true)}>
                    <BookOpen className="size-3.5" />
                    Copy to Knowledge Hub
                  </Button>
                  <Button size="sm" onClick={() => startEditNote(activeNote)}>
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => setDeleteTarget(activeNote)}
                    aria-label="Delete note"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>

              {activeNote.bookmarkUrl ? (
                <a
                  href={activeNote.bookmarkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand inline-flex items-center gap-1.5 text-sm hover:underline"
                >
                  {activeNote.bookmarkUrl}
                  <ExternalLink className="size-3.5" />
                </a>
              ) : null}

              <RichTextViewer content={activeNote.content} emptyLabel="Empty note." />

              {activeNote.tags.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 border-t pt-3">
                  {activeNote.tags.map((tag) => (
                    <Badge key={tag} variant="outline" className="text-[11px]">
                      #{tag}
                    </Badge>
                  ))}
                </div>
              ) : null}

              <div className="border-t pt-4">
                <AttachmentsPanel
                  entityType="personal_note"
                  entityId={activeNote.id}
                  attachments={activeNote.attachments}
                  canEdit
                />
              </div>
            </div>
          ) : (
            <EmptyState
              icon={StickyNote}
              title="Select or create a private note"
              description="Keep scratch thoughts, technical notes, ideas, research, and bookmarks strictly private until you choose to share a copy."
              action={
                <Button size="sm" onClick={startNewNote}>
                  <Plus className="size-4" />
                  New private note
                </Button>
              }
            />
          )}
        </div>
      </div>

      {/* Safe one-way copy dialog */}
      <Dialog open={publishOpen} onOpenChange={setPublishOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Copy to Knowledge Hub draft</DialogTitle>
            <DialogDescription>
              Creates an independent shared draft copy. Your original note remains private, and
              future edits to it will never affect the published article.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select
                value={pubCategory}
                onValueChange={(v) => setPubCategory(v as KnowledgeCategory)}
              >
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
              <Label>Linked project (optional)</Label>
              <Select value={pubProjectId} onValueChange={setPubProjectId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">General / Organization-wide</SelectItem>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.code} · {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pub-excerpt">Short summary (optional)</Label>
              <Input
                id="pub-excerpt"
                value={pubExcerpt}
                onChange={(e) => setPubExcerpt(e.target.value)}
                placeholder="One-line takeaway for teammates..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPublishOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handlePublishCopy} disabled={isPending}>
              {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              Create draft copy
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete private note?"
        description={`"${deleteTarget?.title ?? ''}" will be permanently removed. Any already-copied Knowledge Hub articles stay intact.`}
        confirmLabel="Delete"
        destructive
        pending={isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
