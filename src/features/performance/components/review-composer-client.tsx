'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  FolderKanban,
  GraduationCap,
  Link2,
  Loader2,
  Lock,
  NotebookPen,
  Plus,
  Send,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { RoleBadge } from '@/components/shared/role-badge';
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
import {
  addReviewEvidenceAction,
  createGrowthGoalFromReviewAction,
  deleteReviewAction,
  removeReviewEvidenceAction,
  respondToReviewAction,
  saveReviewAction,
} from '@/features/performance/actions';
import type {
  EvidenceDrawerItem,
  ReviewDetail,
  ReviewPeriodEvidence,
} from '@/features/performance/queries';
import {
  INTERN_MILESTONE_OPTIONS,
  PERFORMANCE_RATINGS,
  PERFORMANCE_RATING_LABELS,
  REVIEW_PERIOD_TYPE_LABELS,
  REVIEW_STATUS_LABELS,
  type PerformanceRating,
} from '@/lib/auth/permissions';
import { formatDateOnly, formatDateTimeInOrgZone } from '@/lib/dates';

interface ReviewComposerClientProps {
  review: ReviewDetail;
  periodEvidence: ReviewPeriodEvidence;
  canEdit: boolean;
  canRespond: boolean;
  canDelete: boolean;
  canAddGoal: boolean;
  orgTimezone: string;
}

type ScoreDraft = {
  rating: PerformanceRating;
  evidenceNotes: string;
};

