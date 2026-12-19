'use client';

import { useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { AlertCircle, Calendar, GitBranch, Lock, Plus } from 'lucide-react';
import { toast } from 'sonner';

import { UserAvatar } from '@/components/shared/user-avatar';
import { PriorityBadge } from '@/components/shared/work-badges';
import { Button } from '@/components/ui/button';
import { moveTaskAction } from '@/features/tasks/actions';
import type { TaskListItem } from '@/features/tasks/queries';
import { TASK_STATUS_LABELS, TASK_STATUSES, type TaskStatus } from '@/lib/auth/permissions';
import { formatDateOnly, isOverdueDate } from '@/lib/dates';
import { cn } from '@/lib/utils';

interface KanbanBoardProps {
  tasks: TaskListItem[];
  todayIso: string;
  canEdit: boolean;
  onSelectTask: (taskId: string) => void;
  onQuickAdd: (status: TaskStatus) => void;
  onTasksChange: (next: TaskListItem[]) => void;
  onRefresh: () => void;
}

const COLUMN_DOT_COLORS: Record<TaskStatus, string> = {
  backlog: 'bg-zinc-400',
  todo: 'bg-slate-500',
  in_progress: 'bg-genz-accent',
  in_review: 'bg-amber-500',
  blocked: 'bg-red-500',
  completed: 'bg-emerald-500',
};

function KanbanCard({
  task,
  todayIso,
  onClick,
  isDragging,
}: {
  task: TaskListItem;
  todayIso: string;
  onClick: () => void;
  isDragging?: boolean;
}) {
  const overdue = isOverdueDate(task.dueDate, task.status, todayIso);

  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      className={cn(
        'bg-card hover:border-foreground/25 cursor-grab space-y-2.5 rounded-lg border p-3 text-left shadow-xs transition-colors active:cursor-grabbing',
        isDragging && 'opacity-60 shadow-lg ring-2 ring-ring',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-muted-foreground font-mono text-[11px]">{task.taskKey}</span>
        <PriorityBadge priority={task.priority} />
      </div>

      <p className="line-clamp-2 text-sm font-medium leading-snug">{task.title}</p>

      {task.labels.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {task.labels.slice(0, 3).map((label) => (
            <span
              key={label}
              className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 text-[10px]"
            >
              {label}
            </span>
          ))}
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
        <div className="flex items-center gap-2">
          {task.owner ? (
            <UserAvatar
              name={task.owner.fullName}
              src={task.owner.avatarUrl}
              size="sm"
              className="size-6 text-[10px]"
            />
          ) : (
            <span className="text-muted-foreground italic">Unassigned</span>
          )}
          {task.subtaskCount > 0 ? (
            <span className="text-muted-foreground inline-flex items-center gap-0.5">
              <GitBranch className="size-3" />
              {task.completedSubtaskCount}/{task.subtaskCount}
            </span>
          ) : null}
          {task.unresolvedBlockerCount > 0 ? (
            <span
              className="text-amber-700 dark:text-amber-400 inline-flex items-center gap-0.5"
              title="Has unresolved blocker dependencies"
            >
              <Lock className="size-3" />
            </span>
          ) : null}
        </div>

        {task.dueDate ? (
          <span
            className={cn(
              'inline-flex items-center gap-1 tabular-nums',
              overdue ? 'text-destructive font-medium' : 'text-muted-foreground',
            )}
          >
            {overdue ? <AlertCircle className="size-3" /> : <Calendar className="size-3" />}
            {formatDateOnly(task.dueDate, 'MMM d')}
          </span>
        ) : null}
      </div>
    </div>
  );
}

function SortableKanbanCard({
  task,
  todayIso,
  canEdit,
  onSelect,
}: {
  task: TaskListItem;
  todayIso: string;
  canEdit: boolean;
  onSelect: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled: !canEdit,
    data: { status: task.status },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      <KanbanCard task={task} todayIso={todayIso} onClick={onSelect} isDragging={isDragging} />
    </div>
  );
}

function KanbanColumn({
  status,
  tasks,
  todayIso,
  canEdit,
  onSelectTask,
  onQuickAdd,
}: {
  status: TaskStatus;
  tasks: TaskListItem[];
  todayIso: string;
  canEdit: boolean;
  onSelectTask: (id: string) => void;
  onQuickAdd: (status: TaskStatus) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${status}` });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'bg-muted/40 flex w-72 shrink-0 flex-col rounded-xl border p-2.5 transition-colors',
        isOver && 'border-ring bg-brand-soft/40',
      )}
    >
      <div className="mb-2.5 flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className={cn('size-2 rounded-full', COLUMN_DOT_COLORS[status])} />
          <h3 className="text-xs font-semibold tracking-tight">{TASK_STATUS_LABELS[status]}</h3>
          <span className="text-muted-foreground font-mono text-[11px]">{tasks.length}</span>
        </div>
        {canEdit ? (
          <Button
            variant="ghost"
            size="icon-sm"
            className="size-6"
            onClick={() => onQuickAdd(status)}
            aria-label={`Add task to ${TASK_STATUS_LABELS[status]}`}
          >
            <Plus className="size-3.5" />
          </Button>
        ) : null}
      </div>

      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div className="flex min-h-24 flex-1 flex-col gap-2">
          {tasks.map((task) => (
            <SortableKanbanCard
              key={task.id}
              task={task}
              todayIso={todayIso}
              canEdit={canEdit}
              onSelect={() => onSelectTask(task.id)}
            />
          ))}
        </div>
      </SortableContext>
    </div>
  );
}

export function KanbanBoard({
  tasks,
  todayIso,
  canEdit,
  onSelectTask,
  onQuickAdd,
  onTasksChange,
  onRefresh,
}: KanbanBoardProps) {
  const [activeTask, setActiveTask] = useState<TaskListItem | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragStart = (event: DragStartEvent) => {
    const found = tasks.find((t) => t.id === event.active.id);
    setActiveTask(found ?? null);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveTask(null);
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const dragged = tasks.find((t) => t.id === active.id);
    if (!dragged) return;

    const overId = String(over.id);
    let targetStatus: TaskStatus = dragged.status;
    let targetIndex = -1;

    if (overId.startsWith('col:')) {
      targetStatus = overId.replace('col:', '') as TaskStatus;
    } else {
      const overTask = tasks.find((t) => t.id === overId);
      if (!overTask) return;
      targetStatus = overTask.status;
      targetIndex = tasks
        .filter((t) => t.status === targetStatus && t.id !== dragged.id)
        .sort((a, b) => a.position - b.position)
        .findIndex((t) => t.id === overTask.id);
    }

    if (targetStatus !== 'backlog' && !dragged.ownerId) {
      toast.error('Assign a responsible owner before moving a task out of Backlog.');
      onSelectTask(dragged.id);
      return;
    }

    const colTasks = tasks
      .filter((t) => t.status === targetStatus && t.id !== dragged.id)
      .sort((a, b) => a.position - b.position);

    let nextPosition = 1000;
    if (colTasks.length === 0) {
      nextPosition = 1000;
    } else if (targetIndex < 0) {
      nextPosition = (colTasks[colTasks.length - 1]?.position ?? 0) + 1000;
    } else if (targetIndex === 0) {
      nextPosition = (colTasks[0]?.position ?? 1000) / 2;
    } else {
      const prev = colTasks[targetIndex - 1]?.position ?? 0;
      const next = colTasks[targetIndex]?.position ?? prev + 2000;
      nextPosition = (prev + next) / 2;
    }

    const snapshot = tasks;
    const optimistic = tasks.map((t) =>
      t.id === dragged.id ? { ...t, status: targetStatus, position: nextPosition } : t,
    );
    onTasksChange(optimistic);

    const result = await moveTaskAction({
      taskId: dragged.id,
      status: targetStatus,
      position: nextPosition,
      expectedVersion: dragged.version,
    });

    if (!result.ok) {
      onTasksChange(snapshot);
      toast.error(result.error.message);
      if (result.error.code === 'CONFLICT') onRefresh();
      return;
    }

    onTasksChange(
      optimistic.map((t) => (t.id === dragged.id ? { ...t, version: result.data.version } : t)),
    );

    if (targetStatus === 'blocked') {
      toast.info('Moved to Blocked. Open the task to record a blocker reason.');
    } else if (targetStatus === 'in_review' || targetStatus === 'completed') {
      toast.success(`Moved ${dragged.taskKey} to ${TASK_STATUS_LABELS[targetStatus]}.`);
    }
    onRefresh();
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-3 overflow-x-auto pb-4">
        {TASK_STATUSES.map((status) => {
          const columnTasks = tasks
            .filter((t) => t.status === status)
            .sort((a, b) => a.position - b.position);
          return (
            <KanbanColumn
              key={status}
              status={status}
              tasks={columnTasks}
              todayIso={todayIso}
              canEdit={canEdit}
              onSelectTask={onSelectTask}
              onQuickAdd={onQuickAdd}
            />
          );
        })}
      </div>

      <DragOverlay>
        {activeTask ? (
          <div className="w-68 rotate-1">
            <KanbanCard
              task={activeTask}
              todayIso={todayIso}
              onClick={() => undefined}
              isDragging
            />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
