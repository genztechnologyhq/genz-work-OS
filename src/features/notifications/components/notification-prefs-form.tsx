'use client';

import { useState, useTransition } from 'react';
import { Bell, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { saveNotificationPrefsAction } from '@/features/notifications/actions';
import {
  NOTIFICATION_TYPES,
  NOTIFICATION_TYPE_LABELS,
  type NotificationPrefs,
  type NotificationTypeKey,
} from '@/features/notifications/schemas';

interface NotificationPrefsFormProps {
  initialPrefs: NotificationPrefs;
}

export function NotificationPrefsForm({ initialPrefs }: NotificationPrefsFormProps) {
  const [enabled, setEnabled] = useState(initialPrefs.enabled);
  const [mutedTypes, setMutedTypes] = useState<Set<NotificationTypeKey>>(
    () => new Set(initialPrefs.mutedTypes),
  );
  const [isPending, startTransition] = useTransition();

  const toggleType = (key: NotificationTypeKey) => {
    setMutedTypes((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSave = () => {
    startTransition(async () => {
      const result = await saveNotificationPrefsAction({
        enabled,
        mutedTypes: Array.from(mutedTypes),
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success('Notification preferences saved.');
    });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>In-app notifications</CardTitle>
            <CardDescription>
              Choose which workspace events trigger bell notifications.
            </CardDescription>
          </div>
          <Bell className="text-muted-foreground size-4" />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <label className="flex cursor-pointer items-center justify-between rounded-lg border p-3">
          <div>
            <div className="text-sm font-medium">Enable in-app notifications</div>
            <div className="text-muted-foreground text-xs">
              Disable to pause all new alerts without losing access to your workspace.
            </div>
          </div>
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="size-4 accent-primary"
          />
        </label>

        <div className="grid gap-2 sm:grid-cols-2">
          {NOTIFICATION_TYPES.map((typeKey) => {
            const isMuted = mutedTypes.has(typeKey);
            return (
              <label
                key={typeKey}
                className="flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-xs"
              >
                <span className={enabled ? 'text-foreground' : 'text-muted-foreground'}>
                  {NOTIFICATION_TYPE_LABELS[typeKey]}
                </span>
                <input
                  type="checkbox"
                  disabled={!enabled}
                  checked={!isMuted}
                  onChange={() => toggleType(typeKey)}
                  className="size-3.5 accent-primary"
                />
              </label>
            );
          })}
        </div>

        <div className="flex justify-end">
          <Button size="sm" disabled={isPending} onClick={handleSave}>
            {isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
            Save preferences
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
