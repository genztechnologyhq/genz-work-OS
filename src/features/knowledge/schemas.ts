import { z } from 'zod';

const knowledgeCategoryEnum = z.enum([
  'documentation',
  'tutorial',
  'troubleshooting',
  'adr',
  'best_practice',
  'learning_resource',
]);
const articleStatusEnum = z.enum(['draft', 'published', 'archived']);

export const saveKnowledgeArticleSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(2, 'Enter an article title.').max(160),
  category: knowledgeCategoryEnum,
  projectId: z.uuid().optional().or(z.literal('')).nullable(),
  excerpt: z.string().trim().max(300).optional().or(z.literal('')),
  content: z.unknown().optional(),
  tags: z.array(z.string().trim().min(1).max(32)).max(15).optional(),
  status: articleStatusEnum,
});

export type SaveKnowledgeArticleInput = z.infer<typeof saveKnowledgeArticleSchema>;
