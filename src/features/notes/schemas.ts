import { z } from 'zod';

const noteTypeEnum = z.enum(['note', 'idea', 'technical', 'research', 'bookmark']);
const knowledgeCategoryEnum = z.enum([
  'documentation',
  'tutorial',
  'troubleshooting',
  'adr',
  'best_practice',
  'learning_resource',
]);

export const savePersonalNoteSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(1, 'Enter a note title.').max(160),
  noteType: noteTypeEnum,
  content: z.unknown().optional(),
  bookmarkUrl: z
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
    }, 'Enter a valid http:// or https:// URL.'),
  tags: z.array(z.string().trim().min(1).max(32)).max(15).optional(),
  isPinned: z.boolean().optional(),
});

export const publishNoteSchema = z.object({
  noteId: z.uuid(),
  category: knowledgeCategoryEnum,
  projectId: z.uuid().optional().or(z.literal('')).nullable(),
  excerpt: z.string().trim().max(300).optional(),
});

export type SavePersonalNoteInput = z.infer<typeof savePersonalNoteSchema>;
export type PublishNoteInput = z.infer<typeof publishNoteSchema>;
