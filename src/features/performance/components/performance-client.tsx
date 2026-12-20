'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { format, subDays } from 'date-fns';
import {
  ArrowRight,
  CalendarRange,
  FileCheck2,
  Loader2,
  Lock,
  Plus,
  TrendingUp,
} from 'lucide-react';
import { toast } from 'sonner';

import { EmptyState } from '@/components/shared/empty-state';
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
import { createReviewAction } from '@/features/performance/actions';
import { TeamPulsePanel } from '@/features/performance/components/team-pulse-panel';
import type {
  PulseMemberRow,
  PulseTimeframe,
  ReviewListItem,
  TeamCoverageRow,
  TeamPerformancePulse,
} from '@/features/performance/queries';
import {
  REVIEW_PERIOD_TYPE_LABELS,
  REVIEW_STATUS_LABELS,
  type ReviewPeriodType,
} from '@/lib/auth/permissions';
import { formatDateOnly } from '@/lib/dates';

interface PerformanceClientProps {
  reviews: ReviewListItem[];
  coverage: TeamCoverageRow[];
  pulse: TeamPerformancePulse | null;
  isManagement: boolean;
  currentUserId: string;
  todayIso: string;
}

function statusBadgeVariant(status: ReviewListItem['status']): 'default' | 'secondary' | 'outline' {
  if (status === 'acknowledged') return 'secondary';
  if (status === 'shared') return 'default';
  return 'outline';
}

