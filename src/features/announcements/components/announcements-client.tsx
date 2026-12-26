'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Megaphone, Pin, PinOff, Trash2 } from 'lucide-react';

import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { UserAvatar } from '@/components/shared/user-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  createAnnouncementAction,
  deleteAnnouncementAction,
  togglePinAnnouncementAction,
} from '@/features/announcements/actions';
import type { AnnouncementItem } from '@/features/announcements/queries';
import {
  ANNOUNCEMENT_PRIORITIES,
  ANNOUNCEMENT_PRIORITY_LABELS,
  type AnnouncementPriority,
} from '@/features/announcements/schemas';

interface AnnouncementsClientProps {
  items: AnnouncementItem[];
  departments: string[];
  canManage: boolean;
}

function priorityBadgeVariant(priority: AnnouncementPriority): 'default' | 'secondary' | 'destructive' {
  if (priority === 'urgent') return 'destructive';
  if (priority === 'important') return 'default';
  return 'secondary';
}

export function AnnouncementsClient({
  items,
  departments,
  canManage,
}: AnnouncementsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [targetDepartment, setTargetDepartment] = useState('');
  const [priority, setPriority] = useState<AnnouncementPriority>('normal');
  const [isPinned, setIsPinned] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AnnouncementItem | null>(null);
  const [filterDept, setFilterDept] = useState<string>('');

  const filtered = filterDept
    ? items.filter((i) => i.targetDepartment === filterDept || i.targetDepartment === null)
    : items;

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    startTransition(async () => {
      const res = await createAnnouncementAction({
        title,
        body,
        targetDepartment: targetDepartment || null,
        priority,
        isPinned,
      });
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      setTitle('');
      setBody('');
      setTargetDepartment('');
      setPriority('normal');
      setIsPinned(false);
      setNotice('Announcement published and team notified.');
      router.refresh();
    });
  }

  function handleTogglePin(item: AnnouncementItem) {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await togglePinAnnouncementAction(item.id, !item.isPinned);
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      router.refresh();
    });
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await deleteAnnouncementAction(id);
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      setDeleteTarget(null);
      setNotice('Announcement deleted.');
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {error ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
          {notice}
        </div>
      ) : null}

      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Megaphone className="size-4 text-primary" />
              New Team Announcement
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="announcement-title">Title</Label>
                <Input
                  id="announcement-title"
                  placeholder="e.g., Weekly sprint kickoff or policy update"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={160}
                  required
                  disabled={isPending}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="announcement-body">Message</Label>
                <textarea
                  id="announcement-body"
                  className="flex min-h-[110px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                  placeholder="Share updates, reminders, or decisions with the team..."
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  maxLength={4000}
                  required
                  disabled={isPending}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="announcement-dept">Audience</Label>
                  <select
                    id="announcement-dept"
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={targetDepartment}
                    onChange={(e) => setTargetDepartment(e.target.value)}
                    disabled={isPending}
                  >
                    <option value="">All Team Members</option>
                    {departments.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="announcement-priority">Priority</Label>
                  <select
                    id="announcement-priority"
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as AnnouncementPriority)}
                    disabled={isPending}
                  >
                    {ANNOUNCEMENT_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {ANNOUNCEMENT_PRIORITY_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end pb-1.5">
                  <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                    <input
                      type="checkbox"
                      checked={isPinned}
                      onChange={(e) => setIsPinned(e.target.checked)}
                      disabled={isPending}
                      className="size-4 rounded border-input"
                    />
                    Pin to top
                  </label>
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={isPending}>
                  <Megaphone className="size-4" />
                  {isPending ? 'Publishing...' : 'Publish Announcement'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {departments.length > 0 ? (
        <div className="flex items-center gap-2">
          <Label htmlFor="filter-dept" className="text-xs text-muted-foreground">
            Filter by team:
          </Label>
          <select
            id="filter-dept"
            className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
            value={filterDept}
            onChange={(e) => setFilterDept(e.target.value)}
          >
            <option value="">All Visible</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No announcements yet"
          description={
            canManage
              ? 'Publish an announcement above to notify your team.'
              : 'Team updates and announcements from Admins will appear here.'
          }
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <Card key={item.id} className={item.isPinned ? 'border-primary/40' : undefined}>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {item.isPinned ? (
                        <Badge variant="outline" className="gap-1 border-primary/40 text-primary">
                          <Pin className="size-3" />
                          Pinned
                        </Badge>
                      ) : null}
                      <Badge variant={priorityBadgeVariant(item.priority)}>
                        {ANNOUNCEMENT_PRIORITY_LABELS[item.priority]}
                      </Badge>
                      <Badge variant="secondary">
                        {item.targetDepartment ? `Team: ${item.targetDepartment}` : 'All Team'}
                      </Badge>
                    </div>
                    <CardTitle className="text-lg">{item.title}</CardTitle>
                  </div>

                  {canManage ? (
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleTogglePin(item)}
                        disabled={isPending}
                        title={item.isPinned ? 'Unpin' : 'Pin'}
                      >
                        {item.isPinned ? (
                          <PinOff className="size-4" />
                        ) : (
                          <Pin className="size-4" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeleteTarget(item)}
                        disabled={isPending}
                        title="Delete announcement"
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  ) : null}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                  {item.body}
                </p>
                <div className="flex items-center gap-2 pt-1 text-xs text-muted-foreground">
                  <UserAvatar
                    name={item.author.name}
                    src={item.author.avatarUrl}
                    size="sm"
                  />
                  <span className="font-medium text-foreground">{item.author.name}</span>
                  <span>·</span>
                  <span suppressHydrationWarning>{new Date(item.createdAt).toLocaleString()}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete announcement?"
        description={`This will permanently remove "${deleteTarget?.title ?? ''}".`}
        confirmLabel="Delete"
        destructive
        pending={isPending}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
