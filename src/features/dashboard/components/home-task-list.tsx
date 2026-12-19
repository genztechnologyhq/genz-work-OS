'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { DashboardTaskSnapshot } from '@/features/dashboard/queries';
import { moveTaskAction } from '@/features/tasks/actions';
import { TASK_STATUS_LABELS, TASK_STATUSES, type TaskStatus } from '@/lib/auth/permissions';
import { formatDateOnly, isOverdueDate } from '@/lib/dates';
import { cn } from '@/lib/utils';

const STATUS_DOT: Record<TaskStatus, string> = {
  backlog: 'bg-zinc-400',
  todo: 'bg-zinc-500 dark:bg-zinc-400',
  in_progress: 'bg-violet-500',
  in_review: 'bg-amber-500',
  blocked: 'bg-red-500',
  completed: 'bg-emerald-500',
};

interface HomeTaskListProps {
  tasks: DashboardTaskSnapshot[];
  todayIso: string;
  emptyText: string;
  allowStatusChange?: boolean;
}

export function HomeTaskList({
  tasks,
  todayIso,
  emptyText,
  allowStatusChange = true,
}: HomeTaskListProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [overrides, setOverrides] = useState<Record<string, TaskStatus>>({});

  if (tasks.length === 0) {
    return <p className="text-muted-foreground py-1 text-xs">{emptyText}</p>;
  }

  const handleStatusChange = (task: DashboardTaskSnapshot, nextStatus: TaskStatus) => {
    const prevStatus = overrides[task.id] ?? task.status;
    if (prevStatus === nextStatus) return;

    setOverrides((prev) => ({ ...prev, [task.id]: nextStatus }));
    startTransition(async () => {
      const res = await moveTaskAction({
        taskId: task.id,
        status: nextStatus,
        position: task.position,
        expectedVersion: task.version,
      });

      if (!res.ok) {
        setOverrides((prev) => ({ ...prev, [task.id]: prevStatus }));
        toast.error(res.error.message);
        return;
      }

      toast.success(`${task.taskKey} → ${TASK_STATUS_LABELS[nextStatus]}`);
      router.refresh();
    });
  };

  return (
    <ul className="divide-border/70 divide-y">
      {tasks.map((t) => {
        const currentStatus = overrides[t.id] ?? t.status;
        const overdue = isOverdueDate(t.dueDate, currentStatus, todayIso);
        return (
          <li
            key={t.id}
            className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
          >
            <Link
              href={`/projects/${t.projectId}?tab=tasks&task=${t.id}`}
              className="group flex min-w-0 flex-1 items-center gap-2.5"
            >
              <span
                aria-hidden="true"
                className={cn('size-1.5 shrink-0 rounded-full', STATUS_DOT[currentStatus])}
              />
              <span className="text-muted-foreground hidden shrink-0 font-mono text-[11px] sm:inline">
                {t.taskKey}
              </span>
              <span className="text-foreground group-hover:text-genz-accent min-w-0 truncate text-[13px] font-medium transition-[color] duration-150">
                {t.title}
              </span>
              <span className="text-muted-foreground hidden shrink-0 text-[11px] md:inline">
                {t.projectName}
              </span>
              {t.dueDate ? (
                <span
                  className={cn(
                    'ml-auto shrink-0 text-[11px] tabular-nums',
                    overdue ? 'text-genz-error font-medium' : 'text-muted-foreground',
                  )}
                >
                  {formatDateOnly(t.dueDate, 'MMM d')}
                </span>
              ) : null}
            </Link>

            {allowStatusChange ? (
              <Select
                value={currentStatus}
                disabled={isPending}
                onValueChange={(v) => handleStatusChange(t, v as TaskStatus)}
              >
                <SelectTrigger className="h-7 w-[118px] shrink-0 rounded-md text-[11px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TASK_STATUSES.map((st) => (
                    <SelectItem key={st} value={st}>
                      {TASK_STATUS_LABELS[st]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
