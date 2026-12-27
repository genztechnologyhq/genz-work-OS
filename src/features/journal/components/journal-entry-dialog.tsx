'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ChevronDown, Loader2, Lock, Users } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { saveJournalEntryAction } from '@/features/journal/actions';
import { WorkImageGallery } from '@/features/journal/components/image-gallery';
import {
  extractImageFilesFromClipboard,
  validateAndBuildPendingImages,
  WorkImagePicker,
  type PendingWorkImage,
} from '@/features/journal/components/work-image-picker';
import type { JournalEntryItem, JournalTaskOption } from '@/features/journal/queries';
import { uploadEntityFileAction } from '@/features/projects/actions';
import { AttachmentsPanel } from '@/features/projects/components/attachments-panel';
import {
  JOURNAL_ENTRY_TYPE_LABELS,
  JOURNAL_ENTRY_TYPES,
  type JournalEntryType,
  type JournalVisibility,
} from '@/lib/auth/permissions';
import { cn } from '@/lib/utils';

interface JournalEntryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projects: Array<{ id: string; name: string; code: string }>;
  tasks: JournalTaskOption[];
  todayIso: string;
  initialEntry?: JournalEntryItem | null;
}

const LOCAL_DRAFT_KEY = 'genz-work-os:journal-quick-draft';