function isExternalHttpUrl(url: string | null): url is string {
  return Boolean(url && /^https?:\/\//i.test(url));
}

function isInternalPath(url: string | null): url is string {
  return Boolean(url && url.startsWith('/') && !url.startsWith('//'));
}

export function ReviewComposerClient({
  review,
  periodEvidence,
  canEdit,
  canRespond,
  canDelete,
  canAddGoal,
  orgTimezone,
}: ReviewComposerClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [shareConfirmOpen, setShareConfirmOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);

  const isSelfReflection = review.reviewPeriodType === 'self_reflection';
  const isScoresLocked = review.status === 'acknowledged' || !canEdit;

  const [periodStart, setPeriodStart] = useState(review.periodStart);
  const [periodEnd, setPeriodEnd] = useState(review.periodEnd);
  const [overallSummary, setOverallSummary] = useState(review.overallSummary ?? '');
  const [strengths, setStrengths] = useState(review.strengths ?? '');
  const [growthAreas, setGrowthAreas] = useState(review.growthAreas ?? '');
  const [nextPeriodFocus, setNextPeriodFocus] = useState(review.nextPeriodFocus ?? '');
  const [internMilestoneStatus, setInternMilestoneStatus] = useState(
    review.internMilestoneStatus ?? 'none',
  );
  const [memberResponse, setMemberResponse] = useState(review.memberResponse ?? '');

  const [scoreDrafts, setScoreDrafts] = useState<Record<string, ScoreDraft>>(() => {
    const initial: Record<string, ScoreDraft> = {};
    const existing = new Map(review.scores.map((s) => [s.dimensionKey, s]));
    for (const dim of review.dimensions) {
      const s = existing.get(dim.key);
      initial[dim.key] = {
        rating: s?.rating ?? 'not_observed',
        evidenceNotes: s?.evidenceNotes ?? '',
      };
    }
    return initial;
  });

  // Goal dialog state
  const [goalTitle, setGoalTitle] = useState('');
  const [goalDesc, setGoalDesc] = useState('');
  const [goalDim, setGoalDim] = useState('none');
  const [goalTargetDate, setGoalTargetDate] = useState('');

  const missingEvidenceDimensions = review.dimensions.filter((d) => {
    const draft = scoreDrafts[d.key];
    return draft && draft.rating !== 'not_observed' && !draft.evidenceNotes.trim();
  });

  const attachedIds = new Set(review.evidence.map((e) => `${e.entityType}:${e.entityId ?? ''}`));

  const handleSave = (share: boolean) => {
    if (missingEvidenceDimensions.length > 0) {
      toast.error(
        `Add written evidence notes for: ${missingEvidenceDimensions.map((d) => d.label).join(', ')}`,
      );
      return;
    }

    startTransition(async () => {
      const result = await saveReviewAction({
        reviewId: review.id,
        periodStart,
        periodEnd,
        overallSummary,
        strengths,
        growthAreas,
        nextPeriodFocus,
        internMilestoneStatus: internMilestoneStatus === 'none' ? '' : internMilestoneStatus,
        scores: review.dimensions.map((d) => ({
          dimensionKey: d.key,
          rating: scoreDrafts[d.key]?.rating ?? 'not_observed',
          evidenceNotes: scoreDrafts[d.key]?.evidenceNotes ?? '',
        })),
        share,
      });

      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }

      toast.success(
        share
          ? isSelfReflection
            ? 'Self-reflection shared with leadership.'
            : 'Review shared privately with team member.'
          : 'Review saved.',
      );
      setShareConfirmOpen(false);
      router.refresh();
    });
  };

  const handleRespond = (acknowledge: boolean) => {
    startTransition(async () => {
      const result = await respondToReviewAction({
        reviewId: review.id,
        memberResponse,
        acknowledge,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success(acknowledge ? 'Response saved and review acknowledged.' : 'Response saved.');
      router.refresh();
    });
  };

  const handleAttachEvidence = (item: EvidenceDrawerItem) => {
    startTransition(async () => {
      const result = await addReviewEvidenceAction({
        reviewId: review.id,
        entityType: item.entityType,
        entityId: item.entityId,
        label: item.label,
        url: item.url,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success('Evidence attached to review.');
      router.refresh();
    });
  };

  const handleRemoveEvidence = (evidenceId: string) => {
    startTransition(async () => {
      const result = await removeReviewEvidenceAction(review.id, evidenceId);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      router.refresh();
    });
  };

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await createGrowthGoalFromReviewAction({
        reviewId: review.id,
        title: goalTitle,
        description: goalDesc,
        dimensionKey: goalDim === 'none' ? null : goalDim,
        targetDate: goalTargetDate || null,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success('Growth goal created and linked to this review.');
      setGoalOpen(false);
      setGoalTitle('');
      setGoalDesc('');
      setGoalDim('none');
      setGoalTargetDate('');
      router.refresh();
    });
  };

  const handleDelete = () => {
    startTransition(async () => {
      const result = await deleteReviewAction(review.id);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success('Review deleted.');
      router.push('/performance');
      router.refresh();
    });
  };

  const renderDrawerList = (items: EvidenceDrawerItem[], emptyText: string) => {
    if (items.length === 0) {
      return <p className="text-muted-foreground py-3 text-xs">{emptyText}</p>;
    }
    return (
      <ul className="divide-y">
        {items.map((item) => {
          const alreadyAttached = attachedIds.has(`${item.entityType}:${item.entityId}`);
          return (
            <li key={`${item.entityType}-${item.entityId}`} className="space-y-1 py-2.5">
              <div className="flex items-start justify-between gap-2">
                <Link
                  href={item.url}
                  className="hover:text-brand line-clamp-2 text-xs font-medium transition-colors"
                >
                  {item.label}
                </Link>
                {!isScoresLocked ? (
                  <Button
                    size="sm"
                    variant={alreadyAttached ? 'secondary' : 'outline'}
                    className="h-6 shrink-0 px-2 text-[10px]"
                    disabled={isPending || alreadyAttached}
                    onClick={() => handleAttachEvidence(item)}
                  >
                    {alreadyAttached ? 'Linked' : 'Attach'}
                  </Button>
                ) : null}
              </div>
              <div className="text-muted-foreground text-[11px] tabular-nums">
                {item.subtitle} · {formatDateOnly(item.date, 'MMM d')}
              </div>
            </li>
          );
        })}
      </ul>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Link
            href="/performance"
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs transition-colors"
          >
            <ArrowLeft className="size-3.5" />
            Back to Performance &amp; Growth
          </Link>

          <div className="flex flex-wrap items-center gap-3">
            <UserAvatar name={review.memberName} src={review.memberAvatarUrl} size="md" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold tracking-tight">{review.memberName}</h1>
                <RoleBadge role={review.memberRole} />
                <Badge variant="outline">
                  {REVIEW_PERIOD_TYPE_LABELS[review.reviewPeriodType]}
                </Badge>
                <Badge variant={review.status === 'acknowledged' ? 'secondary' : 'default'}>
                  {REVIEW_STATUS_LABELS[review.status]}
                </Badge>
              </div>
              <p className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-2 text-xs tabular-nums">
                <span>
                  {formatDateOnly(periodStart, 'MMM d, yyyy')} –{' '}
                  {formatDateOnly(periodEnd, 'MMM d, yyyy')}
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Lock className="size-3" />
                  Private — never posted to Activity Feed
                </span>
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit ? (
            <>
              <Button
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() => handleSave(false)}
              >
                {isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Save {review.status === 'draft' ? 'draft' : 'changes'}
              </Button>
              {review.status === 'draft' ? (
                <Button size="sm" disabled={isPending} onClick={() => setShareConfirmOpen(true)}>
                  <Send className="size-3.5" />
                  {isSelfReflection ? 'Share with leadership' : 'Share with member'}
                </Button>
              ) : null}
            </>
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
        {/* Left: Review Narrative + 8 Qualitative Dimensions + Response + Goals */}
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Period summary</CardTitle>
              <CardDescription>
                Grounded, constructive written feedback referencing real contributions.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {canEdit && review.status === 'draft' ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="comp-start">Period start</Label>
                    <Input
                      id="comp-start"
                      type="date"
                      value={periodStart}
                      onChange={(e) => setPeriodStart(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="comp-end">Period end</Label>
                    <Input
                      id="comp-end"
                      type="date"
                      value={periodEnd}
                      onChange={(e) => setPeriodEnd(e.target.value)}
                    />
                  </div>
                </div>
              ) : null}

              {review.reviewPeriodType === 'internship_checkpoint' ? (
                <div className="space-y-1.5">
                  <Label>Internship checkpoint status</Label>
                  {canEdit ? (
                    <Select value={internMilestoneStatus} onValueChange={setInternMilestoneStatus}>
                      <SelectTrigger className="sm:w-72">
                        <SelectValue placeholder="Select checkpoint status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Not set</SelectItem>
                        {INTERN_MILESTONE_OPTIONS.map((opt) => (
                          <SelectItem key={opt} value={opt}>
                            {opt}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <p className="text-sm font-medium">
                      {review.internMilestoneStatus || 'Not specified'}
                    </p>
                  )}
                </div>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="comp-summary">Overall summary</Label>
                {canEdit ? (
                  <Textarea
                    id="comp-summary"
                    rows={4}
                    value={overallSummary}
                    onChange={(e) => setOverallSummary(e.target.value)}
                    placeholder="Synthesize progress, impact, and context across this review window..."
                  />
                ) : (
                  <p className="whitespace-pre-line text-sm leading-relaxed">
                    {review.overallSummary || '—'}
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="comp-strengths">Key strengths</Label>
                  {canEdit ? (
                    <Textarea
                      id="comp-strengths"
                      rows={3}
                      value={strengths}
                      onChange={(e) => setStrengths(e.target.value)}
                      placeholder="Specific behaviors and outcomes that stood out..."
                    />
                  ) : (
                    <p className="whitespace-pre-line text-sm leading-relaxed">
                      {review.strengths || '—'}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="comp-growth">Growth areas</Label>
                  {canEdit ? (
                    <Textarea
                      id="comp-growth"
                      rows={3}
                      value={growthAreas}
                      onChange={(e) => setGrowthAreas(e.target.value)}
                      placeholder="Constructive coaching opportunities and concrete habits..."
                    />
                  ) : (
                    <p className="whitespace-pre-line text-sm leading-relaxed">
                      {review.growthAreas || '—'}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="comp-focus">Next period focus</Label>
                {canEdit ? (
                  <Textarea
                    id="comp-focus"
                    rows={2}
                    value={nextPeriodFocus}
                    onChange={(e) => setNextPeriodFocus(e.target.value)}
                    placeholder="Top 1–2 priorities to support in the coming cycle..."
                  />
                ) : (
                  <p className="whitespace-pre-line text-sm leading-relaxed">
                    {review.nextPeriodFocus || '—'}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Attached Supporting Evidence */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Link2 className="size-4" />
                Linked supporting evidence ({review.evidence.length})
              </CardTitle>
              <CardDescription>
                Use the Period Evidence panel on the right to attach real work items with one click.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {review.evidence.length === 0 ? (
                <p className="text-muted-foreground text-xs">
                  No supporting evidence links attached yet.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {review.evidence.map((ev) => (
                    <div
                      key={ev.id}
                      className="bg-muted/40 inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs"
                    >
                      <span className="text-muted-foreground font-mono text-[10px] uppercase">
                        {ev.entityType.replace('_', ' ')}
                      </span>
                      {isInternalPath(ev.url) ? (
                        <Link href={ev.url} className="text-brand truncate hover:underline">
                          {ev.label}
                        </Link>
                      ) : isExternalHttpUrl(ev.url) ? (
                        <a
                          href={ev.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-brand inline-flex items-center gap-0.5 truncate hover:underline"
                        >
                          {ev.label}
                          <ExternalLink className="size-3 shrink-0" />
                        </a>
                      ) : (
                        <span className="truncate">{ev.label}</span>
                      )}
                      {!isScoresLocked ? (
                        <button
                          type="button"
                          onClick={() => handleRemoveEvidence(ev.id)}
                          aria-label="Remove evidence"
                          className="text-muted-foreground hover:text-destructive cursor-pointer"
                        >
                          <X className="size-3" />
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* 8 Transparent Qualitative Dimensions */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Eight transparent dimensions</CardTitle>
              <CardDescription>
                Qualitative labels only — never averaged into a single score. Every rated dimension
                requires written evidence notes (enforced by PostgreSQL).
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y">
              {review.dimensions.map((dim) => {
                const draft = scoreDrafts[dim.key] ?? {
                  rating: 'not_observed' as PerformanceRating,
                  evidenceNotes: '',
                };
                const needsNotes = draft.rating !== 'not_observed' && !draft.evidenceNotes.trim();
                return (
                  <div key={dim.key} className="space-y-2.5 py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-semibold">{dim.label}</h3>
                        <p className="text-muted-foreground text-xs">{dim.description}</p>
                        <p className="text-muted-foreground mt-0.5 text-[11px] italic">
                          Evidence guide: {dim.evidenceGuidance}
                        </p>
                      </div>
                      {!isScoresLocked ? (
                        <Select
                          value={draft.rating}
                          onValueChange={(v) =>
                            setScoreDrafts((prev) => ({
                              ...prev,
                              [dim.key]: {
                                ...draft,
                                rating: v as PerformanceRating,
                              },
                            }))
                          }
                        >
                          <SelectTrigger className="w-48 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {PERFORMANCE_RATINGS.map((rating) => (
                              <SelectItem key={rating} value={rating}>
                                {PERFORMANCE_RATING_LABELS[rating]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Badge
                          variant={draft.rating === 'not_observed' ? 'outline' : 'secondary'}
                          className="shrink-0"
                        >
                          {PERFORMANCE_RATING_LABELS[draft.rating]}
                        </Badge>
                      )}
                    </div>

                    {!isScoresLocked ? (
                      <div className="space-y-1">
                        <Textarea
                          rows={2}
                          value={draft.evidenceNotes}
                          onChange={(e) =>
                            setScoreDrafts((prev) => ({
                              ...prev,
                              [dim.key]: { ...draft, evidenceNotes: e.target.value },
                            }))
                          }
                          placeholder={
                            draft.rating === 'not_observed'
                              ? 'Optional context (leave as Not Observed if insufficient evidence this period).'
                              : 'Required: cite specific outcomes, journals, PRs, or examples...'
                          }
                          className={needsNotes ? 'border-destructive' : undefined}
                        />
                        {needsNotes ? (
                          <p className="text-destructive text-[11px]">
                            Evidence notes are required for rated dimensions.
                          </p>
                        ) : null}
                      </div>
                    ) : draft.evidenceNotes ? (
                      <p className="bg-muted/30 rounded-lg border p-2.5 text-xs leading-relaxed">
                        {draft.evidenceNotes}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Subject Response & Acknowledgement */}
          {!isSelfReflection && review.status !== 'draft' ? (
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">
                      Member response &amp; acknowledgement
                    </CardTitle>
                    <CardDescription>
                      {review.acknowledgedAt
                        ? `Acknowledged ${formatDateTimeInOrgZone(review.acknowledgedAt, orgTimezone)}.`
                        : 'Add your perspective and acknowledge once you have read this review.'}
                    </CardDescription>
                  </div>
                  {review.status === 'acknowledged' ? (
                    <Badge variant="secondary">
                      <CheckCircle2 className="mr-1 size-3" />
                      Acknowledged
                    </Badge>
                  ) : null}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {canRespond ? (
                  <>
                    <Textarea
                      rows={3}
                      value={memberResponse}
                      onChange={(e) => setMemberResponse(e.target.value)}
                      placeholder="Share reflections, questions, or context on the feedback above..."
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleRespond(false)}
                      >
                        Save response
                      </Button>
                      {review.status !== 'acknowledged' ? (
                        <Button size="sm" disabled={isPending} onClick={() => handleRespond(true)}>
                          {isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
                          Save &amp; acknowledge
                        </Button>
                      ) : null}
                    </div>
                  </>
                ) : (
                  <p className="whitespace-pre-line text-sm">
                    {review.memberResponse || 'No response submitted yet.'}
                  </p>
                )}
              </CardContent>
            </Card>
          ) : null}

          {/* Growth Goals linked to this Review */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Target className="size-4" />
                  Follow-up growth goals ({review.linkedGoals.length})
                </CardTitle>
                <CardDescription>
                  Goals created here appear in My Goals and stay connected to this review.
                </CardDescription>
              </div>
              {canAddGoal ? (
                <Button variant="outline" size="sm" onClick={() => setGoalOpen(true)}>
                  <Plus className="size-3.5" />
                  Add goal
                </Button>
              ) : null}
            </CardHeader>
            <CardContent>
              {review.linkedGoals.length === 0 ? (
                <p className="text-muted-foreground text-xs">
                  No follow-up growth goals linked yet.
                </p>
              ) : (
                <ul className="divide-y">
                  {review.linkedGoals.map((g) => (
                    <li
                      key={g.id}
                      className="flex items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <div>
                        <div className="font-medium">{g.title}</div>
                        <div className="text-muted-foreground text-[11px]">
                          {g.status}
                          {g.targetDate ? ` · Target ${formatDateOnly(g.targetDate, 'MMM d')}` : ''}
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px]">
                        {g.goalType}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Side-by-side Period Evidence Drawer */}
        <div className="space-y-4">
          <Card className="lg:sticky lg:top-20">
            <CardHeader>
              <CardTitle className="text-sm">Period evidence context</CardTitle>
              <CardDescription className="text-xs">
                Authorized work artifacts in {formatDateOnly(periodStart, 'MMM d')} –{' '}
                {formatDateOnly(periodEnd, 'MMM d, yyyy')} (read-only context, no auto-scores).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="tasks" className="space-y-3">
                <TabsList className="grid w-full grid-cols-5">
                  <TabsTrigger value="tasks" title="Tasks">
                    <FolderKanban className="size-3.5" />
                  </TabsTrigger>
                  <TabsTrigger value="journals" title="Work Journals">
                    <NotebookPen className="size-3.5" />
                  </TabsTrigger>
                  <TabsTrigger value="docs" title="Knowledge Hub">
                    <BookOpen className="size-3.5" />
                  </TabsTrigger>
                  <TabsTrigger value="learning" title="Learning Records">
                    <GraduationCap className="size-3.5" />
                  </TabsTrigger>
                  <TabsTrigger value="sessions" title="Sessions Presented">
                    <CalendarDays className="size-3.5" />
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="tasks">
                  {renderDrawerList(periodEvidence.tasks, 'No owned tasks updated in this period.')}
                </TabsContent>
                <TabsContent value="journals">
                  {renderDrawerList(
                    periodEvidence.journals,
                    'No submitted journals visible in this period.',
                  )}
                </TabsContent>
                <TabsContent value="docs">
                  {renderDrawerList(
                    periodEvidence.articles,
                    'No published Knowledge Hub articles in this period.',
                  )}
                </TabsContent>
                <TabsContent value="learning">
                  {renderDrawerList(
                    periodEvidence.learningRecords,
                    'No learning records logged in this period.',
                  )}
                </TabsContent>
                <TabsContent value="sessions">
                  {renderDrawerList(
                    periodEvidence.sessions,
                    'No sessions presented in this period.',
                  )}
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Share Confirmation */}
      <ConfirmDialog
        open={shareConfirmOpen}
        onOpenChange={setShareConfirmOpen}
        title={isSelfReflection ? 'Share self-reflection?' : 'Share review with member?'}
        description={
          isSelfReflection
            ? 'Leadership will be able to read your self-reflection privately. This is never posted to the Activity Feed.'
            : 'The reviewed team member will gain read access and can respond & acknowledge. This writes a private audit log entry and is never posted to the Activity Feed.'
        }
        confirmLabel="Share privately"
        onConfirm={() => handleSave(true)}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete performance review?"
        description="This permanently deletes the review, dimension scores, and attached evidence links."
        confirmLabel="Delete"
        destructive
        onConfirm={handleDelete}
      />

      {/* Add Growth Goal Dialog */}
      <Dialog open={goalOpen} onOpenChange={setGoalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create growth goal from review</DialogTitle>
            <DialogDescription>
              Links directly to this review and appears in {review.memberName}&apos;s goals list.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateGoal} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="rev-goal-title">Goal title</Label>
              <Input
                id="rev-goal-title"
                required
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="e.g. Write ADR drafts before major schema changes"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Linked dimension (optional)</Label>
              <Select value={goalDim} onValueChange={setGoalDim}>
                <SelectTrigger>
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {review.dimensions.map((d) => (
                    <SelectItem key={d.key} value={d.key}>
                      {d.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rev-goal-date">Target date (optional)</Label>
              <Input
                id="rev-goal-date"
                type="date"
                value={goalTargetDate}
                onChange={(e) => setGoalTargetDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rev-goal-desc">Context (optional)</Label>
              <Textarea
                id="rev-goal-desc"
                rows={2}
                value={goalDesc}
                onChange={(e) => setGoalDesc(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setGoalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Create goal
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
