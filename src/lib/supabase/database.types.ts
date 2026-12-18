/**
 * Typed representation of the Phase 1 + Phase 2 Supabase PostgreSQL schema.
 *
 * Synchronized with supabase/migrations/202612190001..0006.sql. Once your local
 * or remote Supabase instance is running, regenerate via:
 *   npm run db:types
 */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      organizations: {
        Row: {
          id: string;
          name: string;
          slug: string;
          tagline: string;
          timezone: string;
          week_start_day: number;
          weekly_meeting_target: number;
          friday_session_default_time: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          tagline?: string;
          timezone?: string;
          week_start_day?: number;
          weekly_meeting_target?: number;
          friday_session_default_time?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          tagline?: string;
          timezone?: string;
          week_start_day?: number;
          weekly_meeting_target?: number;
          friday_session_default_time?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string;
          display_name: string | null;
          avatar_path: string | null;
          bio: string | null;
          location: string | null;
          timezone: string | null;
          notification_prefs: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name: string;
          display_name?: string | null;
          avatar_path?: string | null;
          bio?: string | null;
          location?: string | null;
          timezone?: string | null;
          notification_prefs?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string;
          display_name?: string | null;
          avatar_path?: string | null;
          bio?: string | null;
          location?: string | null;
          timezone?: string | null;
          notification_prefs?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      organization_members: {
        Row: {
          id: string;
          org_id: string;
          user_id: string;
          role: Database['public']['Enums']['org_role'];
          status: Database['public']['Enums']['member_status'];
          department: string | null;
          job_title: string | null;
          specialization: string | null;
          reports_to: string | null;
          mentor_id: string | null;
          joined_at: string;
          deactivated_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          user_id: string;
          role: Database['public']['Enums']['org_role'];
          status?: Database['public']['Enums']['member_status'];
          department?: string | null;
          job_title?: string | null;
          specialization?: string | null;
          reports_to?: string | null;
          mentor_id?: string | null;
          joined_at?: string;
          deactivated_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          org_id?: string;
          user_id?: string;
          role?: Database['public']['Enums']['org_role'];
          status?: Database['public']['Enums']['member_status'];
          department?: string | null;
          job_title?: string | null;
          specialization?: string | null;
          reports_to?: string | null;
          mentor_id?: string | null;
          joined_at?: string;
          deactivated_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'organization_members_org_id_fkey';
            columns: ['org_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'organization_members_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'organization_members_reports_to_fkey';
            columns: ['reports_to'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'organization_members_mentor_id_fkey';
            columns: ['mentor_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      organization_invitations: {
        Row: {
          id: string;
          org_id: string;
          email: string;
          role: Database['public']['Enums']['org_role'];
          department: string | null;
          job_title: string | null;
          token_hash: string;
          invited_by: string;
          expires_at: string;
          accepted_at: string | null;
          revoked_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          email: string;
          role: Database['public']['Enums']['org_role'];
          department?: string | null;
          job_title?: string | null;
          token_hash: string;
          invited_by: string;
          expires_at?: string;
          accepted_at?: string | null;
          revoked_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          org_id?: string;
          email?: string;
          role?: Database['public']['Enums']['org_role'];
          department?: string | null;
          job_title?: string | null;
          token_hash?: string;
          invited_by?: string;
          expires_at?: string;
          accepted_at?: string | null;
          revoked_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'organization_invitations_org_id_fkey';
            columns: ['org_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'organization_invitations_invited_by_fkey';
            columns: ['invited_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      audit_logs: {
        Row: {
          id: string;
          org_id: string;
          actor_id: string | null;
          action: string;
          target_type: string;
          target_id: string | null;
          details: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          actor_id?: string | null;
          action: string;
          target_type: string;
          target_id?: string | null;
          details?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          org_id?: string;
          actor_id?: string | null;
          action?: string;
          target_type?: string;
          target_id?: string | null;
          details?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
      performance_dimensions: {
        Row: {
          key: string;
          label: string;
          description: string;
          evidence_guidance: string;
          sort_order: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          key: string;
          label: string;
          description: string;
          evidence_guidance: string;
          sort_order: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          key?: string;
          label?: string;
          description?: string;
          evidence_guidance?: string;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      skills: {
        Row: {
          id: string;
          org_id: string;
          name: string;
          category: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          name: string;
          category?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          org_id?: string;
          name?: string;
          category?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      member_skills: {
        Row: {
          user_id: string;
          skill_id: string;
          org_id: string;
          proficiency: Database['public']['Enums']['skill_proficiency'];
          is_interest: boolean;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          skill_id: string;
          org_id: string;
          proficiency?: Database['public']['Enums']['skill_proficiency'];
          is_interest?: boolean;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          skill_id?: string;
          org_id?: string;
          proficiency?: Database['public']['Enums']['skill_proficiency'];
          is_interest?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      projects: {
        Row: {
          id: string;
          org_id: string;
          name: string;
          slug: string;
          code: string;
          next_task_number: number;
          description: Json;
          search_text: string;
          project_type: Database['public']['Enums']['project_type'];
          status: Database['public']['Enums']['project_status'];
          priority: Database['public']['Enums']['work_priority'];
          visibility: Database['public']['Enums']['project_visibility'];
          project_manager_id: string;
          created_by: string;
          start_date: string | null;
          target_completion_date: string | null;
          completed_at: string | null;
          archived_at: string | null;
          version: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          name: string;
          slug: string;
          code: string;
          next_task_number?: number;
          description?: Json;
          search_text?: string;
          project_type: Database['public']['Enums']['project_type'];
          status?: Database['public']['Enums']['project_status'];
          priority?: Database['public']['Enums']['work_priority'];
          visibility?: Database['public']['Enums']['project_visibility'];
          project_manager_id: string;
          created_by: string;
          start_date?: string | null;
          target_completion_date?: string | null;
          completed_at?: string | null;
          archived_at?: string | null;
          version?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          slug?: string;
          code?: string;
          description?: Json;
          search_text?: string;
          project_type?: Database['public']['Enums']['project_type'];
          status?: Database['public']['Enums']['project_status'];
          priority?: Database['public']['Enums']['work_priority'];
          visibility?: Database['public']['Enums']['project_visibility'];
          project_manager_id?: string;
          start_date?: string | null;
          target_completion_date?: string | null;
          completed_at?: string | null;
          archived_at?: string | null;
          version?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      project_members: {
        Row: {
          project_id: string;
          user_id: string;
          org_id: string;
          project_role: Database['public']['Enums']['project_role'];
          added_by: string;
          added_at: string;
        };
        Insert: {
          project_id: string;
          user_id: string;
          org_id: string;
          project_role?: Database['public']['Enums']['project_role'];
          added_by: string;
          added_at?: string;
        };
        Update: {
          project_role?: Database['public']['Enums']['project_role'];
        };
        Relationships: [];
      };
      project_milestones: {
        Row: {
          id: string;
          org_id: string;
          project_id: string;
          title: string;
          description: string | null;
          due_date: string | null;
          status: Database['public']['Enums']['milestone_status'];
          completion_note: string | null;
          completed_at: string | null;
          owner_id: string;
          position: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          project_id: string;
          title: string;
          description?: string | null;
          due_date?: string | null;
          status?: Database['public']['Enums']['milestone_status'];
          completion_note?: string | null;
          completed_at?: string | null;
          owner_id: string;
          position?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title?: string;
          description?: string | null;
          due_date?: string | null;
          status?: Database['public']['Enums']['milestone_status'];
          completion_note?: string | null;
          owner_id?: string;
          position?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      tasks: {
        Row: {
          id: string;
          org_id: string;
          project_id: string;
          milestone_id: string | null;
          parent_task_id: string | null;
          task_number: number;
          title: string;
          description: Json;
          search_text: string;
          status: Database['public']['Enums']['task_status'];
          priority: Database['public']['Enums']['work_priority'];
          owner_id: string | null;
          created_by: string;
          labels: string[];
          blocked_reason: string | null;
          completion_summary: string | null;
          start_date: string | null;
          due_date: string | null;
          position: number;
          started_at: string | null;
          completed_at: string | null;
          version: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          project_id: string;
          milestone_id?: string | null;
          parent_task_id?: string | null;
          task_number?: number;
          title: string;
          description?: Json;
          search_text?: string;
          status?: Database['public']['Enums']['task_status'];
          priority?: Database['public']['Enums']['work_priority'];
          owner_id?: string | null;
          created_by: string;
          labels?: string[];
          blocked_reason?: string | null;
          completion_summary?: string | null;
          start_date?: string | null;
          due_date?: string | null;
          position?: number;
          version?: number;
        };
        Update: {
          milestone_id?: string | null;
          parent_task_id?: string | null;
          title?: string;
          description?: Json;
          search_text?: string;
          status?: Database['public']['Enums']['task_status'];
          priority?: Database['public']['Enums']['work_priority'];
          owner_id?: string | null;
          labels?: string[];
          blocked_reason?: string | null;
          completion_summary?: string | null;
          start_date?: string | null;
          due_date?: string | null;
          position?: number;
          version?: number;
        };
        Relationships: [];
      };
      task_collaborators: {
        Row: {
          task_id: string;
          user_id: string;
          org_id: string;
          added_by: string;
          added_at: string;
        };
        Insert: {
          task_id: string;
          user_id: string;
          org_id: string;
          added_by: string;
          added_at?: string;
        };
        Update: {
          added_at?: string;
        };
        Relationships: [];
      };
      task_dependencies: {
        Row: {
          id: string;
          org_id: string;
          blocker_task_id: string;
          blocked_task_id: string;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          blocker_task_id: string;
          blocked_task_id: string;
          created_by: string;
        };
        Update: {
          blocker_task_id?: string;
          blocked_task_id?: string;
        };
        Relationships: [];
      };
      attachments: {
        Row: {
          id: string;
          org_id: string;
          entity_type: Database['public']['Enums']['entity_type'];
          entity_id: string;
          kind: 'file' | 'link';
          bucket: 'workspace-files' | 'private-files' | null;
          storage_path: string | null;
          external_url: string | null;
          title: string;
          mime_type: string | null;
          size_bytes: number | null;
          uploaded_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          entity_type: Database['public']['Enums']['entity_type'];
          entity_id: string;
          kind: 'file' | 'link';
          bucket?: 'workspace-files' | 'private-files' | null;
          storage_path?: string | null;
          external_url?: string | null;
          title: string;
          mime_type?: string | null;
          size_bytes?: number | null;
          uploaded_by: string;
        };
        Update: {
          title?: string;
        };
        Relationships: [];
      };
      task_evidence: {
        Row: {
          id: string;
          org_id: string;
          task_id: string;
          submitted_by: string;
          summary: string;
          evidence_url: string | null;
          attachment_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          task_id: string;
          submitted_by: string;
          summary: string;
          evidence_url?: string | null;
          attachment_id?: string | null;
        };
        Update: {
          summary?: string;
          evidence_url?: string | null;
        };
        Relationships: [];
      };
      comments: {
        Row: {
          id: string;
          org_id: string;
          entity_type: Database['public']['Enums']['entity_type'];
          entity_id: string;
          parent_comment_id: string | null;
          author_id: string;
          body: string;
          edited_at: string | null;
          deleted_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          entity_type: Database['public']['Enums']['entity_type'];
          entity_id: string;
          parent_comment_id?: string | null;
          author_id: string;
          body: string;
        };
        Update: {
          body?: string;
          edited_at?: string | null;
          deleted_at?: string | null;
        };
        Relationships: [];
      };
      reactions: {
        Row: {
          id: string;
          org_id: string;
          entity_type: Database['public']['Enums']['entity_type'];
          entity_id: string;
          user_id: string;
          reaction: Database['public']['Enums']['reaction_type'];
          created_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          entity_type: Database['public']['Enums']['entity_type'];
          entity_id: string;
          user_id: string;
          reaction: Database['public']['Enums']['reaction_type'];
        };
        Update: {
          reaction?: Database['public']['Enums']['reaction_type'];
        };
        Relationships: [];
      };
      activity_events: {
        Row: {
          id: string;
          org_id: string;
          actor_id: string | null;
          actor_name_snapshot: string;
          event_type: Database['public']['Enums']['activity_event_type'];
          project_id: string | null;
          entity_type: Database['public']['Enums']['entity_type'];
          entity_id: string;
          visibility: Database['public']['Enums']['activity_visibility'];
          summary: string;
          metadata: Json;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      work_journals: {
        Row: {
          id: string;
          org_id: string;
          user_id: string;
          entry_date: string;
          project_id: string | null;
          task_id: string | null;
          entry_type: Database['public']['Enums']['journal_entry_type'];
          worked_on: string;
          accomplished: string | null;
          remaining: string | null;
          blockers: string | null;
          learned: string | null;
          next_steps: string | null;
          status: Database['public']['Enums']['journal_status'];
          visibility: Database['public']['Enums']['journal_visibility'];
          has_blockers: boolean;
          submitted_at: string | null;
          published_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          user_id: string;
          entry_date: string;
          project_id?: string | null;
          task_id?: string | null;
          entry_type?: Database['public']['Enums']['journal_entry_type'];
          worked_on?: string;
          accomplished?: string | null;
          remaining?: string | null;
          blockers?: string | null;
          learned?: string | null;
          next_steps?: string | null;
          status?: Database['public']['Enums']['journal_status'];
          visibility?: Database['public']['Enums']['journal_visibility'];
        };
        Update: {
          entry_date?: string;
          project_id?: string | null;
          task_id?: string | null;
          entry_type?: Database['public']['Enums']['journal_entry_type'];
          worked_on?: string;
          accomplished?: string | null;
          remaining?: string | null;
          blockers?: string | null;
          learned?: string | null;
          next_steps?: string | null;
          status?: Database['public']['Enums']['journal_status'];
          visibility?: Database['public']['Enums']['journal_visibility'];
        };
        Relationships: [];
      };
      personal_notes: {
        Row: {
          id: string;
          org_id: string;
          author_id: string;
          title: string;
          note_type: Database['public']['Enums']['note_type'];
          content: Json;
          search_text: string;
          bookmark_url: string | null;
          tags: string[];
          is_pinned: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          author_id: string;
          title: string;
          note_type?: Database['public']['Enums']['note_type'];
          content?: Json;
          search_text?: string;
          bookmark_url?: string | null;
          tags?: string[];
          is_pinned?: boolean;
        };
        Update: {
          title?: string;
          note_type?: Database['public']['Enums']['note_type'];
          content?: Json;
          search_text?: string;
          bookmark_url?: string | null;
          tags?: string[];
          is_pinned?: boolean;
        };
        Relationships: [];
      };
      knowledge_articles: {
        Row: {
          id: string;
          org_id: string;
          author_id: string;
          updated_by: string;
          project_id: string | null;
          source_note_id: string | null;
          title: string;
          slug: string;
          category: Database['public']['Enums']['knowledge_category'];
          tags: string[];
          excerpt: string | null;
          content: Json;
          search_text: string;
          status: Database['public']['Enums']['article_status'];
          published_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          author_id: string;
          updated_by: string;
          project_id?: string | null;
          source_note_id?: string | null;
          title: string;
          slug: string;
          category?: Database['public']['Enums']['knowledge_category'];
          tags?: string[];
          excerpt?: string | null;
          content?: Json;
          search_text?: string;
          status?: Database['public']['Enums']['article_status'];
        };
        Update: {
          updated_by?: string;
          project_id?: string | null;
          title?: string;
          category?: Database['public']['Enums']['knowledge_category'];
          tags?: string[];
          excerpt?: string | null;
          content?: Json;
          search_text?: string;
          status?: Database['public']['Enums']['article_status'];
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_active_member: { Args: { p_org_id: string }; Returns: boolean };
      has_org_role: {
        Args: { p_org_id: string; p_roles: Database['public']['Enums']['org_role'][] };
        Returns: boolean;
      };
      shares_active_org_with: { Args: { p_target_user_id: string }; Returns: boolean };
      is_any_active_member: { Args: Record<string, never>; Returns: boolean };
      is_any_active_founder_admin: { Args: Record<string, never>; Returns: boolean };
      is_project_member: {
        Args: { p_project_id: string; p_roles?: Database['public']['Enums']['project_role'][] };
        Returns: boolean;
      };
      can_view_project: { Args: { p_project_id: string }; Returns: boolean };
      can_manage_project: { Args: { p_project_id: string }; Returns: boolean };
      can_contribute_to_project: { Args: { p_project_id: string }; Returns: boolean };
      can_view_entity: {
        Args: { p_entity_type: Database['public']['Enums']['entity_type']; p_entity_id: string };
        Returns: boolean;
      };
      can_contribute_to_entity: {
        Args: { p_entity_type: Database['public']['Enums']['entity_type']; p_entity_id: string };
        Returns: boolean;
      };
    };
    Enums: {
      org_role:
        'founder_admin' | 'product_manager' | 'project_lead' | 'developer' | 'designer' | 'intern';
      member_status: 'active' | 'deactivated';
      skill_proficiency: 'exploring' | 'working' | 'proficient' | 'strong';
      project_type: 'internal_product' | 'client_project' | 'research_initiative';
      project_status: 'planning' | 'active' | 'on_hold' | 'completed' | 'archived';
      project_visibility: 'org' | 'restricted';
      project_role: 'lead' | 'member' | 'viewer';
      work_priority: 'low' | 'medium' | 'high' | 'urgent';
      milestone_status: 'pending' | 'in_progress' | 'completed';
      task_status: 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'blocked' | 'completed';
      activity_visibility: 'org' | 'project_members' | 'management';
      activity_event_type:
        | 'project.created'
        | 'project.updated'
        | 'project.status_changed'
        | 'project.member_added'
        | 'milestone.completed'
        | 'task.created'
        | 'task.assigned'
        | 'task.status_changed'
        | 'task.submitted_for_review'
        | 'task.completed'
        | 'task.commented'
        | 'task.deadline_changed'
        | 'journal.published'
        | 'knowledge.published'
        | 'documentation.uploaded';
      reaction_type: 'thumbs_up' | 'celebrate' | 'heart' | 'insightful' | 'fire';
      entity_type:
        | 'project'
        | 'milestone'
        | 'task'
        | 'task_evidence'
        | 'activity_event'
        | 'work_journal'
        | 'personal_note'
        | 'knowledge_article';
      journal_status: 'draft' | 'submitted';
      journal_visibility: 'managers' | 'team';
      journal_entry_type:
        | 'task_work'
        | 'research'
        | 'meeting'
        | 'debugging'
        | 'exploration'
        | 'documentation'
        | 'other';
      note_type: 'note' | 'idea' | 'technical' | 'research' | 'bookmark';
      knowledge_category:
        | 'documentation'
        | 'tutorial'
        | 'troubleshooting'
        | 'adr'
        | 'best_practice'
        | 'learning_resource';
      article_status: 'draft' | 'published' | 'archived';
    };
    CompositeTypes: Record<string, never>;
  };
};
