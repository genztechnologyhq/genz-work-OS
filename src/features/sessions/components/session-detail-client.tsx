'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatInTimeZone } from 'date-fns-tz';
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  MessageSquare,
  Pencil,
  Send,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';

import { RichTextEditor } from '@/components/editor/rich-text-editor';
import { RichTextViewer } from '@/components/editor/rich-text-viewer';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { UserAvatar } from '@/components/shared/user-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { AttachmentsPanel } from '@/features/projects/components/attachments-panel';
import type { PersonSummary } from '@/features/projects/queries';
import {
  deleteSessionAction,
  inviteAllActiveMembersAction,
  saveSessionAction,
  upsertAttendanceAction,
} from '@/features/sessions/actions';
import type { SessionDetail } from '@/features/sessions/queries';
import { createCommentAction, deleteCommentAction } from '@/features/tasks/actions';
import {
  ATTENDANCE_STATUS_LABELS,
  SESSION_KINDS,
  SESSION_KIND_LABELS,
  SESSION_STATUS_LABELS,
  type AttendanceStatus,
  type SessionKind,
  type SessionStatus,
} from '@/lib/auth/permissions';
import { formatDateTimeInOrgZone, formatRelativeTime } from '@/lib/dates';
import { sanitizeTipTapDoc, type TipTapNode } from '@/lib/tiptap';

interface SessionDetailClientProps {
  session: SessionDetail;
  projects: Array<{ id: string; name: string; code: string }>;
  teamMembers: PersonSummary[];
  currentUserId: string;
  canEdit: boolean;
  canManageRoster: boolean;
  canDelete: boolean;
  orgTimezone: string;
}

const ATTENDANCE_STATUSES: AttendanceStatus[] = [
  'invited',
  'attending',
  'present',
  'absent',
  'excused',
];

function isHttpUrl(value: string | null): value is string {
  if (!value) return false;
  return /^https?:\/\//i.test(value.trim());
}

