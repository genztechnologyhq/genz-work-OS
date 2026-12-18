'use client';

import { useCallback, useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  History,
  Link2,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

import { RichTextEditor } from '@/components/editor/rich-text-editor';
import { RichTextViewer } from '@/components/editor/rich-text-viewer';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { UserAvatar } from '@/components/shared/user-avatar';
import { PriorityBadge, TaskStatusBadge } from '@/components/shared/work-badges';
import { Badge } from '@/components/ui/badge';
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
import { AttachmentsPanel } from '@/features/projects/components/attachments-panel';
import type { MilestoneItem, PersonSummary } from '@/features/projects/queries';
import {
  addCollaboratorAction,
  addDependencyAction,
  addTaskEvidenceAction,
  createCommentAction,
  deleteCommentAction,
  deleteTaskAction,
  deleteTaskEvidenceAction,
  getTaskDetailAction,
  removeCollaboratorAction,
  removeDependencyAction,
  updateTaskAction,
} from '@/features/tasks/actions';
import type { TaskDetail, TaskListItem } from '@/features/tasks/queries';
import {
  TASK_STATUS_LABELS,
  TASK_STATUSES,
  WORK_PRIORITIES,
  WORK_PRIORITY_LABELS,
  type TaskStatus,
  type WorkPriority,
} from '@/lib/auth/permissions';
import { formatDateOnly, formatDateTimeInOrgZone, formatRelativeTime } from '@/lib/dates';
import { sanitizeTipTapDoc, type TipTapNode } from '@/lib/tiptap';

interface TaskDetailDialogProps {
  taskId: string | null;
  onClose: () => void;
  teamMembers: PersonSummary[];
  milestones: MilestoneItem[];
  siblingTasks: TaskListItem[];
  currentUserId: string;
  canEdit: boolean;
  canDelete: boolean;
  orgTimezone: string;
  onAddSubtask?: (parentTaskId: string) => void;
}

export function TaskDetailDialog({
  taskId,
  onClose,
  teamMembers,
  milestones,
  siblingTasks,
  currentUserId,
  canEdit,
  canDelete,
  orgTimezone,
  onAddSubtask,
}: TaskDetailDialogProps) {
  const router = useRouter();
  const [task, setTask] = useState<TaskDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Editable draft fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState<TipTapNode>({ type: 'doc', content: [] });
  const [editingDesc, setEditingDesc] = useState(false);
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [priority, setPriority] = useState<WorkPriority>('medium');
  const [ownerId, setOwnerId] = useState<string>('unassigned');
  const [milestoneId, setMilestoneId] = useState<string>('none');
  const [labelsRaw, setLabelsRaw] = useState('');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [blockedReason, setBlockedReason] = useState('');
  const [completionSummary, setCompletionSummary] = useState('');

  // Inline sub-actions
  const [commentBody, setCommentBody] = useState('');
  const [evidenceSummary, setEvidenceSummary] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [newBlockerId, setNewBlockerId] = useState('');
  const [newCollabId, setNewCollabId] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);

  const applyTask = useCallback((t: TaskDetail) => {
    setTask(t);
    setTitle(t.title);
    setDescription(sanitizeTipTapDoc(t.description));
    setStatus(t.status);
    setPriority(t.priority);
    setOwnerId(t.ownerId ?? 'unassigned');
    setMilestoneId(t.milestoneId ?? 'none');
    setLabelsRaw(t.labels.join(', '));
    setStartDate(t.startDate ?? '');
    setDueDate(t.dueDate ?? '');
    setBlockedReason(t.blockedReason ?? '');
    setCompletionSummary(t.completionSummary ?? '');
    setEditingDesc(false);
  }, []);

  const loadTask = useCallback(
    async (id: string) => {
      setLoading(true);
      const result = await getTaskDetailAction(id);
      setLoading(false);
      if (!result.ok) {
        toast.error(result.error.message);
        onClose();
        return;
      }
      applyTask(result.data);
    },
    [applyTask, onClose],
  );

  useEffect(() => {
    if (!taskId) return;
    let cancelled = false;
    void getTaskDetailAction(taskId).then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        toast.error(result.error.message);
        onClose();
        return;
      }
      applyTask(result.data);
    });
    return () => {
      cancelled = true;
    };
  }, [taskId, applyTask, onClose]);

  const handleSave = () => {
    if (!task) return;
    const labels = labelsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    startTransition(async () => {
      const result = await updateTaskAction({
        taskId: task.id,
        expectedVersion: task.version,
        title,
        description,
        status,
        priority,
        ownerId: status === 'backlog' && ownerId === 'unassigned' ? null : ownerId,
        milestoneId: milestoneId === 'none' ? null : milestoneId,
        labels,
        startDate: startDate || null,
        dueDate: dueDate || null,
        blockedReason: blockedReason || null,
        completionSummary: completionSummary || null,
      });

      if (!result.ok) {
        toast.error(result.error.message);
        if (result.error.code === 'CONFLICT') {
          await loadTask(task.id);
        }
        return;
      }

      toast.success('Task saved.');
      setEditingDesc(false);
      await loadTask(task.id);
      router.refresh();
    });
  };

  const handleDelete = () => {
    if (!task) return;
    startTransition(async () => {
      const result = await deleteTaskAction(task.id);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success('Task deleted.');
      setDeleteOpen(false);
      onClose();
      router.refresh();
    });
  };

  const handleComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!task || !commentBody.trim()) return;
    startTransition(async () => {
      const result = await createCommentAction({
        entityType: 'task',
        entityId: task.id,
        body: commentBody,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setCommentBody('');
      await loadTask(task.id);
      router.refresh();
    });
  };

  const handleEvidence = (e: React.FormEvent) => {
    e.preventDefault();
    if (!task || !evidenceSummary.trim()) return;
    startTransition(async () => {
      const result = await addTaskEvidenceAction({
        taskId: task.id,
        summary: evidenceSummary,
        evidenceUrl,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setEvidenceSummary('');
      setEvidenceUrl('');
      toast.success('Completion evidence recorded.');
      await loadTask(task.id);
    });
  };

  const handleAddBlocker = () => {
    if (!task || !newBlockerId) return;
    startTransition(async () => {
      const result = await addDependencyAction({
        blockerTaskId: newBlockerId,
        blockedTaskId: task.id,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setNewBlockerId('');
      await loadTask(task.id);
      router.refresh();
    });
  };

  const handleAddCollab = () => {
    if (!task || !newCollabId) return;
    startTransition(async () => {
      const result = await addCollaboratorAction({ taskId: task.id, userId: newCollabId });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setNewCollabId('');
      await loadTask(task.id);
      router.refresh();
    });
  };

  const unresolvedBlockers = task?.blockers.filter((b) => b.status !== 'completed') ?? [];
  const blockerCandidates = siblingTasks.filter(
    (s) => s.id !== task?.id && !task?.blockers.some((b) => b.id === s.id),
  );
  const collabCandidates = teamMembers.filter(
    (m) => m.userId !== task?.ownerId && !task?.collaboratorIds.includes(m.userId),
  );

  return (
    <>
      <Dialog
        open={Boolean(taskId)}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto p-0">
          {loading || !task || task.id !== taskId ? (
            <div className="flex items-center justify-center py-24">
              <DialogHeader className="sr-only">
                <DialogTitle>Loading task</DialogTitle>
                <DialogDescription>Fetching task details</DialogDescription>
              </DialogHeader>
              <Loader2 className="text-muted-foreground size-6 animate-spin" />
            </div>
          ) : (
            <div className="flex flex-col">
              {/* Header */}
              <div className="border-b px-6 py-4 pr-12">
                <DialogHeader>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 font-mono text-xs font-medium">
                      {task.taskKey}
                    </span>
                    <span className="text-muted-foreground text-xs">{task.projectName}</span>
                    <TaskStatusBadge status={task.status} />
                    <PriorityBadge priority={task.priority} />
                    <span className="text-muted-foreground font-mono text-[11px]">
                      v{task.version}
                    </span>
                  </div>
                  <DialogTitle className="pt-1.5 text-lg">
                    {canEdit ? (
                      <Input
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="h-auto border-transparent px-1 py-0.5 text-lg font-semibold shadow-none hover:border-input focus-visible:border-input"
                      />
                    ) : (
                      task.title
                    )}
                  </DialogTitle>
                  <DialogDescription className="text-xs">
                    Created by {task.createdByName} ·{' '}
                    {formatDateTimeInOrgZone(task.createdAt, orgTimezone)}
                  </DialogDescription>
                </DialogHeader>
              </div>

              {unresolvedBlockers.length > 0 ? (
                <div className="border-b border-amber-200 bg-amber-50 px-6 py-2.5 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200 flex items-center gap-2">
                  <AlertTriangle className="size-4 shrink-0" />
                  <span>
                    Blocked by {unresolvedBlockers.map((b) => b.taskKey).join(', ')}. Complete
                    dependencies before closing.
                  </span>
                </div>
              ) : null}

              <div className="grid gap-6 p-6 lg:grid-cols-3">
                {/* Main column */}
                <div className="space-y-6 lg:col-span-2">
                  {/* Description */}
                  <section className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                        Description
                      </h3>
                      {canEdit ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingDesc((prev) => !prev)}
                        >
                          {editingDesc ? 'Preview' : 'Edit'}
                        </Button>
                      ) : null}
                    </div>
                    {editingDesc && canEdit ? (
                      <RichTextEditor value={description} onChange={setDescription} />
                    ) : (
                      <div className="bg-muted/30 rounded-lg border p-3.5">
                        <RichTextViewer content={description} />
                      </div>
                    )}
                  </section>

                  {/* Blocked reason / Completion summary */}
                  {(status === 'blocked' || blockedReason) && (
                    <section className="space-y-1.5">
                      <Label htmlFor="detail-blocked" className="text-destructive text-xs">
                        Blocker reason
                      </Label>
                      <Textarea
                        id="detail-blocked"
                        value={blockedReason}
                        disabled={!canEdit}
                        onChange={(e) => setBlockedReason(e.target.value)}
                        placeholder="Explain what is blocking progress and who can help..."
                        className="min-h-16 text-sm"
                      />
                    </section>
                  )}

                  {/* Subtasks */}
                  {!task.parentTaskId ? (
                    <section className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                          Subtasks ({task.completedSubtaskCount}/{task.subtaskCount})
                        </h3>
                        {canEdit && onAddSubtask ? (
                          <Button variant="outline" size="sm" onClick={() => onAddSubtask(task.id)}>
                            <Plus className="size-3.5" />
                            Add subtask
                          </Button>
                        ) : null}
                      </div>
                      {task.subtasks.length === 0 ? (
                        <p className="text-muted-foreground text-xs">No subtasks yet.</p>
                      ) : (
                        <ul className="divide-y rounded-lg border">
                          {task.subtasks.map((sub) => (
                            <li
                              key={sub.id}
                              className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                            >
                              <button
                                type="button"
                                onClick={() => void loadTask(sub.id)}
                                className="hover:text-brand flex min-w-0 cursor-pointer items-center gap-2 text-left"
                              >
                                <span className="text-muted-foreground font-mono">
                                  {sub.taskKey}
                                </span>
                                <span className="truncate font-medium">{sub.title}</span>
                              </button>
                              <TaskStatusBadge status={sub.status} />
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  ) : null}

                  {/* Completion Evidence */}
                  <section className="space-y-2.5">
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="text-muted-foreground size-4" />
                      <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                        Completion Evidence ({task.evidence.length})
                      </h3>
                    </div>
                    {task.evidence.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-start justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs"
                      >
                        <div className="space-y-1">
                          <p className="font-medium">{ev.summary}</p>
                          {ev.evidenceUrl ? (
                            <a
                              href={ev.evidenceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-brand inline-flex items-center gap-1 hover:underline"
                            >
                              <Link2 className="size-3" />
                              {ev.evidenceUrl}
                              <ExternalLink className="size-3" />
                            </a>
                          ) : null}
                          <div className="text-muted-foreground text-[11px]">
                            {ev.submittedByName} · {formatRelativeTime(ev.createdAt)}
                          </div>
                        </div>
                        {ev.submittedBy === currentUserId || canDelete ? (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => {
                              startTransition(async () => {
                                await deleteTaskEvidenceAction(ev.id);
                                await loadTask(task.id);
                              });
                            }}
                            aria-label="Delete evidence"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        ) : null}
                      </div>
                    ))}
                    {canEdit ? (
                      <form onSubmit={handleEvidence} className="grid gap-2 sm:grid-cols-5">
                        <Input
                          className="sm:col-span-3 h-8 text-xs"
                          value={evidenceSummary}
                          onChange={(e) => setEvidenceSummary(e.target.value)}
                          placeholder="Summary of shipped work (e.g., Auth endpoints tested)..."
                        />
                        <Input
                          className="sm:col-span-2 h-8 text-xs"
                          type="url"
                          value={evidenceUrl}
                          onChange={(e) => setEvidenceUrl(e.target.value)}
                          placeholder="PR / Figma URL (optional)"
                        />
                        <div className="sm:col-span-5 flex justify-end">
                          <Button
                            type="submit"
                            variant="outline"
                            size="sm"
                            disabled={isPending || !evidenceSummary.trim()}
                          >
                            Add evidence
                          </Button>
                        </div>
                      </form>
                    ) : null}
                  </section>

                  {/* Attachments */}
                  <AttachmentsPanel
                    entityType="task"
                    entityId={task.id}
                    attachments={task.attachments}
                    canEdit={canEdit}
                    onChanged={() => void loadTask(task.id)}
                  />

                  {/* Comments */}
                  <section className="space-y-3 border-t pt-4">
                    <div className="flex items-center gap-1.5">
                      <MessageSquare className="text-muted-foreground size-4" />
                      <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                        Comments ({task.comments.length})
                      </h3>
                    </div>
                    <div className="space-y-2.5">
                      {task.comments.map((c) => (
                        <div key={c.id} className="flex gap-2.5 rounded-lg border p-3">
                          <UserAvatar name={c.authorName} src={c.authorAvatarUrl} size="sm" />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-medium">{c.authorName}</span>
                              <div className="flex items-center gap-1.5">
                                <span className="text-muted-foreground text-[11px]">
                                  {formatRelativeTime(c.createdAt)}
                                </span>
                                {!c.deletedAt && (c.authorId === currentUserId || canDelete) ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      startTransition(async () => {
                                        await deleteCommentAction(c.id);
                                        await loadTask(task.id);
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
                            <p
                              className={
                                c.deletedAt
                                  ? 'text-muted-foreground text-xs italic'
                                  : 'text-sm leading-relaxed whitespace-pre-wrap'
                              }
                            >
                              {c.body}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                    {canEdit ? (
                      <form onSubmit={handleComment} className="flex gap-2">
                        <Input
                          value={commentBody}
                          onChange={(e) => setCommentBody(e.target.value)}
                          placeholder="Add a comment or update..."
                        />
                        <Button type="submit" size="sm" disabled={isPending || !commentBody.trim()}>
                          <Send className="size-3.5" />
                          Post
                        </Button>
                      </form>
                    ) : null}
                  </section>

                  {/* Task History (straight from tamper-resistant activity_events) */}
                  <section className="space-y-2.5 border-t pt-4">
                    <div className="flex items-center gap-1.5">
                      <History className="text-muted-foreground size-4" />
                      <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                        History
                      </h3>
                    </div>
                    {task.history.length === 0 ? (
                      <p className="text-muted-foreground text-xs">No history entries yet.</p>
                    ) : (
                      <ul className="space-y-1.5">
                        {task.history.map((h) => (
                          <li
                            key={h.id}
                            className="flex flex-wrap items-baseline justify-between gap-2 text-xs"
                          >
                            <span className="text-foreground/85">{h.summary}</span>
                            <span className="text-muted-foreground text-[11px]">
                              {formatRelativeTime(h.createdAt)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </div>

                {/* Metadata sidebar */}
                <aside className="space-y-4">
                  <div className="space-y-3 rounded-xl border bg-muted/20 p-4">
                    <div className="space-y-1">
                      <Label className="text-xs">Status</Label>
                      <Select
                        value={status}
                        disabled={!canEdit}
                        onValueChange={(v) => setStatus(v as TaskStatus)}
                      >
                        <SelectTrigger className="bg-background h-8 text-xs">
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
                      <Label className="text-xs">Priority</Label>
                      <Select
                        value={priority}
                        disabled={!canEdit}
                        onValueChange={(v) => setPriority(v as WorkPriority)}
                      >
                        <SelectTrigger className="bg-background h-8 text-xs">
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

                    <div className="space-y-1">
                      <Label className="text-xs">Responsible owner</Label>
                      <Select value={ownerId} disabled={!canEdit} onValueChange={setOwnerId}>
                        <SelectTrigger className="bg-background h-8 text-xs">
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
                      <Label className="text-xs">Milestone</Label>
                      <Select
                        value={milestoneId}
                        disabled={!canEdit}
                        onValueChange={setMilestoneId}
                      >
                        <SelectTrigger className="bg-background h-8 text-xs">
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

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Start</Label>
                        <Input
                          type="date"
                          value={startDate}
                          disabled={!canEdit}
                          onChange={(e) => setStartDate(e.target.value)}
                          className="bg-background h-8 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Due</Label>
                        <Input
                          type="date"
                          value={dueDate}
                          disabled={!canEdit}
                          onChange={(e) => setDueDate(e.target.value)}
                          className="bg-background h-8 text-xs"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">Labels</Label>
                      <Input
                        value={labelsRaw}
                        disabled={!canEdit}
                        onChange={(e) => setLabelsRaw(e.target.value)}
                        placeholder="backend, api"
                        className="bg-background h-8 text-xs"
                      />
                    </div>

                    {canEdit ? (
                      <Button
                        className="w-full"
                        size="sm"
                        onClick={handleSave}
                        disabled={isPending}
                      >
                        {isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
                        Save changes
                      </Button>
                    ) : null}
                  </div>

                  {/* Collaborators */}
                  <div className="space-y-2 rounded-xl border p-4">
                    <h4 className="text-xs font-semibold">Collaborators</h4>
                    <div className="flex flex-wrap gap-1.5">
                      {task.collaborators.length === 0 ? (
                        <span className="text-muted-foreground text-xs">None</span>
                      ) : (
                        task.collaborators.map((c) => (
                          <Badge key={c.userId} variant="secondary" className="gap-1">
                            {c.fullName}
                            {canEdit ? (
                              <button
                                type="button"
                                onClick={() => {
                                  startTransition(async () => {
                                    await removeCollaboratorAction({
                                      taskId: task.id,
                                      userId: c.userId,
                                    });
                                    await loadTask(task.id);
                                  });
                                }}
                                className="cursor-pointer hover:text-destructive"
                                aria-label={`Remove ${c.fullName}`}
                              >
                                <X className="size-3" />
                              </button>
                            ) : null}
                          </Badge>
                        ))
                      )}
                    </div>
                    {canEdit && collabCandidates.length > 0 ? (
                      <div className="flex gap-1.5 pt-1">
                        <Select value={newCollabId} onValueChange={setNewCollabId}>
                          <SelectTrigger className="h-8 flex-1 text-xs">
                            <SelectValue placeholder="Add collaborator..." />
                          </SelectTrigger>
                          <SelectContent>
                            {collabCandidates.map((m) => (
                              <SelectItem key={m.userId} value={m.userId}>
                                {m.fullName}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!newCollabId || isPending}
                          onClick={handleAddCollab}
                        >
                          Add
                        </Button>
                      </div>
                    ) : null}
                  </div>

                  {/* Dependencies */}
                  <div className="space-y-2 rounded-xl border p-4">
                    <h4 className="text-xs font-semibold">Dependencies (Blocked by)</h4>
                    {task.blockers.length === 0 ? (
                      <p className="text-muted-foreground text-xs">No blockers.</p>
                    ) : (
                      <ul className="space-y-1.5 text-xs">
                        {task.blockers.map((b) => (
                          <li
                            key={b.dependencyId}
                            className="flex items-center justify-between gap-2"
                          >
                            <button
                              type="button"
                              onClick={() => void loadTask(b.id)}
                              className="hover:text-brand flex min-w-0 cursor-pointer items-center gap-1.5 truncate text-left"
                            >
                              <span className="text-muted-foreground font-mono">{b.taskKey}</span>
                              <span className="truncate">{b.title}</span>
                            </button>
                            {canEdit ? (
                              <button
                                type="button"
                                onClick={() => {
                                  startTransition(async () => {
                                    await removeDependencyAction(b.dependencyId);
                                    await loadTask(task.id);
                                  });
                                }}
                                className="text-muted-foreground hover:text-destructive cursor-pointer"
                                aria-label={`Remove dependency ${b.taskKey}`}
                              >
                                <X className="size-3" />
                              </button>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    )}
                    {canEdit && blockerCandidates.length > 0 ? (
                      <div className="flex gap-1.5 pt-1">
                        <Select value={newBlockerId} onValueChange={setNewBlockerId}>
                          <SelectTrigger className="h-8 flex-1 text-xs">
                            <SelectValue placeholder="Link blocker..." />
                          </SelectTrigger>
                          <SelectContent>
                            {blockerCandidates.map((s) => (
                              <SelectItem key={s.id} value={s.id}>
                                {s.taskKey} · {s.title}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!newBlockerId || isPending}
                          onClick={handleAddBlocker}
                        >
                          Add
                        </Button>
                      </div>
                    ) : null}
                  </div>

                  {task.dueDate ? (
                    <p className="text-muted-foreground text-center text-[11px]">
                      Target deadline: {formatDateOnly(task.dueDate)}
                    </p>
                  ) : null}

                  {canDelete ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive w-full"
                      onClick={() => setDeleteOpen(true)}
                    >
                      <Trash2 className="size-3.5" />
                      Delete task
                    </Button>
                  ) : null}
                </aside>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete task?"
        description={`"${task?.title ?? ''}" and its subtasks/comments will be permanently deleted.`}
        confirmLabel="Delete task"
        destructive
        pending={isPending}
        onConfirm={handleDelete}
      />
    </>
  );
}
