'use client';

import { useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, Check, CheckCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import {
  deleteNotificationAction,
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from '@/features/notifications/actions';
import type { NotificationItem } from '@/features/notifications/queries';
import { formatDateTimeInOrgZone, formatRelativeTime } from '@/lib/dates';
import { cn } from '@/lib/utils';

interface NotificationsPageClientProps {
  items: NotificationItem[];
  unreadCount: number;
  orgTimezone: string;
}

export function NotificationsPageClient({
  items,
  unreadCount,
  orgTimezone,
}: NotificationsPageClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleMarkRead = (id: string) => {
    startTransition(async () => {
      const res = await markNotificationReadAction(id);
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      router.refresh();
    });
  };

  const handleMarkAll = () => {
    startTransition(async () => {
      const res = await markAllNotificationsReadAction();
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success('All notifications marked read.');
      router.refresh();
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await deleteNotificationAction(id);
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-muted-foreground text-xs">
          {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
        </p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/settings">Notification preferences</Link>
          </Button>
          {unreadCount > 0 ? (
            <Button size="sm" variant="secondary" disabled={isPending} onClick={handleMarkAll}>
              <CheckCheck className="size-3.5" />
              Mark all read
            </Button>
          ) : null}
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications yet"
          description="You will be notified when tasks are assigned, moved to review or blocked, commented on, when you are scheduled to present, or when a review is shared."
        />
      ) : (
        <div className="bg-card divide-y overflow-hidden rounded-xl border">
          {items.map((item) => (
            <div
              key={item.id}
              className={cn(
                'flex flex-wrap items-start justify-between gap-3 p-4 transition-colors',
                !item.readAt && 'bg-brand-soft/40',
              )}
            >
              <Link href={item.href} className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  {!item.readAt ? <span className="bg-brand size-2 shrink-0 rounded-full" /> : null}
                  <span className={cn('text-sm', !item.readAt ? 'font-semibold' : 'font-medium')}>
                    {item.title}
                  </span>
                </div>
                {item.body ? (
                  <p className="text-muted-foreground text-xs leading-relaxed">{item.body}</p>
                ) : null}
                <p
                  className="text-muted-foreground text-[11px] tabular-nums"
                  title={formatDateTimeInOrgZone(item.createdAt, orgTimezone)}
                >
                  {formatRelativeTime(item.createdAt)}
                </p>
              </Link>

              <div className="flex shrink-0 items-center gap-1">
                {!item.readAt ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleMarkRead(item.id)}
                  >
                    <Check className="size-3.5" />
                    Read
                  </Button>
                ) : null}
                <Button
                  variant="ghost"
                  size="icon-sm"
                  disabled={isPending}
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => handleDelete(item.id)}
                  aria-label="Delete notification"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