export function SessionDetailClient({
  session,
  projects,
  teamMembers,
  currentUserId,
  canEdit,
  canManageRoster,
  canDelete,
  orgTimezone,
}: SessionDetailClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const initialDate = formatInTimeZone(new Date(session.scheduledAt), orgTimezone, 'yyyy-MM-dd');
  const initialTime = formatInTimeZone(new Date(session.scheduledAt), orgTimezone, 'HH:mm');

  const [title, setTitle] = useState(session.title);
  const [sessionKind, setSessionKind] = useState<SessionKind>(session.sessionKind);
  const [status, setStatus] = useState<SessionStatus>(session.status);
  const [scheduledDate, setScheduledDate] = useState(initialDate);
  const [scheduledTime, setScheduledTime] = useState(initialTime);
  const [durationMinutes, setDurationMinutes] = useState(String(session.durationMinutes));
  const [locationOrLink, setLocationOrLink] = useState(session.locationOrLink ?? '');
  const [projectId, setProjectId] = useState(session.projectId ?? 'none');
  const [presenterId, setPresenterId] = useState(session.presenterId ?? 'none');
  const [topicSummary, setTopicSummary] = useState(session.topicSummary ?? '');
  const [agenda, setAgenda] = useState(session.agenda ?? '');
  const [notes, setNotes] = useState<TipTapNode>(() => sanitizeTipTapDoc(session.notes));
  const [learningOutcomes, setLearningOutcomes] = useState(session.learningOutcomes ?? '');
  const [commentBody, setCommentBody] = useState('');

  const myAttendee = session.attendees.find((a) => a.userId === currentUserId);

  const handleSave = (publishOutcomes = false) => {
    const durationNum = Number.parseInt(durationMinutes, 10);
    if (!Number.isFinite(durationNum)) {
      toast.error('Enter a valid duration in minutes.');
      return;
    }

    startTransition(async () => {
      const result = await saveSessionAction({
        id: session.id,
        title,
        sessionKind,
        status,
        scheduledDate,
        scheduledTime,
        durationMinutes: durationNum,
        locationOrLink,
        projectId: projectId === 'none' ? null : projectId,
        presenterId: presenterId === 'none' ? null : presenterId,
        topicSummary,
        agenda,
        notes,
        learningOutcomes,
        publishOutcomes,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success(
        publishOutcomes ? 'Learning outcomes published to the Activity Feed.' : 'Session saved.',
      );
      setEditing(false);
      router.refresh();
    });
  };

  const handleDelete = () => {
    startTransition(async () => {
      const result = await deleteSessionAction(session.id);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success('Session deleted.');
      router.push('/sessions');
      router.refresh();
    });
  };

  const handleAttendance = (userId: string, nextStatus: AttendanceStatus) => {
    startTransition(async () => {
      const result = await upsertAttendanceAction({
        sessionId: session.id,
        userId,
        attendanceStatus: nextStatus,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success('Attendance updated.');
      router.refresh();
    });
  };

  const handleInviteAll = () => {
    startTransition(async () => {
      const result = await inviteAllActiveMembersAction(session.id);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success(
        result.data.added > 0
          ? `Added ${result.data.added} team member${result.data.added === 1 ? '' : 's'} to roster.`
          : 'All active team members are already on the roster.',
      );
      router.refresh();
    });
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentBody.trim()) return;
    startTransition(async () => {
      const result = await createCommentAction({
        entityType: 'team_session',
        entityId: session.id,
        body: commentBody,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setCommentBody('');
      router.refresh();
    });
  };

  const handleDeleteComment = (commentId: string) => {
    startTransition(async () => {
      const result = await deleteCommentAction(commentId);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Link
            href="/sessions"
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs transition-colors"
          >
            <ArrowLeft className="size-3.5" />
            Back to Meetings &amp; Sessions
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={session.sessionKind === 'friday_sharing' ? 'default' : 'outline'}
              className={
                session.sessionKind === 'friday_sharing'
                  ? 'bg-brand-soft text-blue-700 border-blue-200 dark:text-blue-300 dark:border-blue-900'
                  : undefined
              }
            >
              {SESSION_KIND_LABELS[session.sessionKind]}
            </Badge>
            <Badge variant={session.status === 'cancelled' ? 'destructive' : 'secondary'}>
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
          </div>

          <h1 className="text-2xl font-semibold tracking-tight">{session.title}</h1>

          <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1 tabular-nums">
              <CalendarDays className="size-3.5" />
              {formatDateTimeInOrgZone(session.scheduledAt, orgTimezone)} ({orgTimezone})
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="size-3.5" />
              {session.durationMinutes} min
            </span>
            {session.locationOrLink ? (
              isHttpUrl(session.locationOrLink) ? (
                <a
                  href={session.locationOrLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand inline-flex items-center gap-1 hover:underline"
                >
                  <MapPin className="size-3.5" />
                  Join meeting
                  <ExternalLink className="size-3" />
                </a>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3.5" />
                  {session.locationOrLink}
                </span>
              )
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit ? (
            <Button
              variant={editing ? 'secondary' : 'outline'}
              size="sm"
              onClick={() => setEditing((v) => !v)}
            >
              <Pencil className="size-3.5" />
              {editing ? 'Close editor' : 'Edit session'}
            </Button>
          ) : null}
          {canDelete ? (
            <Button
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="size-3.5" />
              Delete
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Main content column */}
        <div className="space-y-5 lg:col-span-2">
          {editing ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Edit session details &amp; notes</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="det-title">Title</Label>
                  <Input id="det-title" value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Type</Label>
                    <Select
                      value={sessionKind}
                      onValueChange={(v) => setSessionKind(v as SessionKind)}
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
                    <Label>Status</Label>
                    <Select value={status} onValueChange={(v) => setStatus(v as SessionStatus)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="scheduled">Scheduled</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                        <SelectItem value="cancelled">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="det-dur">Duration (min)</Label>
                    <Input
                      id="det-dur"
                      type="number"
                      min={5}
                      max={480}
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="det-date">Date</Label>
                    <Input
                      id="det-date"
                      type="date"
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="det-time">Start time</Label>
                    <Input
                      id="det-time"
                      type="time"
                      value={scheduledTime}
                      onChange={(e) => setScheduledTime(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Presenter</Label>
                    <Select value={presenterId} onValueChange={setPresenterId}>
                      <SelectTrigger>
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
                  <div className="space-y-1.5">
                    <Label>Project</Label>
                    <Select value={projectId} onValueChange={setProjectId}>
                      <SelectTrigger>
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

                <div className="space-y-1.5">
                  <Label htmlFor="det-loc">Location or meeting link</Label>
                  <Input
                    id="det-loc"
                    value={locationOrLink}
                    onChange={(e) => setLocationOrLink(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="det-summary">Topic summary</Label>
                  <Textarea
                    id="det-summary"
                    rows={2}
                    value={topicSummary}
                    onChange={(e) => setTopicSummary(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="det-agenda">Agenda</Label>
                  <Textarea
                    id="det-agenda"
                    rows={4}
                    value={agenda}
                    onChange={(e) => setAgenda(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Session notes</Label>
                  <RichTextEditor
                    value={notes}
                    onChange={setNotes}
                    placeholder="Capture discussion points, decisions, and Q&A..."
                    minHeightClass="min-h-40"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                  <Button disabled={isPending} onClick={() => handleSave(false)}>
                    {isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
                    Save changes
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Topic &amp; agenda</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {session.topicSummary ? (
                    <p className="text-foreground whitespace-pre-line">{session.topicSummary}</p>
                  ) : (
                    <p className="text-muted-foreground text-xs">No topic summary added yet.</p>
                  )}
                  {session.agenda ? (
                    <div className="bg-muted/30 rounded-lg border p-3">
                      <div className="text-muted-foreground mb-1 text-[11px] font-semibold tracking-wider uppercase">
                        Agenda
                      </div>
                      <p className="whitespace-pre-line text-xs leading-relaxed">
                        {session.agenda}
                      </p>
                    </div>
                  ) : null}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Session notes</CardTitle>
                  <CardDescription>
                    Shared notes captured during or after the meeting.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <RichTextViewer content={session.notes} />
                </CardContent>
              </Card>
            </>
          )}

          {/* Learning Outcomes card */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">Learning outcomes</CardTitle>
                  <CardDescription>
                    {session.outcomesPublishedAt
                      ? `Published ${formatDateTimeInOrgZone(session.outcomesPublishedAt, orgTimezone)}. Future edits update this page without spamming the feed.`
                      : 'Publishing shares key takeaways to the team Activity Feed once and marks the session completed.'}
                  </CardDescription>
                </div>
                {session.outcomesPublishedAt ? (
                  <Badge
                    variant="outline"
                    className="border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
                  >
                    Published
                  </Badge>
                ) : null}
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {canEdit ? (
                <>
                  <Textarea
                    rows={4}
                    value={learningOutcomes}
                    onChange={(e) => setLearningOutcomes(e.target.value)}
                    placeholder="Key takeaways, architecture insights, or action items worth remembering..."
                  />
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleSave(false)}
                    >
                      Save draft
                    </Button>
                    {!session.outcomesPublishedAt ? (
                      <Button
                        size="sm"
                        disabled={isPending || !learningOutcomes.trim()}
                        onClick={() => handleSave(true)}
                      >
                        {isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
                        Publish outcomes to feed
                      </Button>
                    ) : null}
                  </div>
                </>
              ) : session.learningOutcomes ? (
                <p className="whitespace-pre-line text-sm leading-relaxed">
                  {session.learningOutcomes}
                </p>
              ) : (
                <p className="text-muted-foreground text-xs">
                  Learning outcomes have not been published yet.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Discussion Comments */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <MessageSquare className="size-4" />
                Discussion ({session.comments.filter((c) => !c.deletedAt).length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {session.comments.length === 0 ? (
                <p className="text-muted-foreground text-xs">
                  No questions or follow-up notes yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {session.comments.map((c) => (
                    <div key={c.id} className="flex items-start gap-2.5 text-sm">
                      <UserAvatar name={c.authorName} src={c.authorAvatarUrl} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-medium">{c.authorName}</span>
                            <span className="text-muted-foreground text-[11px]">
                              {formatRelativeTime(c.createdAt)}
                            </span>
                          </div>
                          {!c.deletedAt && c.authorId === currentUserId ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-muted-foreground hover:text-destructive size-6"
                              onClick={() => handleDeleteComment(c.id)}
                              aria-label="Delete comment"
                            >
                              <Trash2 className="size-3" />
                            </Button>
                          ) : null}
                        </div>
                        <p
                          className={
                            c.deletedAt
                              ? 'text-muted-foreground mt-0.5 text-xs italic'
                              : 'text-foreground/90 mt-0.5 text-xs leading-relaxed'
                          }
                        >
                          {c.body}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleCommentSubmit} className="flex gap-2">
                <Input
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Ask a question or add a follow-up note..."
                  className="text-xs"
                />
                <Button type="submit" size="sm" disabled={isPending || !commentBody.trim()}>
                  <Send className="size-3.5" />
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Right sidebar */}
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Host</span>
                <span className="font-medium">{session.hostName}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Presenter</span>
                <span className="font-medium">{session.presenterName ?? '—'}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Project</span>
                {session.projectId && session.projectName ? (
                  <Link
                    href={`/projects/${session.projectId}`}
                    className="text-brand font-medium hover:underline"
                  >
                    {session.projectCode} · {session.projectName}
                  </Link>
                ) : (
                  <span>Org-wide</span>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Attendance Roster */}
          <Card>
            <CardHeader className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-1.5 text-sm">
                  <Users className="size-4" />
                  Attendance ({session.presentCount}/{session.attendeeCount})
                </CardTitle>
                {canManageRoster ? (
                  <Button variant="ghost" size="sm" disabled={isPending} onClick={handleInviteAll}>
                    <UserPlus className="size-3.5" />
                    Invite all
                  </Button>
                ) : null}
              </div>
              {!myAttendee ? (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    disabled={isPending}
                    onClick={() => handleAttendance(currentUserId, 'attending')}
                  >
                    I&apos;m attending
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleAttendance(currentUserId, 'excused')}
                  >
                    Excused
                  </Button>
                </div>
              ) : null}
            </CardHeader>
            <CardContent className="space-y-2.5">
              {session.attendees.length === 0 ? (
                <p className="text-muted-foreground text-xs">No attendees on the roster yet.</p>
              ) : (
                session.attendees.map((a) => {
                  const canUpdateRow = canManageRoster || a.userId === currentUserId;
                  return (
                    <div key={a.userId} className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <UserAvatar name={a.fullName} src={a.avatarUrl} size="sm" />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium">{a.fullName}</div>
                          {a.jobTitle ? (
                            <div className="text-muted-foreground truncate text-[10px]">
                              {a.jobTitle}
                            </div>
                          ) : null}
                        </div>
                      </div>
                      {canUpdateRow ? (
                        <Select
                          value={a.attendanceStatus}
                          onValueChange={(v) => handleAttendance(a.userId, v as AttendanceStatus)}
                        >
                          <SelectTrigger className="h-7 w-28 text-[11px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {ATTENDANCE_STATUSES.map((st) => (
                              <SelectItem key={st} value={st}>
                                {ATTENDANCE_STATUS_LABELS[st]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Badge variant="outline" className="text-[10px]">
                          {ATTENDANCE_STATUS_LABELS[a.attendanceStatus]}
                        </Badge>
                      )}
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Presentation Materials & Links */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Presentation materials</CardTitle>
              <CardDescription className="text-xs">
                Upload slide decks, PDFs, or reference links.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <AttachmentsPanel
                entityType="team_session"
                entityId={session.id}
                attachments={session.attachments}
                canEdit={true}
              />
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete session?"
        description="This permanently removes the session, attendance records, and discussion notes."
        confirmLabel="Delete"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  );
}
