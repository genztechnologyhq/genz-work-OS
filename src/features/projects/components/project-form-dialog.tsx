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
import { createProjectAction } from '@/features/projects/actions';
import type { PersonSummary } from '@/features/projects/queries';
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
import { deriveProjectCode } from '@/lib/files';
import { EMPTY_TIPTAP_DOC, type TipTapNode } from '@/lib/tiptap';

interface ProjectFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  teamMembers: PersonSummary[];
  defaultManagerId: string;
}

export function ProjectFormDialog({
  open,
  onOpenChange,
  teamMembers,
  defaultManagerId,
}: ProjectFormDialogProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [codeEdited, setCodeEdited] = useState(false);
  const [description, setDescription] = useState<TipTapNode>(EMPTY_TIPTAP_DOC);
  const [projectType, setProjectType] = useState<ProjectType>('internal_product');
  const [status, setStatus] = useState<ProjectStatus>('active');
  const [priority, setPriority] = useState<WorkPriority>('medium');
  const [visibility, setVisibility] = useState<ProjectVisibility>('org');
  const [managerId, setManagerId] = useState(defaultManagerId);
  const [startDate, setStartDate] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);

  const resetForm = () => {
    setName('');
    setCode('');
    setCodeEdited(false);
    setDescription(EMPTY_TIPTAP_DOC);
    setProjectType('internal_product');
    setStatus('active');
    setPriority('medium');
    setVisibility('org');
    setManagerId(defaultManagerId);
    setStartDate('');
    setTargetDate('');
    setSelectedMemberIds([]);
  };

  const toggleMember = (userId: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId],
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await createProjectAction({
        name,
        code: code.toUpperCase(),
        description,
        projectType,
        status,
        priority,
        visibility,
        projectManagerId: managerId,
        startDate,
        targetCompletionDate: targetDate,
        memberIds: selectedMemberIds,
      });

      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      toast.success(`Project "${name}" created.`);
      resetForm();
      onOpenChange(false);
      router.push(`/projects/${result.data.id}`);
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create project</DialogTitle>
          <DialogDescription>
            Internal products (like AgriX), client engagements, or research initiatives.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="proj-name">Project name</Label>
              <Input
                id="proj-name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!codeEdited) setCode(deriveProjectCode(e.target.value));
                }}
                placeholder="AgriX"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="proj-code">Key code</Label>
              <Input
                id="proj-code"
                value={code}
                onChange={(e) => {
                  setCodeEdited(true);
                  setCode(
                    e.target.value
                      .toUpperCase()
                      .replace(/[^A-Z0-9]/g, '')
                      .slice(0, 8),
                  );
                }}
                placeholder="AGX"
                className="font-mono uppercase"
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Description</Label>
            <RichTextEditor
              value={description}
              onChange={setDescription}
              placeholder="Goals, scope, deliverables, and context..."
              minHeightClass="min-h-24"
            />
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
              <Select value={managerId} onValueChange={setManagerId}>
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
              <Label htmlFor="proj-start">Start date</Label>
              <Input
                id="proj-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="proj-target">Target completion</Label>
              <Input
                id="proj-target"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Initial team members</Label>
            <div className="flex flex-wrap gap-1.5 rounded-md border p-2.5">
              {teamMembers
                .filter((m) => m.userId !== managerId)
                .map((m) => {
                  const active = selectedMemberIds.includes(m.userId);
                  return (
                    <button
                      key={m.userId}
                      type="button"
                      onClick={() => toggleMember(m.userId)}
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

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending || !name.trim() || !code.trim()}>
              {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              Create project
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
