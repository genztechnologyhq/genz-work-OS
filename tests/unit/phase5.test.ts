import { describe, expect, it } from 'vitest';

import {
  addReviewEvidenceSchema,
  createGoalFromReviewSchema,
  createReviewSchema,
  saveReviewScoreSchema,
} from '@/features/performance/schemas';
import { canCreateManagerReview } from '@/lib/auth/permissions';

const uid = '11111111-1111-4111-8111-111111111111';

describe('Phase 5 Performance & Growth schemas and permissions', () => {
  it('validates review date ordering', () => {
    expect(
      createReviewSchema.safeParse({
        memberId: uid,
        reviewPeriodType: 'monthly',
        periodStart: '2026-12-31',
        periodEnd: '2026-12-01',
      }).success,
    ).toBe(false);

    expect(
      createReviewSchema.safeParse({
        memberId: uid,
        reviewPeriodType: 'internship_checkpoint',
        periodStart: '2026-12-01',
        periodEnd: '2026-12-31',
      }).success,
    ).toBe(true);
  });

  it('requires written evidence notes for every rated dimension', () => {
    expect(
      saveReviewScoreSchema.safeParse({
        dimensionKey: 'delivery_consistency',
        rating: 'not_observed',
        evidenceNotes: '',
      }).success,
    ).toBe(true);

    expect(
      saveReviewScoreSchema.safeParse({
        dimensionKey: 'ownership',
        rating: 'strong',
        evidenceNotes: '   ',
      }).success,
    ).toBe(false);

    expect(
      saveReviewScoreSchema.safeParse({
        dimensionKey: 'ownership',
        rating: 'strong',
        evidenceNotes: 'Proactively surfaced AgriX schema blockers early in daily journals.',
      }).success,
    ).toBe(true);
  });

  it('allows safe internal paths and http(s) URLs on evidence, rejects unsafe schemes', () => {
    expect(
      addReviewEvidenceSchema.safeParse({
        reviewId: uid,
        entityType: 'task',
        label: 'Bad URL',
        url: 'javascript:alert(1)',
      }).success,
    ).toBe(false);

    expect(
      addReviewEvidenceSchema.safeParse({
        reviewId: uid,
        entityType: 'task',
        label: 'Protocol relative rejected',
        url: '//evil.example/path',
      }).success,
    ).toBe(false);

    expect(
      addReviewEvidenceSchema.safeParse({
        reviewId: uid,
        entityType: 'task',
        label: 'AGX-12 API Hardening',
        url: `/projects/${uid}?tab=tasks&task=${uid}`,
      }).success,
    ).toBe(true);

    expect(
      createGoalFromReviewSchema.safeParse({
        reviewId: uid,
        title: 'Author ADRs prior to major schema migrations',
        dimensionKey: 'communication',
        targetDate: '2027-01-31',
      }).success,
    ).toBe(true);
  });

  it('enforces canCreateManagerReview strictly for primary Admin with team performance access', () => {
    const owner = {
      role: 'founder_admin' as const,
      status: 'active' as const,
      can_view_team_performance: true,
    };
    const delegatedAdmin = {
      role: 'founder_admin' as const,
      status: 'active' as const,
      can_view_team_performance: false,
    };
    expect(canCreateManagerReview(owner, 'product_manager')).toBe(true);
    expect(canCreateManagerReview(owner, 'developer')).toBe(true);
    expect(canCreateManagerReview(delegatedAdmin, 'developer')).toBe(false);
    expect(canCreateManagerReview(delegatedAdmin, 'intern')).toBe(false);
    expect(canCreateManagerReview({ role: 'product_manager', status: 'active' }, 'developer')).toBe(
      false,
    );
    expect(canCreateManagerReview({ role: 'project_lead', status: 'active' }, 'developer')).toBe(
      false,
    );
    expect(canCreateManagerReview({ role: 'developer', status: 'active' }, 'intern')).toBe(false);
    expect(
      canCreateManagerReview(
        { role: 'founder_admin', status: 'deactivated', can_view_team_performance: true },
        'developer',
      ),
    ).toBe(false);
  });
});
