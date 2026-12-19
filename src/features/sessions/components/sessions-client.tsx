'use client';

import { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock,
  Lightbulb,
  Loader2,
  MapPin,
  Plus,
  Sparkles,
  ThumbsUp,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';

import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { UserAvatar } from '@/components/shared/user-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import type { PersonSummary } from '@/features/projects/queries';
import {
  convertSuggestionToSessionAction,
  createSuggestionAction,
  deleteSuggestionAction,
  saveSessionAction,
  toggleSuggestionUpvoteAction,
  updateSuggestionStatusAction,
} from '@/features/sessions/actions';
import type { SessionListItem, TopicSuggestionItem } from '@/features/sessions/queries';
import {
  SESSION_KINDS,
  SESSION_KIND_LABELS,
  SESSION_STATUS_LABELS,
  SUGGESTION_STATUS_LABELS,
  type SessionKind,
  type SuggestionStatus,
  type SuggestionType,
} from '@/lib/auth/permissions';
import { formatDateTimeInOrgZone } from '@/lib/dates';
import { cn } from '@/lib/utils';

interface SessionsClientProps {
  sessions: SessionListItem[];
  suggestions: TopicSuggestionItem[];
  weeklyMeetingsCount: number;
  weeklyMeetingTarget: number;
  nextFridaySession: SessionListItem | null;
  projects: Array<{ id: string; name: string; code: string }>;
  teamMembers: PersonSummary[];
  canScheduleSessions: boolean;
  canManageSuggestions: boolean;
  isFounderAdmin: boolean;
  currentUserId: string;
  orgTimezone: string;
  todayIso: string;
  nextFridayIso: string;
  initialTab?: string;
}

function sessionStatusVariant(
  status: SessionListItem['status'],
): 'default' | 'secondary' | 'outline' | 'destructive' {
  if (status === 'completed') return 'secondary';
  if (status === 'cancelled') return 'destructive';
  return 'default';
}

export function SessionsClient({
  sessions,
  suggestions,
  weeklyMeetingsCount,
  weeklyMeetingTarget,
  nextFridaySession,
  projects,
  teamMembers,
  canScheduleSessions,
  canManageSuggestions,
  isFounderAdmin,
  currentUserId,
  orgTimezone,
  todayIso,
  nextFridayIso,
  initialTab,
}: SessionsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const defaultTab =
    initialTab === 'suggestions'
      ? 'suggestions'
      : initialTab === 'archive'
        ? 'archive'
        : 'upcoming';

  const [kindFilter, setKindFilter] = useState<'all' | SessionKind>('all');
  const [newSessionOpen, setNewSessionOpen] = useState(false);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [convertTarget, setConvertTarget] = useState<TopicSuggestionItem | null>(null);
  const [deleteSuggestionTarget, setDeleteSuggestionTarget] = useState<TopicSuggestionItem | null>(
    null,
  );

  // Create session form state
  const [sTitle, setSTitle] = useState('');
  const [sKind, setSKind] = useState<SessionKind>('friday_sharing');
  const [sDate, setSDate] = useState(nextFridayIso);
  const [sTime, setSTime] = useState('14:00');
  const [sDuration, setSDuration] = useState('60');
  const [sLocation, setSLocation] = useState('');
  const [sProjectId, setSProjectId] = useState('none');
  const [sPresenterId, setSPresenterId] = useState('none');
  const [sTopicSummary, setSTopicSummary] = useState('');
  const [sAgenda, setSAgenda] = useState('');
  const [showSessionMore, setShowSessionMore] = useState(false);

  // Create suggestion form state
  const [sugType, setSugType] = useState<SuggestionType>('internal_topic');
  const [sugTitle, setSugTitle] = useState('');
  const [sugDesc, setSugDesc] = useState('');
  const [sugGuestName, setSugGuestName] = useState('');
  const [sugGuestExpertise, setSugGuestExpertise] = useState('');
  const [sugGuestContact, setSugGuestContact] = useState('');

  // Convert suggestion form state
  const [convDate, setConvDate] = useState(nextFridayIso);
  const [convTime, setConvTime] = useState('14:00');
  const [convDuration, setConvDuration] = useState('60');
  const [convLocation, setConvLocation] = useState('');
  const [convPresenterId, setConvPresenterId] = useState('none');

  const { upcomingSessions, archiveSessions } = useMemo(() => {
    const filtered =
      kindFilter === 'all' ? sessions : sessions.filter((s) => s.sessionKind === kindFilter);
    const upcoming = filtered
      .filter((s) => s.status === 'scheduled')
      .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
    const archive = filtered
      .filter((s) => s.status !== 'scheduled')
      .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt));
    return { upcomingSessions: upcoming, archiveSessions: archive };
  }, [sessions, kindFilter]);

  const sortedSuggestions = useMemo(
    () =>
      [...suggestions].sort((a, b) => {
        if (b.upvoteCount !== a.upvoteCount) return b.upvoteCount - a.upvoteCount;
        return b.createdAt.localeCompare(a.createdAt);
      }),
    [suggestions],
  );

  const openSuggestionsCount = suggestions.filter(
    (s) => s.status === 'proposed' || s.status === 'planned',
  ).length;

  const cadencePct =
    weeklyMeetingTarget > 0
      ? Math.min(100, Math.round((weeklyMeetingsCount / weeklyMeetingTarget) * 100))
      : 0;

  const handleCreateSession = (e: React.FormEvent) => {
    e.preventDefault();
    const durationNum = Number.parseInt(sDuration, 10);
    if (!Number.isFinite(durationNum)) {
      toast.error('Enter a valid duration in minutes.');
      return;
    }

    startTransition(async () => {
      const result = await saveSessionAction({
        title: sTitle,
        sessionKind: sKind,
        status: 'scheduled',
        scheduledDate: sDate,
        scheduledTime: sTime,
        durationMinutes: durationNum,
        locationOrLink: sLocation,
        projectId: sProjectId === 'none' ? null : sProjectId,
        presenterId: sPresenterId === 'none' ? null : sPresenterId,
        topicSummary: sTopicSummary,
        agenda: sAgenda,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success('Session scheduled.');
      setNewSessionOpen(false);
      setSTitle('');
      setSLocation('');
      setSProjectId('none');
      setSPresenterId('none');
      setSTopicSummary('');
      setSAgenda('');
      router.push(`/sessions/${result.data.id}`);
      router.refresh();
    });
  };

  const handleCreateSuggestion = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await createSuggestionAction({
        title: sugTitle,
        description: sugDesc,
        suggestionType: sugType,
        guestName: sugGuestName,
        guestExpertise: sugGuestExpertise,
        guestContact: sugGuestContact,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success('Suggestion submitted.');
      setSuggestOpen(false);
      setSugType('internal_topic');
      setSugTitle('');
      setSugDesc('');
      setSugGuestName('');
      setSugGuestExpertise('');
      setSugGuestContact('');
      router.refresh();
    });
  };

  const handleToggleUpvote = (suggestionId: string) => {
    startTransition(async () => {
      const result = await toggleSuggestionUpvoteAction(suggestionId);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      router.refresh();
    });
  };

  const handleSuggestionStatus = (id: string, status: SuggestionStatus) => {
    startTransition(async () => {
      const result = await updateSuggestionStatusAction({ id, status });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success('Suggestion status updated.');
      router.refresh();
    });
  };

  const handleConvertSuggestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertTarget) return;
    const durationNum = Number.parseInt(convDuration, 10);
    if (!Number.isFinite(durationNum)) {
      toast.error('Enter a valid duration in minutes.');
      return;
    }

    startTransition(async () => {
      const result = await convertSuggestionToSessionAction({
        suggestionId: convertTarget.id,
        scheduledDate: convDate,
        scheduledTime: convTime,
        durationMinutes: durationNum,
        locationOrLink: convLocation,
        presenterId: convPresenterId === 'none' ? null : convPresenterId,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success('Scheduled as a Friday knowledge-sharing session.');
      setConvertTarget(null);
      router.push(`/sessions/${result.data.sessionId}`);
      router.refresh();
    });
  };

  const handleDeleteSuggestion = () => {
    if (!deleteSuggestionTarget) return;
    startTransition(async () => {
      const result = await deleteSuggestionAction(deleteSuggestionTarget.id);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success('Suggestion deleted.');
      setDeleteSuggestionTarget(null);
      router.refresh();
    });
  };

  const renderSessionRow = (session: SessionListItem) => (
    <Link
      key={session.id}
      href={`/sessions/${session.id}`}
      className="hover:bg-muted/40 block p-4 transition-colors"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={session.sessionKind === 'friday_sharing' ? 'default' : 'outline'}
              className={
                session.sessionKind === 'friday_sharing'
                  ? 'bg-brand-soft text-genz-accent border-genz-border-lavender'
                  : undefined
              }
            >
              {SESSION_KIND_LABELS[session.sessionKind]}
            </Badge>
            <Badge variant={sessionStatusVariant(session.status)}>
              {SESSION_STATUS_LABELS[session.status]}
            </Badge>
            {session.outcomesPublishedAt ? (
              <Badge
                variant="outline"
                className="border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
              >
                <CheckCircle2 className="mr-1 size-3" />
                Outcomes published
              </Badge>
            ) : null}
            {session.projectCode ? (
              <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 font-mono text-[11px]">
                {session.projectCode}
              </span>
            ) : null}
          </div>

          <h3 className="text-foreground text-sm font-semibold">{session.title}</h3>
          {session.topicSummary ? (
            <p className="text-muted-foreground line-clamp-2 text-xs">{session.topicSummary}</p>
          ) : null}

          <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1 tabular-nums">
              <CalendarDays className="size-3.5" />
              {formatDateTimeInOrgZone(session.scheduledAt, orgTimezone)}
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="size-3.5" />
              {session.durationMinutes} min
            </span>
            {session.locationOrLink ? (
              <span className="inline-flex max-w-52 items-center gap-1 truncate">
                <MapPin className="size-3.5 shrink-0" />
                <span className="truncate">{session.locationOrLink}</span>
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Users className="size-3.5" />
              {session.status === 'completed'
                ? `${session.presentCount}/${session.attendeeCount} present`
                : `${session.attendeeCount} on roster`}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {session.presenterName ? (
            <div className="flex items-center gap-2 text-right">
              <div className="hidden sm:block">
                <div className="text-muted-foreground text-[10px] uppercase">Presenter</div>
                <div className="text-xs font-medium">{session.presenterName}</div>
              </div>
              <UserAvatar name={session.presenterName} src={session.presenterAvatarUrl} size="sm" />
            </div>
          ) : null}
        </div>
      </div>
    </Link>
  );

  return (
    <div className="space-y-6">
      {/* Top rhythm strip */}
      <section className="grid gap-4 md:grid-cols-3">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground text-xs font-medium">
              Team meeting cadence (this week)
            </span>
            <CalendarCheck2
              className={cn(
                'size-4',
                weeklyMeetingsCount >= weeklyMeetingTarget
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-muted-foreground',
              )}
            />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-semibold tabular-nums">{weeklyMeetingsCount}</span>
            <span className="text-muted-foreground text-xs tabular-nums">
              / {weeklyMeetingTarget} target meetings
            </span>
          </div>
          <div className="bg-muted mt-3 h-1.5 overflow-hidden rounded-full">
            <div
              className={cn(
                'h-full rounded-full transition-[width] duration-300 ease-out',
                weeklyMeetingsCount >= weeklyMeetingTarget ? 'bg-emerald-500' : 'bg-primary',
              )}
              style={{ width: `${cadencePct}%` }}
            />
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground text-xs font-medium">
              Next Friday knowledge sharing
            </span>
            <Sparkles className="text-brand size-4" />
          </div>
          {nextFridaySession ? (
            <Link href={`/sessions/${nextFridaySession.id}`} className="group mt-2 block space-y-1">
              <div className="group-hover:text-brand truncate text-sm font-semibold transition-colors">
                {nextFridaySession.title}
              </div>
              <div className="text-muted-foreground text-xs tabular-nums">
                {formatDateTimeInOrgZone(nextFridaySession.scheduledAt, orgTimezone)}
                {nextFridaySession.presenterName ? ` · ${nextFridaySession.presenterName}` : ''}
              </div>
            </Link>
          ) : (
            <p className="text-muted-foreground mt-2 text-xs">
              No Friday session scheduled yet. Suggest a topic or invite an external guest below.
            </p>
          )}
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground text-xs font-medium">Open topic queue</span>
            <Lightbulb className="text-amber-600 dark:text-amber-400 size-4" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-semibold tabular-nums">{openSuggestionsCount}</span>
            <span className="text-muted-foreground text-xs">proposed or planned</span>
          </div>
          <p className="text-muted-foreground mt-2 text-xs">
            Everyone on the team can propose topics or recommend guest speakers.
          </p>
        </Card>
      </section>

      <Tabs defaultValue={defaultTab} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="upcoming">Upcoming ({upcomingSessions.length})</TabsTrigger>
            <TabsTrigger value="archive">
              Archive &amp; History ({archiveSessions.length})
            </TabsTrigger>
            <TabsTrigger value="suggestions">
              Topics &amp; Guests ({suggestions.length})
            </TabsTrigger>
          </TabsList>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setSuggestOpen(true)}>
              <Lightbulb className="size-3.5" />
              Suggest topic or guest
            </Button>
            {canScheduleSessions ? (
              <Button
                size="sm"
                onClick={() => {
                  setSKind('friday_sharing');
                  setSDate(nextFridayIso);
                  setNewSessionOpen(true);
                }}
              >
                <Plus className="size-3.5" />
                Schedule session
              </Button>
            ) : null}
          </div>
        </div>

        <TabsContent value="upcoming" className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={kindFilter === 'all' ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setKindFilter('all')}
            >
              All types
            </Button>
            {SESSION_KINDS.map((kind) => (
              <Button
                key={kind}
                variant={kindFilter === kind ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setKindFilter(kind)}
              >
                {SESSION_KIND_LABELS[kind]}
              </Button>
            ))}
          </div>

          {upcomingSessions.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No upcoming sessions"
              description={
                canScheduleSessions
                  ? 'Schedule your next team meeting or Friday knowledge-sharing session.'
                  : 'Upcoming team meetings and Friday knowledge-sharing sessions will appear here.'
              }
            />
          ) : (
            <div className="bg-card divide-y overflow-hidden rounded-xl border">
              {upcomingSessions.map(renderSessionRow)}
            </div>
          )}
        </TabsContent>

        <TabsContent value="archive" className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={kindFilter === 'all' ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setKindFilter('all')}
            >
              All types
            </Button>
            {SESSION_KINDS.map((kind) => (
              <Button
                key={kind}
                variant={kindFilter === kind ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setKindFilter(kind)}
              >
                {SESSION_KIND_LABELS[kind]}
              </Button>
            ))}
          </div>

          {archiveSessions.length === 0 ? (
            <EmptyState
              icon={CalendarCheck2}
              title="No past sessions yet"
              description="Completed and cancelled meetings, presentation decks, and published outcomes live here."
            />
          ) : (
            <div className="bg-card divide-y overflow-hidden rounded-xl border">
              {archiveSessions.map(renderSessionRow)}
            </div>
          )}
        </TabsContent>

        <TabsContent value="suggestions" className="space-y-3">
          {sortedSuggestions.length === 0 ? (
            <EmptyState
              icon={Lightbulb}
              title="No topic or guest suggestions yet"
              description="Share an internal engineering topic or recommend an external practitioner to invite for Friday sharing."
              action={
                <Button size="sm" onClick={() => setSuggestOpen(true)}>
                  <Plus className="size-3.5" />
                  Suggest topic or guest
                </Button>
              }
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {sortedSuggestions.map((s) => {
                const canDelete = s.suggestedBy === currentUserId || isFounderAdmin;
                return (
                  <Card key={s.id} className="flex flex-col">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant={s.suggestionType === 'external_guest' ? 'default' : 'outline'}
                          >
                            {s.suggestionType === 'external_guest'
                              ? 'External Guest'
                              : 'Internal Topic'}
                          </Badge>
                          <Badge variant="secondary">{SUGGESTION_STATUS_LABELS[s.status]}</Badge>
                        </div>

                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleToggleUpvote(s.id)}
                          className={cn(
                            'inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-xs transition-colors',
                            s.upvotedByMe
                              ? 'border-genz-border-lavender bg-brand-soft text-genz-accent'
                              : 'bg-background text-muted-foreground hover:bg-accent',
                          )}
                        >
                          <ThumbsUp className="size-3" />
                          <span className="tabular-nums">{s.upvoteCount}</span>
                        </button>
                      </div>
                      <CardTitle className="pt-1 text-sm">{s.title}</CardTitle>
                      {s.description ? (
                        <CardDescription className="text-xs">{s.description}</CardDescription>
                      ) : null}
                    </CardHeader>

                    <CardContent className="mt-auto space-y-3 pt-0">
                      {s.suggestionType === 'external_guest' && s.guestName ? (
                        <div className="bg-muted/40 rounded-lg border p-2.5 text-xs">
                          <div className="flex items-center gap-1.5 font-medium">
                            <UserCheck className="size-3.5" />
                            <span>{s.guestName}</span>
                          </div>
                          {s.guestExpertise ? (
                            <p className="text-muted-foreground mt-0.5">{s.guestExpertise}</p>
                          ) : null}
                          {s.guestContact ? (
                            <p className="text-muted-foreground mt-1 font-mono text-[11px]">
                              Contact (restricted): {s.guestContact}
                            </p>
                          ) : null}
                        </div>
                      ) : null}

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                        <div className="flex items-center gap-2">
                          <UserAvatar
                            name={s.suggestedByName}
                            src={s.suggestedByAvatarUrl}
                            size="sm"
                            className="size-6 text-[10px]"
                          />
                          <span className="text-muted-foreground text-xs">{s.suggestedByName}</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {s.convertedSessionId ? (
                            <Button variant="outline" size="sm" asChild>
                              <Link href={`/sessions/${s.convertedSessionId}`}>View session</Link>
                            </Button>
                          ) : null}

                          {canManageSuggestions && !s.convertedSessionId ? (
                            <>
                              <Select
                                value={s.status}
                                onValueChange={(v) =>
                                  handleSuggestionStatus(s.id, v as SuggestionStatus)
                                }
                              >
                                <SelectTrigger className="h-8 w-28 text-xs">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="proposed">Proposed</SelectItem>
                                  <SelectItem value="planned">Planned</SelectItem>
                                  <SelectItem value="declined">Declined</SelectItem>
                                </SelectContent>
                              </Select>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setConvertTarget(s);
                                  setConvDate(nextFridayIso);
                                  setConvTime('14:00');
                                  setConvDuration('60');
                                  setConvLocation('');
                                  setConvPresenterId(
                                    s.suggestionType === 'internal_topic' ? s.suggestedBy : 'none',
                                  );
                                }}
                              >
                                Schedule
                              </Button>
                            </>
                          ) : null}

                          {canDelete ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-muted-foreground hover:text-destructive size-8"
                              onClick={() => setDeleteSuggestionTarget(s)}
                              aria-label="Delete suggestion"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* New Session Dialog */}
      <Dialog open={newSessionOpen} onOpenChange={setNewSessionOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Schedule session</DialogTitle>
            <DialogDescription>
              Times are saved in the workspace timezone ({orgTimezone}).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateSession} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="sess-title">Title</Label>
              <Input
                id="sess-title"
                required
                value={sTitle}
                onChange={(e) => setSTitle(e.target.value)}
                placeholder="e.g. AgriX RLS Patterns & Postgres Indexing"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Session type</Label>
                <Select
                  value={sKind}
                  onValueChange={(v) => {
                    const kind = v as SessionKind;
                    setSKind(kind);
                    setSDate(kind === 'friday_sharing' ? nextFridayIso : todayIso);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SESSION_KINDS.map((kind) => (
                      <SelectItem key={kind} value={kind}>
                        {SESSION_KIND_LABELS[kind]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sess-dur">Duration (min)</Label>
                <Input
                  id="sess-dur"
                  type="number"
                  min={5}
                  max={480}
                  value={sDuration}
                  onChange={(e) => setSDuration(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sess-date">Date</Label>
                <Input
                  id="sess-date"
                  type="date"
                  required
                  value={sDate}
                  onChange={(e) => setSDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sess-time">Start time</Label>
                <Input
                  id="sess-time"
                  type="time"
                  required
                  value={sTime}
                  onChange={(e) => setSTime(e.target.value)}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowSessionMore((prev) => !prev)}
              className="text-genz-accent hover:text-genz-accent-hover inline-flex cursor-pointer items-center gap-1 text-xs font-medium transition-[color] duration-150 ease-out"
            >
              <ChevronDown
                className={cn(
                  'size-3.5 transition-transform duration-150 ease-out',
                  showSessionMore && 'rotate-180',
                )}
              />
              {showSessionMore ? 'Hide details' : 'More details (presenter, project, link, agenda)'}
            </button>

            {showSessionMore ? (
              <div className="border-genz-border-subtle bg-genz-stone/40 space-y-3 rounded-2xl border p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-[11px]">Presenter (optional)</Label>
                    <Select value={sPresenterId} onValueChange={setSPresenterId}>
                      <SelectTrigger className="h-9 text-xs">
                        <SelectValue placeholder="None" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No presenter</SelectItem>
                        {teamMembers.map((m) => (
                          <SelectItem key={m.userId} value={m.userId}>
                            {m.fullName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px]">Project (optional)</Label>
                    <Select value={sProjectId} onValueChange={setSProjectId}>
                      <SelectTrigger className="h-9 text-xs">
                        <SelectValue placeholder="Org-wide" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Org-wide</SelectItem>
                        {projects.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.code} · {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="sess-loc" className="text-[11px]">
                    Location or meeting link
                  </Label>
                  <Input
                    id="sess-loc"
                    value={sLocation}
                    onChange={(e) => setSLocation(e.target.value)}
                    placeholder="https://meet.google.com/... or Addis office"
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="sess-summary" className="text-[11px]">
                    Topic summary
                  </Label>
                  <Textarea
                    id="sess-summary"
                    rows={2}
                    value={sTopicSummary}
                    onChange={(e) => setSTopicSummary(e.target.value)}
                    placeholder="What will the team walk away knowing?"
                    className="min-h-16 text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="sess-agenda" className="text-[11px]">
                    Agenda (optional)
                  </Label>
                  <Textarea
                    id="sess-agenda"
                    rows={2}
                    value={sAgenda}
                    onChange={(e) => setSAgenda(e.target.value)}
                    placeholder="1. Context & demos&#10;2. Decisions&#10;3. Next steps"
                    className="min-h-16 text-xs"
                  />
                </div>
              </div>
            ) : null}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setNewSessionOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Schedule session
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Suggest Topic or Guest Dialog */}
      <Dialog open={suggestOpen} onOpenChange={setSuggestOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Suggest a topic or external guest</DialogTitle>
            <DialogDescription>
              Help shape upcoming Friday peer-to-peer knowledge-sharing sessions.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateSuggestion} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Suggestion type</Label>
              <Select value={sugType} onValueChange={(v) => setSugType(v as SuggestionType)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="internal_topic">Internal Topic</SelectItem>
                  <SelectItem value="external_guest">External Guest Speaker</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sug-title">Topic title</Label>
              <Input
                id="sug-title"
                required
                value={sugTitle}
                onChange={(e) => setSugTitle(e.target.value)}
                placeholder="e.g. Offline-first sync patterns in Flutter"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sug-desc">Why it matters (optional)</Label>
              <Textarea
                id="sug-desc"
                rows={3}
                value={sugDesc}
                onChange={(e) => setSugDesc(e.target.value)}
                placeholder="Questions to cover or relevance to GenZ projects."
              />
            </div>

            {sugType === 'external_guest' ? (
              <div className="bg-muted/30 space-y-3 rounded-lg border p-3">
                <div className="space-y-1.5">
                  <Label htmlFor="sug-guest-name">Guest name</Label>
                  <Input
                    id="sug-guest-name"
                    required
                    value={sugGuestName}
                    onChange={(e) => setSugGuestName(e.target.value)}
                    placeholder="Full name"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sug-guest-exp">Expertise / background</Label>
                  <Input
                    id="sug-guest-exp"
                    value={sugGuestExpertise}
                    onChange={(e) => setSugGuestExpertise(e.target.value)}
                    placeholder="e.g. Staff Mobile Engineer, FinTech"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sug-guest-contact">Contact details (private)</Label>
                  <Input
                    id="sug-guest-contact"
                    value={sugGuestContact}
                    onChange={(e) => setSugGuestContact(e.target.value)}
                    placeholder="Email, LinkedIn, or phone"
                  />
                  <p className="text-muted-foreground text-[11px]">
                    Visible only to you, founders, and product managers.
                  </p>
                </div>
              </div>
            ) : null}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSuggestOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Submit suggestion
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Convert Suggestion to Friday Session Dialog */}
      <Dialog
        open={Boolean(convertTarget)}
        onOpenChange={(open) => {
          if (!open) setConvertTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Schedule Friday session</DialogTitle>
            <DialogDescription>
              {convertTarget ? `Converting “${convertTarget.title}”.` : ''}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConvertSuggestion} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="conv-date">Date</Label>
                <Input
                  id="conv-date"
                  type="date"
                  required
                  value={convDate}
                  onChange={(e) => setConvDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="conv-time">Start time</Label>
                <Input
                  id="conv-time"
                  type="time"
                  required
                  value={convTime}
                  onChange={(e) => setConvTime(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="conv-dur">Duration (min)</Label>
                <Input
                  id="conv-dur"
                  type="number"
                  min={5}
                  max={480}
                  value={convDuration}
                  onChange={(e) => setConvDuration(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Presenter</Label>
                <Select value={convPresenterId} onValueChange={setConvPresenterId}>
                  <SelectTrigger>
                    <SelectValue placeholder="None" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">External / TBD</SelectItem>
                    {teamMembers.map((m) => (
                      <SelectItem key={m.userId} value={m.userId}>
                        {m.fullName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="conv-loc">Location or meeting link</Label>
              <Input
                id="conv-loc"
                value={convLocation}
                onChange={(e) => setConvLocation(e.target.value)}
                placeholder="https://meet.google.com/..."
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setConvertTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Create session
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteSuggestionTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteSuggestionTarget(null);
        }}
        title="Delete suggestion?"
        description="This removes the topic or guest suggestion permanently."
        confirmLabel="Delete"
        destructive
        onConfirm={handleDeleteSuggestion}
      />
    </div>
  );
}
