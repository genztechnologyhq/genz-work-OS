'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2, Lock, Users } from 'lucide-react';
import { toast } from 'sonner';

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
import { saveJournalEntryAction } from '@/features/journal/actions';
import type { JournalEntryItem, JournalTaskOption } from '@/features/journal/queries';
import { AttachmentsPanel } from '@/features/projects/components/attachments-panel';
import {
  JOURNAL_ENTRY_TYPE_LABELS,
  JOURNAL_ENTRY_TYPES,
  type JournalEntryType,
  type JournalVisibility,
} from '@/lib/auth/permissions';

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
      initialEntry?.remaining ||
        initialEntry?.nextSteps ||
        initialEntry?.learned,
    ),
  );
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'offline'>('idle');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDirtyRef = useRef(false);

  const filteredTasks = useMemo(() => {
    if (projectId === 'none') return tasks.slice(0, 60);
    return tasks.filter((t) => t.projectId === projectId);
  }, [tasks, projectId]);

  // Debounced autosave draft (only when creating/editing a draft — never silently modifies submitted entries!)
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

      try {
        localStorage.removeItem(LOCAL_DRAFT_KEY);
      } catch {
        // ignore
      }
      isDirtyRef.current = false;
      toast.success(
        targetStatus === 'draft'
          ? 'Draft saved privately.'
          : visibility === 'team'
            ? 'Journal entry shared with the team!'
            : 'Journal entry submitted.',
      );
      onOpenChange(false);
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <DialogTitle>
              {initialEntry ? 'Edit work journal entry' : 'Log daily work'}
            </DialogTitle>
            <span className="text-muted-foreground inline-flex items-center gap-1 text-[11px]">
              {saveState === 'saving' ? (
                <>
                  <Loader2 className="size-3 animate-spin" />
                  Autosaving...
                </>
              ) : saveState === 'saved' ? (
                <>
                  <Check className="text-emerald-600 size-3" />
                  Draft saved privately
                </>
              ) : saveState === 'offline' ? (
                'Saved locally (offline)'
              ) : (
                'Takes ~3 minutes'
              )}
            </span>
          </div>
          <DialogDescription>
            Document tasks, research, debugging, meetings, or exploration. Drafts stay private until
            you submit.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label htmlFor="j-date" className="text-xs">
                Date
              </Label>
              <Input
                id="j-date"
                type="date"
                value={entryDate}
                onChange={(e) => {
                  markDirty();
                  setEntryDate(e.target.value);
                }}
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Entry type</Label>
              <Select
                value={entryType}
                onValueChange={(v) => {
                  markDirty();
                  setEntryType(v as JournalEntryType);
                }}
              >
                <SelectTrigger className="h-8 text-xs">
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
              <Label className="text-xs">Project (optional)</Label>
              <Select
                value={projectId}
                onValueChange={(v) => {
                  markDirty();
                  setProjectId(v);
                  setTaskId('none');
                }}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">General / No project</SelectItem>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.code} · {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Task (optional)</Label>
              <Select
                value={taskId}
                onValueChange={(v) => {
                  markDirty();
                  setTaskId(v);
                }}
              >
                <SelectTrigger className="h-8 text-xs">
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

          <div className="space-y-1.5">
            <Label htmlFor="j-worked">What I worked on *</Label>
            <Textarea
              id="j-worked"
              value={workedOn}
              onChange={(e) => {
                markDirty();
                setWorkedOn(e.target.value);
              }}
              placeholder="Concise bullets on what you focused on..."
              className="min-h-20"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="j-accomplished">What I accomplished</Label>
              <Textarea
                id="j-accomplished"
                value={accomplished}
                onChange={(e) => {
                  markDirty();
                  setAccomplished(e.target.value);
                }}
                placeholder="Completed outcomes, PRs, decisions..."
                className="min-h-20"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="j-blockers">Challenges or blockers</Label>
              <Textarea
                id="j-blockers"
                value={blockers}
                onChange={(e) => {
                  markDirty();
                  setBlockers(e.target.value);
                }}
                placeholder="Anything slowing progress or needing help?"
                className="min-h-20"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowMore((prev) => !prev)}
            className="text-brand cursor-pointer text-xs font-medium hover:underline"
          >
            {showMore
              ? 'Hide optional reflection fields'
              : '+ Add what remains, what I learned & next steps'}
          </button>

          {showMore ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="j-remaining" className="text-xs">
                  What remains
                </Label>
                <Textarea
                  id="j-remaining"
                  value={remaining}
                  onChange={(e) => {
                    markDirty();
                    setRemaining(e.target.value);
                  }}
                  className="min-h-20 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="j-learned" className="text-xs">
                  What I learned
                </Label>
                <Textarea
                  id="j-learned"
                  value={learned}
                  onChange={(e) => {
                    markDirty();
                    setLearned(e.target.value);
                  }}
                  className="min-h-20 text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="j-next" className="text-xs">
                  Next steps
                </Label>
                <Textarea
                  id="j-next"
                  value={nextSteps}
                  onChange={(e) => {
                    markDirty();
                    setNextSteps(e.target.value);
                  }}
                  className="min-h-20 text-xs"
                />
              </div>
            </div>
          ) : null}

          {savedId ? (
            <div className="border-t pt-3">
              <AttachmentsPanel
                entityType="work_journal"
                entityId={savedId}
                attachments={initialEntry?.attachments ?? []}
                canEdit
                onChanged={() => router.refresh()}
              />
            </div>
          ) : (
            <p className="text-muted-foreground text-[11px]">
              Tip: Save draft or type a line to autosave, then attach evidence files or links.
            </p>
          )}

          <div className="space-y-1.5 border-t pt-3">
            <Label className="text-xs">Visibility when submitted</Label>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  markDirty();
                  setVisibility('managers');
                }}
                className={
                  visibility === 'managers'
                    ? 'border-primary bg-primary/5 flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-left text-xs'
                    : 'hover:bg-accent flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-left text-xs'
                }
              >
                <Lock className="mt-0.5 size-4 shrink-0" />
                <div>
                  <div className="font-semibold">Managers &amp; Project Lead</div>
                  <div className="text-muted-foreground mt-0.5">
                    Visible to you, Founder/PM, and lead of the linked project.
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  markDirty();
                  setVisibility('team');
                }}
                className={
                  visibility === 'team'
                    ? 'border-primary bg-primary/5 flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-left text-xs'
                    : 'hover:bg-accent flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-left text-xs'
                }
              >
                <Users className="mt-0.5 size-4 shrink-0" />
                <div>
                  <div className="font-semibold">Share with team</div>
                  <div className="text-muted-foreground mt-0.5">
                    Visible across GenZ and highlights once in the Activity Feed.
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
            Cancel
          </Button>
          {initialEntry?.status !== 'submitted' ? (
            <Button variant="secondary" onClick={() => handleSave('draft')} disabled={isPending}>
              Save draft
            </Button>
          ) : null}
          <Button
            onClick={() => handleSave('submitted')}
            disabled={isPending || !workedOn.trim()}
          >
            {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            {initialEntry?.status === 'submitted'
              ? 'Update entry'
              : visibility === 'team'
                ? 'Submit & share'
                : 'Submit entry'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
