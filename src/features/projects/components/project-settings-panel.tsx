'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Archive, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { RichTextEditor } from '@/components/editor/rich-text-editor';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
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
import {
  archiveProjectAction,
  deleteProjectAction,
  updateProjectAction,
} from '@/features/projects/actions';
import type { PersonSummary, ProjectDetail } from '@/features/projects/queries';
import {
  PROJECT_STATUS_LABELS,
  PROJECT_STATUSES,
  PROJECT_TYPE_LABELS,
  PROJECT_TYPES,
  WORK_PRIORITIES,
  WORK_PRIORITY_LABELS,
  type ProjectStatus,
  type ProjectType,
  type ProjectVisibility,
  type WorkPriority,
} from '@/lib/auth/permissions';
import { sanitizeTipTapDoc, type TipTapNode } from '@/lib/tiptap';

interface ProjectSettingsPanelProps {
  project: ProjectDetail;
  teamMembers: PersonSummary[];
  canChangeGovernance: boolean;
  canDelete: boolean;
}

export function ProjectSettingsPanel({
  project,
  teamMembers,
  canChangeGovernance,
  canDelete,
}: ProjectSettingsPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState<TipTapNode>(
    sanitizeTipTapDoc(project.description),
  );
  const [projectType, setProjectType] = useState<ProjectType>(project.projectType);
  const [status, setStatus] = useState<ProjectStatus>(project.status);
  const [priority, setPriority] = useState<WorkPriority>(project.priority);
  const [visibility, setVisibility] = useState<ProjectVisibility>(project.visibility);
  const [managerId, setManagerId] = useState(project.projectManagerId);
  const [startDate, setStartDate] = useState(project.startDate ?? '');
  const [targetDate, setTargetDate] = useState(project.targetCompletionDate ?? '');
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await updateProjectAction({
        projectId: project.id,
        expectedVersion: project.version,
        name,
        description,
        projectType,
        status,
        priority,
        visibility,
        projectManagerId: managerId,
        startDate,
        targetCompletionDate: targetDate,
      });

      if (!result.ok) {
        toast.error(result.error.message);
        if (result.error.code === 'CONFLICT') router.refresh();
        return;
      }

      toast.success('Project updated.');
      router.refresh();
    });
  };

  const handleArchive = () => {
    startTransition(async () => {
      const result = await archiveProjectAction(project.id);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setArchiveOpen(false);
      toast.success(`Archived "${project.name}".`);
      router.refresh();
    });
  };

  const handleDelete = () => {
    startTransition(async () => {
      const result = await deleteProjectAction(project.id);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success(`Deleted "${project.name}".`);
      router.push('/projects');
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSave} className="bg-card space-y-4 rounded-xl border p-6">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Project details</h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            Status and detail updates are tracked automatically in the Team Activity Feed.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="edit-proj-name">Project name</Label>
            <Input
              id="edit-proj-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Description</Label>
            <RichTextEditor value={description} onChange={setDescription} />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label>Type</Label>
            <Select value={projectType} onValueChange={(v) => setProjectType(v as ProjectType)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PROJECT_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {PROJECT_TYPE_LABELS[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as ProjectStatus)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PROJECT_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {PROJECT_STATUS_LABELS[s]}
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
            <Label>Visibility</Label>
            <Select
              value={visibility}
              disabled={!canChangeGovernance}
              onValueChange={(v) => setVisibility(v as ProjectVisibility)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="org">Whole team</SelectItem>
                <SelectItem value="restricted">Members only</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label>Project manager</Label>
            <Select value={managerId} disabled={!canChangeGovernance} onValueChange={setManagerId}>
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
            <Label htmlFor="edit-proj-start">Start date</Label>
            <Input
              id="edit-proj-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-proj-target">Target completion</Label>
            <Input
              id="edit-proj-target"
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button type="submit" disabled={isPending}>
            {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            Save changes
          </Button>
        </div>
      </form>

      <div className="bg-card space-y-4 rounded-xl border p-6">
        <h3 className="text-sm font-semibold tracking-tight">Archive &amp; removal</h3>
        <div className="flex flex-wrap gap-3">
          {project.status !== 'archived' ? (
            <Button variant="outline" size="sm" onClick={() => setArchiveOpen(true)}>
              <Archive className="size-3.5" />
              Archive project
            </Button>
          ) : null}
          {canDelete ? (
            <Button
              variant="outline"
              size="sm"
              className="text-destructive hover:text-destructive"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="size-3.5" />
              Delete permanently
            </Button>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        open={archiveOpen}
        onOpenChange={setArchiveOpen}
        title="Archive project?"
        description={`"${project.name}" will move to archived status while keeping all tasks and activity history intact.`}
        confirmLabel="Archive"
        pending={isPending}
        onConfirm={handleArchive}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete project permanently?"
        description={`This will permanently delete "${project.name}" along with its tasks, milestones, and comments. Prefer archiving whenever history matters.`}
        confirmLabel="Delete permanently"
        destructive
        pending={isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