export function PerformanceClient({
  reviews,
  coverage,
  pulse,
  isManagement,
  currentUserId,
  todayIso,
}: PerformanceClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [dialogOpen, setDialogOpen] = useState(false);

  const defaultMonthStart = format(subDays(new Date(`${todayIso}T12:00:00Z`), 29), 'yyyy-MM-dd');
  const defaultWeekStart = format(subDays(new Date(`${todayIso}T12:00:00Z`), 6), 'yyyy-MM-dd');

  const eligibleMembers = coverage.filter((c) => c.canStartReview);
  const [memberId, setMemberId] = useState(eligibleMembers[0]?.userId ?? currentUserId);
  const [periodType, setPeriodType] = useState<ReviewPeriodType>(
    isManagement && eligibleMembers.length > 0 ? 'monthly' : 'self_reflection',
  );
  const [periodStart, setPeriodStart] = useState(defaultMonthStart);
  const [periodEnd, setPeriodEnd] = useState(todayIso);

  const openCreateDialog = (targetMemberId: string, type: ReviewPeriodType) => {
    setMemberId(targetMemberId);
    setPeriodType(type);
    setPeriodStart(type === 'weekly' ? defaultWeekStart : defaultMonthStart);
    setPeriodEnd(todayIso);
    setDialogOpen(true);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await createReviewAction({
        memberId: periodType === 'self_reflection' ? currentUserId : memberId,
        reviewPeriodType: periodType,
        periodStart,
        periodEnd,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success(
        periodType === 'self_reflection' ? 'Self-reflection started.' : 'Review draft created.',
      );
      setDialogOpen(false);
      router.push(`/performance/${result.data.id}`);
      router.refresh();
    });
  };

  const myGrowthReviews = reviews.filter((r) => r.memberId === currentUserId);
  const teamReviews = reviews.filter((r) => r.memberId !== currentUserId);

  const renderReviewList = (items: ReviewListItem[], emptyTitle: string, emptyDesc: string) => {
    if (items.length === 0) {
      return <EmptyState icon={FileCheck2} title={emptyTitle} description={emptyDesc} />;
    }

    return (
      <div className="bg-card divide-y overflow-hidden rounded-xl border">
        {items.map((r) => (
          <Link
            key={r.id}
            href={`/performance/${r.id}`}
            className="hover:bg-muted/40 flex flex-wrap items-center justify-between gap-3 p-4 transition-colors"
          >
            <div className="flex min-w-0 items-center gap-3">
              <UserAvatar name={r.memberName} src={r.memberAvatarUrl} size="sm" />
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold">{r.memberName}</span>
                  <Badge variant="outline" className="text-[11px]">
                    {REVIEW_PERIOD_TYPE_LABELS[r.reviewPeriodType]}
                  </Badge>
                  <Badge variant={statusBadgeVariant(r.status)} className="text-[11px]">
                    {REVIEW_STATUS_LABELS[r.status]}
                  </Badge>
                  {r.internMilestoneStatus ? (
                    <Badge variant="secondary" className="text-[11px]">
                      {r.internMilestoneStatus}
                    </Badge>
                  ) : null}
                </div>
                <div className="text-muted-foreground flex flex-wrap items-center gap-3 text-xs tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <CalendarRange className="size-3.5" />
                    {formatDateOnly(r.periodStart, 'MMM d, yyyy')} –{' '}
                    {formatDateOnly(r.periodEnd, 'MMM d, yyyy')}
                  </span>
                  {r.reviewPeriodType !== 'self_reflection' ? (
                    <span>Reviewed by {r.reviewerName}</span>
                  ) : (
                    <span>Self-authored reflection</span>
                  )}
                </div>
              </div>
            </div>
            <ArrowRight className="text-muted-foreground size-4 shrink-0" />
          </Link>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="bg-muted/30 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs">
        <div className="text-muted-foreground flex items-center gap-2">
          <Lock className="size-3.5 shrink-0" />
          <span>
            Private and evidence-based: reviews are visible only to the reviewer, admin, and subject
            (after sharing). No rankings, numeric averages, or automated scoring.
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => openCreateDialog(currentUserId, 'self_reflection')}
          >
            Write self-reflection
          </Button>
          {isManagement && eligibleMembers.length > 0 ? (
            <Button
              size="sm"
              onClick={() =>
                openCreateDialog(eligibleMembers[0]?.userId ?? currentUserId, 'monthly')
              }
            >
              <Plus className="size-3.5" />
              Start review
            </Button>
          ) : null}
        </div>
      </div>

      {isManagement ? (
        <Tabs defaultValue={pulse ? 'pulse' : 'coverage'} className="space-y-5">
          <TabsList>
            {pulse ? <TabsTrigger value="pulse">Overview &amp; Graphs</TabsTrigger> : null}
            <TabsTrigger value="coverage">Review Coverage ({coverage.length})</TabsTrigger>
            <TabsTrigger value="team-reviews">Team Reviews ({teamReviews.length})</TabsTrigger>
            <TabsTrigger value="my-growth">My Growth ({myGrowthReviews.length})</TabsTrigger>
          </TabsList>

          {pulse ? (
            <TabsContent value="pulse">
              <TeamPulsePanel
                pulse={pulse}
                onStartReview={(member: PulseMemberRow, tf: PulseTimeframe) =>
                  openCreateDialog(
                    member.userId,
                    member.role === 'intern'
                      ? 'internship_checkpoint'
                      : tf === 'week' || tf === 'today'
                        ? 'weekly'
                        : 'monthly',
                  )
                }
              />
            </TabsContent>
          ) : null}

          <TabsContent value="coverage" className="space-y-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Review coverage</CardTitle>
                <CardDescription>
                  Sorted alphabetically by team member — never ordered by rating.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y">
                  {coverage.map((member) => (
                    <div
                      key={member.userId}
                      className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <UserAvatar name={member.fullName} src={member.avatarUrl} size="sm" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium">{member.fullName}</span>
                            <RoleBadge role={member.role} />
                          </div>
                          <div className="text-muted-foreground text-xs">
                            {member.jobTitle || 'Team Member'}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <div className="text-right text-xs">
                          <div className="font-medium tabular-nums">
                            {member.latestSharedDate
                              ? `Last shared: ${formatDateOnly(member.latestSharedDate, 'MMM d, yyyy')}`
                              : 'No shared review yet'}
                          </div>
                          <div className="text-muted-foreground tabular-nums">
                            {member.totalReviews} review{member.totalReviews === 1 ? '' : 's'}
                            {member.draftCount > 0 ? ` · ${member.draftCount} draft` : ''}
                          </div>
                        </div>
                        {member.canStartReview ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              openCreateDialog(
                                member.userId,
                                member.role === 'intern' ? 'internship_checkpoint' : 'monthly',
                              )
                            }
                          >
                            Start review
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="team-reviews">
            {renderReviewList(
              teamReviews,
              'No team reviews yet',
              'Start a weekly, monthly, or internship checkpoint review from Team Coverage.',
            )}
          </TabsContent>

          <TabsContent value="my-growth">
            {renderReviewList(
              myGrowthReviews,
              'No personal growth entries yet',
              'Shared reviews and self-reflections appear here as a private timeline.',
            )}
          </TabsContent>
        </Tabs>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <TrendingUp className="size-4" />
            My growth history ({myGrowthReviews.length})
          </div>
          {renderReviewList(
            myGrowthReviews,
            'No reviews shared yet',
            'When a review is shared with you—or when you write a self-reflection—it appears here privately.',
          )}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {periodType === 'self_reflection'
                ? 'Start self-reflection'
                : 'Start performance review'}
            </DialogTitle>
            <DialogDescription>Drafts remain private until explicitly shared.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Review type</Label>
              <Select
                value={periodType}
                onValueChange={(v) => {
                  const next = v as ReviewPeriodType;
                  setPeriodType(next);
                  setPeriodStart(next === 'weekly' ? defaultWeekStart : defaultMonthStart);
                  if (next === 'self_reflection') setMemberId(currentUserId);
                  else if (memberId === currentUserId && eligibleMembers[0]) {
                    setMemberId(eligibleMembers[0].userId);
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {isManagement && eligibleMembers.length > 0 ? (
                    <>
                      <SelectItem value="weekly">Weekly Review</SelectItem>
                      <SelectItem value="monthly">Monthly Review</SelectItem>
                      <SelectItem value="internship_checkpoint">Internship Checkpoint</SelectItem>
                    </>
                  ) : null}
                  <SelectItem value="self_reflection">Self-Reflection</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {periodType !== 'self_reflection' ? (
              <div className="space-y-1.5">
                <Label>Team member</Label>
                <Select value={memberId} onValueChange={setMemberId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select member" />
                  </SelectTrigger>
                  <SelectContent>
                    {eligibleMembers.map((m) => (
                      <SelectItem key={m.userId} value={m.userId}>
                        {m.fullName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="rev-start">Period start</Label>
                <Input
                  id="rev-start"
                  type="date"
                  required
                  value={periodStart}
                  onChange={(e) => setPeriodStart(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rev-end">Period end</Label>
                <Input
                  id="rev-end"
                  type="date"
                  required
                  value={periodEnd}
                  onChange={(e) => setPeriodEnd(e.target.value)}
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Create draft
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
