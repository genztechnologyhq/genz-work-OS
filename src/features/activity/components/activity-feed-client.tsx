'use client';

import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import {
  ArrowUp,
  ArrowUpRight,
  Check,
  Loader2,
  MessageSquare,
  Pencil,
  RefreshCw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

import { EmptyState } from '@/components/shared/empty-state';
import { UserAvatar } from '@/components/shared/user-avatar';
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
import { WorkImageGallery } from '@/features/journal/components/image-gallery';
import type { PersonSummary } from '@/features/projects/queries';
import {
  createCommentAction,
  deleteCommentAction,
  updateCommentAction,
} from '@/features/tasks/actions';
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
  currentUser?: {
    id: string;
    name: string;
    avatarUrl: string | null;
  };
  lockedProjectId?: string;
  /** Compact mode trims vertical chrome while keeping reactions & infinite scroll usable. */
  compact?: boolean;
  /** Renders the timeline inside a dedicated scrollable social-feed viewport. */
  scrollable?: boolean;
  scrollClassName?: string;
  showFilters?: boolean;
}

const EVENT_TYPE_OPTIONS = Object.keys(ACTIVITY_EVENT_LABELS) as ActivityEventType[];

function mergeUniqueById(
  prev: ActivityFeedItem[],
  incoming: ActivityFeedItem[],
): ActivityFeedItem[] {
  const seen = new Set(prev.map((item) => item.id));
  const merged = [...prev];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

function renderSummary(summary: string, actorName: string) {
  const trimmedActor = actorName.trim();
  if (trimmedActor && summary.startsWith(trimmedActor)) {
    const rest = summary.slice(trimmedActor.length);
    return (
      <>
        <span className="text-genz-dark-text font-semibold">{trimmedActor}</span>
        <span className="text-genz-body-secondary">{rest}</span>
      </>
    );
  }
  return <span className="text-genz-dark-text">{summary}</span>;
}

export function ActivityFeedClient({
  initialPage,
  projects,
  teamMembers,
  orgId,
  orgTimezone,
  currentUser,
  lockedProjectId,
  compact = false,
  scrollable = false,
  scrollClassName,
  showFilters = true,
}: ActivityFeedClientProps) {
  const [items, setItems] = useState<ActivityFeedItem[]>(initialPage.items);
  const [nextCursor, setNextCursor] = useState(initialPage.nextCursor);
  const [projectId, setProjectId] = useState(lockedProjectId ?? 'all');
  const [actorId, setActorId] = useState('all');
  const [eventType, setEventType] = useState('all');
  const [newEventsCount, setNewEventsCount] = useState(0);
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentDraft, setEditingCommentDraft] = useState('');
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadingMoreRef = useRef(false);
  const cursorRef = useRef(nextCursor);
  const filtersRef = useRef({ projectId, actorId, eventType });

  useEffect(() => {
    cursorRef.current = nextCursor;
  }, [nextCursor]);

  useEffect(() => {
    filtersRef.current = { projectId, actorId, eventType };
  }, [projectId, actorId, eventType]);

  // Live updates via Supabase Realtime (RLS enforces visibility per subscriber socket!)
  useEffect(() => {
    let active = true;
    let channel: ReturnType<ReturnType<typeof createBrowserSupabaseClient>['channel']> | null =
      null;
    try {
      const supabase = createBrowserSupabaseClient();
      channel = supabase
        .channel(`activity-${lockedProjectId ?? orgId}-${compact ? 'compact' : 'full'}`)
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
  }, [orgId, lockedProjectId, compact]);

  const scrollToTop = useCallback(() => {
    if (scrollable && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [scrollable]);

  const fetchFeed = useCallback(
    (
      overrides?: { projectId?: string; actorId?: string; eventType?: string },
      scrollTopOnRefresh = false,
    ) => {
      const pId = overrides?.projectId ?? filtersRef.current.projectId;
      const aId = overrides?.actorId ?? filtersRef.current.actorId;
      const eType = overrides?.eventType ?? filtersRef.current.eventType;

      startTransition(async () => {
        const result = await loadMoreActivityAction({
          projectId: lockedProjectId ?? (pId === 'all' ? undefined : pId),
          actorId: aId === 'all' ? undefined : aId,
          eventType: eType === 'all' ? undefined : (eType as ActivityEventType),
          limit: compact ? 15 : 20,
        });

        if (!result.ok) {
          toast.error(result.error.message);
          return;
        }

        setItems(result.data.items);
        setNextCursor(result.data.nextCursor);
        setNewEventsCount(0);
        setLoadMoreError(null);
        if (scrollTopOnRefresh) scrollToTop();
      });
    },
    [lockedProjectId, compact, scrollToTop],
  );

  const loadOlder = useCallback(async () => {
    const cursor = cursorRef.current;
    if (!cursor || loadingMoreRef.current) return;

    loadingMoreRef.current = true;
    setIsLoadingMore(true);
    setLoadMoreError(null);

    try {
      const { projectId: pId, actorId: aId, eventType: eType } = filtersRef.current;
      const result = await loadMoreActivityAction({
        projectId: lockedProjectId ?? (pId === 'all' ? undefined : pId),
        actorId: aId === 'all' ? undefined : aId,
        eventType: eType === 'all' ? undefined : (eType as ActivityEventType),
        cursorCreatedAt: cursor.createdAt,
        cursorId: cursor.id,
        limit: compact ? 15 : 20,
      });

      if (!result.ok) {
        setLoadMoreError(result.error.message);
        return;
      }

      setItems((prev) => mergeUniqueById(prev, result.data.items));
      setNextCursor(result.data.nextCursor);
    } catch {
      setLoadMoreError('Could not load older posts. Try again.');
    } finally {
      loadingMoreRef.current = false;
      setIsLoadingMore(false);
    }
  }, [lockedProjectId, compact]);

  // Automatic infinite scroll when sentinel enters viewport (or scrollable feed container)
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !nextCursor) return;

    const rootEl = scrollable ? scrollContainerRef.current : null;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void loadOlder();
        }
      },
      {
        root: rootEl,
        rootMargin: scrollable ? '180px 0px' : '320px 0px',
        threshold: 0,
      },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [nextCursor, scrollable, loadOlder, items.length]);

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
    const body = (commentDrafts[eventId] ?? '').trim();
    if (!body) return;

    startTransition(async () => {
      const result = await createCommentAction({
        entityType: 'activity_event',
        entityId: eventId,
        body,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      // Append directly in-place so infinite-scroll position is never lost!
      setCommentDrafts((prev) => ({ ...prev, [eventId]: '' }));
      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== eventId) return item;
          return {
            ...item,
            comments: [
              ...item.comments,
              {
                id: result.data.id,
                authorId: currentUser?.id ?? 'me',
                authorName: currentUser?.name ?? 'You',
                authorAvatarUrl: currentUser?.avatarUrl ?? null,
                body,
                createdAt: new Date().toISOString(),
              },
            ],
          };
        }),
      );
    });
  };

  const handleCommentUpdate = (eventId: string, commentId: string) => {
    const body = editingCommentDraft.trim();
    if (!body) return;

    startTransition(async () => {
      const result = await updateCommentAction({ commentId, body });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== eventId) return item;
          return {
            ...item,
            comments: item.comments.map((c) =>
              c.id === commentId
                ? { ...c, body: result.data.body, editedAt: result.data.editedAt }
                : c,
            ),
          };
        }),
      );
      setEditingCommentId(null);
      setEditingCommentDraft('');
      toast.success('Comment updated.');
    });
  };

  const handleCommentDelete = (eventId: string, commentId: string) => {
    startTransition(async () => {
      const result = await deleteCommentAction(commentId);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== eventId) return item;
          return { ...item, comments: item.comments.filter((c) => c.id !== commentId) };
        }),
      );
      toast.success('Comment deleted.');
    });
  };

  const feedList = (
    <>
      {items.length === 0 ? (
        <EmptyState
          title="No activity yet"
          description="Meaningful updates appear here automatically as projects, milestones, tasks, and journals move forward."
        />
      ) : (
        <div className={cn('space-y-3', compact && 'space-y-2.5')}>
          {items.map((item) => {
            const excerpt =
              typeof item.metadata.excerpt === 'string' ? item.metadata.excerpt : null;
            const taskKey =
              typeof item.metadata.task_key === 'string' ? item.metadata.task_key : null;
            const commentsOpen = openCommentsId === item.id;
            const activeDraft = commentDrafts[item.id] ?? '';
            const isOwner = Boolean(currentUser && item.actorId === currentUser.id);
            const editHref = isOwner
              ? item.entityType === 'work_journal'
                ? `/journal?edit=${item.entityId}`
                : item.entityType === 'knowledge_article'
                  ? `/knowledge/${item.entityId}?edit=1`
                  : null
              : null;

            return (
              <article
                key={item.id}
                className={cn(
                  'bg-genz-surface border-genz-border-subtle hover:border-genz-border-lavender/80 rounded-2xl border transition-[border-color] duration-150 ease-out',
                  compact ? 'p-3.5' : 'p-4 sm:p-5',
                )}
              >
                <div className="flex items-start gap-3">
                  <div className="shrink-0 pt-0.5">
                    <UserAvatar
                      name={item.actorName}
                      src={item.actorAvatarUrl}
                      size={compact ? 'sm' : 'md'}
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-2">
                    {/* Post Header */}
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={cn(
                          'leading-snug',
                          compact ? 'text-[13px]' : 'text-sm leading-relaxed',
                        )}
                      >
                        {renderSummary(item.summary, item.actorName)}
                      </p>
                      <time
                        dateTime={item.createdAt}
                        title={formatDateTimeInOrgZone(item.createdAt, orgTimezone)}
                        className="text-genz-muted shrink-0 pt-0.5 text-[11px] tabular-nums"
                      >
                        {formatRelativeTime(item.createdAt)}
                      </time>
                    </div>

                    {/* Optional journal / learning quote */}
                    {excerpt ? (
                      <blockquote className="bg-genz-stone/50 border-genz-accent/60 text-genz-body-secondary rounded-r-lg border-l-2 px-3 py-2 text-[13px] leading-relaxed">
                        {excerpt}
                      </blockquote>
                    ) : null}

                    {/* Attached work screenshots / files */}
                    {item.attachments.length > 0 ? (
                      <WorkImageGallery attachments={item.attachments} compact={compact} />
                    ) : null}

                    {/* Context Metadata Row */}
                    <div className="text-genz-muted flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
                      <span>{ACTIVITY_EVENT_LABELS[item.eventType]}</span>
                      {item.projectName && item.projectId ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <Link
                            href={`/projects/${item.projectId}`}
                            className="bg-genz-stone hover:text-genz-dark-text inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium transition-[color]"
                          >
                            <span className="font-mono text-[10px]">{item.projectCode}</span>
                            <span>{item.projectName}</span>
                          </Link>
                        </>
                      ) : null}
                      {item.href ? (
                        <Link
                          href={item.href}
                          className="text-genz-accent hover:text-genz-accent-hover inline-flex items-center gap-0.5 font-medium hover:underline"
                        >
                          {taskKey ?? 'View'}
                          <ArrowUpRight className="size-3" />
                        </Link>
                      ) : null}
                      {editHref ? (
                        <Link
                          href={editHref}
                          className="text-genz-muted hover:text-genz-accent inline-flex items-center gap-1 font-medium transition-[color]"
                        >
                          <Pencil className="size-3" />
                          Edit
                        </Link>
                      ) : null}
                    </div>

                    {/* Social Action Bar (reactions + comment thread toggle) */}
                    <div className="border-genz-border-subtle/70 flex flex-wrap items-center gap-1.5 border-t pt-2.5">
                      {REACTION_TYPES.map((rx) => {
                        const existing = item.reactions.find((r) => r.reaction === rx);
                        if (compact && !existing) return null;
                        return (
                          <button
                            key={rx}
                            type="button"
                            onClick={() => handleToggleReaction(item.id, rx)}
                            title={REACTION_META[rx].label}
                            className={cn(
                              'inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border px-2 text-[11px] font-medium transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.96]',
                              existing?.reactedByMe
                                ? 'border-genz-border-lavender bg-brand-soft text-genz-accent'
                                : 'border-genz-border-subtle bg-genz-surface text-genz-muted hover:border-genz-border-lavender hover:text-genz-dark-text',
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
                        className={cn(
                          'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs transition-[background-color,color] duration-150',
                          commentsOpen
                            ? 'bg-brand-soft text-genz-accent font-medium'
                            : 'text-genz-muted hover:bg-genz-stone/70 hover:text-genz-dark-text',
                          !compact && 'ml-auto',
                        )}
                      >
                        <MessageSquare className="size-3.5" strokeWidth={1.75} />
                        <span>
                          {item.comments.length > 0
                            ? `${item.comments.length}`
                            : compact
                              ? 'Reply'
                              : 'Comment'}
                        </span>
                      </button>
                    </div>

                    {/* Expandable Comment Thread */}
                    {commentsOpen ? (
                      <div className="border-genz-border-subtle mt-1 space-y-2.5 border-l-2 pl-3.5 pt-1">
                        {item.comments.map((c) => {
                          const isMyComment = Boolean(currentUser && c.authorId === currentUser.id);
                          const isEditingThis = editingCommentId === c.id;
                          return (
                            <div key={c.id} className="flex items-start gap-2 text-xs">
                              <UserAvatar
                                name={c.authorName}
                                src={c.authorAvatarUrl}
                                size="sm"
                                className="size-6 shrink-0 text-[10px]"
                              />
                              <div className="bg-genz-stone/50 group min-w-0 flex-1 rounded-xl px-3 py-2">
                                <div className="flex items-baseline justify-between gap-2">
                                  <div className="flex min-w-0 items-baseline gap-1.5">
                                    <span className="text-genz-dark-text truncate font-semibold">
                                      {c.authorName}
                                    </span>
                                    <span className="text-genz-muted shrink-0 text-[10px] tabular-nums">
                                      {formatRelativeTime(c.createdAt)}
                                      {c.editedAt ? ' · edited' : ''}
                                    </span>
                                  </div>
                                  {isMyComment && !isEditingThis ? (
                                    <div className="flex shrink-0 items-center gap-1 opacity-70 transition-[opacity] group-hover:opacity-100">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingCommentId(c.id);
                                          setEditingCommentDraft(c.body);
                                        }}
                                        className="text-genz-muted hover:text-genz-accent cursor-pointer rounded p-0.5"
                                        aria-label="Edit comment"
                                      >
                                        <Pencil className="size-3" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isPending}
                                        onClick={() => handleCommentDelete(item.id, c.id)}
                                        className="text-genz-muted hover:text-genz-error cursor-pointer rounded p-0.5"
                                        aria-label="Delete comment"
                                      >
                                        <Trash2 className="size-3" />
                                      </button>
                                    </div>
                                  ) : null}
                                </div>
                                {isEditingThis ? (
                                  <div className="mt-1.5 flex items-center gap-1.5">
                                    <Input
                                      autoFocus
                                      value={editingCommentDraft}
                                      onChange={(e) => setEditingCommentDraft(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Escape') {
                                          setEditingCommentId(null);
                                          setEditingCommentDraft('');
                                        } else if (e.key === 'Enter' && !e.shiftKey) {
                                          e.preventDefault();
                                          handleCommentUpdate(item.id, c.id);
                                        }
                                      }}
                                      className="h-7 text-xs"
                                    />
                                    <Button
                                      type="button"
                                      size="icon-sm"
                                      className="size-7"
                                      disabled={isPending || !editingCommentDraft.trim()}
                                      onClick={() => handleCommentUpdate(item.id, c.id)}
                                      aria-label="Save comment"
                                    >
                                      <Check className="size-3.5" />
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon-sm"
                                      className="size-7"
                                      onClick={() => {
                                        setEditingCommentId(null);
                                        setEditingCommentDraft('');
                                      }}
                                      aria-label="Cancel edit"
                                    >
                                      <X className="size-3.5" />
                                    </Button>
                                  </div>
                                ) : (
                                  <p className="text-genz-body-secondary mt-0.5 leading-relaxed">
                                    {c.body}
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                        <form
                          onSubmit={(e) => handleCommentSubmit(item.id, e)}
                          className="flex items-center gap-2"
                        >
                          <Input
                            value={activeDraft}
                            onChange={(e) =>
                              setCommentDrafts((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            placeholder="Write a reply..."
                            className="h-8 text-xs"
                          />
                          <Button
                            type="submit"
                            size="icon-sm"
                            disabled={isPending || !activeDraft.trim()}
                            aria-label="Send reply"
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

          {/* Infinite Scroll Sentinel & Status Footer */}
          <div ref={sentinelRef} className="py-3 text-center">
            {isLoadingMore ? (
              <div className="text-genz-muted inline-flex items-center gap-2 text-xs">
                <Loader2 className="text-genz-accent size-3.5 animate-spin" />
                Loading older updates...
              </div>
            ) : loadMoreError ? (
              <div className="space-y-1.5">
                <p className="text-genz-error text-xs">{loadMoreError}</p>
                <Button variant="outline" size="sm" onClick={() => void loadOlder()}>
                  Try again
                </Button>
              </div>
            ) : nextCursor ? (
              <button
                type="button"
                onClick={() => void loadOlder()}
                className="text-genz-muted hover:text-genz-accent cursor-pointer text-xs transition-[color]"
              >
                Load more updates
              </button>
            ) : items.length >= 5 ? (
              <p className="text-genz-muted text-[11px]">You&apos;re all caught up</p>
            ) : null}
          </div>
        </div>
      )}
    </>
  );

  return (
    <div className="space-y-4">
      {showFilters ? (
        <div className="bg-genz-soft-white/90 border-genz-border-subtle sticky top-16 z-20 -mx-1 flex flex-wrap items-center gap-2 border-b px-1 py-2.5 backdrop-blur-md">
          {!lockedProjectId ? (
            <Select
              value={projectId}
              onValueChange={(v) => {
                setProjectId(v);
                fetchFeed({ projectId: v }, true);
              }}
            >
              <SelectTrigger className="h-8 w-40 text-xs">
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
              fetchFeed({ actorId: v }, true);
            }}
          >
            <SelectTrigger className="h-8 w-40 text-xs">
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
              fetchFeed({ eventType: v }, true);
            }}
          >
            <SelectTrigger className="h-8 w-44 text-xs">
              <SelectValue placeholder="All types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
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
            onClick={() => fetchFeed(undefined, true)}
            disabled={isPending}
            className="ml-auto h-8"
          >
            <RefreshCw className={cn('size-3.5', isPending && 'animate-spin')} />
            Refresh
          </Button>
        </div>
      ) : null}

      {/* Floating social-style "New updates" pill */}
      {newEventsCount > 0 ? (
        <div
          className={cn(
            'pointer-events-none flex justify-center',
            scrollable ? 'sticky top-2 z-20' : 'sticky top-32 z-20',
          )}
        >
          <button
            type="button"
            onClick={() => fetchFeed(undefined, true)}
            className="bg-genz-cta hover:bg-genz-cta-hover pointer-events-auto inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-white shadow-lg transition-[background-color,transform] duration-150 ease-out active:scale-[0.97]"
          >
            <ArrowUp className="size-3.5" />
            {newEventsCount} new update{newEventsCount === 1 ? '' : 's'}
          </button>
        </div>
      ) : null}

      {scrollable ? (
        <div
          ref={scrollContainerRef}
          className={cn(
            'genz-scroll max-h-[520px] overflow-y-auto overscroll-contain pr-1.5',
            scrollClassName,
          )}
        >
          {feedList}
        </div>
      ) : (
        feedList
      )}
    </div>
  );
}
