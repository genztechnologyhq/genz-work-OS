import { z } from 'zod';

const projectTypeEnum = z.enum(['internal_product', 'client_project', 'research_initiative']);
const projectStatusEnum = z.enum(['planning', 'active', 'on_hold', 'completed', 'archived']);
const workPriorityEnum = z.enum(['low', 'medium', 'high', 'urgent']);
const projectVisibilityEnum = z.enum(['org', 'restricted']);
const projectRoleEnum = z.enum(['lead', 'member', 'viewer']);
const milestoneStatusEnum = z.enum(['pending', 'in_progress', 'completed']);
const entityTypeEnum = z.enum([
  'project',
  'milestone',
  'task',
  'task_evidence',
  'work_journal',
  'personal_note',
  'knowledge_article',
  'team_session',
]);

const isoDateOptional = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format.')
  .optional()
  .or(z.literal(''));

export const createProjectSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter a project name.').max(100),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{2,8}$/, 'Code must be 2–8 uppercase letters or numbers (e.g., AGX).'),
    description: z.unknown().optional(),
    projectType: projectTypeEnum,
    status: projectStatusEnum,
    priority: workPriorityEnum,
    visibility: projectVisibilityEnum,
    projectManagerId: z.uuid('Select a project manager.'),
    startDate: isoDateOptional,
    targetCompletionDate: isoDateOptional,
    memberIds: z.array(z.uuid()).max(100).optional(),
  })
  .refine((v) => !v.startDate || !v.targetCompletionDate || v.targetCompletionDate >= v.startDate, {
    message: 'Target date must be on or after start date.',
    path: ['targetCompletionDate'],
  });

export const updateProjectSchema = z
  .object({
    projectId: z.uuid(),
    expectedVersion: z.number().int().positive().optional(),
    name: z.string().trim().min(2, 'Enter a project name.').max(100),
    description: z.unknown().optional(),
    projectType: projectTypeEnum,
    status: projectStatusEnum,
    priority: workPriorityEnum,
    visibility: projectVisibilityEnum,
    projectManagerId: z.uuid('Select a project manager.'),
    startDate: isoDateOptional,
    targetCompletionDate: isoDateOptional,
  })
  .refine((v) => !v.startDate || !v.targetCompletionDate || v.targetCompletionDate >= v.startDate, {
    message: 'Target date must be on or after start date.',
    path: ['targetCompletionDate'],
  });

export const addProjectMemberSchema = z.object({
  projectId: z.uuid(),
  userId: z.uuid('Select a team member.'),
  projectRole: projectRoleEnum,
});

export const updateProjectMemberRoleSchema = z.object({
  projectId: z.uuid(),
  userId: z.uuid(),
  projectRole: projectRoleEnum,
});

export const createMilestoneSchema = z.object({
  projectId: z.uuid(),
  title: z.string().trim().min(2, 'Enter a milestone title.').max(120),
  description: z.string().trim().max(500).optional(),
  dueDate: isoDateOptional,
  ownerId: z.uuid('Select a milestone owner.'),
  status: milestoneStatusEnum.optional(),
});

export const updateMilestoneSchema = z.object({
  milestoneId: z.uuid(),
  projectId: z.uuid(),
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional(),
  dueDate: isoDateOptional,
  ownerId: z.uuid(),
  status: milestoneStatusEnum,
  completionNote: z.string().trim().max(500).optional(),
});

export const addAttachmentLinkSchema = z.object({
  entityType: entityTypeEnum,
  entityId: z.uuid(),
  title: z.string().trim().min(1, 'Enter a label for this link.').max(140),
  url: z
    .string()
    .trim()
    .refine((val) => {
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    }, 'Enter a valid http:// or https:// URL.'),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type CreateMilestoneInput = z.infer<typeof createMilestoneSchema>;
export type UpdateMilestoneInput = z.infer<typeof updateMilestoneSchema>;
export type AddAttachmentLinkInput = z.infer<typeof addAttachmentLinkSchema>;
