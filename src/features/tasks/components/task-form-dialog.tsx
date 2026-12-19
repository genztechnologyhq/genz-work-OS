'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import { RichTextEditor } from '@/components/editor/rich-text-editor';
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
import type { MilestoneItem, PersonSummary } from '@/features/projects/queries';
import { createTaskAction } from '@/features/tasks/actions';
import {
  TASK_STATUS_LABELS,
  TASK_STATUSES,
  WORK_PRIORITIES,
  WORK_PRIORITY_LABELS,
  type TaskStatus,
  type WorkPriority,
} from '@/lib/auth/permissions';
import { EMPTY_TIPTAP_DOC, type TipTapNode } from '@/lib/tiptap';
import { cn } from '@/lib/utils';

interface TaskFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  teamMembers: PersonSummary[];
  milestones: MilestoneItem[];
  defaultOwnerId: string;
  defaultStatus?: TaskStatus;
  parentTaskId?: string;
  onCreated?: () => void;
}

export function TaskFormDialog({
  open,
  onOpenChange,
  projectId,
  teamMembers,
  milestones,
  defaultOwnerId,
  defaultStatus = 'todo',
  parentTaskId,
  onCreated,
}: TaskFormDialogProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showMore, setShowMore] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState<TipTapNode>(EMPTY_TIPTAP_DOC);
  const [status, setStatus] = useState<TaskStatus>(defaultStatus);
  const [priority, setPriority] = useState<WorkPriority>('medium');
  const [ownerId, setOwnerId] = useState<string>(defaultOwnerId);
  const [milestoneId, setMilestoneId] = useState<string>('none');
  const [labelsRaw, setLabelsRaw] = useState('');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [collaboratorIds, setCollaboratorIds] = useState<string[]>([]);

  const toggleCollab = (userId: string) => {
    setCollaboratorIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId],
    );
  };

  const reset = () => {
    setTitle('');
    setDescription(EMPTY_TIPTAP_DOC);
    setStatus(defaultStatus);
    setPriority('medium');
    setOwnerId(defaultOwnerId);
    setMilestoneId('none');
    setLabelsRaw('');
    setStartDate('');
    setDueDate('');
    setCollaboratorIds([]);
    setShowMore(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const labels = labelsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    startTransition(async () => {
      const result = await createTaskAction({
        projectId,
        milestoneId: milestoneId === 'none' ? '' : milestoneId,
        parentTaskId: parentTaskId ?? '',
        title,
        description,
        status,
        priority,
        ownerId: status === 'backlog' && ownerId === 'unassigned' ? '' : ownerId,
        collaboratorIds,
        labels,
        startDate,
        dueDate,
      });

      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      toast.success(parentTaskId ? 'Subtask created.' : 'Task created.');
      reset();
      onOpenChange(false);
      router.refresh();
      onCreated?.();
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto p-6">
        <DialogHeader>
          <DialogTitle className="font-display text-lg font-extrabold tracking-[-0.03em]">
            {parentTaskId ? 'New subtask' : 'New task'}
          </DialogTitle>
          <DialogDescription className="text-xs">
            Give it a title and an owner. Add extra details anytime.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="task-title" className="sr-only">
              Task title
            </Label>
            <Input
              id="task-title"
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What needs to get done?"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-[11px]">Owner</Label>
              <Select value={ownerId} onValueChange={setOwnerId}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {status === 'backlog' ? (
                    <SelectItem value="unassigned">Unassigned (Backlog)</SelectItem>
                  ) : null}
                  {teamMembers.map((m) => (
                    <SelectItem key={m.userId} value={m.userId}>
                      {m.fullName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-[11px]">Due date (optional)</Label>
              <Input
                id="task-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          </div>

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
            {showMore ? 'Hide details' : 'More options (notes, priority, status, milestone)'}
          </button>

          {showMore ? (
            <div className="border-genz-border-subtle bg-genz-stone/40 space-y-3 rounded-2xl border p-4">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <Label className="text-[11px]">Status</Label>
                  <Select value={status} onValueChange={(v) => setStatus(v as TaskStatus)}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TASK_STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {TASK_STATUS_LABELS[s]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px]">Priority</Label>
                  <Select value={priority} onValueChange={(v) => setPriority(v as WorkPriority)}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {WORK_PRIORITIES.map((p) => (
                        <SelectItem key={p} value={p}>
                          {WORK_PRIORITY_LABELS[p]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <Label htmlFor="task-start" className="text-[11px]">
                    Start date
                  </Label>
                  <Input
                    id="task-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Milestone</Label>
                  <Select value={milestoneId} onValueChange={setMilestoneId}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {milestones.map((ms) => (
                        <SelectItem key={ms.id} value={ms.id}>
                          {ms.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-[11px]">Notes</Label>
                <RichTextEditor
                  value={description}
                  onChange={setDescription}
                  placeholder="Context, criteria, or links..."
                  minHeightClass="min-h-20"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="task-labels" className="text-[11px]">
                  Labels (comma-separated)
                </Label>
                <Input
                  id="task-labels"
                  value={labelsRaw}
                  onChange={(e) => setLabelsRaw(e.target.value)}
                  placeholder="backend, api"
                  className="h-9 text-xs"
                />
              </div>

              {!parentTaskId ? (
                <div className="space-y-1">
                  <Label className="text-[11px]">Collaborators</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {teamMembers
                      .filter((m) => m.userId !== ownerId)
                      .map((m) => {
                        const active = collaboratorIds.includes(m.userId);
                        return (
                          <button
                            key={m.userId}
                            type="button"
                            onClick={() => toggleCollab(m.userId)}
                            className={
                              active
                                ? 'bg-genz-cta cursor-pointer rounded-full px-2.5 py-1 text-xs font-medium text-white'
                                : 'bg-genz-surface border-genz-border-subtle text-genz-body-secondary hover:border-genz-border-lavender cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium'
                            }
                          >
                            {m.fullName}
                          </button>
                        );
                      })}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          <DialogFooter className="border-genz-border-subtle border-t pt-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isPending || !title.trim()}>
              {isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
              {parentTaskId ? 'Create subtask' : 'Create task'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
