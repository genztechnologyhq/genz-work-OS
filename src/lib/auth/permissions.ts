import type { Database } from '@/lib/supabase/database.types';

export type OrgRole = Database['public']['Enums']['org_role'];
export type MemberStatus = Database['public']['Enums']['member_status'];
export type SkillProficiency = Database['public']['Enums']['skill_proficiency'];
export type ProjectType = Database['public']['Enums']['project_type'];
export type ProjectStatus = Database['public']['Enums']['project_status'];
export type ProjectVisibility = Database['public']['Enums']['project_visibility'];
export type ProjectRole = Database['public']['Enums']['project_role'];
export type WorkPriority = Database['public']['Enums']['work_priority'];
export type MilestoneStatus = Database['public']['Enums']['milestone_status'];
export type TaskStatus = Database['public']['Enums']['task_status'];
export type ActivityEventType = Database['public']['Enums']['activity_event_type'];
export type ReactionType = Database['public']['Enums']['reaction_type'];
export type JournalStatus = Database['public']['Enums']['journal_status'];
export type JournalVisibility = Database['public']['Enums']['journal_visibility'];
export type JournalEntryType = Database['public']['Enums']['journal_entry_type'];
export type NoteType = Database['public']['Enums']['note_type'];
export type KnowledgeCategory = Database['public']['Enums']['knowledge_category'];
export type ArticleStatus = Database['public']['Enums']['article_status'];
export type GoalType = Database['public']['Enums']['goal_type'];
export type GoalStatus = Database['public']['Enums']['goal_status'];
export type LearningRecordType = Database['public']['Enums']['learning_record_type'];
export type ReflectionVisibility = Database['public']['Enums']['reflection_visibility'];
export type SessionKind = Database['public']['Enums']['session_kind'];
export type SessionStatus = Database['public']['Enums']['session_status'];
export type AttendanceStatus = Database['public']['Enums']['attendance_status'];
export type SuggestionType = Database['public']['Enums']['suggestion_type'];
export type SuggestionStatus = Database['public']['Enums']['suggestion_status'];
export type ReviewPeriodType = Database['public']['Enums']['review_period_type'];
export type ReviewStatus = Database['public']['Enums']['review_status'];
export type PerformanceRating = Database['public']['Enums']['performance_rating'];

export const ORG_ROLES: readonly OrgRole[] = [
  'founder_admin',
  'product_manager',
  'project_lead',
  'developer',
  'designer',
  'intern',
] as const;

export const ORG_ROLE_LABELS: Record<OrgRole, string> = {
  founder_admin: 'Admin',
  product_manager: 'Product Manager',
  project_lead: 'Project Lead',
  developer: 'Developer',
  designer: 'Designer',
  intern: 'Intern',
};

export const ORG_ROLE_DESCRIPTIONS: Record<OrgRole, string> = {
  founder_admin: 'Full organization governance, invitations, member management, and visibility.',
  product_manager: 'Coordinates projects, tasks, announcements, and scoped team reviews.',
  project_lead: 'Leads assigned projects, milestones, and team delivery execution.',
  developer: 'Contributes across engineering projects, documentation, and peer learning.',
  designer: 'Contributes across design systems, UX research, documentation, and learning.',
  intern: 'Guided contributor with full access to learning, journaling, and assigned work.',
};

export const SKILL_PROFICIENCY_LABELS: Record<SkillProficiency, string> = {
  exploring: 'Exploring',
  working: 'Working',
  proficient: 'Proficient',
  strong: 'Strong',
};

export const PROJECT_TYPES: readonly ProjectType[] = [
  'internal_product',
  'client_project',
  'research_initiative',
] as const;

export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  internal_product: 'Internal Product',
  client_project: 'Client Project',
  research_initiative: 'Research / Initiative',
};

export const PROJECT_STATUSES: readonly ProjectStatus[] = [
  'planning',
  'active',
  'on_hold',
  'completed',
  'archived',
] as const;

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  planning: 'Planning',
  active: 'Active',
  on_hold: 'On Hold',
  completed: 'Completed',
  archived: 'Archived',
};

export const PROJECT_ROLE_LABELS: Record<ProjectRole, string> = {
  lead: 'Project Lead',
  member: 'Member',
  viewer: 'Viewer',
};

export const WORK_PRIORITIES: readonly WorkPriority[] = [
  'low',
  'medium',
  'high',
  'urgent',
] as const;

export const WORK_PRIORITY_LABELS: Record<WorkPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
};

export const TASK_STATUSES: readonly TaskStatus[] = [
  'backlog',
  'todo',
  'in_progress',
  'in_review',
  'blocked',
  'completed',
] as const;

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  backlog: 'Backlog',
  todo: 'To Do',
  in_progress: 'In Progress',
  in_review: 'In Review',
  blocked: 'Blocked',
  completed: 'Completed',
};

export const MILESTONE_STATUS_LABELS: Record<MilestoneStatus, string> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  completed: 'Completed',
};

