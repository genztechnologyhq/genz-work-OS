'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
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
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{parentTaskId ? 'Create subtask' : 'Create task'}</DialogTitle>
          <DialogDescription>
            Every active task must have one responsible owner. Add collaborators as needed.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="task-title">Title</Label>
            <Input
              id="task-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Farmer Authentication API"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label>Description</Label>
            <RichTextEditor
              value={description}
              onChange={setDescription}
              placeholder="Acceptance criteria, technical notes, links..."
              minHeightClass="min-h-24"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as TaskStatus)}>
                <SelectTrigger>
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

            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as WorkPriority)}>
                <SelectTrigger>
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

            <div className="space-y-1.5">
              <Label>Responsible owner</Label>
              <Select value={ownerId} onValueChange={setOwnerId}>
                <SelectTrigger>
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
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="task-start">Start date</Label>
              <Input
                id="task-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-due">Due date</Label>
              <Input
                id="task-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Milestone</Label>
              <Select value={milestoneId} onValueChange={setMilestoneId}>
                <SelectTrigger>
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

          <div className="space-y-1.5">
            <Label htmlFor="task-labels">
              Labels <span className="text-muted-foreground font-normal">(comma-separated)</span>
            </Label>
            <Input
              id="task-labels"
              value={labelsRaw}
              onChange={(e) => setLabelsRaw(e.target.value)}
              placeholder="backend, api, agrix"
            />
          </div>

          {!parentTaskId ? (
            <div className="space-y-1.5">
              <Label>Collaborators</Label>
              <div className="flex flex-wrap gap-1.5 rounded-md border p-2.5">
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
                            ? 'bg-primary text-primary-foreground cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium'
                            : 'bg-secondary text-secondary-foreground hover:bg-accent cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium'
                        }
                      >
                        {m.fullName}
                      </button>
                    );
                  })}
              </div>
            </div>
          ) : null}

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending || !title.trim()}>
              {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {parentTaskId ? 'Create subtask' : 'Create task'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
