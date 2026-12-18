'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, UserMinus, UserPlus } from 'lucide-react';
import { toast } from 'sonner';

import { UserAvatar } from '@/components/shared/user-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  addProjectMemberAction,
  removeProjectMemberAction,
  updateProjectMemberRoleAction,
} from '@/features/projects/actions';
import type { PersonSummary } from '@/features/projects/queries';
import { PROJECT_ROLE_LABELS, type ProjectRole } from '@/lib/auth/permissions';

interface ProjectMembersPanelProps {
  projectId: string;
  projectManagerId: string;
  members: Array<PersonSummary & { projectRole: ProjectRole; addedAt: string }>;
  allTeamMembers: PersonSummary[];
  canManage: boolean;
}

export function ProjectMembersPanel({
  projectId,
  projectManagerId,
  members,
  allTeamMembers,
  canManage,
}: ProjectMembersPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const memberIds = new Set(members.map((m) => m.userId));
  const candidates = allTeamMembers.filter((m) => !memberIds.has(m.userId));
  const [selectedUserId, setSelectedUserId] = useState(candidates[0]?.userId ?? '');
  const [selectedRole, setSelectedRole] = useState<ProjectRole>('member');

  const handleAdd = () => {
    if (!selectedUserId) return;
    startTransition(async () => {
      const result = await addProjectMemberAction({
        projectId,
        userId: selectedUserId,
        projectRole: selectedRole,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success('Member added to project.');
      setSelectedUserId('');
      router.refresh();
    });
  };

  const handleRoleChange = (userId: string, role: ProjectRole) => {
    startTransition(async () => {
      const result = await updateProjectMemberRoleAction({
        projectId,
        userId,
        projectRole: role,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success('Project role updated.');
      router.refresh();
    });
  };

  const handleRemove = (userId: string, name: string) => {
    startTransition(async () => {
      const result = await removeProjectMemberAction({ projectId, userId });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success(`Removed ${name} from project.`);
      router.refresh();
    });
  };

  return (
    <div className="bg-card space-y-5 rounded-xl border p-6">
      <div>
        <h2 className="text-base font-semibold tracking-tight">Project team</h2>
        <p className="text-muted-foreground mt-0.5 text-xs">
          Assigned leads, active contributors, and read-only viewers.
        </p>
      </div>

      {canManage && candidates.length > 0 ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Select value={selectedUserId} onValueChange={setSelectedUserId}>
            <SelectTrigger className="flex-1">
              <SelectValue placeholder="Choose a teammate to add..." />
            </SelectTrigger>
            <SelectContent>
              {candidates.map((c) => (
                <SelectItem key={c.userId} value={c.userId}>
                  {c.fullName}
                  {c.jobTitle ? ` · ${c.jobTitle}` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={selectedRole} onValueChange={(v) => setSelectedRole(v as ProjectRole)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="lead">Project Lead</SelectItem>
              <SelectItem value="member">Member</SelectItem>
              <SelectItem value="viewer">Viewer</SelectItem>
            </SelectContent>
          </Select>

          <Button size="sm" onClick={handleAdd} disabled={isPending || !selectedUserId}>
            {isPending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <UserPlus className="size-3.5" />
            )}
            Add
          </Button>
        </div>
      ) : null}

      <ul className="divide-y rounded-lg border">
        {members.map((m) => {
          const isManager = m.userId === projectManagerId;
          return (
            <li
              key={m.userId}
              className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <Link href={`/team/${m.userId}`} className="group flex min-w-0 items-center gap-3">
                <UserAvatar name={m.fullName} src={m.avatarUrl} size="sm" />
                <div className="min-w-0">
                  <div className="group-hover:text-brand truncate text-sm font-medium transition-colors">
                    {m.fullName}
                    {isManager ? (
                      <Badge variant="brand" className="ml-2 text-[10px]">
                        Manager
                      </Badge>
                    ) : null}
                  </div>
                  <div className="text-muted-foreground truncate text-xs">
                    {m.jobTitle || 'GenZ Team'}
                  </div>
                </div>
              </Link>

              <div className="flex items-center gap-2">
                {canManage && !isManager ? (
                  <>
                    <Select
                      value={m.projectRole}
                      disabled={isPending}
                      onValueChange={(v) => handleRoleChange(m.userId, v as ProjectRole)}
                    >
                      <SelectTrigger className="h-8 w-36 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="lead">Project Lead</SelectItem>
                        <SelectItem value="member">Member</SelectItem>
                        <SelectItem value="viewer">Viewer</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      disabled={isPending}
                      onClick={() => handleRemove(m.userId, m.fullName)}
                      aria-label={`Remove ${m.fullName}`}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <UserMinus className="size-3.5" />
                    </Button>
                  </>
                ) : (
                  <Badge variant="outline">{PROJECT_ROLE_LABELS[m.projectRole]}</Badge>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
