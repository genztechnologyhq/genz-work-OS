import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { ReviewComposerClient } from '@/features/performance/components/review-composer-client';
import {
  getPerformanceReviewDetail,
  getReviewPeriodEvidence,
} from '@/features/performance/queries';
import { canViewTeamPerformance } from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'Performance Review',
};

export default async function PerformanceReviewDetailPage({
  params,
}: {
  params: Promise<{ reviewId: string }>;
}) {
  const ctx = await requireActiveMember();
  const { reviewId } = await params;

  const review = await getPerformanceReviewDetail(ctx.organization.id, reviewId);
  if (!review) notFound();

  const periodEvidence = await getReviewPeriodEvidence(
    ctx.organization.id,
    review.memberId,
    review.periodStart,
    review.periodEnd,
    ctx.organization.timezone,
  );

  const isOwner = canViewTeamPerformance(ctx.membership);
  const isReviewer = review.reviewerId === ctx.userId;
  const isSubject = review.memberId === ctx.userId;
  const isSelfReflection = review.reviewPeriodType === 'self_reflection';

  const canEdit = isReviewer || isOwner;
  const canRespond = !isSelfReflection && isSubject && review.status !== 'draft';
  const canDelete = isOwner || (isReviewer && review.status === 'draft');
  const canAddGoal = isOwner || (isSubject && review.status !== 'draft');

  return (
    <ReviewComposerClient
      review={review}
      periodEvidence={periodEvidence}
      canEdit={canEdit}
      canRespond={canRespond}
      canDelete={canDelete}
      canAddGoal={canAddGoal}
      orgTimezone={ctx.organization.timezone}
    />
  );
}
