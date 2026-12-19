'use client';

import { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
  refreshNotificationsAction,
} from '@/features/notifications/actions';
import type { NotificationItem } from '@/features/notifications/queries';
import { formatRelativeTime } from '@/lib/dates';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

interface NotificationsBellProps {
  userId: string;
  initialItems: NotificationItem[];
  initialUnreadCount: number;
}

export function NotificationsBell({
  userId,
  initialItems,
  initialUnreadCount,
}: NotificationsBellProps) {
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[]>(initialItems);
  const [unreadCount, setUnreadCount] = useState<number>(initialUnreadCount);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let active = true;
    let channel: ReturnType<ReturnType<typeof createBrowserSupabaseClient>['channel']> | null =
      null;

    try {
      const supabase = createBrowserSupabaseClient();
      channel = supabase
        .channel(`notifications-${userId}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'notifications',
            filter: `recipient_id=eq.${userId}`,
          },
          () => {
            if (!active) return;
            void refreshNotificationsAction().then((res) => {
              if (active && res.ok) {
                setItems(res.data.items);
                setUnreadCount(res.data.unreadCount);
              }
            });
          },
        )
        .subscribe();
    } catch {
      // Realtime unavailable in unconfigured preview builds
    }

    return () => {
      active = false;
      if (channel) {
        try {
          void createBrowserSupabaseClient().removeChannel(channel);
        } catch {
          // ignore cleanup failure
        }
      }
    };
  }, [userId]);

  const handleOpenItem = (item: NotificationItem) => {
    if (!item.readAt) {
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, readAt: new Date().toISOString() } : n)),
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      void markNotificationReadAction(item.id);
    }
    router.push(item.href);
  };

  const handleMarkAll = () => {
    startTransition(async () => {
      const res = await markAllNotificationsReadAction();
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      const now = new Date().toISOString();
      setItems((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? now })));
      setUnreadCount(0);
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="relative" aria-label="Notifications">
          <Bell className="size-4" />
          {unreadCount > 0 ? (
            <span className="bg-brand text-primary-foreground absolute -top-0.5 -right-0.5 flex min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold tabular-nums">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <div className="flex items-center justify-between px-2 py-1.5">
          <DropdownMenuLabel className="p-0 text-xs">
            Notifications {unreadCount > 0 ? `(${unreadCount} unread)` : ''}
          </DropdownMenuLabel>
          {unreadCount > 0 ? (
            <button
              type="button"
              disabled={isPending}
              onClick={handleMarkAll}
              className="text-brand inline-flex cursor-pointer items-center gap-1 text-[11px] hover:underline"
            >
              <CheckCheck className="size-3" />
              Mark all read
            </button>
          ) : null}
        </div>
        <DropdownMenuSeparator />

        {items.length === 0 ? (
          <div className="text-muted-foreground px-3 py-6 text-center text-xs">
            You&apos;re all caught up.
          </div>
        ) : (
          <div className="max-h-80 overflow-y-auto">
            {items.slice(0, 8).map((item) => (
              <DropdownMenuItem
                key={item.id}
                onSelect={() => handleOpenItem(item)}
                className={cn(
                  'flex cursor-pointer flex-col items-start gap-0.5 px-3 py-2.5',
                  !item.readAt && 'bg-brand-soft/50',
                )}
              >
                <div className="flex w-full items-start justify-between gap-2">
                  <span
                    className={cn(
                      'line-clamp-1 text-xs',
                      !item.readAt ? 'font-semibold' : 'font-medium',
                    )}
                  >
                    {item.title}
                  </span>
                  {!item.readAt ? (
                    <span className="bg-brand mt-1 size-1.5 shrink-0 rounded-full" />
                  ) : null}
                </div>
                {item.body ? (
                  <span className="text-muted-foreground line-clamp-1 text-[11px]">
                    {item.body}
                  </span>
                ) : null}
                <span className="text-muted-foreground text-[10px]">
                  {formatRelativeTime(item.createdAt)}
                </span>
              </DropdownMenuItem>
            ))}
          </div>
        )}

        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/notifications" className="w-full justify-center text-xs font-medium">
            View all notifications
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
