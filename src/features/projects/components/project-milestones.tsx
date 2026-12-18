'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Flag, Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { UserAvatar } from '@/components/shared/user-avatar';
import { MilestoneStatusBadge } from '@/components/shared/work-badges';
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
import { Textarea } from '@/components/ui/textarea';
import {
  createMilestoneAction,
  deleteMilestoneAction,
  updateMilestoneAction,
} from '@/features/projects/actions';
import type { MilestoneItem, PersonSummary } from '@/features/projects/queries';
import type { MilestoneStatus } from '@/lib/auth/permissions';
import { formatDateOnly } from '@/lib/dates';

interface ProjectMilestonesProps {
  projectId: string;
  milestones: MilestoneItem[];
  teamMembers: PersonSummary[];
  defaultOwnerId: string;
  canManage: boolean;
}

export function ProjectMilestones({
  projectId,
  milestones,
  teamMembers,
  defaultOwnerId,
  canManage,
}: ProjectMilestonesProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [ownerId, setOwnerId] = useState(defaultOwnerId);
  const [deleteTarget, setDeleteTarget] = useState<MilestoneItem | null>(null);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await createMilestoneAction({
        projectId,
        title,
        description,
        dueDate,
        ownerId,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setTitle('');
      setDescription('');
      setDueDate('');
      setShowAdd(false);
      toast.success('Milestone added.');
      router.refresh();
    });
  };

  const handleStatusChange = (m: MilestoneItem, nextStatus: MilestoneStatus) => {
    startTransition(async () => {
      const result = await updateMilestoneAction({
        milestoneId: m.id,
        projectId,
        title: m.title,
        description: m.description ?? '',
        dueDate: m.dueDate ?? '',
        ownerId: m.ownerId,
        status: nextStatus,
        completionNote: m.completionNote ?? '',
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success(
        nextStatus === 'completed'
          ? `Completed milestone "${m.title}".`
          : `Updated milestone status.`,
      );
      router.refresh();
    });
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    startTransition(async () => {
      const result = await deleteMilestoneAction({ milestoneId: deleteTarget.id, projectId });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setDeleteTarget(null);
      toast.success('Milestone removed.');
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Project milestones</h2>
          <p className="text-muted-foreground text-xs">
            Completing a milestone automatically records an update in the Team Activity Feed.
          </p>
        </div>
        {canManage ? (
          <Button size="sm" onClick={() => setShowAdd((prev) => !prev)}>
            <Plus className="size-4" />
            Add milestone
          </Button>
        ) : null}
      </div>

      {showAdd && canManage ? (
        <form
          onSubmit={handleCreate}
          className="bg-card grid gap-4 rounded-xl border p-5 sm:grid-cols-2"
        >
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="ms-title">Title</Label>
            <Input
              id="ms-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Offline sync beta release"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Owner</Label>
            <Select value={ownerId} onValueChange={setOwnerId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {teamMembers.map((m) => (
                  <SelectItem key={m.userId} value={m.userId}>
                    {m.fullName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ms-due">Target date</Label>
            <Input
              id="ms-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="ms-desc">Description</Label>
            <Textarea
              id="ms-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Key deliverables or exit criteria..."
              className="min-h-20"
            />
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button variant="ghost" size="sm" onClick={() => setShowAdd(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isPending || !title.trim()}>
              {isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
              Save milestone
            </Button>
          </div>
        </form>
      ) : null}

      {milestones.length === 0 ? (
        <EmptyState
          icon={Flag}
          title="No milestones yet"
          description="Break this project into meaningful checkpoints so progress is easy for the whole team to follow."
        />
      ) : (
        <div className="divide-y rounded-xl border bg-card">
          {milestones.map((m) => (
            <div
              key={m.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold">{m.title}</span>
                  <MilestoneStatusBadge status={m.status} />
                </div>
                {m.description ? (
                  <p className="text-muted-foreground text-xs">{m.description}</p>
                ) : null}
                <div className="text-muted-foreground flex flex-wrap items-center gap-3 text-xs">
                  {m.owner ? (
                    <span className="inline-flex items-center gap-1.5">
                      <UserAvatar
                        name={m.owner.fullName}
                        src={m.owner.avatarUrl}
                        size="sm"
                        className="size-5 text-[9px]"
                      />
                      {m.owner.fullName}
                    </span>
                  ) : null}
                  <span>Due {formatDateOnly(m.dueDate)}</span>
                </div>
              </div>

              {canManage ? (
                <div className="flex shrink-0 items-center gap-2">
                  {m.status !== 'completed' ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleStatusChange(m, 'completed')}
                    >
                      <CheckCircle2 className="size-3.5" />
                      Complete
                    </Button>
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleStatusChange(m, 'in_progress')}
                    >
                      Reopen
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setDeleteTarget(m)}
                    aria-label={`Delete milestone ${m.title}`}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete milestone?"
        description={`"${deleteTarget?.title ?? ''}" will be removed. Linked tasks will remain in the project.`}
        confirmLabel="Delete"
        destructive
        pending={isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