export function JournalEntryDialog({
  open,
  onOpenChange,
  projects,
  tasks,
  todayIso,
  initialEntry = null,
}: JournalEntryDialogProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [savedId, setSavedId] = useState<string | undefined>(initialEntry?.id);
  const [entryDate, setEntryDate] = useState(initialEntry?.entryDate ?? todayIso);
  const [projectId, setProjectId] = useState(initialEntry?.projectId ?? 'none');
  const [taskId, setTaskId] = useState(initialEntry?.taskId ?? 'none');
  const [entryType, setEntryType] = useState<JournalEntryType>(
    initialEntry?.entryType ?? 'task_work',
  );
  const [workedOn, setWorkedOn] = useState(initialEntry?.workedOn ?? '');
  const [accomplished, setAccomplished] = useState(initialEntry?.accomplished ?? '');
  const [remaining, setRemaining] = useState(initialEntry?.remaining ?? '');
  const [blockers, setBlockers] = useState(initialEntry?.blockers ?? '');
  const [learned, setLearned] = useState(initialEntry?.learned ?? '');
  const [nextSteps, setNextSteps] = useState(initialEntry?.nextSteps ?? '');
  const [visibility, setVisibility] = useState<JournalVisibility>(
    initialEntry?.visibility ?? 'managers',
  );
  const [showMore, setShowMore] = useState(
    Boolean(
      initialEntry?.accomplished ||
      initialEntry?.blockers ||
      initialEntry?.remaining ||
      initialEntry?.nextSteps ||
      initialEntry?.learned ||
      initialEntry?.taskId,
    ),
  );
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'offline'>('idle');
  const [pendingImages, setPendingImages] = useState<PendingWorkImage[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDirtyRef = useRef(false);
  const pendingImagesRef = useRef<PendingWorkImage[]>([]);

  useEffect(() => {
    pendingImagesRef.current = pendingImages;
  }, [pendingImages]);

  useEffect(() => {
    return () => {
      for (const img of pendingImagesRef.current) {
        URL.revokeObjectURL(img.previewUrl);
      }
    };
  }, []);

  const addImages = (files: FileList | File[]) => {
    const added = validateAndBuildPendingImages(files);
    if (added.length > 0) {
      setPendingImages((prev) => [...prev, ...added]);
    }
  };

  const removeImage = (id: string) => {
    setPendingImages((prev) => {
      const target = prev.find((img) => img.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((img) => img.id !== id);
    });
  };

  const filteredTasks = useMemo(() => {
    if (projectId === 'none') return tasks.slice(0, 60);
    return tasks.filter((t) => t.projectId === projectId);
  }, [tasks, projectId]);

  useEffect(() => {
    if (!open || !isDirtyRef.current) return;
    if (initialEntry?.status === 'submitted') return;
    if (!workedOn.trim() && !accomplished.trim() && !blockers.trim()) return;

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      try {
        localStorage.setItem(
          LOCAL_DRAFT_KEY,
          JSON.stringify({
            entryDate,
            projectId,
            taskId,
            entryType,
            workedOn,
            accomplished,
            remaining,
            blockers,
            learned,
            nextSteps,
            visibility,
          }),
        );
      } catch {
        // ignore storage quota errors
      }

      setSaveState('saving');
      void saveJournalEntryAction({
        id: savedId,
        entryDate,
        projectId: projectId === 'none' ? null : projectId,
        taskId: taskId === 'none' ? null : taskId,
        entryType,
        workedOn,
        accomplished,
        remaining,
        blockers,
        learned,
        nextSteps,
        visibility,
        status: 'draft',
      }).then((res) => {
        if (res.ok) {
          setSavedId(res.data.id);
          setSaveState('saved');
          isDirtyRef.current = false;
        } else {
          setSaveState('offline');
        }
      });
    }, 1500);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [
    open,
    initialEntry?.status,
    savedId,
    entryDate,
    projectId,
    taskId,
    entryType,
    workedOn,
    accomplished,
    remaining,
    blockers,
    learned,
    nextSteps,
    visibility,
  ]);

  const markDirty = () => {
    isDirtyRef.current = true;
  };

  const handleSave = (targetStatus: 'draft' | 'submitted') => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const imagesToUpload = [...pendingImages];
    startTransition(async () => {
      const result = await saveJournalEntryAction({
        id: savedId,
        entryDate,
        projectId: projectId === 'none' ? null : projectId,
        taskId: taskId === 'none' ? null : taskId,
        entryType,
        workedOn,
        accomplished,
        remaining,
        blockers,
        learned,
        nextSteps,
        visibility,
        status: targetStatus,
      });

      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      let failedCount = 0;
      if (imagesToUpload.length > 0) {
        const results = await Promise.all(
          imagesToUpload.map(async (img) => {
            const fd = new FormData();
            fd.set('entityType', 'work_journal');
            fd.set('entityId', result.data.id);
            fd.set('file', img.file);
            return uploadEntityFileAction(fd);
          }),
        );
        failedCount = results.filter((r) => !r.ok).length;
      }

      for (const img of imagesToUpload) {
        URL.revokeObjectURL(img.previewUrl);
      }
      setPendingImages([]);

      try {
        localStorage.removeItem(LOCAL_DRAFT_KEY);
      } catch {
        // ignore
      }
      isDirtyRef.current = false;
      if (failedCount > 0) {
        toast.warning(
          `Saved, but ${failedCount} screenshot${failedCount === 1 ? '' : 's'} failed to upload. Re-open to retry.`,
        );
      } else {
        const shotNote =
          imagesToUpload.length > 0
            ? ` (${imagesToUpload.length} screenshot${imagesToUpload.length === 1 ? '' : 's'} attached)`
            : '';
        toast.success(
          targetStatus === 'draft'
            ? `Draft saved privately${shotNote}.`
            : visibility === 'team'
              ? `Shared with the team${shotNote}.`
              : `Work logged${shotNote}.`,
        );
      }
      onOpenChange(false);
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto p-6">
        <DialogHeader className="pr-8">
          <div className="flex items-center gap-2.5">
            <DialogTitle className="font-display text-lg font-extrabold tracking-[-0.03em]">
              {initialEntry ? 'Edit entry' : 'Log work'}
            </DialogTitle>
            {saveState === 'saving' ? (
              <span className="text-genz-muted inline-flex items-center gap-1 text-[11px]">
                <Loader2 className="size-3 animate-spin" />
                Saving…
              </span>
            ) : saveState === 'saved' ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                <Check className="size-3" />
                Draft saved
              </span>
            ) : saveState === 'offline' ? (
              <span className="text-genz-muted text-[11px]">Saved locally</span>
            ) : null}
          </div>
          <DialogDescription className="text-xs">
            Write a quick update in under a minute. Everything else is optional.
          </DialogDescription>
        </DialogHeader>

        <div
          className={cn(
            'space-y-4 rounded-xl transition-colors',
            dragActive && 'bg-genz-accent/5 ring-genz-accent/50 ring-2',
          )}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('Files')) {
              e.preventDefault();
              setDragActive(true);
            }
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            if (e.dataTransfer.files?.length) {
              e.preventDefault();
              setDragActive(false);
              addImages(e.dataTransfer.files);
            }
          }}
        >
          {/* Primary single input */}
          <div className="space-y-1.5">
            <Label htmlFor="j-worked" className="sr-only">
              What did you work on?
            </Label>
            <Textarea
              id="j-worked"
              autoFocus
              value={workedOn}
              onChange={(e) => {
                markDirty();
                setWorkedOn(e.target.value);
              }}
              onPaste={(e) => {
                const pasted = extractImageFilesFromClipboard(e);
                if (pasted.length > 0) {
                  e.preventDefault();
                  addImages(pasted);
                }
              }}
              placeholder="What did you work on today? You can also paste (Ctrl+V) or drop screenshots here."
              className="min-h-28 resize-none text-sm leading-relaxed"
            />
          </div>

          {/* Direct screenshot upload + previews (works before autosave!) */}
          <WorkImagePicker
            images={pendingImages}
            onAddFiles={addImages}
            onRemove={removeImage}
            disabled={isPending}
          />

          {initialEntry?.attachments && initialEntry.attachments.length > 0 ? (
            <div className="space-y-1">
              <div className="text-muted-foreground text-[11px] font-medium">
                Already attached
              </div>
              <WorkImageGallery attachments={initialEntry.attachments} compact />
            </div>
          ) : null}

          {/* Essential context row: Project + Date */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-5">
            <div className="sm:col-span-3">
              <Select
                value={projectId}
                onValueChange={(v) => {
                  markDirty();
                  setProjectId(v);
                  setTaskId('none');
                }}
              >
                <SelectTrigger className="h-9 text-xs" aria-label="Project">
                  <SelectValue placeholder="No project" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No project (general)</SelectItem>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.code} · {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Input
                id="j-date"
                type="date"
                aria-label="Date"
                value={entryDate}
                onChange={(e) => {
                  markDirty();
                  setEntryDate(e.target.value);
                }}
                className="h-9 text-xs"
              />
            </div>
          </div>

          {/* Progressive disclosure toggle for optional fields */}
          <button
            type="button"
            onClick={() => setShowMore((prev) => !prev)}
            className="text-genz-accent hover:text-genz-accent-hover inline-flex cursor-pointer items-center gap-1 text-xs font-medium transition-[color] duration-150 ease-out"
          >
            <ChevronDown
              className={cn(
                'size-3.5 transition-transform duration-150 ease-out',
                showMore && 'rotate-180',
              )}
            />
            {showMore ? 'Hide details' : 'Add details (wins, blockers, task, files)'}
          </button>

          {showMore ? (
            <div className="border-genz-border-subtle bg-genz-stone/40 space-y-3 rounded-2xl border p-4">
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-[11px]">Type</Label>
                  <Select
                    value={entryType}
                    onValueChange={(v) => {
                      markDirty();
                      setEntryType(v as JournalEntryType);
                    }}
                  >
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {JOURNAL_ENTRY_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {JOURNAL_ENTRY_TYPE_LABELS[t]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px]">Linked task</Label>
                  <Select
                    value={taskId}
                    onValueChange={(v) => {
                      markDirty();
                      setTaskId(v);
                    }}
                  >
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {filteredTasks.map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.taskKey} · {t.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="j-accomplished" className="text-[11px]">
                    Done / wins
                  </Label>
                  <Textarea
                    id="j-accomplished"
                    value={accomplished}
                    onChange={(e) => {
                      markDirty();
                      setAccomplished(e.target.value);
                    }}
                    placeholder="Completed outcomes, PRs..."
                    className="min-h-18 text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="j-blockers" className="text-[11px]">
                    Blockers
                  </Label>
                  <Textarea
                    id="j-blockers"
                    value={blockers}
                    onChange={(e) => {
                      markDirty();
                      setBlockers(e.target.value);
                    }}
                    placeholder="Anything stuck?"
                    className="min-h-18 text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor="j-remaining" className="text-[11px]">
                    Remaining
                  </Label>
                  <Textarea
                    id="j-remaining"
                    value={remaining}
                    onChange={(e) => {
                      markDirty();
                      setRemaining(e.target.value);
                    }}
                    className="min-h-16 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="j-learned" className="text-[11px]">
                    Learned
                  </Label>
                  <Textarea
                    id="j-learned"
                    value={learned}
                    onChange={(e) => {
                      markDirty();
                      setLearned(e.target.value);
                    }}
                    className="min-h-16 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="j-next" className="text-[11px]">
                    Next steps
                  </Label>
                  <Textarea
                    id="j-next"
                    value={nextSteps}
                    onChange={(e) => {
                      markDirty();
                      setNextSteps(e.target.value);
                    }}
                    className="min-h-16 text-xs"
                  />
                </div>
              </div>

              {savedId ? (
                <div className="border-genz-border-subtle border-t pt-3">
                  <AttachmentsPanel
                    entityType="work_journal"
                    entityId={savedId}
                    attachments={initialEntry?.attachments ?? []}
                    canEdit
                    onChanged={() => router.refresh()}
                  />
                </div>
              ) : (
                <p className="text-genz-muted text-[11px]">
                  Files &amp; links unlock once draft autosaves.
                </p>
              )}
            </div>
          ) : null}

          {/* Clean single-row footer: Visibility pill left · Actions right */}
          <div className="border-genz-border-subtle flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <div
              role="group"
              aria-label="Visibility when submitted"
              className="bg-muted/60 border-border inline-flex items-center rounded-md border p-0.5"
            >
              <button
                type="button"
                onClick={() => {
                  markDirty();
                  setVisibility('managers');
                }}
                className={cn(
                  'inline-flex h-6 cursor-pointer items-center gap-1 rounded-[4px] px-2 text-[11px] font-medium transition-[background-color,color] duration-150 ease-out',
                  visibility === 'managers'
                    ? 'bg-background text-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
                title="Visible to you, Admin/PM, and lead of the linked project"
              >
                <Lock className="size-3" strokeWidth={1.75} />
                Managers
              </button>
              <button
                type="button"
                onClick={() => {
                  markDirty();
                  setVisibility('team');
                }}
                className={cn(
                  'inline-flex h-6 cursor-pointer items-center gap-1 rounded-[4px] px-2 text-[11px] font-medium transition-[background-color,color] duration-150 ease-out',
                  visibility === 'team'
                    ? 'bg-background text-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
                title="Shared with GenZ team & Activity Feed"
              >
                <Users className="size-3" strokeWidth={1.75} />
                Team
              </button>
            </div>

            <div className="flex items-center gap-2">
              {initialEntry?.status !== 'submitted' ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleSave('draft')}
                  disabled={isPending}
                >
                  Save draft
                </Button>
              ) : null}
              <Button
                size="sm"
                onClick={() => handleSave('submitted')}
                disabled={isPending || !workedOn.trim()}
              >
                {isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
                {initialEntry?.status === 'submitted'
                  ? 'Update'
                  : visibility === 'team'
                    ? 'Share'
                    : 'Submit'}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
