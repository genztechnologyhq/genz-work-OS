import { z } from 'zod';

export const ANNOUNCEMENT_PRIORITIES = ['normal', 'important', 'urgent'] as const;
export type AnnouncementPriority = (typeof ANNOUNCEMENT_PRIORITIES)[number];

export const ANNOUNCEMENT_PRIORITY_LABELS: Record<AnnouncementPriority, string> = {
  normal: 'Update',
  important: 'Important',
  urgent: 'Urgent',
};

export const createAnnouncementSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(160),
  body: z.string().trim().min(3, 'Message must be at least 3 characters').max(4000),
  targetDepartment: z.string().trim().max(100).optional().nullable(),
  priority: z.enum(ANNOUNCEMENT_PRIORITIES).default('normal'),
  isPinned: z.boolean().default(false),
});

export type CreateAnnouncementInput = z.infer<typeof createAnnouncementSchema>;
