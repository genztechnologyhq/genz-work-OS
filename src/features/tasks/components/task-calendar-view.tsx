'use client';

import { useMemo, useState } from 'react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { ChevronLeft, ChevronRight, Flag } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { MilestoneItem } from '@/features/projects/queries';
import type { TaskListItem } from '@/features/tasks/queries';
import { cn } from '@/lib/utils';

interface TaskCalendarViewProps {
  tasks: TaskListItem[];
  milestones: MilestoneItem[];
  todayIso: string;
  onSelectTask: (taskId: string) => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function TaskCalendarView({
  tasks,
  milestones,
  todayIso,
  onSelectTask,
}: TaskCalendarViewProps) {
  const [cursor, setCursor] = useState(() => startOfMonth(new Date(`${todayIso}T12:00:00Z`)));

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [cursor]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, TaskListItem[]>();
    for (const t of tasks) {
      if (!t.dueDate) continue;
      const list = map.get(t.dueDate) ?? [];
      list.push(t);
      map.set(t.dueDate, list);
    }
    return map;
  }, [tasks]);

  const milestonesByDate = useMemo(() => {
    const map = new Map<string, MilestoneItem[]>();
    for (const m of milestones) {
      if (!m.dueDate) continue;
      const list = map.get(m.dueDate) ?? [];
      list.push(m);
      map.set(m.dueDate, list);
    }
    return map;
  }, [milestones]);

  return (
    <div className="bg-card overflow-hidden rounded-xl border">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h3 className="text-sm font-semibold tracking-tight">{format(cursor, 'MMMM yyyy')}</h3>
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCursor(startOfMonth(new Date(`${todayIso}T12:00:00Z`)))}
          >
            Today
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => setCursor((prev) => subMonths(prev, 1))}
            aria-label="Previous month"
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => setCursor((prev) => addMonths(prev, 1))}
            aria-label="Next month"
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-7 border-b bg-muted/40">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="text-muted-foreground px-2 py-2 text-center text-[11px] font-medium"
          >
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 divide-x divide-y">
        {days.map((day) => {
          const iso = format(day, 'yyyy-MM-dd');
          const dayTasks = tasksByDate.get(iso) ?? [];
          const dayMilestones = milestonesByDate.get(iso) ?? [];
          const inMonth = isSameMonth(day, cursor);
          const isToday = iso === todayIso;

          return (
            <div
              key={iso}
              className={cn(
                'min-h-24 p-1.5 align-top',
                !inMonth && 'bg-muted/25 text-muted-foreground',
              )}
            >
              <div className="mb-1 flex justify-end">
                <span
                  className={cn(
                    'flex size-6 items-center justify-center rounded-full text-[11px] tabular-nums',
                    isToday && 'bg-primary text-primary-foreground font-semibold',
                  )}
                >
                  {format(day, 'd')}
                </span>
              </div>

              <div className="space-y-1">
                {dayMilestones.map((m) => (
                  <div
                    key={m.id}
                    className="bg-brand-soft text-genz-accent border-genz-border-lavender flex items-center gap-1 truncate rounded-full border px-2 py-0.5 text-[10px] font-medium"
                  >
                    <Flag className="size-2.5 shrink-0" />
                    <span className="truncate">{m.title}</span>
                  </div>
                ))}
                {dayTasks.slice(0, 3).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectTask(t.id)}
                    className={cn(
                      'w-full cursor-pointer truncate rounded border px-1.5 py-0.5 text-left text-[10px] transition-colors hover:border-foreground/30',
                      t.status === 'completed'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800 line-through dark:bg-emerald-950/50 dark:border-emerald-900 dark:text-emerald-300'
                        : t.status === 'blocked'
                          ? 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/50 dark:border-red-900 dark:text-red-300'
                          : 'bg-background text-foreground',
                    )}
                  >
                    <span className="font-mono opacity-60">{t.taskKey}</span> {t.title}
                  </button>
                ))}
                {dayTasks.length > 3 ? (
                  <div className="text-muted-foreground px-1 text-[10px]">
                    +{dayTasks.length - 3} more
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
