'use client';

import { useMemo, useState } from 'react';
import { CheckSquare, Plus, Search } from 'lucide-react';

import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { PersonSummary } from '@/features/projects/queries';
import { TaskDetailDialog } from '@/features/tasks/components/task-detail-dialog';
import { TaskFormDialog } from '@/features/tasks/components/task-form-dialog';
import { TaskListView } from '@/features/tasks/components/task-list-view';
import type { TaskListItem } from '@/features/tasks/queries';
import { WORK_PRIORITIES, WORK_PRIORITY_LABELS } from '@/lib/auth/permissions';
import { isOverdueDate } from '@/lib/dates';

interface MyTasksClientProps {
  tasks: TaskListItem[];
  projects: Array<{ id: string; name: string; code: string }>;
  teamMembers: PersonSummary[];
  currentUserId: string;
  todayIso: string;
  orgTimezone: string;
  canDelete: boolean;
}

export function MyTasksClient({
  tasks,
  projects,
  teamMembers,
  currentUserId,
  todayIso,
  orgTimezone,
  canDelete,
}: MyTasksClientProps) {
  const [tab, setTab] = useState('active');
  const [query, setQuery] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return tasks.filter((t) => {
      if (tab === 'active' && t.status === 'completed') return false;
      if (
        tab === 'today' &&
        (t.status === 'completed' ||
          (!isOverdueDate(t.dueDate, t.status, todayIso) && t.dueDate !== todayIso))
      ) {
        return false;
      }
      if (tab === 'in_review' && t.status !== 'in_review') return false;
      if (tab === 'blocked' && t.status !== 'blocked') return false;
      if (tab === 'completed' && t.status !== 'completed') return false;
      if (projectFilter !== 'all' && t.projectId !== projectFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (!needle) return true;
      return (
        t.title.toLowerCase().includes(needle) ||
        t.taskKey.toLowerCase().includes(needle) ||
        t.projectName.toLowerCase().includes(needle)
      );
    });
  }, [tasks, tab, query, projectFilter, priorityFilter, todayIso]);

  const counts = useMemo(() => {
    return {
      active: tasks.filter((t) => t.status !== 'completed').length,
      today: tasks.filter(
        (t) =>
          t.status !== 'completed' &&
          (isOverdueDate(t.dueDate, t.status, todayIso) || t.dueDate === todayIso),
      ).length,
      in_review: tasks.filter((t) => t.status === 'in_review').length,
      blocked: tasks.filter((t) => t.status === 'blocked').length,
      completed: tasks.filter((t) => t.status === 'completed').length,
    };
  }, [tasks, todayIso]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="h-auto flex-wrap">
            <TabsTrigger value="active">Active ({counts.active})</TabsTrigger>
            <TabsTrigger value="today">Due &amp; Overdue ({counts.today})</TabsTrigger>
            <TabsTrigger value="in_review">In Review ({counts.in_review})</TabsTrigger>
            <TabsTrigger value="blocked">Blocked ({counts.blocked})</TabsTrigger>
            <TabsTrigger value="completed">Completed ({counts.completed})</TabsTrigger>
          </TabsList>
        </Tabs>

        {projects.length > 0 ? (
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" />
            New task
          </Button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-52 max-w-sm">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search your tasks..."
            className="pl-9 h-9"
          />
        </div>

        <Select value={projectFilter} onValueChange={setProjectFilter}>
          <SelectTrigger className="h-9 w-44 text-xs">
            <SelectValue placeholder="All projects" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All projects</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="h-9 w-36 text-xs">
            <SelectValue placeholder="All priorities" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All priorities</SelectItem>
            {WORK_PRIORITIES.map((p) => (
              <SelectItem key={p} value={p}>
                {WORK_PRIORITY_LABELS[p]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title={tasks.length === 0 ? 'No tasks assigned yet' : 'Nothing in this view'}
          description={
            tasks.length === 0
              ? 'Tasks assigned to you or where you collaborate will automatically appear here.'
              : 'Try switching tabs or clearing your filters.'
          }
        />
      ) : (
        <TaskListView
          tasks={filtered}
          todayIso={todayIso}
          showProject
          onSelectTask={setSelectedTaskId}
        />
      )}

      {projects[0] ? (
        <TaskFormDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          projectId={projectFilter !== 'all' ? projectFilter : projects[0].id}
          teamMembers={teamMembers}
          milestones={[]}
          defaultOwnerId={currentUserId}
        />
      ) : null}

      <TaskDetailDialog
        taskId={selectedTaskId}
        onClose={() => setSelectedTaskId(null)}
        teamMembers={teamMembers}
        milestones={[]}
        siblingTasks={tasks}
        currentUserId={currentUserId}
        canEdit
        canDelete={canDelete}
        orgTimezone={orgTimezone}
      />
    </div>
  );
}
