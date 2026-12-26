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
          can_view_team_performance: boolean;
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
          can_view_team_performance?: boolean;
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
          can_view_team_performance?: boolean;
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
      password_reset_tokens: {
        Row: {
          id: string;
          org_id: string;
          user_id: string;
          token_hash: string;
          created_by: string;
          expires_at: string;
          used_at: string | null;
          revoked_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          user_id: string;
          token_hash: string;
          created_by: string;
          expires_at?: string;
          used_at?: string | null;
          revoked_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          org_id?: string;
          user_id?: string;
          token_hash?: string;
          created_by?: string;
          expires_at?: string;
          used_at?: string | null;
          revoked_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'password_reset_tokens_org_id_fkey';
            columns: ['org_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'password_reset_tokens_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'password_reset_tokens_created_by_fkey';
            columns: ['created_by'];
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
      member_goals: {
        Row: {
          id: string;
          org_id: string;
          user_id: string;
          created_by: string;
          goal_type: Database['public']['Enums']['goal_type'];
          title: string;
          description: string | null;
          skill_id: string | null;
          dimension_key: string | null;
          review_id: string | null;
          target_date: string | null;
          status: Database['public']['Enums']['goal_status'];
          progress_note: string | null;
          is_visible_to_managers: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          user_id: string;
          created_by: string;
          goal_type?: Database['public']['Enums']['goal_type'];
          title: string;
          description?: string | null;
          skill_id?: string | null;
          dimension_key?: string | null;
          review_id?: string | null;
          target_date?: string | null;
          status?: Database['public']['Enums']['goal_status'];
          progress_note?: string | null;
          is_visible_to_managers?: boolean;
        };
        Update: {
          goal_type?: Database['public']['Enums']['goal_type'];
          title?: string;
          description?: string | null;
          skill_id?: string | null;
          dimension_key?: string | null;
          review_id?: string | null;
          target_date?: string | null;
          status?: Database['public']['Enums']['goal_status'];
          progress_note?: string | null;
          is_visible_to_managers?: boolean;
        };
        Relationships: [];
      };
      learning_records: {
        Row: {
          id: string;
          org_id: string;
          user_id: string;
          title: string;
          record_type: Database['public']['Enums']['learning_record_type'];
          summary: string;
          key_takeaways: string | null;
          resource_url: string | null;
          project_id: string | null;
          goal_id: string | null;
          skill_tags: string[];
          is_shared: boolean;
          shared_at: string | null;
          learned_on: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          user_id: string;
          title: string;
          record_type?: Database['public']['Enums']['learning_record_type'];
          summary: string;
          key_takeaways?: string | null;
          resource_url?: string | null;
          project_id?: string | null;
          goal_id?: string | null;
          skill_tags?: string[];
          is_shared?: boolean;
          learned_on?: string;
        };
        Update: {
          title?: string;
          record_type?: Database['public']['Enums']['learning_record_type'];
          summary?: string;
          key_takeaways?: string | null;
          resource_url?: string | null;
          project_id?: string | null;
          goal_id?: string | null;
          skill_tags?: string[];
          is_shared?: boolean;
          learned_on?: string;
        };
        Relationships: [];
      };
      weekly_reflections: {
        Row: {
          id: string;
          org_id: string;
          user_id: string;
          week_start_date: string;
          wins: string | null;
          challenges: string | null;
          key_learnings: string | null;
          next_week_focus: string | null;
          visibility: Database['public']['Enums']['reflection_visibility'];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          user_id: string;
          week_start_date: string;
          wins?: string | null;
          challenges?: string | null;
          key_learnings?: string | null;
          next_week_focus?: string | null;
          visibility?: Database['public']['Enums']['reflection_visibility'];
        };
        Update: {
          wins?: string | null;
          challenges?: string | null;
          key_learnings?: string | null;
          next_week_focus?: string | null;
          visibility?: Database['public']['Enums']['reflection_visibility'];
        };
        Relationships: [];
      };
      mentorship_records: {
        Row: {
          id: string;
          org_id: string;
          mentor_id: string;
          mentee_id: string;
          session_date: string;
          topics: string;
          feedback_summary: string | null;
          action_items: string | null;
          next_check_in: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          mentor_id: string;
          mentee_id: string;
          session_date?: string;
          topics: string;
          feedback_summary?: string | null;
          action_items?: string | null;
          next_check_in?: string | null;
        };
        Update: {
          session_date?: string;
          topics?: string;
          feedback_summary?: string | null;
          action_items?: string | null;
          next_check_in?: string | null;
        };
        Relationships: [];
      };
      team_sessions: {
        Row: {
          id: string;
          org_id: string;
          title: string;
          session_kind: Database['public']['Enums']['session_kind'];
          status: Database['public']['Enums']['session_status'];
          scheduled_at: string;
          duration_minutes: number;
          location_or_link: string | null;
          project_id: string | null;
          presenter_id: string | null;
          host_id: string;
          topic_summary: string | null;
          agenda: string | null;
          notes: Json;
          search_text: string;
          learning_outcomes: string | null;
          outcomes_published_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          title: string;
          session_kind?: Database['public']['Enums']['session_kind'];
          status?: Database['public']['Enums']['session_status'];
          scheduled_at: string;
          duration_minutes?: number;
          location_or_link?: string | null;
          project_id?: string | null;
          presenter_id?: string | null;
          host_id: string;
          topic_summary?: string | null;
          agenda?: string | null;
          notes?: Json;
          search_text?: string;
          learning_outcomes?: string | null;
          outcomes_published_at?: string | null;
        };
        Update: {
          title?: string;
          session_kind?: Database['public']['Enums']['session_kind'];
          status?: Database['public']['Enums']['session_status'];
          scheduled_at?: string;
          duration_minutes?: number;
          location_or_link?: string | null;
          project_id?: string | null;
          presenter_id?: string | null;
          topic_summary?: string | null;
          agenda?: string | null;
          notes?: Json;
          search_text?: string;
          learning_outcomes?: string | null;
          outcomes_published_at?: string | null;
        };
        Relationships: [];
      };
      session_attendees: {
        Row: {
          session_id: string;
          user_id: string;
          org_id: string;
          attendance_status: Database['public']['Enums']['attendance_status'];
          note: string | null;
          updated_at: string;
        };
        Insert: {
          session_id: string;
          user_id: string;
          org_id: string;
          attendance_status?: Database['public']['Enums']['attendance_status'];
          note?: string | null;
        };
        Update: {
          attendance_status?: Database['public']['Enums']['attendance_status'];
          note?: string | null;
        };
        Relationships: [];
      };
      session_topic_suggestions: {
        Row: {
          id: string;
          org_id: string;
          suggested_by: string;
          title: string;
          description: string | null;
          suggestion_type: Database['public']['Enums']['suggestion_type'];
          guest_name: string | null;
          guest_expertise: string | null;
          guest_contact: string | null;
          status: Database['public']['Enums']['suggestion_status'];
          converted_session_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          suggested_by: string;
          title: string;
          description?: string | null;
          suggestion_type?: Database['public']['Enums']['suggestion_type'];
          guest_name?: string | null;
          guest_expertise?: string | null;
          guest_contact?: string | null;
          status?: Database['public']['Enums']['suggestion_status'];
          converted_session_id?: string | null;
        };
        Update: {
          title?: string;
          description?: string | null;
          suggestion_type?: Database['public']['Enums']['suggestion_type'];
          guest_name?: string | null;
          guest_expertise?: string | null;
          guest_contact?: string | null;
          status?: Database['public']['Enums']['suggestion_status'];
          converted_session_id?: string | null;
        };
        Relationships: [];
      };
      performance_reviews: {
        Row: {
          id: string;
          org_id: string;
          member_id: string;
          reviewer_id: string;
          review_period_type: Database['public']['Enums']['review_period_type'];
          period_start: string;
          period_end: string;
          status: Database['public']['Enums']['review_status'];
          overall_summary: string | null;
          strengths: string | null;
          growth_areas: string | null;
          next_period_focus: string | null;
          intern_milestone_status: string | null;
          member_response: string | null;
          shared_at: string | null;
          acknowledged_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          member_id: string;
          reviewer_id: string;
          review_period_type: Database['public']['Enums']['review_period_type'];
          period_start: string;
          period_end: string;
          status?: Database['public']['Enums']['review_status'];
          overall_summary?: string | null;
          strengths?: string | null;
          growth_areas?: string | null;
          next_period_focus?: string | null;
          intern_milestone_status?: string | null;
          member_response?: string | null;
          shared_at?: string | null;
          acknowledged_at?: string | null;
        };
        Update: {
          period_start?: string;
          period_end?: string;
          status?: Database['public']['Enums']['review_status'];
          overall_summary?: string | null;
          strengths?: string | null;
          growth_areas?: string | null;
          next_period_focus?: string | null;
          intern_milestone_status?: string | null;
          member_response?: string | null;
          shared_at?: string | null;
          acknowledged_at?: string | null;
        };
        Relationships: [];
      };
      performance_review_scores: {
        Row: {
          id: string;
          review_id: string;
          dimension_key: string;
          rating: Database['public']['Enums']['performance_rating'];
          evidence_notes: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          review_id: string;
          dimension_key: string;
          rating?: Database['public']['Enums']['performance_rating'];
          evidence_notes?: string | null;
        };
        Update: {
          rating?: Database['public']['Enums']['performance_rating'];
          evidence_notes?: string | null;
        };
        Relationships: [];
      };
      performance_review_evidence: {
        Row: {
          id: string;
          review_id: string;
          dimension_key: string | null;
          entity_type: Database['public']['Enums']['entity_type'];
          entity_id: string | null;
          label: string;
          url: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          review_id: string;
          dimension_key?: string | null;
          entity_type: Database['public']['Enums']['entity_type'];
          entity_id?: string | null;
          label: string;
          url?: string | null;
        };
        Update: {
          dimension_key?: string | null;
          label?: string;
          url?: string | null;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          org_id: string;
          recipient_id: string;
          actor_id: string | null;
          notification_type: string;
          title: string;
          body: string | null;
          href: string;
          entity_type: Database['public']['Enums']['entity_type'] | null;
          entity_id: string | null;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          recipient_id: string;
          actor_id?: string | null;
          notification_type: string;
          title: string;
          body?: string | null;
          href: string;
          entity_type?: Database['public']['Enums']['entity_type'] | null;
          entity_id?: string | null;
          read_at?: string | null;
        };
        Update: {
          read_at?: string | null;
        };
        Relationships: [];
      };
      team_announcements: {
        Row: {
          id: string;
          org_id: string;
          author_id: string;
          title: string;
          body: string;
          target_department: string | null;
          priority: string;
          is_pinned: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          author_id: string;
          title: string;
          body: string;
          target_department?: string | null;
          priority?: string;
          is_pinned?: boolean;
        };
        Update: {
          title?: string;
          body?: string;
          target_department?: string | null;
          priority?: string;
          is_pinned?: boolean;
        };
        Relationships: [];
      };
      document_templates: {
        Row: {
          id: string;
          org_id: string;
          created_by: string;
          title: string;
          description: string | null;
          category: string;
          content_markdown: string;
          placeholders: Json;
          version: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          created_by: string;
          title: string;
          description?: string | null;
          category: string;
          content_markdown: string;
          placeholders?: Json;
          version?: number;
          is_active?: boolean;
        };
        Update: {
          title?: string;
          description?: string | null;
          category?: string;
          content_markdown?: string;
          placeholders?: Json;
          version?: number;
          is_active?: boolean;
        };
        Relationships: [];
      };
      documents: {
        Row: {
          id: string;
          org_id: string;
          template_id: string | null;
          reference_number: string;
          title: string;
          description: string | null;
          category: string;
          status: string;
          current_version: number;
          source_type: string;
          department: string | null;
          requires_acknowledgment: boolean;
          allow_comments: boolean;
          requires_company_rep: boolean;
          signing_order_enforced: boolean;
          due_at: string | null;
          expires_at: string | null;
          completed_at: string | null;
          completed_file_path: string | null;
          completed_sha256: string | null;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          template_id?: string | null;
          reference_number: string;
          title: string;
          description?: string | null;
          category: string;
          status?: string;
          current_version?: number;
          source_type?: string;
          department?: string | null;
          requires_acknowledgment?: boolean;
          allow_comments?: boolean;
          requires_company_rep?: boolean;
          signing_order_enforced?: boolean;
          due_at?: string | null;
          expires_at?: string | null;
          completed_at?: string | null;
          completed_file_path?: string | null;
          completed_sha256?: string | null;
          created_by: string;
        };
        Update: {
          title?: string;
          description?: string | null;
          category?: string;
          status?: string;
          current_version?: number;
          source_type?: string;
          department?: string | null;
          due_at?: string | null;
          expires_at?: string | null;
          completed_at?: string | null;
          completed_file_path?: string | null;
          completed_sha256?: string | null;
        };
        Relationships: [];
      };
      document_versions: {
        Row: {
          id: string;
          org_id: string;
          document_id: string;
          version_number: number;
          file_path: string | null;
          file_name: string | null;
          mime_type: string | null;
          file_size_bytes: number | null;
          sha256_hash: string | null;
          original_file_path: string | null;
          original_mime_type: string | null;
          rendered_body: string | null;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          document_id: string;
          version_number: number;
          file_path?: string | null;
          file_name?: string | null;
          mime_type?: string | null;
          file_size_bytes?: number | null;
          sha256_hash?: string | null;
          original_file_path?: string | null;
          original_mime_type?: string | null;
          rendered_body?: string | null;
          created_by: string;
        };
        Update: never;
        Relationships: [];
      };
      document_assignments: {
        Row: {
          id: string;
          org_id: string;
          document_id: string;
          assigned_to_user_id: string | null;
          assigned_department: string | null;
          assigned_by: string;
          due_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          document_id: string;
          assigned_to_user_id?: string | null;
          assigned_department?: string | null;
          assigned_by: string;
          due_at?: string | null;
        };
        Update: never;
        Relationships: [];
      };
      document_signatories: {
        Row: {
          id: string;
          org_id: string;
          document_id: string;
          user_id: string;
          signatory_role: string;
          signing_order: number;
          is_required: boolean;
          requires_approval: boolean;
          status: string;
          due_at: string | null;
          viewed_at: string | null;
          signed_at: string | null;
          approved_at: string | null;
          rejected_at: string | null;
          rejection_reason: string | null;
          reminded_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          document_id: string;
          user_id: string;
          signatory_role?: string;
          signing_order?: number;
          is_required?: boolean;
          requires_approval?: boolean;
          status?: string;
          due_at?: string | null;
        };
        Update: {
          status?: string;
          viewed_at?: string | null;
          signed_at?: string | null;
          approved_at?: string | null;
          rejected_at?: string | null;
          rejection_reason?: string | null;
          reminded_at?: string | null;
        };
        Relationships: [];
      };
      document_signature_fields: {
        Row: {
          id: string;
          org_id: string;
          document_id: string;
          signatory_role: string;
          field_type: string;
          page_number: number;
          x_pct: number;
          y_pct: number;
          width_pct: number;
          height_pct: number;
          label: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          document_id: string;
          signatory_role?: string;
          field_type?: string;
          page_number?: number;
          x_pct?: number;
          y_pct?: number;
          width_pct?: number;
          height_pct?: number;
          label?: string | null;
        };
        Update: {
          page_number?: number;
          x_pct?: number;
          y_pct?: number;
          width_pct?: number;
          height_pct?: number;
          label?: string | null;
        };
        Relationships: [];
      };
      document_signatures: {
        Row: {
          id: string;
          org_id: string;
          document_id: string;
          signatory_id: string;
          user_id: string;
          document_version: number;
          method: string;
          signature_image_path: string | null;
          typed_name: string | null;
          initials: string | null;
          consent_accepted: boolean;
          consent_text: string;
          document_sha256: string;
          user_agent: string | null;
          signed_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          document_id: string;
          signatory_id: string;
          user_id: string;
          document_version: number;
          method: string;
          signature_image_path?: string | null;
          typed_name?: string | null;
          initials?: string | null;
          consent_accepted?: boolean;
          consent_text: string;
          document_sha256: string;
          user_agent?: string | null;
        };
        Update: never;
        Relationships: [];
      };
      document_comments: {
        Row: {
          id: string;
          org_id: string;
          document_id: string;
          author_id: string;
          body: string;
          is_internal: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          document_id: string;
          author_id: string;
          body: string;
          is_internal?: boolean;
        };
        Update: never;
        Relationships: [];
      };
      document_activities: {
        Row: {
          id: string;
          org_id: string;
          document_id: string;
          actor_id: string | null;
          action: string;
          document_version: number;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          document_id: string;
          actor_id?: string | null;
          action: string;
          document_version?: number;
          metadata?: Json;
        };
        Update: never;
        Relationships: [];
      };
      onboarding_document_rules: {
        Row: {
          id: string;
          org_id: string;
          template_id: string;
          title: string;
          due_days: number;
          requires_company_rep: boolean;
          is_active: boolean;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          org_id: string;
          template_id: string;
          title: string;
          due_days?: number;
          requires_company_rep?: boolean;
          is_active?: boolean;
          created_by: string;
        };
        Update: {
          is_active?: boolean;
          due_days?: number;
          requires_company_rep?: boolean;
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
      has_team_performance_access: { Args: { p_org_id: string }; Returns: boolean };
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
      can_view_performance_review: { Args: { p_review_id: string }; Returns: boolean };
      can_edit_performance_review: { Args: { p_review_id: string }; Returns: boolean };
      search_workspace: {
        Args: { p_query: string; p_limit?: number };
        Returns: Array<{
          entity_type: string;
          entity_id: string;
          title: string;
          subtitle: string;
          href: string;
        }>;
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
        | 'documentation.uploaded'
        | 'learning.shared'
        | 'session.outcomes_published';
      reaction_type: 'thumbs_up' | 'celebrate' | 'heart' | 'insightful' | 'fire';
      entity_type:
        | 'project'
        | 'milestone'
        | 'task'
        | 'task_evidence'
        | 'activity_event'
        | 'work_journal'
        | 'personal_note'
        | 'knowledge_article'
        | 'learning_record'
        | 'team_session'
        | 'session_topic_suggestion'
        | 'performance_review';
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
      goal_type: 'learning' | 'growth' | 'delivery';
      goal_status: 'active' | 'completed' | 'paused';
      learning_record_type:
        'article' | 'course' | 'video' | 'experiment' | 'book' | 'project_lesson' | 'workshop';
      reflection_visibility: 'private' | 'managers' | 'team';
      session_kind:
        'friday_sharing' | 'team_meeting' | 'client_sync' | 'planning' | 'retrospective';
      session_status: 'scheduled' | 'completed' | 'cancelled';
      attendance_status: 'invited' | 'attending' | 'present' | 'absent' | 'excused';
      suggestion_type: 'internal_topic' | 'external_guest';
      suggestion_status: 'proposed' | 'planned' | 'scheduled' | 'declined';
      review_period_type: 'weekly' | 'monthly' | 'internship_checkpoint' | 'self_reflection';
      review_status: 'draft' | 'shared' | 'acknowledged';
      performance_rating: 'not_observed' | 'developing' | 'meeting' | 'strong' | 'exemplary';
    };
    CompositeTypes: Record<string, never>;
  };
};
