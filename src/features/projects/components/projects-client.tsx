'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Calendar, FolderKanban, Lock, Plus, Search } from 'lucide-react';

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
          icon={FolderKanban}
          title={projects.length === 0 ? 'No projects yet' : 'No matching projects'}
          description={
            projects.length === 0
              ? 'Create your first GenZ project — like AgriX — to start tracking milestones, tasks, and team activity.'
              : 'Try adjusting your search or filter selections.'
          }
          action={
            canCreate && projects.length === 0 ? (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="size-4" />
                Create first project
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((project) => {
            const pct =
              project.totalTasks > 0
                ? Math.round((project.completedTasks / project.totalTasks) * 100)
                : 0;
            return (
              <Link
                key={project.id}
                href={`/projects/${project.id}`}
                className="bg-card hover:border-foreground/25 group flex h-full flex-col justify-between gap-4 rounded-xl border p-5 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 font-mono text-[11px] font-medium">
                          {project.code}
                        </span>
                        {project.visibility === 'restricted' ? (
                          <span className="text-muted-foreground inline-flex items-center gap-1 text-[11px]">
                            <Lock className="size-3" />
                            Private
                          </span>
                        ) : null}
                      </div>
                      <h2 className="group-hover:text-brand truncate text-base font-semibold tracking-tight transition-colors">
                        {project.name}
                      </h2>
                    </div>
                    <ProjectStatusBadge status={project.status} />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <ProjectTypeBadge type={project.projectType} />
                    <PriorityBadge priority={project.priority} />
                    {project.blockedTasks > 0 ? (
                      <Badge variant="destructive">{project.blockedTasks} blocked</Badge>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-3 border-t pt-3.5">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">
                        {project.completedTasks} / {project.totalTasks} tasks completed
                      </span>
                      <span className="font-medium tabular-nums">{pct}%</span>
                    </div>
                    <div className="bg-muted h-1.5 overflow-hidden rounded-full">
                      <div
                        className="bg-genz-cta h-full rounded-full transition-[width] duration-300 ease-out"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex -space-x-2">
                      {project.members.slice(0, 4).map((m) => (
                        <UserAvatar
                          key={m.userId}
                          name={m.fullName}
                          src={m.avatarUrl}
                          size="sm"
                          className="ring-2 ring-card"
                        />
                      ))}
                      {project.memberCount > 4 ? (
                        <span className="bg-muted text-muted-foreground ring-card flex size-7 items-center justify-center rounded-full text-[10px] font-medium ring-2">
                          +{project.memberCount - 4}
                        </span>
                      ) : null}
                    </div>
                    {project.targetCompletionDate ? (
                      <span className="text-muted-foreground inline-flex items-center gap-1 tabular-nums">
                        <Calendar className="size-3" />
                        {formatDateOnly(project.targetCompletionDate)}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">No target date</span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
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
