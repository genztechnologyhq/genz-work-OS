'use client';

import { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Eye,
  FileUp,
  Flag,
  FolderPlus,
  GraduationCap,
  Loader2,
  MessageSquare,
  NotebookPen,
  RefreshCw,
  Send,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';

import { EmptyState } from '@/components/shared/empty-state';
import { UserAvatar } from '@/components/shared/user-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { loadMoreActivityAction, toggleReactionAction } from '@/features/activity/actions';
import type { ActivityFeedItem, ActivityFeedPage } from '@/features/activity/queries';
import type { PersonSummary } from '@/features/projects/queries';
import { createCommentAction } from '@/features/tasks/actions';
import {
  ACTIVITY_EVENT_LABELS,
  REACTION_META,
  REACTION_TYPES,
  type ActivityEventType,
  type ReactionType,
} from '@/lib/auth/permissions';
import { formatDateTimeInOrgZone, formatRelativeTime } from '@/lib/dates';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

interface ActivityFeedClientProps {
  initialPage: ActivityFeedPage;
  projects: Array<{ id: string; name: string; code: string }>;
  teamMembers: PersonSummary[];
  orgId: string;
  orgTimezone: string;
  lockedProjectId?: string;
  compact?: boolean;
  showFilters?: boolean;
}

const EVENT_TYPE_OPTIONS = Object.keys(ACTIVITY_EVENT_LABELS) as ActivityEventType[];

function eventIcon(type: ActivityEventType) {
  switch (type) {
    case 'project.created':
    case 'project.updated':
    case 'project.status_changed':
      return FolderPlus;
    case 'project.member_added':
      return UserPlus;
    case 'milestone.completed':
      return Flag;
    case 'task.completed':
      return CheckCircle2;
    case 'task.submitted_for_review':
      return Eye;
    case 'task.commented':
      return MessageSquare;
    case 'task.deadline_changed':
      return CalendarClock;
    case 'journal.published':
      return NotebookPen;
    case 'knowledge.published':
      return BookOpen;
    case 'documentation.uploaded':
      return FileUp;
    case 'learning.shared':
      return GraduationCap;
    case 'session.outcomes_published':
      return CalendarDays;
    default:
      return Activity;
  }
}

function eventAccent(type: ActivityEventType): string {
  switch (type) {
    case 'task.completed':
    case 'milestone.completed':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900';
    case 'task.submitted_for_review':
      return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900';
    case 'project.created':
    case 'project.status_changed':
    case 'knowledge.published':
    case 'learning.shared':
      return 'bg-brand-soft text-blue-700 border-blue-200 dark:text-blue-300 dark:border-blue-900';
    case 'journal.published':
    case 'documentation.uploaded':
    case 'session.outcomes_published':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900';
    default:
      return 'bg-muted text-muted-foreground border-border';
  }
}

export function ActivityFeedClient({
  initialPage,
  projects,
  teamMembers,
  orgId,
  orgTimezone,
  lockedProjectId,
  compact = false,
  showFilters = true,
}: ActivityFeedClientProps) {
  const [items, setItems] = useState<ActivityFeedItem[]>(initialPage.items);
  const [nextCursor, setNextCursor] = useState(initialPage.nextCursor);
  const [projectId, setProjectId] = useState(lockedProjectId ?? 'all');
  const [actorId, setActorId] = useState('all');
  const [eventType, setEventType] = useState('all');
  const [newEventsCount, setNewEventsCount] = useState(0);
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [isPending, startTransition] = useTransition();

  // Live updates via Supabase Realtime (RLS enforces visibility per subscriber socket!)
  useEffect(() => {
    let active = true;
    let channel: ReturnType<ReturnType<typeof createBrowserSupabaseClient>['channel']> | null =
      null;
    try {
      const supabase = createBrowserSupabaseClient();
      channel = supabase
        .channel(`activity-${lockedProjectId ?? orgId}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'activity_events',
            filter: lockedProjectId ? `project_id=eq.${lockedProjectId}` : `org_id=eq.${orgId}`,
          },
          () => {
            if (active) setNewEventsCount((prev) => prev + 1);
          },
        )
        .subscribe();
    } catch {
      // Realtime unavailable in unconfigured preview builds; manual refresh still works.
    }

    return () => {
      active = false;
      if (channel) {
        try {
          const supabase = createBrowserSupabaseClient();
          void supabase.removeChannel(channel);
        } catch {
          // ignore cleanup failure
        }
      }
    };
  }, [orgId, lockedProjectId]);

  const fetchFeed = (
    overrides?: { projectId?: string; actorId?: string; eventType?: string },
    append = false,
  ) => {
    const pId = overrides?.projectId ?? projectId;
    const aId = overrides?.actorId ?? actorId;
    const eType = overrides?.eventType ?? eventType;

    startTransition(async () => {
      const result = await loadMoreActivityAction({
        projectId: lockedProjectId ?? (pId === 'all' ? undefined : pId),
        actorId: aId === 'all' ? undefined : aId,
        eventType: eType === 'all' ? undefined : (eType as ActivityEventType),
        cursorCreatedAt: append ? nextCursor?.createdAt : undefined,
        cursorId: append ? nextCursor?.id : undefined,
        limit: compact ? 10 : 20,
      });

      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      if (append) {
        setItems((prev) => [...prev, ...result.data.items]);
      } else {
        setItems(result.data.items);
        setNewEventsCount(0);
      }
      setNextCursor(result.data.nextCursor);
    });
  };

  const handleToggleReaction = (eventId: string, reaction: ReactionType) => {
    startTransition(async () => {
      const result = await toggleReactionAction({ activityEventId: eventId, reaction });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== eventId) return item;
          const existing = item.reactions.find((r) => r.reaction === reaction);
          if (result.data.active) {
            if (existing) {
              return {
                ...item,
                reactions: item.reactions.map((r) =>
                  r.reaction === reaction ? { ...r, count: r.count + 1, reactedByMe: true } : r,
                ),
              };
            }
            return {
              ...item,
              reactions: [...item.reactions, { reaction, count: 1, reactedByMe: true }],
            };
          }
          return {
            ...item,
            reactions: item.reactions
              .map((r) =>
                r.reaction === reaction ? { ...r, count: r.count - 1, reactedByMe: false } : r,
              )
              .filter((r) => r.count > 0),
          };
        }),
      );
    });
  };

  const handleCommentSubmit = (eventId: string, e: React.FormEvent) => {
    e.preventDefault();
    if (!commentDraft.trim()) return;
    startTransition(async () => {
      const result = await createCommentAction({
        entityType: 'activity_event',
        entityId: eventId,
        body: commentDraft,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setCommentDraft('');
      fetchFeed(undefined, false);
    });
  };

  return (
    <div className="space-y-4">
      {showFilters ? (
        <div className="flex flex-wrap items-center gap-2">
          {!lockedProjectId ? (
            <Select
              value={projectId}
              onValueChange={(v) => {
                setProjectId(v);
                fetchFeed({ projectId: v });
              }}
            >
              <SelectTrigger className="h-9 w-44 text-xs">
                <SelectValue placeholder="All projects" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All projects</SelectItem>
                {projects.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}

          <Select
            value={actorId}
            onValueChange={(v) => {
              setActorId(v);
              fetchFeed({ actorId: v });
            }}
          >
            <SelectTrigger className="h-9 w-44 text-xs">
              <SelectValue placeholder="All members" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All members</SelectItem>
              {teamMembers.map((m) => (
                <SelectItem key={m.userId} value={m.userId}>
                  {m.fullName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={eventType}
            onValueChange={(v) => {
              setEventType(v);
              fetchFeed({ eventType: v });
            }}
          >
            <SelectTrigger className="h-9 w-48 text-xs">
              <SelectValue placeholder="All activity types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All activity types</SelectItem>
              {EVENT_TYPE_OPTIONS.map((type) => (
                <SelectItem key={type} value={type}>
                  {ACTIVITY_EVENT_LABELS[type]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => fetchFeed()}
            disabled={isPending}
            className="ml-auto"
          >
            <RefreshCw className={cn('size-3.5', isPending && 'animate-spin')} />
            Refresh
          </Button>
        </div>
      ) : null}

      {newEventsCount > 0 ? (
        <button
          type="button"
          onClick={() => fetchFeed()}
          className="border-blue-200 bg-brand-soft text-blue-800 dark:border-blue-900 dark:text-blue-200 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 py-2 text-xs font-medium transition-colors hover:opacity-90"
        >
          <RefreshCw className="size-3.5" />
          {newEventsCount} new update{newEventsCount === 1 ? '' : 's'} — click to load
        </button>
      ) : null}

      {items.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No activity yet"
          description="Meaningful updates appear here automatically as projects, milestones, and tasks move forward."
        />
      ) : (
        <div className="bg-card divide-y rounded-xl border">
          {items.map((item) => {
            const Icon = eventIcon(item.eventType);
            const excerpt =
              typeof item.metadata.excerpt === 'string' ? item.metadata.excerpt : null;
            const taskKey =
              typeof item.metadata.task_key === 'string' ? item.metadata.task_key : null;
            const commentsOpen = openCommentsId === item.id;

            return (
              <article key={item.id} className={cn('p-4', compact && 'p-3.5')}>
                <div className="flex items-start gap-3">
                  <div className="relative shrink-0">
                    <UserAvatar name={item.actorName} src={item.actorAvatarUrl} size="sm" />
                    <span
                      className={cn(
                        'ring-card absolute -right-1 -bottom-1 flex size-4 items-center justify-center rounded-full border ring-2',
                        eventAccent(item.eventType),
                      )}
                    >
                      <Icon className="size-2.5" />
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="text-sm leading-snug text-foreground">{item.summary}</p>
                      <time
                        dateTime={item.createdAt}
                        title={formatDateTimeInOrgZone(item.createdAt, orgTimezone)}
                        className="text-muted-foreground shrink-0 text-[11px] tabular-nums"
                      >
                        {formatRelativeTime(item.createdAt)}
                      </time>
                    </div>

                    {excerpt ? (
                      <p className="bg-muted/50 text-muted-foreground rounded-md border-l-2 border-border px-3 py-1.5 text-xs italic">
                        “{excerpt}”
                      </p>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <Badge variant="muted" className="text-[10px]">
                        {ACTIVITY_EVENT_LABELS[item.eventType]}
                      </Badge>
                      {item.projectName && item.projectId ? (
                        <Link
                          href={`/projects/${item.projectId}`}
                          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs transition-colors"
                        >
                          <span className="font-mono text-[11px]">{item.projectCode}</span>
                          <span>{item.projectName}</span>
                        </Link>
                      ) : null}
                      {item.href ? (
                        <Link
                          href={item.href}
                          className="text-brand inline-flex items-center gap-0.5 text-xs hover:underline"
                        >
                          {taskKey ?? 'Open'}
                          <ArrowUpRight className="size-3" />
                        </Link>
                      ) : null}
                    </div>

                    {!compact ? (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {REACTION_TYPES.map((rx) => {
                          const existing = item.reactions.find((r) => r.reaction === rx);
                          return (
                            <button
                              key={rx}
                              type="button"
                              onClick={() => handleToggleReaction(item.id, rx)}
                              title={REACTION_META[rx].label}
                              className={cn(
                                'inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] transition-colors',
                                existing?.reactedByMe
                                  ? 'border-blue-200 bg-brand-soft text-blue-800 dark:border-blue-900 dark:text-blue-200'
                                  : 'bg-background text-muted-foreground hover:bg-accent',
                              )}
                            >
                              <span>{REACTION_META[rx].emoji}</span>
                              {existing ? (
                                <span className="tabular-nums">{existing.count}</span>
                              ) : null}
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          onClick={() => setOpenCommentsId(commentsOpen ? null : item.id)}
                          className="text-muted-foreground hover:text-foreground ml-1 inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-0.5 text-xs transition-colors"
                        >
                          <MessageSquare className="size-3.5" />
                          <span>
                            {item.comments.length > 0
                              ? `${item.comments.length} comment${item.comments.length === 1 ? '' : 's'}`
                              : 'Comment'}
                          </span>
                        </button>
                      </div>
                    ) : null}

                    {!compact && commentsOpen ? (
                      <div className="bg-muted/30 mt-2 space-y-2 rounded-lg border p-3">
                        {item.comments.map((c) => (
                          <div key={c.id} className="flex gap-2 text-xs">
                            <UserAvatar
                              name={c.authorName}
                              src={c.authorAvatarUrl}
                              size="sm"
                              className="size-6 text-[10px]"
                            />
                            <div className="min-w-0 flex-1">
                              <span className="font-medium">{c.authorName}</span>{' '}
                              <span className="text-muted-foreground text-[11px]">
                                {formatRelativeTime(c.createdAt)}
                              </span>
                              <p className="text-foreground/90 mt-0.5">{c.body}</p>
                            </div>
                          </div>
                        ))}
                        <form
                          onSubmit={(e) => handleCommentSubmit(item.id, e)}
                          className="flex gap-2"
                        >
                          <Input
                            value={commentDraft}
                            onChange={(e) => setCommentDraft(e.target.value)}
                            placeholder="Write a reply..."
                            className="bg-background h-8 text-xs"
                          />
                          <Button
                            type="submit"
                            size="sm"
                            disabled={isPending || !commentDraft.trim()}
                          >
                            <Send className="size-3.5" />
                          </Button>
                        </form>
                      </div>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!compact && nextCursor ? (
        <div className="flex justify-center">
          <Button
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={() => fetchFeed(undefined, true)}
          >
            {isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
            Load older activity
          </Button>
        </div>
      ) : null}
    </div>
  );
}
