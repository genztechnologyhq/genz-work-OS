import { z } from 'zod';

const goalTypeEnum = z.enum(['learning', 'growth', 'delivery']);
const goalStatusEnum = z.enum(['active', 'completed', 'paused']);
const learningRecordTypeEnum = z.enum([
  'article',
  'course',
  'video',
  'experiment',
  'book',
  'project_lesson',
  'workshop',
]);
const reflectionVisibilityEnum = z.enum(['private', 'managers', 'team']);
const isoDateOptional = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format.')
  .optional()
  .or(z.literal(''));
const optionalHttpUrl = z
  .string()
  .trim()
  .optional()
  .or(z.literal(''))
  .refine((val) => {
    if (!val) return true;
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'Enter a valid http:// or https:// URL.');

export const saveGoalSchema = z.object({
  id: z.uuid().optional(),
  goalType: goalTypeEnum,
  title: z.string().trim().min(2, 'Enter a goal title.').max(160),
  description: z.string().trim().max(1000).optional().or(z.literal('')),
  skillId: z.uuid().optional().or(z.literal('')).nullable(),
  dimensionKey: z.string().trim().max(60).optional().or(z.literal('')).nullable(),
  targetDate: isoDateOptional.nullable(),
  status: goalStatusEnum,
  progressNote: z.string().trim().max(1000).optional().or(z.literal('')),
  isVisibleToManagers: z.boolean(),
});

export const saveLearningRecordSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(2, 'Enter a title.').max(160),
  recordType: learningRecordTypeEnum,
  summary: z.string().trim().min(2, 'Add a short summary of what you learned.').max(2000),
  keyTakeaways: z.string().trim().max(2000).optional().or(z.literal('')),
  resourceUrl: optionalHttpUrl,
  projectId: z.uuid().optional().or(z.literal('')).nullable(),
  goalId: z.uuid().optional().or(z.literal('')).nullable(),
  skillTags: z.array(z.string().trim().min(1).max(32)).max(12).optional(),
  isShared: z.boolean(),
  learnedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format.'),
});

export const saveWeeklyReflectionSchema = z.object({
  weekStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format.'),
  wins: z.string().trim().max(2000).optional().or(z.literal('')),
  challenges: z.string().trim().max(2000).optional().or(z.literal('')),
  keyLearnings: z.string().trim().max(2000).optional().or(z.literal('')),
  nextWeekFocus: z.string().trim().max(2000).optional().or(z.literal('')),
  visibility: reflectionVisibilityEnum,
});

export const saveMentorshipRecordSchema = z.object({
  menteeId: z.uuid('Select a mentee.'),
  sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format.'),
  topics: z.string().trim().min(2, 'List the topics discussed.').max(1500),
  feedbackSummary: z.string().trim().max(2000).optional().or(z.literal('')),
  actionItems: z.string().trim().max(1500).optional().or(z.literal('')),
  nextCheckIn: isoDateOptional.nullable(),
});

export type SaveGoalInput = z.infer<typeof saveGoalSchema>;
export type SaveLearningRecordInput = z.infer<typeof saveLearningRecordSchema>;
export type SaveWeeklyReflectionInput = z.infer<typeof saveWeeklyReflectionSchema>;
export type SaveMentorshipRecordInput = z.infer<typeof saveMentorshipRecordSchema>;
