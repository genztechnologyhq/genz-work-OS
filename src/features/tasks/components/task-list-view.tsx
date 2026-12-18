'use client';

import { AlertCircle, GitBranch, Lock } from 'lucide-react';

import { UserAvatar } from '@/components/shared/user-avatar';
import { PriorityBadge, TaskStatusBadge } from '@/components/shared/work-badges';
import type { TaskListItem } from '@/features/tasks/queries';
import { formatDateOnly, isOverdueDate } from '@/lib/dates';
import { cn } from '@/lib/utils';

interface TaskListViewProps {
  tasks: TaskListItem[];
  todayIso: string;
  showProject?: boolean;
  onSelectTask: (taskId: string) => void;
}

export function TaskListView({
  tasks,
  todayIso,
  showProject = false,
  onSelectTask,
}: TaskListViewProps) {
  return (
    <div className="bg-card overflow-hidden rounded-xl border">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/50 text-muted-foreground border-b text-xs">
            <tr>
              <th className="px-4 py-3 font-medium">Key</th>
              <th className="px-4 py-3 font-medium">Task</th>
              {showProject ? <th className="px-4 py-3 font-medium">Project</th> : null}
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Priority</th>
              <th className="px-4 py-3 font-medium">Owner</th>
              <th className="px-4 py-3 font-medium">Due</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {tasks.map((task) => {
              const overdue = isOverdueDate(task.dueDate, task.status, todayIso);
              return (
                <tr
                  key={task.id}
                  onClick={() => onSelectTask(task.id)}
                  className="hover:bg-muted/40 cursor-pointer transition-colors"
                >
                  <td className="text-muted-foreground whitespace-nowrap px-4 py-3 font-mono text-xs">
                    {task.taskKey}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{task.title}</span>
                      {task.subtaskCount > 0 ? (
                        <span className="text-muted-foreground inline-flex items-center gap-0.5 text-[11px]">
                          <GitBranch className="size-3" />
                          {task.completedSubtaskCount}/{task.subtaskCount}
                        </span>
                      ) : null}
                      {task.unresolvedBlockerCount > 0 ? (
                        <Lock
                          className="size-3 text-amber-600"
                          aria-label="Blocked by dependency"
                        />
                      ) : null}
                    </div>
                    {task.labels.length > 0 ? (
                      <div className="mt-1 flex flex-wrap gap-1">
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
                  </td>
                  {showProject ? (
                    <td className="text-muted-foreground whitespace-nowrap px-4 py-3 text-xs">
                      {task.projectName}
                    </td>
                  ) : null}
                  <td className="whitespace-nowrap px-4 py-3">
                    <TaskStatusBadge status={task.status} />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <PriorityBadge priority={task.priority} />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {task.owner ? (
                      <div className="flex items-center gap-2 text-xs">
                        <UserAvatar
                          name={task.owner.fullName}
                          src={task.owner.avatarUrl}
                          size="sm"
                          className="size-6 text-[10px]"
                        />
                        <span>{task.owner.fullName}</span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground text-xs italic">Unassigned</span>
                    )}
                  </td>
                  <td
                    className={cn(
                      'whitespace-nowrap px-4 py-3 text-xs tabular-nums',
                      overdue ? 'text-destructive font-medium' : 'text-muted-foreground',
                    )}
                  >
                    <span className="inline-flex items-center gap-1">
                      {overdue ? <AlertCircle className="size-3" /> : null}
                      {formatDateOnly(task.dueDate, 'MMM d, yyyy')}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