export const ACTIVITY_EVENT_LABELS: Record<ActivityEventType, string> = {
  'project.created': 'Project created',
  'project.updated': 'Project updated',
  'project.status_changed': 'Project status',
  'project.member_added': 'Member added',
  'milestone.completed': 'Milestone completed',
  'task.created': 'Task created',
  'task.assigned': 'Task assigned',
  'task.status_changed': 'Status changed',
  'task.submitted_for_review': 'Submitted for review',
  'task.completed': 'Task completed',
  'task.commented': 'Comment added',
  'task.deadline_changed': 'Deadline updated',
  'journal.published': 'Journal shared',
  'knowledge.published': 'Article published',
  'documentation.uploaded': 'Doc uploaded',
  'learning.shared': 'Learning shared',
  'session.outcomes_published': 'Session outcomes',
};

export const GOAL_TYPES: readonly GoalType[] = ['learning', 'growth', 'delivery'] as const;
export const GOAL_TYPE_LABELS: Record<GoalType, string> = {
  learning: 'Learning',
  growth: 'Growth',
  delivery: 'Delivery',
};
export const GOAL_STATUS_LABELS: Record<GoalStatus, string> = {
  active: 'Active',
  completed: 'Completed',
  paused: 'Paused',
};

export const LEARNING_RECORD_TYPES: readonly LearningRecordType[] = [
  'article',
  'course',
  'video',
  'experiment',
  'book',
  'project_lesson',
  'workshop',
] as const;
export const LEARNING_RECORD_TYPE_LABELS: Record<LearningRecordType, string> = {
  article: 'Article',
  course: 'Course',
  video: 'Video / Talk',
  experiment: 'Experiment',
  book: 'Book',
  project_lesson: 'Project Lesson',
  workshop: 'Workshop',
};

export const SESSION_KINDS: readonly SessionKind[] = [
  'friday_sharing',
  'team_meeting',
  'client_sync',
  'planning',
  'retrospective',
] as const;
export const SESSION_KIND_LABELS: Record<SessionKind, string> = {
  friday_sharing: 'Friday Knowledge Sharing',
  team_meeting: 'Team Meeting',
  client_sync: 'Client Sync',
  planning: 'Planning',
  retrospective: 'Retrospective',
};
export const SESSION_STATUS_LABELS: Record<SessionStatus, string> = {
  scheduled: 'Scheduled',
  completed: 'Completed',
  cancelled: 'Cancelled',
};
export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  invited: 'Invited',
  attending: 'Attending',
  present: 'Present',
  absent: 'Absent',
  excused: 'Excused',
};
export const SUGGESTION_STATUS_LABELS: Record<SuggestionStatus, string> = {
  proposed: 'Proposed',
  planned: 'Planned',
  scheduled: 'Scheduled',
  declined: 'Declined',
};

export function canManageSessions(actor: RoleActor | null | undefined): boolean {
  return (
    isActive(actor) &&
    (actor.role === 'founder_admin' ||
      actor.role === 'product_manager' ||
      actor.role === 'project_lead')
  );
}

export const JOURNAL_ENTRY_TYPES: readonly JournalEntryType[] = [
  'task_work',
  'research',
  'meeting',
  'debugging',
  'exploration',
  'documentation',
  'other',
] as const;

export const JOURNAL_ENTRY_TYPE_LABELS: Record<JournalEntryType, string> = {
  task_work: 'Task work',
  research: 'Research',
  meeting: 'Meeting',
  debugging: 'Debugging',
  exploration: 'Exploration',
  documentation: 'Documentation',
  other: 'Other',
};

export const NOTE_TYPES: readonly NoteType[] = [
  'note',
  'idea',
  'technical',
  'research',
  'bookmark',
] as const;

export const NOTE_TYPE_LABELS: Record<NoteType, string> = {
  note: 'Note',
  idea: 'Idea',
  technical: 'Technical',
  research: 'Research',
  bookmark: 'Bookmark',
};

export const KNOWLEDGE_CATEGORIES: readonly KnowledgeCategory[] = [
  'documentation',
  'tutorial',
  'troubleshooting',
  'adr',
  'best_practice',
  'learning_resource',
] as const;

export const KNOWLEDGE_CATEGORY_LABELS: Record<KnowledgeCategory, string> = {
  documentation: 'Documentation',
  tutorial: 'Tutorial',
  troubleshooting: 'Troubleshooting',
  adr: 'Architecture Decision',
  best_practice: 'Best Practice',
  learning_resource: 'Learning Resource',
};

export const ARTICLE_STATUS_LABELS: Record<ArticleStatus, string> = {
  draft: 'Draft',
  published: 'Published',
  archived: 'Archived',
};

export const REACTION_META: Record<ReactionType, { emoji: string; label: string }> = {
  thumbs_up: { emoji: '👍', label: 'Like' },
  celebrate: { emoji: '🎉', label: 'Celebrate' },
  heart: { emoji: '❤️', label: 'Appreciate' },
  insightful: { emoji: '💡', label: 'Insightful' },
  fire: { emoji: '🔥', label: 'Great momentum' },
};

