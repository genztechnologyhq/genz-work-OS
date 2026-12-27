'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, ChevronDown, Loader2, Lock, Send, Users } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { saveJournalEntryAction } from '@/features/journal/actions';
import {
  extractImageFilesFromClipboard,
  validateAndBuildPendingImages,
  WorkImagePicker,
  type PendingWorkImage,
} from '@/features/journal/components/work-image-picker';
import type { JournalTaskOption } from '@/features/journal/queries';
import { uploadEntityFileAction } from '@/features/projects/actions';
import type { JournalVisibility } from '@/lib/auth/permissions';
import { cn } from '@/lib/utils';

interface InlineQuickLogProps {
  projects: Array<{ id: string; name: string; code: string }>;
  tasks: JournalTaskOption[];
  todayIso: string;
}

const LOCAL_KEY = 'genz-work-os:inline-quick-log';

export function InlineQuickLog({ projects, tasks, todayIso }: InlineQuickLogProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [workedOn, setWorkedOn] = useState('');
  const [projectId, setProjectId] = useState('none');
  const [taskId, setTaskId] = useState('none');
  const [visibility, setVisibility] = useState<JournalVisibility>('team');
  const [showMore, setShowMore] = useState(false);
  const [accomplished, setAccomplished] = useState('');
  const [blockers, setBlockers] = useState('');
  const [learned, setLearned] = useState('');
  const [remaining, setRemaining] = useState('');
  const [nextSteps, setNextSteps] = useState('');
  const [justSaved, setJustSaved] = useState(false);
  const [pendingImages, setPendingImages] = useState<PendingWorkImage[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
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
    if (projectId === 'none') return tasks.slice(0, 40);
    return tasks.filter((t) => t.projectId === projectId);
  }, [tasks, projectId]);

  // Restore unfinished local draft asynchronously post-hydration
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        const raw = localStorage.getItem(LOCAL_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as { workedOn?: string; projectId?: string };
        if (typeof parsed.workedOn === 'string' && parsed.workedOn.trim()) {
          setWorkedOn(parsed.workedOn);
        }
        if (typeof parsed.projectId === 'string') {
          setProjectId(parsed.projectId);
        }
      } catch {
        // ignore storage read errors
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  // Lightweight local autosave (prevents losing a thought if tab closes)
  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      try {
        if (workedOn.trim()) {
          localStorage.setItem(LOCAL_KEY, JSON.stringify({ workedOn, projectId }));
        } else {
          localStorage.removeItem(LOCAL_KEY);
        }
      } catch {
        // ignore quota errors
      }
    }, 500);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [workedOn, projectId]);

  const handleSave = () => {
    if (!workedOn.trim() || isPending) return;
    const imagesToUpload = [...pendingImages];
    startTransition(async () => {
      const res = await saveJournalEntryAction({
        entryDate: todayIso,
        projectId: projectId === 'none' ? null : projectId,
        taskId: taskId === 'none' ? null : taskId,
        entryType: taskId !== 'none' ? 'task_work' : 'other',
        workedOn: workedOn.trim(),
        accomplished,
        blockers,
        learned,
        remaining,
        nextSteps,
        visibility,
        status: 'submitted',
      });

      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }

      let failedCount = 0;
      if (imagesToUpload.length > 0) {
        setUploadStatus(
          `Uploading ${imagesToUpload.length} screenshot${imagesToUpload.length === 1 ? '' : 's'}…`,
        );
        const results = await Promise.all(
          imagesToUpload.map(async (img) => {
            const fd = new FormData();
            fd.set('entityType', 'work_journal');
            fd.set('entityId', res.data.id);
            fd.set('file', img.file);
            return uploadEntityFileAction(fd);
          }),
        );
        failedCount = results.filter((r) => !r.ok).length;
        setUploadStatus(null);
      }

      for (const img of imagesToUpload) {
        URL.revokeObjectURL(img.previewUrl);
      }
      setPendingImages([]);

      try {
        localStorage.removeItem(LOCAL_KEY);
      } catch {
        // ignore
      }
      setWorkedOn('');
      setAccomplished('');
      setBlockers('');
      setLearned('');
      setRemaining('');
      setNextSteps('');
      setTaskId('none');
      setShowMore(false);
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 3000);

      if (failedCount > 0) {
        toast.warning(
          `Work logged, but ${failedCount} screenshot${failedCount === 1 ? '' : 's'} failed to upload. Edit the entry on Journal to retry.`,
        );
      } else {
        const shotNote =
          imagesToUpload.length > 0
            ? ` (${imagesToUpload.length} screenshot${imagesToUpload.length === 1 ? '' : 's'} attached)`
            : '';
        toast.success(
          visibility === 'team'
            ? `Logged & shared with the team${shotNote}.`
            : `Work logged for leadership${shotNote}.`,
        );
      }
      router.refresh();
    });
  };

  return (
    <section
      aria-label="Quick work log"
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
      className={cn(
        'bg-genz-surface border-genz-border-subtle focus-within:border-genz-border-lavender rounded-2xl border p-4 shadow-[0_1px_2px_rgba(33,22,41,0.04)] transition-[border-color] duration-150 ease-out sm:p-5 dark:shadow-none',
        dragActive && 'border-genz-accent bg-genz-accent/5',
      )}
    >
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-genz-accent font-mono text-[11px] font-semibold tracking-[0.12em] uppercase">
            Quick update
          </span>
          <div className="flex items-center gap-3">
            {uploadStatus ? (
              <span className="text-genz-muted inline-flex items-center gap-1 text-[11px]">
                <Loader2 className="size-3 animate-spin" />
                {uploadStatus}
              </span>
            ) : justSaved ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                <Check className="size-3" />
                Saved
              </span>
            ) : (
              <span className="text-muted-foreground hidden text-[11px] sm:inline">
                ⌘Enter to save
              </span>
            )}
            <Link
              href="/journal"
              className="text-muted-foreground hover:text-foreground text-[11px] transition-[color] duration-150"
            >
              History
            </Link>
          </div>
        </div>

        <Textarea
          value={workedOn}
          onChange={(e) => setWorkedOn(e.target.value)}
          onPaste={(e) => {
            const pasted = extractImageFilesFromClipboard(e);
            if (pasted.length > 0) {
              e.preventDefault();
              addImages(pasted);
            }
          }}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault();
              handleSave();
            }
          }}
          placeholder="What did you work on? Paste or attach a screenshot too (e.g. Implemented the new navbar)."
          className="min-h-14 border-0 bg-transparent px-0 py-0 text-[13px] leading-relaxed shadow-none focus-visible:ring-0"
        />

        {pendingImages.length > 0 ? (
          <WorkImagePicker
            images={pendingImages}
            onAddFiles={addImages}
            onRemove={removeImage}
            disabled={isPending}
            compact
            showButton={false}
          />
        ) : null}

        {showMore ? (
          <div className="border-border bg-muted/30 space-y-2 rounded-md border p-3">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <Input
                value={accomplished}
                onChange={(e) => setAccomplished(e.target.value)}
                placeholder="Key win / done (optional)"
                className="h-9 text-xs"
              />
              <Input
                value={blockers}
                onChange={(e) => setBlockers(e.target.value)}
                placeholder="Blocker (optional)"
                className="h-9 text-xs"
              />
            </div>
            <div className="grid gap-2.5 sm:grid-cols-3">
              <Input
                value={learned}
                onChange={(e) => setLearned(e.target.value)}
                placeholder="Learned (optional)"
                className="h-9 text-xs"
              />
              <Input
                value={remaining}
                onChange={(e) => setRemaining(e.target.value)}
                placeholder="Remaining (optional)"
                className="h-9 text-xs"
              />
              <Input
                value={nextSteps}
                onChange={(e) => setNextSteps(e.target.value)}
                placeholder="Next step (optional)"
                className="h-9 text-xs"
              />
            </div>
            {tasks.length > 0 ? (
              <Select value={taskId} onValueChange={setTaskId}>
                <SelectTrigger className="h-9 text-xs" aria-label="Link task">
                  <SelectValue placeholder="Link a task (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No linked task</SelectItem>
                  {filteredTasks.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.taskKey} · {t.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
          </div>
        ) : null}

        <div className="border-border flex flex-wrap items-center justify-between gap-2 border-t pt-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Select
              value={projectId}
              onValueChange={(v) => {
                setProjectId(v);
                setTaskId('none');
              }}
            >
              <SelectTrigger className="h-7 w-auto max-w-48 min-w-32 rounded-md text-xs">
                <SelectValue placeholder="No project" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No project</SelectItem>
                {projects.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.code} · {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div
              role="group"
              aria-label="Visibility"
              className="bg-muted/60 border-border inline-flex items-center rounded-md border p-0.5"
            >
              <button
                type="button"
                onClick={() => setVisibility('team')}
                className={cn(
                  'inline-flex h-6 cursor-pointer items-center gap-1 rounded-[4px] px-2 text-[11px] font-medium transition-[background-color,color] duration-150',
                  visibility === 'team'
                    ? 'bg-background text-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Users className="size-3" strokeWidth={1.75} />
                Team
              </button>
              <button
                type="button"
                onClick={() => setVisibility('managers')}
                className={cn(
                  'inline-flex h-6 cursor-pointer items-center gap-1 rounded-[4px] px-2 text-[11px] font-medium transition-[background-color,color] duration-150',
                  visibility === 'managers'
                    ? 'bg-background text-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Lock className="size-3" strokeWidth={1.75} />
                Managers
              </button>
            </div>

            <WorkImagePicker
              images={[]}
              onAddFiles={addImages}
              onRemove={removeImage}
              disabled={isPending}
              compact
            />

            <button
              type="button"
              onClick={() => setShowMore((prev) => !prev)}
              className="text-muted-foreground hover:text-foreground inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-xs transition-[color] duration-150"
            >
              <ChevronDown
                className={cn(
                  'size-3.5 transition-transform duration-150',
                  showMore && 'rotate-180',
                )}
              />
              {showMore ? 'Less' : 'Details'}
            </button>
          </div>

          <Button
            size="sm"
            className="h-8 px-3.5 text-xs"
            onClick={handleSave}
            disabled={isPending || !workedOn.trim()}
          >
            {isPending ? (
              <Loader2 className="size-3 animate-spin" />
            ) : (
              <Send className="size-3" strokeWidth={1.75} />
            )}
            Save
          </Button>
        </div>
      </div>
    </section>
  );
}
