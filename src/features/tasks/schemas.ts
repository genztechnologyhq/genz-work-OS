import { z } from 'zod';

const taskStatusEnum = z.enum([
  'backlog',
  'todo',
  'in_progress',
  'in_review',
  'blocked',
  'completed',
]);
const workPriorityEnum = z.enum(['low', 'medium', 'high', 'urgent']);
const isoDateOptional = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format.')
  .optional()
  .or(z.literal(''));

export const createTaskSchema = z
  .object({
    projectId: z.uuid(),
    milestoneId: z.uuid().optional().or(z.literal('')),
    parentTaskId: z.uuid().optional().or(z.literal('')),
    title: z.string().trim().min(2, 'Enter a task title.').max(180),
    description: z.unknown().optional(),
    status: taskStatusEnum,
    priority: workPriorityEnum,
    ownerId: z.uuid().optional().or(z.literal('')),
    collaboratorIds: z.array(z.uuid()).max(30).optional(),
    labels: z.array(z.string().trim().min(1).max(32)).max(12).optional(),
    startDate: isoDateOptional,
    dueDate: isoDateOptional,
  })
  .refine((v) => v.status === 'backlog' || Boolean(v.ownerId), {
    message: 'Assign a responsible owner for active tasks.',
    path: ['ownerId'],
  })
  .refine((v) => !v.startDate || !v.dueDate || v.dueDate >= v.startDate, {
    message: 'Due date must be on or after start date.',
    path: ['dueDate'],
  });

export const updateTaskSchema = z
  .object({
    taskId: z.uuid(),
    expectedVersion: z.number().int().positive().optional(),
    milestoneId: z.uuid().optional().or(z.literal('')).nullable(),
    title: z.string().trim().min(2, 'Enter a task title.').max(180),
    description: z.unknown().optional(),
    status: taskStatusEnum,
    priority: workPriorityEnum,
    ownerId: z.uuid().optional().or(z.literal('')).nullable(),
    labels: z.array(z.string().trim().min(1).max(32)).max(12).optional(),
    blockedReason: z.string().trim().max(500).optional().nullable(),
    completionSummary: z.string().trim().max(800).optional().nullable(),
    startDate: isoDateOptional.nullable(),
    dueDate: isoDateOptional.nullable(),
  })
  .refine((v) => v.status === 'backlog' || Boolean(v.ownerId), {
    message: 'Assign a responsible owner for active tasks.',
    path: ['ownerId'],
  })
  .refine((v) => !v.startDate || !v.dueDate || v.dueDate >= v.startDate, {
    message: 'Due date must be on or after start date.',
    path: ['dueDate'],
  });

export const moveTaskSchema = z.object({
  taskId: z.uuid(),
  status: taskStatusEnum,
  position: z.number().finite(),
  expectedVersion: z.number().int().positive().optional(),
  blockedReason: z.string().trim().max(500).optional(),
});

export const createCommentSchema = z.object({
  entityType: z.enum([
    'task',
    'milestone',
    'activity_event',
    'knowledge_article',
    'work_journal',
    'team_session',
  ]),
  entityId: z.uuid(),
  parentCommentId: z.uuid().optional(),
  body: z.string().trim().min(1, 'Write a comment before posting.').max(2000),
});

export const addTaskEvidenceSchema = z.object({
  taskId: z.uuid(),
  summary: z.string().trim().min(2, 'Describe the completed work or evidence.').max(500),
  evidenceUrl: z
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
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type MoveTaskInput = z.infer<typeof moveTaskSchema>;
export type CreateCommentInput = z.infer<typeof createCommentSchema>;
export type AddTaskEvidenceInput = z.infer<typeof addTaskEvidenceSchema>;
