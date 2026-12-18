import { z } from 'zod';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const reviewPeriodTypeEnum = z.enum([
  'weekly',
  'monthly',
  'internship_checkpoint',
  'self_reflection',
]);

const performanceRatingEnum = z.enum([
  'not_observed',
  'developing',
  'meeting',
  'strong',
  'exemplary',
]);

const evidenceEntityTypeEnum = z.enum([
  'project',
  'milestone',
  'task',
  'task_evidence',
  'work_journal',
  'knowledge_article',
  'learning_record',
  'team_session',
  'activity_event',
]);

function isSafeEvidenceUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const createReviewSchema = z
  .object({
    memberId: z.uuid('Select a team member.'),
    reviewPeriodType: reviewPeriodTypeEnum,
    periodStart: z.string().regex(isoDateRegex, 'Use YYYY-MM-DD format.'),
    periodEnd: z.string().regex(isoDateRegex, 'Use YYYY-MM-DD format.'),
  })
  .refine((data) => data.periodEnd >= data.periodStart, {
    path: ['periodEnd'],
    message: 'Period end date must be on or after the start date.',
  });

export const saveReviewScoreSchema = z
  .object({
    dimensionKey: z.string().trim().min(1).max(64),
    rating: performanceRatingEnum,
    evidenceNotes: z.string().trim().max(2000).optional().or(z.literal('')),
  })
  .refine((data) => data.rating === 'not_observed' || Boolean(data.evidenceNotes?.trim()), {
    path: ['evidenceNotes'],
    message: 'Written evidence notes are required whenever a dimension is rated.',
  });

export const saveReviewSchema = z
  .object({
    reviewId: z.uuid('Invalid review.'),
    periodStart: z.string().regex(isoDateRegex, 'Use YYYY-MM-DD format.'),
    periodEnd: z.string().regex(isoDateRegex, 'Use YYYY-MM-DD format.'),
    overallSummary: z.string().trim().max(4000).optional().or(z.literal('')),
    strengths: z.string().trim().max(3000).optional().or(z.literal('')),
    growthAreas: z.string().trim().max(3000).optional().or(z.literal('')),
    nextPeriodFocus: z.string().trim().max(3000).optional().or(z.literal('')),
    internMilestoneStatus: z.string().trim().max(200).optional().or(z.literal('')),
    scores: z.array(saveReviewScoreSchema).max(20),
    share: z.boolean().optional(),
  })
  .refine((data) => data.periodEnd >= data.periodStart, {
    path: ['periodEnd'],
    message: 'Period end date must be on or after the start date.',
  });

export const respondToReviewSchema = z.object({
  reviewId: z.uuid('Invalid review.'),
  memberResponse: z.string().trim().max(4000).optional().or(z.literal('')),
  acknowledge: z.boolean(),
});

export const addReviewEvidenceSchema = z.object({
  reviewId: z.uuid('Invalid review.'),
  dimensionKey: z.string().trim().max(64).optional().or(z.literal('')).nullable(),
  entityType: evidenceEntityTypeEnum,
  entityId: z.uuid().optional().nullable(),
  label: z.string().trim().min(2, 'Enter an evidence label.').max(240),
  url: z
    .string()
    .trim()
    .max(500)
    .optional()
    .or(z.literal(''))
    .refine((val) => !val || isSafeEvidenceUrl(val), {
      message: 'Use a relative app path (/...) or an http:// / https:// URL.',
    }),
});

export const createGoalFromReviewSchema = z.object({
  reviewId: z.uuid('Invalid review.'),
  title: z.string().trim().min(2, 'Enter a goal title.').max(160),
  description: z.string().trim().max(1000).optional().or(z.literal('')),
  dimensionKey: z.string().trim().max(64).optional().or(z.literal('')).nullable(),
  targetDate: z
    .string()
    .regex(isoDateRegex, 'Use YYYY-MM-DD format.')
    .optional()
    .or(z.literal(''))
    .nullable(),
});

export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type SaveReviewInput = z.infer<typeof saveReviewSchema>;
export type RespondToReviewInput = z.infer<typeof respondToReviewSchema>;
export type AddReviewEvidenceInput = z.infer<typeof addReviewEvidenceSchema>;
export type CreateGoalFromReviewInput = z.infer<typeof createGoalFromReviewSchema>;
