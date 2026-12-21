import { z } from 'zod';

const orgRoleEnum = z.enum([
  'founder_admin',
  'product_manager',
  'project_lead',
  'developer',
  'designer',
  'intern',
]);

const memberStatusEnum = z.enum(['active', 'deactivated']);
const skillProficiencyEnum = z.enum(['exploring', 'working', 'proficient', 'strong']);

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.').max(120),
  displayName: z.string().trim().max(60).optional(),
  bio: z.string().trim().max(500).optional(),
  location: z.string().trim().max(120).optional(),
  timezone: z.string().trim().max(64).optional(),
});

export const inviteMemberSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.')),
  role: orgRoleEnum,
  department: z.string().trim().max(80).optional(),
  jobTitle: z.string().trim().max(120).optional(),
});

export const revokeInvitationSchema = z.object({
  invitationId: z.uuid('Invalid invitation ID.'),
});

export const updateMemberRoleSchema = z.object({
  memberId: z.uuid('Invalid member ID.'),
  role: orgRoleEnum,
});

export const updateMemberDetailsSchema = z.object({
  memberId: z.uuid('Invalid member ID.'),
  department: z.string().trim().max(80).optional(),
  jobTitle: z.string().trim().max(120).optional(),
  specialization: z.string().trim().max(120).optional(),
});

export const updateMemberStatusSchema = z.object({
  memberId: z.uuid('Invalid member ID.'),
  status: memberStatusEnum,
});

export const updateOrganizationSchema = z.object({
  name: z.string().trim().min(2, 'Enter an organization name.').max(100),
  tagline: z.string().trim().min(2, 'Enter a tagline.').max(140),
  timezone: z.string().trim().min(2, 'Select a timezone.').max(64),
  weekStartDay: z.number().int().min(1).max(7),
  weeklyMeetingTarget: z.number().int().min(0).max(14),
  fridaySessionDefaultTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Use HH:MM format.')
    .optional()
    .or(z.literal('')),
});

export const saveMemberSkillsSchema = z.object({
  skills: z
    .array(
      z.object({
        skillId: z.uuid(),
        proficiency: skillProficiencyEnum,
        isInterest: z.boolean(),
      }),
    )
    .max(50),
});

export const createSkillSchema = z.object({
  name: z.string().trim().min(2, 'Enter a skill name.').max(60),
  category: z.string().trim().min(2, 'Enter a category.').max(40),
});

export const adminRecoveryLinkSchema = z.object({
  memberId: z.uuid('Invalid member ID.'),
});

export const adminSetPasswordSchema = z.object({
  memberId: z.uuid('Invalid member ID.'),
  password: z
    .string()
    .min(10, 'Password must be at least 10 characters.')
    .regex(/[a-z]/, 'Include at least one lowercase letter.')
    .regex(/[A-Z]/, 'Include at least one uppercase letter.')
    .regex(/[0-9]/, 'Include at least one number.'),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
export type SaveMemberSkillsInput = z.infer<typeof saveMemberSkillsSchema>;
export type CreateSkillInput = z.infer<typeof createSkillSchema>;
