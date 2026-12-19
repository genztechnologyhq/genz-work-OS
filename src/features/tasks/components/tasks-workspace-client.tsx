'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarDays, Columns3, List, Plus, Search } from 'lucide-react';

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
import type { MilestoneItem, PersonSummary } from '@/features/projects/queries';
import { KanbanBoard } from '@/features/tasks/components/kanban-board';
import { TaskCalendarView } from '@/features/tasks/components/task-calendar-view';
import { TaskDetailDialog } from '@/features/tasks/components/task-detail-dialog';
import { TaskFormDialog } from '@/features/tasks/components/task-form-dialog';
import { TaskListView } from '@/features/tasks/components/task-list-view';
import type { TaskListItem } from '@/features/tasks/queries';
import {
  TASK_STATUS_LABELS,
  TASK_STATUSES,
  WORK_PRIORITIES,
  WORK_PRIORITY_LABELS,
  type TaskStatus,
} from '@/lib/auth/permissions';
import { cn } from '@/lib/utils';

type ViewMode = 'kanban' | 'list' | 'calendar';

interface TasksWorkspaceClientProps {
  projectId: string;
  initialTasks: TaskListItem[];
  milestones: MilestoneItem[];
  teamMembers: PersonSummary[];
  currentUserId: string;
  canEdit: boolean;
  canDelete: boolean;
  todayIso: string;
  orgTimezone: string;
  initialSelectedTaskId?: string | null;
}

export function TasksWorkspaceClient({
  projectId,
  initialTasks,
  milestones,
  teamMembers,
  currentUserId,
  canEdit,
  canDelete,
  todayIso,
  orgTimezone,
  initialSelectedTaskId = null,
}: TasksWorkspaceClientProps) {
  const router = useRouter();
  const [optimisticState, setOptimisticState] = useState<{
    base: TaskListItem[];
    items: TaskListItem[];
  } | null>(null);
  const tasks =
    optimisticState && optimisticState.base === initialTasks ? optimisticState.items : initialTasks;
  const setTasks = (next: TaskListItem[]) =>
    setOptimisticState({ base: initialTasks, items: next });
  const [view, setView] = useState<ViewMode>('kanban');
  const [query, setQuery] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [createStatus, setCreateStatus] = useState<TaskStatus>('todo');
  const [parentTaskId, setParentTaskId] = useState<string | undefined>(undefined);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(initialSelectedTaskId);

  const filteredTasks = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return tasks.filter((t) => {
      if (assigneeFilter === 'unassigned' && t.ownerId !== null) return false;
      if (
        assigneeFilter !== 'all' &&
        assigneeFilter !== 'unassigned' &&
        t.ownerId !== assigneeFilter
      ) {
        return false;
      }
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (!needle) return true;
      return (
        t.title.toLowerCase().includes(needle) ||
        t.taskKey.toLowerCase().includes(needle) ||
        t.labels.some((l) => l.toLowerCase().includes(needle))
      );
    });
  }, [tasks, query, assigneeFilter, priorityFilter, statusFilter]);

  const openQuickCreate = (status: TaskStatus = 'todo', parentId?: string) => {
    setCreateStatus(status);
    setParentTaskId(parentId);
    setCreateOpen(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-52 flex-1 max-w-xs">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tasks, keys, labels..."
              className="pl-9 h-9"
            />
          </div>

          <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
            <SelectTrigger className="h-9 w-40 text-xs">
              <SelectValue placeholder="Owner" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All owners</SelectItem>
              <SelectItem value="unassigned">Unassigned</SelectItem>
              {teamMembers.map((m) => (
                <SelectItem key={m.userId} value={m.userId}>
                  {m.fullName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="h-9 w-36 text-xs">
              <SelectValue placeholder="Priority" />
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

          {view !== 'kanban' ? (
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 w-36 text-xs">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {TASK_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {TASK_STATUS_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="bg-muted inline-flex rounded-lg p-1"
            role="group"
            aria-label="Task view mode"
          >
            {(
              [
                { id: 'kanban', label: 'Board', icon: Columns3 },
                { id: 'list', label: 'List', icon: List },
                { id: 'calendar', label: 'Calendar', icon: CalendarDays },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setView(opt.id)}
                  className={cn(
                    'inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-[4px] px-2.5 text-xs font-medium transition-[background-color,color] duration-150 ease-out',
                    view === opt.id
                      ? 'bg-background text-foreground shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Icon className="size-3.5" />
                  {opt.label}
                </button>
              );
            })}
          </div>

          {canEdit ? (
            <Button size="sm" onClick={() => openQuickCreate('todo')}>
              <Plus className="size-4" />
              New task
            </Button>
          ) : null}
        </div>
      </div>

      {view === 'kanban' ? (
        <KanbanBoard
          tasks={filteredTasks}
          todayIso={todayIso}
          canEdit={canEdit}
          onSelectTask={setSelectedTaskId}
          onQuickAdd={(status) => openQuickCreate(status)}
          onTasksChange={setTasks}
          onRefresh={() => router.refresh()}
        />
      ) : view === 'list' ? (
        filteredTasks.length === 0 ? (
          <EmptyState
            icon={List}
            title="No tasks match your filters"
            description="Create a task or clear the active filters."
          />
        ) : (
          <TaskListView
            tasks={filteredTasks}
            todayIso={todayIso}
            onSelectTask={setSelectedTaskId}
          />
        )
      ) : (
        <TaskCalendarView
          tasks={filteredTasks}
          milestones={milestones}
          todayIso={todayIso}
          onSelectTask={setSelectedTaskId}
        />
      )}

      <TaskFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        projectId={projectId}
        teamMembers={teamMembers}
        milestones={milestones}
        defaultOwnerId={currentUserId}
        defaultStatus={createStatus}
        parentTaskId={parentTaskId}
      />

      <TaskDetailDialog
        taskId={selectedTaskId}
        onClose={() => setSelectedTaskId(null)}
        teamMembers={teamMembers}
        milestones={milestones}
        siblingTasks={tasks}
        currentUserId={currentUserId}
        canEdit={canEdit}
        canDelete={canDelete}
        orgTimezone={orgTimezone}
        onAddSubtask={(pid) => {
          openQuickCreate('todo', pid);
        }}
      />
    </div>
  );
}
