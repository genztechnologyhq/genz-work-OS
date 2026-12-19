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
import { cn } from '@/lib/utils';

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
  const [showMore, setShowMore] = useState(false);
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
    setShowMore(false);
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
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto p-6">
        <DialogHeader>
          <DialogTitle className="font-display text-lg font-extrabold tracking-[-0.03em]">
            New project
          </DialogTitle>
          <DialogDescription className="text-xs">
            Start quickly with a name and type — configure dates and team anytime.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="proj-name" className="text-[11px]">
                Name
              </Label>
              <Input
                id="proj-name"
                autoFocus
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!codeEdited) setCode(deriveProjectCode(e.target.value));
                }}
                placeholder="AgriX"
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="proj-code" className="text-[11px]">
                Key
              </Label>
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

          <div className="space-y-1">
            <Label className="text-[11px]">Type</Label>
            <Select value={projectType} onValueChange={(v) => setProjectType(v as ProjectType)}>
              <SelectTrigger className="h-9 text-xs">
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
            {showMore ? 'Hide details' : 'More options (description, dates, visibility, team)'}
          </button>

          {showMore ? (
            <div className="border-genz-border-subtle bg-genz-stone/40 space-y-3 rounded-2xl border p-4">
              <div className="space-y-1">
                <Label className="text-[11px]">Description</Label>
                <RichTextEditor
                  value={description}
                  onChange={setDescription}
                  placeholder="Goals, scope, context..."
                  minHeightClass="min-h-20"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <Label className="text-[11px]">Status</Label>
                  <Select value={status} onValueChange={(v) => setStatus(v as ProjectStatus)}>
                    <SelectTrigger className="h-9 text-xs">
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

                <div className="space-y-1">
                  <Label className="text-[11px]">Visibility</Label>
                  <Select
                    value={visibility}
                    onValueChange={(v) => setVisibility(v as ProjectVisibility)}
                  >
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="org">Whole team</SelectItem>
                      <SelectItem value="restricted">Members only</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label className="text-[11px]">Manager</Label>
                  <Select value={managerId} onValueChange={setManagerId}>
                    <SelectTrigger className="h-9 text-xs">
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
                <div className="space-y-1">
                  <Label htmlFor="proj-start" className="text-[11px]">
                    Start
                  </Label>
                  <Input
                    id="proj-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="proj-target" className="text-[11px]">
                    Target
                  </Label>
                  <Input
                    id="proj-target"
                    type="date"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-[11px]">Team members</Label>
                <div className="flex flex-wrap gap-1.5">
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
            <Button type="submit" size="sm" disabled={isPending || !name.trim() || !code.trim()}>
              {isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
              Create project
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
