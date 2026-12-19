'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Lock, Plus, Search } from 'lucide-react';

import { EmptyState } from '@/components/shared/empty-state';
import { UserAvatar } from '@/components/shared/user-avatar';
import {
  PriorityBadge,
  ProjectStatusBadge,
  ProjectTypeBadge,
} from '@/components/shared/work-badges';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ProjectFormDialog } from '@/features/projects/components/project-form-dialog';
import type { PersonSummary, ProjectListItem } from '@/features/projects/queries';
import {
  PROJECT_STATUS_LABELS,
  PROJECT_STATUSES,
  PROJECT_TYPE_LABELS,
  PROJECT_TYPES,
} from '@/lib/auth/permissions';
import { formatDateOnly } from '@/lib/dates';

interface ProjectsClientProps {
  projects: ProjectListItem[];
  teamMembers: PersonSummary[];
  canCreate: boolean;
  defaultManagerId: string;
}

export function ProjectsClient({
  projects,
  teamMembers,
  canCreate,
  defaultManagerId,
}: ProjectsClientProps) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('active_all');
  const [createOpen, setCreateOpen] = useState(false);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter === 'active_all' && p.status === 'archived') return false;
      if (statusFilter !== 'active_all' && statusFilter !== 'all' && p.status !== statusFilter) {
        return false;
      }
      if (typeFilter !== 'all' && p.projectType !== typeFilter) return false;
      if (!needle) return true;
      return (
        p.name.toLowerCase().includes(needle) ||
        p.code.toLowerCase().includes(needle) ||
        (p.projectManager?.fullName ?? '').toLowerCase().includes(needle)
      );
    });
  }, [projects, query, typeFilter, statusFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1 max-w-md">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects by name, key, or manager..."
              className="pl-9"
            />
          </div>

          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="All types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              {PROJECT_TYPES.map((t) => (
                <SelectItem key={t} value={t}>
                  {PROJECT_TYPE_LABELS[t]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active_all">Exclude archived</SelectItem>
              <SelectItem value="all">All statuses</SelectItem>
              {PROJECT_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {PROJECT_STATUS_LABELS[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {canCreate ? (
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" />
            New project
          </Button>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={projects.length === 0 ? 'No projects yet' : 'No matching projects'}
          description={
            projects.length === 0
              ? 'Create your first GenZ project — like AgriX — to start tracking milestones, tasks, and team activity.'
              : 'Try adjusting your search or filter selections.'
          }
          action={
            canCreate && projects.length === 0 ? (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="size-3.5" />
                Create first project
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="bg-genz-surface border-genz-border-subtle overflow-x-auto rounded-2xl border shadow-[0_1px_2px_rgba(33,22,41,0.04)] dark:shadow-none">
          <table className="w-full min-w-[680px] border-collapse text-left">
            <thead>
              <tr className="border-genz-border-subtle bg-genz-stone/50 text-genz-muted border-b text-[11px] font-medium">
                <th className="py-2.5 pr-3 pl-4">Project</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Type</th>
                <th className="px-3 py-2.5">Priority</th>
                <th className="px-3 py-2.5">Progress</th>
                <th className="px-3 py-2.5">Team</th>
                <th className="py-2.5 pr-4 pl-3 text-right">Target</th>
              </tr>
            </thead>
            <tbody className="divide-genz-border-subtle divide-y">
              {filtered.map((project) => {
                const pct =
                  project.totalTasks > 0
                    ? Math.round((project.completedTasks / project.totalTasks) * 100)
                    : 0;
                return (
                  <tr
                    key={project.id}
                    className="group hover:bg-genz-stone/40 transition-[background-color] duration-150"
                  >
                    <td className="py-3 pr-3 pl-4">
                      <Link
                        href={`/projects/${project.id}`}
                        className="flex min-w-0 items-center gap-2.5"
                      >
                        <span className="bg-genz-stone text-genz-muted shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-medium">
                          {project.code}
                        </span>
                        <span className="text-genz-dark-text group-hover:text-genz-accent truncate text-[13px] font-semibold transition-[color]">
                          {project.name}
                        </span>
                        {project.visibility === 'restricted' ? (
                          <Lock
                            className="text-genz-muted size-3 shrink-0"
                            aria-label="Private project"
                          />
                        ) : null}
                        {project.blockedTasks > 0 ? (
                          <Badge variant="destructive" className="shrink-0">
                            {project.blockedTasks} blocked
                          </Badge>
                        ) : null}
                      </Link>
                    </td>
                    <td className="px-3 py-3">
                      <ProjectStatusBadge status={project.status} />
                    </td>
                    <td className="px-3 py-3">
                      <ProjectTypeBadge type={project.projectType} />
                    </td>
                    <td className="px-3 py-3">
                      <PriorityBadge priority={project.priority} />
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="bg-genz-stone h-1.5 w-20 overflow-hidden rounded-full">
                          <div
                            className="bg-genz-cta dark:bg-genz-accent h-full rounded-full transition-[width] duration-200 ease-out"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-genz-muted text-[11px] tabular-nums">
                          {project.completedTasks}/{project.totalTasks}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex -space-x-1.5">
                        {project.members.slice(0, 4).map((m) => (
                          <UserAvatar
                            key={m.userId}
                            name={m.fullName}
                            src={m.avatarUrl}
                            size="sm"
                            className="ring-genz-surface size-6 ring-2"
                          />
                        ))}
                        {project.memberCount > 4 ? (
                          <span className="bg-genz-stone text-genz-muted ring-genz-surface flex size-6 items-center justify-center rounded-full text-[10px] font-medium ring-2">
                            +{project.memberCount - 4}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="text-genz-muted py-3 pr-4 pl-3 text-right text-xs tabular-nums">
                      {project.targetCompletionDate
                        ? formatDateOnly(project.targetCompletionDate)
                        : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ProjectFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        teamMembers={teamMembers}
        defaultManagerId={defaultManagerId}
      />
    </div>
  );
}
