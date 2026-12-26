import { z } from 'zod';

export const DOCUMENT_CATEGORIES = [
  'employment_agreement',
  'nda',
  'code_of_conduct',
  'company_policy',
  'project_agreement',
  'hr_document',
  'warning_letter',
  'training_agreement',
  'other',
] as const;
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export const DOCUMENT_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  employment_agreement: 'Employment Agreement',
  nda: 'Non-Disclosure Agreement (NDA)',
  code_of_conduct: 'Code of Conduct',
  company_policy: 'Company Policies',
  project_agreement: 'Project Agreements',
  hr_document: 'HR Documents',
  warning_letter: 'Warning Letters',
  training_agreement: 'Training Agreements',
  other: 'Other',
};

export const DOCUMENT_STATUSES = [
  'draft',
  'assigned',
  'sent',
  'viewed',
  'partially_signed',
  'pending_signature',
  'pending_approval',
  'completed',
  'rejected',
  'expired',
  'cancelled',
  'archived',
] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

export const DOCUMENT_STATUS_LABELS: Record<DocumentStatus, string> = {
  draft: 'Draft',
  assigned: 'Assigned',
  sent: 'Sent',
  viewed: 'Viewed',
  partially_signed: 'Partially Signed',
  pending_signature: 'Pending Signature',
  pending_approval: 'Pending Approval',
  completed: 'Completed',
  rejected: 'Rejected',
  expired: 'Expired',
  cancelled: 'Cancelled',
  archived: 'Archived',
};

export const SIGNATORY_ROLES = [
  'employee',
  'hr',
  'company_rep',
  'manager',
  'approver',
] as const;
export type SignatoryRole = (typeof SIGNATORY_ROLES)[number];

export const SIGNATORY_ROLE_LABELS: Record<SignatoryRole, string> = {
  employee: 'Employee',
  hr: 'HR Manager',
  company_rep: 'Company Representative',
  manager: 'Team Manager',
  approver: 'Approver',
};

export const SIGNATURE_METHODS = ['drawn', 'typed', 'uploaded', 'acknowledged'] as const;
export type SignatureMethod = (typeof SIGNATURE_METHODS)[number];

export const SIGNATURE_FIELD_TYPES = ['signature', 'initials', 'date', 'name'] as const;
export type SignatureFieldType = (typeof SIGNATURE_FIELD_TYPES)[number];

export const SIGNATURE_FIELD_TYPE_LABELS: Record<SignatureFieldType, string> = {
  signature: 'Signature',
  name: 'Full Name',
  date: 'Date',
  initials: 'Initials',
};

export const DEFAULT_CONSENT_TEXT =
  'I agree that my electronic signature (typed name, drawn signature, or uploaded image) and initials are the legally binding equivalent of my handwritten signature on this document.';

export const TEMPLATE_PLACEHOLDERS = [
  '{{employee_name}}',
  '{{employee_id}}',
  '{{job_title}}',
  '{{department}}',
  '{{start_date}}',
  '{{employment_type}}',
  '{{salary}}',
  '{{company_name}}',
  '{{agreement_date}}',
] as const;

export const createTemplateSchema = z.object({
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().max(500).optional().nullable(),
  category: z.enum(DOCUMENT_CATEGORIES),
  contentMarkdown: z.string().trim().min(10).max(50000),
});
export type CreateTemplateInput = z.infer<typeof createTemplateSchema>;

export const signatoryAssignmentSchema = z.object({
  userId: z.string().uuid(),
  signatoryRole: z.enum(SIGNATORY_ROLES).default('employee'),
  signingOrder: z.coerce.number().int().min(1).max(20).default(1),
  isRequired: z.boolean().default(true),
  requiresApproval: z.boolean().default(false),
  dueAt: z.string().optional().nullable(),
});

export const signatureFieldInputSchema = z.object({
  signatoryRole: z.enum(SIGNATORY_ROLES).default('employee'),
  fieldType: z.enum(SIGNATURE_FIELD_TYPES).default('signature'),
  pageNumber: z.coerce.number().int().min(1).max(200).default(1),
  xPct: z.coerce.number().min(0).max(95).default(12),
  yPct: z.coerce.number().min(0).max(95).default(76),
  widthPct: z.coerce.number().min(5).max(80).default(32),
  heightPct: z.coerce.number().min(3).max(40).default(8),
  label: z.string().trim().max(80).optional().nullable(),
});
export type SignatureFieldInput = z.infer<typeof signatureFieldInputSchema>;

export const createInternalDocumentSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(1000).optional().nullable(),
  category: z.enum(DOCUMENT_CATEGORIES),
  templateId: z.string().uuid().optional().nullable(),
  bodyText: z.string().trim().min(10).max(80000),
  department: z.string().trim().max(100).optional().nullable(),
  requiresAcknowledgment: z.boolean().default(false),
  allowComments: z.boolean().default(true),
  requiresCompanyRep: z.boolean().default(false),
  signingOrderEnforced: z.boolean().default(true),
  dueAt: z.string().optional().nullable(),
  expiresAt: z.string().optional().nullable(),
  signatories: z.array(signatoryAssignmentSchema).max(50).default([]),
  fields: z.array(signatureFieldInputSchema).max(30).default([]),
  publishImmediately: z.boolean().default(true),
});
export type CreateInternalDocumentInput = z.infer<typeof createInternalDocumentSchema>;

export const assignDocumentSchema = z.object({
  documentId: z.string().uuid(),
  department: z.string().trim().max(100).optional().nullable(),
  dueAt: z.string().optional().nullable(),
  signatories: z.array(signatoryAssignmentSchema).min(1).max(100),
});
export type AssignDocumentInput = z.infer<typeof assignDocumentSchema>;

export const signDocumentSchema = z.object({
  documentId: z.string().uuid(),
  method: z.enum(SIGNATURE_METHODS),
  signatureDataUrl: z.string().max(1_500_000).optional().nullable(),
  typedName: z.string().trim().max(120).optional().nullable(),
  initials: z.string().trim().max(12).optional().nullable(),
  filledDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format.')
    .optional()
    .nullable(),
  consentAccepted: z.literal(true),
  consentText: z.string().trim().min(10).max(500).default(DEFAULT_CONSENT_TEXT),
});
export type SignDocumentInput = z.infer<typeof signDocumentSchema>;

export const reviewSignatorySchema = z.object({
  documentId: z.string().uuid(),
  decision: z.enum(['approve', 'reject']),
  reason: z.string().trim().max(500).optional().nullable(),
});

export const documentCommentSchema = z.object({
  documentId: z.string().uuid(),
  body: z.string().trim().min(1).max(2000),
  isInternal: z.boolean().default(false),
});

export const createOnboardingRuleSchema = z.object({
  templateId: z.string().uuid(),
  title: z.string().trim().min(2).max(180),
  dueDays: z.coerce.number().int().min(1).max(90).default(7),
  requiresCompanyRep: z.boolean().default(false),
});
