'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle } from 'lucide-react';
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
    return <p className="text-genz-muted py-2 text-xs">{emptyText}</p>;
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
    <ul className="divide-y divide-border/70">
      {tasks.map((t) => {
        const currentStatus = overrides[t.id] ?? t.status;
        const overdue = isOverdueDate(t.dueDate, currentStatus, todayIso);
        return (
          <li
            key={t.id}
            className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
          >
            <Link
              href={`/projects/${t.projectId}?tab=tasks&task=${t.id}`}
              className="group min-w-0 flex-1 space-y-0.5"
            >
              <div className="flex items-center gap-2">
                <span className="text-genz-muted shrink-0 font-mono text-[11px]">{t.taskKey}</span>
                <span className="text-genz-dark-text group-hover:text-genz-accent truncate text-sm font-medium transition-[color] duration-150">
                  {t.title}
                </span>
              </div>
              <div className="text-genz-muted flex flex-wrap items-center gap-2 text-[11px]">
                <span>{t.projectName}</span>
                {t.dueDate ? (
                  <span
                    className={
                      overdue
                        ? 'text-genz-error inline-flex items-center gap-1 font-medium tabular-nums'
                        : 'tabular-nums'
                    }
                  >
                    {overdue ? <AlertCircle className="size-3" /> : null}
                    {formatDateOnly(t.dueDate, 'MMM d')}
                  </span>
                ) : null}
                {t.blockedReason ? (
                  <span className="text-genz-error truncate">· {t.blockedReason}</span>
                ) : null}
              </div>
            </Link>

            {allowStatusChange ? (
              <Select
                value={currentStatus}
                disabled={isPending}
                onValueChange={(v) => handleStatusChange(t, v as TaskStatus)}
              >
                <SelectTrigger className="h-8 w-32 shrink-0 rounded-full text-[11px]">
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
