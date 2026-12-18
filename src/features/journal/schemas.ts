import { z } from 'zod';

const journalEntryTypeEnum = z.enum([
  'task_work',
  'research',
  'meeting',
  'debugging',
  'exploration',
  'documentation',
  'other',
]);
const journalVisibilityEnum = z.enum(['managers', 'team']);
const journalStatusEnum = z.enum(['draft', 'submitted']);

const optionalText = (max: number) => z.string().trim().max(max).optional().or(z.literal(''));

export const saveJournalSchema = z
  .object({
    id: z.uuid().optional(),
    entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format.'),
    projectId: z.uuid().optional().or(z.literal('')).nullable(),
    taskId: z.uuid().optional().or(z.literal('')).nullable(),
    entryType: journalEntryTypeEnum,
    workedOn: z.string().trim().max(3000),
    accomplished: optionalText(3000),
    remaining: optionalText(2000),
    blockers: optionalText(2000),
    learned: optionalText(2000),
    nextSteps: optionalText(2000),
    visibility: journalVisibilityEnum,
    status: journalStatusEnum,
  })
  .refine((v) => v.status === 'draft' || v.workedOn.trim().length > 0, {
    message: 'Describe what you worked on before submitting.',
    path: ['workedOn'],
  });

export type SaveJournalInput = z.infer<typeof saveJournalSchema>;
