'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Loader2, Lock, Plus, Target, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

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
import { Textarea } from '@/components/ui/textarea';
import { deleteGoalAction, saveGoalAction } from '@/features/learning/actions';
import type { MemberGoalItem } from '@/features/learning/queries';
import type { SkillRow } from '@/features/organization/queries';
import {
  GOAL_STATUS_LABELS,
  GOAL_TYPE_LABELS,
  GOAL_TYPES,
  type GoalStatus,
  type GoalType,
} from '@/lib/auth/permissions';
import { formatDateOnly } from '@/lib/dates';

interface GoalsClientProps {
  goals: MemberGoalItem[];
  skills: SkillRow[];
  dimensions: Array<{ key: string; label: string }>;
}

export function GoalsClient({ goals, skills, dimensions }: GoalsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<MemberGoalItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MemberGoalItem | null>(null);

  const [title, setTitle] = useState('');
  const [goalType, setGoalType] = useState<GoalType>('learning');
  const [description, setDescription] = useState('');
  const [skillId, setSkillId] = useState('none');
  const [dimensionKey, setDimensionKey] = useState('none');
  const [targetDate, setTargetDate] = useState('');
  const [status, setStatus] = useState<GoalStatus>('active');
  const [progressNote, setProgressNote] = useState('');
  const [visibleToManagers, setVisibleToManagers] = useState(true);

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setGoalType('learning');
    setDescription('');
    setSkillId('none');
    setDimensionKey('none');
    setTargetDate('');
    setStatus('active');
    setProgressNote('');
    setVisibleToManagers(true);
    setDialogOpen(true);
  };

  const openEdit = (g: MemberGoalItem) => {
    setEditing(g);
    setTitle(g.title);
    setGoalType(g.goalType);
    setDescription(g.description ?? '');
    setSkillId(g.skillId ?? 'none');
    setDimensionKey(g.dimensionKey ?? 'none');
    setTargetDate(g.targetDate ?? '');
    setStatus(g.status);
    setProgressNote(g.progressNote ?? '');
    setVisibleToManagers(g.isVisibleToManagers);
    setDialogOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await saveGoalAction({
        id: editing?.id,
        title,
        goalType,
        description,
        skillId: skillId === 'none' ? null : skillId,
        dimensionKey: dimensionKey === 'none' ? null : dimensionKey,
        targetDate: targetDate || null,
        status,
        progressNote,
        isVisibleToManagers: visibleToManagers,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setDialogOpen(false);
      toast.success(editing ? 'Goal updated.' : 'Goal created.');
      router.refresh();
    });
  };

  const markComplete = (g: MemberGoalItem) => {
    startTransition(async () => {
      const result = await saveGoalAction({
        id: g.id,
        title: g.title,
        goalType: g.goalType,
        description: g.description ?? '',
        skillId: g.skillId,
        dimensionKey: g.dimensionKey,
        targetDate: g.targetDate,
        status: 'completed',
        progressNote: g.progressNote ?? '',
        isVisibleToManagers: g.isVisibleToManagers,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success(`Goal "${g.title}" completed!`);
      router.refresh();
    });
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    startTransition(async () => {
      const result = await deleteGoalAction(deleteTarget.id);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setDeleteTarget(null);
      toast.success('Goal deleted.');
      router.refresh();
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button size="sm" onClick={openNew}>
          <Plus className="size-4" />
          New goal
        </Button>
      </div>

      {goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No goals set yet"
          description="Set focused learning, growth, or delivery goals to guide your work and Friday reflections."
          action={
            <Button size="sm" onClick={openNew}>
              <Plus className="size-4" />
              Create first goal
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {goals.map((g) => (
            <article
              key={g.id}
              className="bg-card flex flex-col justify-between gap-4 rounded-xl border p-5"
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="brand">{GOAL_TYPE_LABELS[g.goalType]}</Badge>
                  <Badge
                    variant={
                      g.status === 'completed'
                        ? 'success'
                        : g.status === 'paused'
                          ? 'muted'
                          : 'secondary'
                    }
                  >
                    {GOAL_STATUS_LABELS[g.status]}
                  </Badge>
                  {!g.isVisibleToManagers ? (
                    <Badge variant="outline" className="gap-1 text-[10px]">
                      <Lock className="size-2.5" />
                      Private
                    </Badge>
                  ) : null}
                </div>
                <h2 className="text-base font-semibold tracking-tight">{g.title}</h2>
                {g.description ? (
                  <p className="text-muted-foreground text-sm leading-relaxed">{g.description}</p>
                ) : null}
                {g.progressNote ? (
                  <div className="bg-muted/40 rounded-lg border px-3 py-2 text-xs">
                    <span className="font-medium">Progress note:</span> {g.progressNote}
                  </div>
                ) : null}
                <div className="text-muted-foreground flex flex-wrap gap-2 text-xs">
                  {g.skillName ? <span>Skill: {g.skillName}</span> : null}
                  {g.dimensionLabel ? <span>· Growth area: {g.dimensionLabel}</span> : null}
                  {g.targetDate ? <span>· Target: {formatDateOnly(g.targetDate)}</span> : null}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t pt-3">
                {g.status !== 'completed' ? (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    onClick={() => markComplete(g)}
                  >
                    <CheckCircle2 className="size-3.5" />
                    Mark complete
                  </Button>
                ) : null}
                <Button variant="ghost" size="sm" onClick={() => openEdit(g)}>
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => setDeleteTarget(g)}
                  aria-label="Delete goal"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit goal' : 'New personal goal'}</DialogTitle>
            <DialogDescription>
              Connect your learning, professional growth, or delivery objectives.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="goal-title">Title</Label>
              <Input
                id="goal-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Master Postgres query optimization for AgriX"
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select value={goalType} onValueChange={(v) => setGoalType(v as GoalType)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {GOAL_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {GOAL_TYPE_LABELS[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select value={status} onValueChange={(v) => setStatus(v as GoalStatus)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="paused">Paused</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="goal-desc">Description</Label>
              <Textarea
                id="goal-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="min-h-20"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Related skill</Label>
                <Select value={skillId} onValueChange={setSkillId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {skills.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Growth dimension</Label>
                <Select value={dimensionKey} onValueChange={setDimensionKey}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {dimensions.map((d) => (
                      <SelectItem key={d.key} value={d.key}>
                        {d.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="goal-date">Target date</Label>
              <Input
                id="goal-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="goal-note">Progress note</Label>
              <Textarea
                id="goal-note"
                value={progressNote}
                onChange={(e) => setProgressNote(e.target.value)}
                className="min-h-16"
                placeholder="Latest milestone or reflection..."
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={visibleToManagers}
                onChange={(e) => setVisibleToManagers(e.target.checked)}
                className="size-4 rounded border"
              />
              Visible to Founder / Product Manager / Mentor for growth support
            </label>

            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending || !title.trim()}>
                {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
                Save goal
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete goal?"
        description={`"${deleteTarget?.title ?? ''}" will be permanently deleted.`}
        confirmLabel="Delete"
        destructive
        pending={isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