export const REACTION_TYPES: readonly ReactionType[] = [
  'thumbs_up',
  'celebrate',
  'heart',
  'insightful',
  'fire',
] as const;

type RoleActor = {
  role: OrgRole;
  status: MemberStatus;
  can_view_team_performance?: boolean | null;
};

function isActive(actor: RoleActor | null | undefined): actor is RoleActor {
  return Boolean(actor && actor.status === 'active');
}

export function canViewTeamPerformance(actor: RoleActor | null | undefined): boolean {
  return (
    isActive(actor) && actor.role === 'founder_admin' && actor.can_view_team_performance === true
  );
}

export function canEditMemberRoles(actor: RoleActor | null | undefined): boolean {
  return canViewTeamPerformance(actor);
}

export function canManageOrganization(actor: RoleActor | null | undefined): boolean {
  return isActive(actor) && actor.role === 'founder_admin';
}

export function canManageInvitations(actor: RoleActor | null | undefined): boolean {
  return isActive(actor) && actor.role === 'founder_admin';
}

export function canManageMembers(actor: RoleActor | null | undefined): boolean {
  return isActive(actor) && actor.role === 'founder_admin';
}

export function canManageAnnouncements(actor: RoleActor | null | undefined): boolean {
  return isActive(actor) && actor.role === 'founder_admin';
}

export function canManageDocuments(actor: RoleActor | null | undefined): boolean {
  return isActive(actor) && (actor.role === 'founder_admin' || actor.role === 'product_manager');
}

export function canDeleteDocuments(actor: RoleActor | null | undefined): boolean {
  return isActive(actor) && actor.role === 'founder_admin';
}

export function canApproveDocuments(actor: RoleActor | null | undefined): boolean {
  return (
    isActive(actor) &&
    (actor.role === 'founder_admin' ||
      actor.role === 'product_manager' ||
      actor.role === 'project_lead')
  );
}

export function canViewAuditLogs(actor: RoleActor | null | undefined): boolean {
  return isActive(actor) && actor.role === 'founder_admin';
}

export function canManageSkillsCatalog(actor: RoleActor | null | undefined): boolean {
  return isActive(actor) && (actor.role === 'founder_admin' || actor.role === 'product_manager');
}

export function canAccessManagementOverview(actor: RoleActor | null | undefined): boolean {
  return isActive(actor) && (actor.role === 'founder_admin' || actor.role === 'product_manager');
}

export function canCreateProject(actor: RoleActor | null | undefined): boolean {
  return isActive(actor) && (actor.role === 'founder_admin' || actor.role === 'product_manager');
}

export function canDeleteProject(actor: RoleActor | null | undefined): boolean {
  return isActive(actor) && actor.role === 'founder_admin';
}

export function canManageProjectByRole(
  actor: RoleActor | null | undefined,
  projectRole: ProjectRole | null | undefined,
): boolean {
  if (!isActive(actor)) return false;
  if (actor.role === 'founder_admin' || actor.role === 'product_manager') return true;
  return projectRole === 'lead';
}

export function canContributeByRole(
  actor: RoleActor | null | undefined,
  projectRole: ProjectRole | null | undefined,
): boolean {
  if (!isActive(actor)) return false;
  return projectRole !== 'viewer';
}

export function isAssignableRole(role: string): role is OrgRole {
  return (ORG_ROLES as readonly string[]).includes(role);
}

export const REVIEW_PERIOD_TYPES: readonly ReviewPeriodType[] = [
  'weekly',
  'monthly',
  'internship_checkpoint',
  'self_reflection',
] as const;

export const REVIEW_PERIOD_TYPE_LABELS: Record<ReviewPeriodType, string> = {
  weekly: 'Weekly Review',
  monthly: 'Monthly Review',
  internship_checkpoint: 'Internship Checkpoint',
  self_reflection: 'Self-Reflection',
};

export const REVIEW_STATUS_LABELS: Record<ReviewStatus, string> = {
  draft: 'Draft',
  shared: 'Shared',
  acknowledged: 'Acknowledged',
};

export const PERFORMANCE_RATINGS: readonly PerformanceRating[] = [
  'not_observed',
  'developing',
  'meeting',
  'strong',
  'exemplary',
] as const;

export const PERFORMANCE_RATING_LABELS: Record<PerformanceRating, string> = {
  not_observed: 'Not Observed',
  developing: 'Developing',
  meeting: 'Meeting Expectations',
  strong: 'Strong',
  exemplary: 'Exemplary',
};

export const INTERN_MILESTONE_OPTIONS = [
  'Onboarding & Setup',
  'Guided Contributions',
  'Independent Feature Delivery',
  'Ready for Full-Time Review',
  'Needs Extra Support',
] as const;

export function canCreateManagerReview(
  actor: RoleActor | null | undefined,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _targetRole?: OrgRole | null,
): boolean {
  return canViewTeamPerformance(actor);
}
