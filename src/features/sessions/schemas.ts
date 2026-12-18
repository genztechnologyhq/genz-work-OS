import { z } from 'zod';

const sessionKindEnum = z.enum([
  'friday_sharing',
  'team_meeting',
  'client_sync',
  'planning',
  'retrospective',
]);

const sessionStatusEnum = z.enum(['scheduled', 'completed', 'cancelled']);

const attendanceStatusEnum = z.enum(['invited', 'attending', 'present', 'absent', 'excused']);

const suggestionTypeEnum = z.enum(['internal_topic', 'external_guest']);

const suggestionStatusEnum = z.enum(['proposed', 'planned', 'scheduled', 'declined']);

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

function isSafeLocationOrLink(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }
  return true;
}

const optionalLocationOrLink = z
  .string()
  .trim()
  .max(500)
  .optional()
  .or(z.literal(''))
  .refine((val) => !val || isSafeLocationOrLink(val), {
    message: 'Enter a room name or a valid http:// or https:// meeting link.',
  });

export const saveSessionSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(2, 'Enter a session title.').max(180),
  sessionKind: sessionKindEnum,
  status: sessionStatusEnum,
  scheduledDate: z.string().regex(isoDateRegex, 'Use YYYY-MM-DD format.'),
  scheduledTime: z.string().regex(timeRegex, 'Use HH:mm format.'),
  durationMinutes: z.number().int().min(5, 'Minimum 5 minutes.').max(480, 'Maximum 480 minutes.'),
  locationOrLink: optionalLocationOrLink,
  projectId: z.uuid().optional().or(z.literal('')).nullable(),
  presenterId: z.uuid().optional().or(z.literal('')).nullable(),
  topicSummary: z.string().trim().max(1000).optional().or(z.literal('')),
  agenda: z.string().trim().max(3000).optional().or(z.literal('')),
  notes: z.unknown().optional(),
  learningOutcomes: z.string().trim().max(4000).optional().or(z.literal('')),
  publishOutcomes: z.boolean().optional(),
});

export const updateAttendanceSchema = z.object({
  sessionId: z.uuid('Invalid session.'),
  userId: z.uuid('Invalid member.'),
  attendanceStatus: attendanceStatusEnum,
  note: z.string().trim().max(300).optional().or(z.literal('')),
});

export const createSuggestionSchema = z
  .object({
    title: z.string().trim().min(2, 'Enter a topic or guest title.').max(180),
    description: z.string().trim().max(1500).optional().or(z.literal('')),
    suggestionType: suggestionTypeEnum,
    guestName: z.string().trim().max(120).optional().or(z.literal('')),
    guestExpertise: z.string().trim().max(240).optional().or(z.literal('')),
    guestContact: z.string().trim().max(240).optional().or(z.literal('')),
  })
  .superRefine((data, ctx) => {
    if (data.suggestionType === 'external_guest' && !data.guestName?.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['guestName'],
        message: 'Enter the guest name for external guest recommendations.',
      });
    }
  });

export const updateSuggestionStatusSchema = z.object({
  id: z.uuid('Invalid suggestion.'),
  status: suggestionStatusEnum,
});

export const convertSuggestionSchema = z.object({
  suggestionId: z.uuid('Invalid suggestion.'),
  scheduledDate: z.string().regex(isoDateRegex, 'Use YYYY-MM-DD format.'),
  scheduledTime: z.string().regex(timeRegex, 'Use HH:mm format.'),
  durationMinutes: z.number().int().min(5).max(480),
  locationOrLink: optionalLocationOrLink,
  presenterId: z.uuid().optional().or(z.literal('')).nullable(),
});

export type SaveSessionInput = z.infer<typeof saveSessionSchema>;
export type UpdateAttendanceInput = z.infer<typeof updateAttendanceSchema>;
export type CreateSuggestionInput = z.infer<typeof createSuggestionSchema>;
export type UpdateSuggestionStatusInput = z.infer<typeof updateSuggestionStatusSchema>;
export type ConvertSuggestionInput = z.infer<typeof convertSuggestionSchema>;
