import { Badge } from '@/components/ui/badge';
import {
  MILESTONE_STATUS_LABELS,
  PROJECT_STATUS_LABELS,
  PROJECT_TYPE_LABELS,
  TASK_STATUS_LABELS,
  WORK_PRIORITY_LABELS,
  type MilestoneStatus,
  type ProjectStatus,
  type ProjectType,
  type TaskStatus,
  type WorkPriority,
} from '@/lib/auth/permissions';

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const variant =
    status === 'active'
      ? 'brand'
      : status === 'completed'
        ? 'success'
        : status === 'on_hold'
          ? 'warning'
          : 'muted';
  return <Badge variant={variant}>{PROJECT_STATUS_LABELS[status]}</Badge>;
}

export function ProjectTypeBadge({ type }: { type: ProjectType }) {
  return <Badge variant="outline">{PROJECT_TYPE_LABELS[type]}</Badge>;
}

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  const variant =
    status === 'completed'
      ? 'success'
      : status === 'in_progress'
        ? 'brand'
        : status === 'in_review'
          ? 'warning'
          : status === 'blocked'
            ? 'destructive'
            : status === 'todo'
              ? 'secondary'
              : 'muted';
  return <Badge variant={variant}>{TASK_STATUS_LABELS[status]}</Badge>;
}

export function PriorityBadge({ priority }: { priority: WorkPriority }) {
  const variant =
    priority === 'urgent'
      ? 'destructive'
      : priority === 'high'
        ? 'warning'
        : priority === 'medium'
          ? 'secondary'
          : 'muted';
  return <Badge variant={variant}>{WORK_PRIORITY_LABELS[priority]}</Badge>;
}

export function MilestoneStatusBadge({ status }: { status: MilestoneStatus }) {
  const variant = status === 'completed' ? 'success' : status === 'in_progress' ? 'brand' : 'muted';
  return <Badge variant={variant}>{MILESTONE_STATUS_LABELS[status]}</Badge>;
}
