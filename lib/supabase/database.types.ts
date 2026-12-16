export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      ai_analyses: {
        Row: {
          analysis_type: Database["public"]["Enums"]["ai_analysis_type"]
          application_id: string | null
          created_at: string
          criteria_version: string | null
          error_message: string | null
          id: string
          model: string
          prompt_version: string
          result: NonNullable<Json>
          resume_id: string | null
          score: number | null
          status: Database["public"]["Enums"]["ai_analysis_status"]
          unit_id: string | null
          weights: Json | null
        }
        ComputedFields: never
        Insert: {
          analysis_type: Database["public"]["Enums"]["ai_analysis_type"]
          application_id?: string | null
          created_at?: string
          criteria_version?: string | null
          error_message?: string | null
          id?: string
          model: string
          prompt_version: string
          result?: NonNullable<Json>
          resume_id?: string | null
          score?: number | null
          status: Database["public"]["Enums"]["ai_analysis_status"]
          unit_id?: string | null
          weights?: Json | null
        }
        Update: {
          analysis_type?: Database["public"]["Enums"]["ai_analysis_type"]
          application_id?: string | null
          created_at?: string
          criteria_version?: string | null
          error_message?: string | null
          id?: string
          model?: string
          prompt_version?: string
          result?: NonNullable<Json>
          resume_id?: string | null
          score?: number | null
          status?: Database["public"]["Enums"]["ai_analysis_status"]
          unit_id?: string | null
          weights?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_analyses_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "job_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_analyses_resume_id_fkey"
            columns: ["resume_id"]
            isOneToOne: false
            referencedRelation: "resumes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_analyses_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_jobs: {
        Row: {
          analysis_id: string | null
          analysis_type: Database["public"]["Enums"]["ai_analysis_type"]
          application_id: string | null
          attempts: number
          created_at: string
          error_message: string | null
          finished_at: string | null
          id: string
          requested_by: string | null
          resume_id: string | null
          run_after: string
          started_at: string | null
          status: Database["public"]["Enums"]["ai_job_status"]
          unit_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          analysis_id?: string | null
          analysis_type: Database["public"]["Enums"]["ai_analysis_type"]
          application_id?: string | null
          attempts?: number
          created_at?: string
          error_message?: string | null
          finished_at?: string | null
          id?: string
          requested_by?: string | null
          resume_id?: string | null
          run_after?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["ai_job_status"]
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          analysis_id?: string | null
          analysis_type?: Database["public"]["Enums"]["ai_analysis_type"]
          application_id?: string | null
          attempts?: number
          created_at?: string
          error_message?: string | null
          finished_at?: string | null
          id?: string
          requested_by?: string | null
          resume_id?: string | null
          run_after?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["ai_job_status"]
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_jobs_analysis_id_fkey"
            columns: ["analysis_id"]
            isOneToOne: false
            referencedRelation: "ai_analyses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_jobs_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "job_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_jobs_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_jobs_resume_id_fkey"
            columns: ["resume_id"]
            isOneToOne: false
            referencedRelation: "resumes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_jobs_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      application_stage_history: {
        Row: {
          application_id: string
          changed_at: string
          changed_by: string | null
          from_stage_id: string | null
          id: string
          reason: string | null
          to_stage_id: string | null
          unit_id: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          changed_at?: string
          changed_by?: string | null
          from_stage_id?: string | null
          id?: string
          reason?: string | null
          to_stage_id?: string | null
          unit_id: string
        }
        Update: {
          application_id?: string
          changed_at?: string
          changed_by?: string | null
          from_stage_id?: string | null
          id?: string
          reason?: string | null
          to_stage_id?: string | null
          unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "application_stage_history_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "job_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "application_stage_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "application_stage_history_from_stage_id_fkey"
            columns: ["from_stage_id"]
            isOneToOne: false
            referencedRelation: "recruitment_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "application_stage_history_to_stage_id_fkey"
            columns: ["to_stage_id"]
            isOneToOne: false
            referencedRelation: "recruitment_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "application_stage_history_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          actor_role: string | null
          changed_fields: string[] | null
          id: number
          new_data: Json | null
          occurred_at: string
          old_data: Json | null
          record_id: string | null
          table_name: string
          unit_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_role?: string | null
          changed_fields?: string[] | null
          id?: never
          new_data?: Json | null
          occurred_at?: string
          old_data?: Json | null
          record_id?: string | null
          table_name: string
          unit_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_role?: string | null
          changed_fields?: string[] | null
          id?: never
          new_data?: Json | null
          occurred_at?: string
          old_data?: Json | null
          record_id?: string | null
          table_name?: string
          unit_id?: string | null
        }
        Relationships: []
      }
      candidate_notes: {
        Row: {
          application_id: string | null
          author_id: string
          body: string
          candidate_id: string
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["note_kind"]
          rating: number | null
          unit_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          author_id: string
          body: string
          candidate_id: string
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["note_kind"]
          rating?: number | null
          unit_id: string
          updated_at?: string
        }
        Update: {
          application_id?: string | null
          author_id?: string
          body?: string
          candidate_id?: string
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["note_kind"]
          rating?: number | null
          unit_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_notes_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "job_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_notes_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_notes_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_notes_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_profiles: {
        Row: {
          candidate_id: string
          created_at: string
          data: NonNullable<Json>
          reviewed_at: string
          reviewed_by: string | null
          source_analysis_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          created_at?: string
          data: NonNullable<Json>
          reviewed_at?: string
          reviewed_by?: string | null
          source_analysis_id?: string | null
          updated_at?: string
        }
        Update: {
          candidate_id?: string
          created_at?: string
          data?: NonNullable<Json>
          reviewed_at?: string
          reviewed_by?: string | null
          source_analysis_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_profiles_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: true
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_profiles_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_profiles_source_analysis_id_fkey"
            columns: ["source_analysis_id"]
            isOneToOne: false
            referencedRelation: "ai_analyses"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_units: {
        Row: {
          candidate_id: string
          made_available_at: string
          made_available_by: string | null
          revoked_at: string | null
          revoked_by: string | null
          source: Database["public"]["Enums"]["availability_source"]
          status: Database["public"]["Enums"]["availability_status"]
          unit_id: string
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          made_available_at?: string
          made_available_by?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          source: Database["public"]["Enums"]["availability_source"]
          status?: Database["public"]["Enums"]["availability_status"]
          unit_id: string
        }
        Update: {
          candidate_id?: string
          made_available_at?: string
          made_available_by?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          source?: Database["public"]["Enums"]["availability_source"]
          status?: Database["public"]["Enums"]["availability_status"]
          unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_units_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_units_made_available_by_fkey"
            columns: ["made_available_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_units_revoked_by_fkey"
            columns: ["revoked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_units_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      candidates: {
        Row: {
          created_at: string
          desired_position: string | null
          duplicate_suspect: boolean
          email: string | null
          email_normalized: string | null
          full_name: string | null
          id: string
          phone: string | null
          phone_key: string | null
          profile_data: NonNullable<Json>
          region_declared: string | null
          region_id: string | null
          region_status: Database["public"]["Enums"]["region_status"]
          registered_by: string | null
          registered_channel: Database["public"]["Enums"]["document_channel"]
          registered_unit_id: string | null
          search_text: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          desired_position?: string | null
          duplicate_suspect?: boolean
          email?: string | null
          email_normalized?: never
          full_name?: string | null
          id?: string
          phone?: string | null
          phone_key?: never
          profile_data?: NonNullable<Json>
          region_declared?: string | null
          region_id?: string | null
          region_status?: Database["public"]["Enums"]["region_status"]
          registered_by?: string | null
          registered_channel?: Database["public"]["Enums"]["document_channel"]
          registered_unit_id?: string | null
          search_text?: never
          updated_at?: string
        }
        Update: {
          created_at?: string
          desired_position?: string | null
          duplicate_suspect?: boolean
          email?: string | null
          email_normalized?: never
          full_name?: string | null
          id?: string
          phone?: string | null
          phone_key?: never
          profile_data?: NonNullable<Json>
          region_declared?: string | null
          region_id?: string | null
          region_status?: Database["public"]["Enums"]["region_status"]
          registered_by?: string | null
          registered_channel?: Database["public"]["Enums"]["document_channel"]
          registered_unit_id?: string | null
          search_text?: never
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidates_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidates_registered_by_fkey"
            columns: ["registered_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidates_registered_unit_id_fkey"
            columns: ["registered_unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      document_processing: {
        Row: {
          attempt: number
          created_at: string
          error_message: string | null
          finished_at: string | null
          id: string
          resume_id: string
          started_at: string
          status: Database["public"]["Enums"]["processing_status"]
          step: string
        }
        ComputedFields: never
        Insert: {
          attempt: number
          created_at?: string
          error_message?: string | null
          finished_at?: string | null
          id?: string
          resume_id: string
          started_at?: string
          status: Database["public"]["Enums"]["processing_status"]
          step: string
        }
        Update: {
          attempt?: number
          created_at?: string
          error_message?: string | null
          finished_at?: string | null
          id?: string
          resume_id?: string
          started_at?: string
          status?: Database["public"]["Enums"]["processing_status"]
          step?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_processing_resume_id_fkey"
            columns: ["resume_id"]
            isOneToOne: false
            referencedRelation: "resumes"
            referencedColumns: ["id"]
          },
        ]
      }
      inbound_messages: {
        Row: {
          attachments_count: number
          channel: Database["public"]["Enums"]["document_channel"]
          created_at: string
          external_id: string
          form_data: Json | null
          id: string
          received_at: string
          sender: string | null
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          attachments_count?: number
          channel: Database["public"]["Enums"]["document_channel"]
          created_at?: string
          external_id: string
          form_data?: Json | null
          id?: string
          received_at: string
          sender?: string | null
          subject?: string | null
        }
        Update: {
          attachments_count?: number
          channel?: Database["public"]["Enums"]["document_channel"]
          created_at?: string
          external_id?: string
          form_data?: Json | null
          id?: string
          received_at?: string
          sender?: string | null
          subject?: string | null
        }
        Relationships: []
      }
      interviews: {
        Row: {
          application_id: string
          conducted_at: string | null
          created_at: string
          created_by: string | null
          id: string
          interviewer_id: string | null
          scheduled_at: string | null
          status: Database["public"]["Enums"]["interview_status"]
          summary: string | null
          unit_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          conducted_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          interviewer_id?: string | null
          scheduled_at?: string | null
          status?: Database["public"]["Enums"]["interview_status"]
          summary?: string | null
          unit_id: string
          updated_at?: string
        }
        Update: {
          application_id?: string
          conducted_at?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          interviewer_id?: string | null
          scheduled_at?: string | null
          status?: Database["public"]["Enums"]["interview_status"]
          summary?: string | null
          unit_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "interviews_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "job_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_interviewer_id_fkey"
            columns: ["interviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interviews_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      job_applications: {
        Row: {
          candidate_id: string
          created_at: string
          created_by: string | null
          id: string
          job_id: string
          stage_id: string | null
          unit_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          job_id: string
          stage_id?: string | null
          unit_id: string
          updated_at?: string
        }
        Update: {
          candidate_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          job_id?: string
          stage_id?: string | null
          unit_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_applications_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_applications_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_applications_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "recruitment_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_applications_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      job_positions: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      jobs: {
        Row: {
          close_note: string | null
          close_reason: Database["public"]["Enums"]["job_close_reason"] | null
          closed_at: string | null
          competencies: string[]
          created_at: string
          created_by: string | null
          description: string | null
          desired_requirements: string[]
          duplicated_from: string | null
          education: string | null
          education_level: Database["public"]["Enums"]["education_level"] | null
          experience: string | null
          id: string
          opened_at: string | null
          position_id: string | null
          required_requirements: string[]
          status: Database["public"]["Enums"]["job_status"]
          title: string
          unit_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          close_note?: string | null
          close_reason?: Database["public"]["Enums"]["job_close_reason"] | null
          closed_at?: string | null
          competencies?: string[]
          created_at?: string
          created_by?: string | null
          description?: string | null
          desired_requirements?: string[]
          duplicated_from?: string | null
          education?: string | null
          education_level?:
            | Database["public"]["Enums"]["education_level"]
            | null
          experience?: string | null
          id?: string
          opened_at?: string | null
          position_id?: string | null
          required_requirements?: string[]
          status?: Database["public"]["Enums"]["job_status"]
          title: string
          unit_id: string
          updated_at?: string
        }
        Update: {
          close_note?: string | null
          close_reason?: Database["public"]["Enums"]["job_close_reason"] | null
          closed_at?: string | null
          competencies?: string[]
          created_at?: string
          created_by?: string | null
          description?: string | null
          desired_requirements?: string[]
          duplicated_from?: string | null
          education?: string | null
          education_level?:
            | Database["public"]["Enums"]["education_level"]
            | null
          experience?: string | null
          id?: string
          opened_at?: string | null
          position_id?: string | null
          required_requirements?: string[]
          status?: Database["public"]["Enums"]["job_status"]
          title?: string
          unit_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jobs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_duplicated_from_fkey"
            columns: ["duplicated_from"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "job_positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active: boolean
          created_at: string
          email: string
          full_name: string
          id: string
          role: Database["public"]["Enums"]["user_role"]
          unit_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          email: string
          full_name: string
          id: string
          role: Database["public"]["Enums"]["user_role"]
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          role?: Database["public"]["Enums"]["user_role"]
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      recruitment_stages: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          outcome: Database["public"]["Enums"]["stage_outcome"]
          position: number
          unit_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          outcome?: Database["public"]["Enums"]["stage_outcome"]
          position: number
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          outcome?: Database["public"]["Enums"]["stage_outcome"]
          position?: number
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recruitment_stages_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      regions: {
        Row: {
          active: boolean
          aliases: string[]
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          aliases?: string[]
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          aliases?: string[]
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      resumes: {
        Row: {
          attachment_index: number | null
          attention_resolved_at: string | null
          attention_resolved_by: string | null
          candidate_id: string | null
          channel: Database["public"]["Enums"]["document_channel"]
          created_at: string
          file_sha256: string | null
          file_size_bytes: number | null
          id: string
          inbound_message_id: string | null
          is_current: boolean
          mime_type: string | null
          original_filename: string | null
          processing_status: Database["public"]["Enums"]["processing_status"]
          received_at: string
          source_reference: string | null
          storage_key: string | null
          storage_provider:
            | Database["public"]["Enums"]["storage_provider"]
            | null
          stored_at: string | null
          superseded_by: string | null
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          attachment_index?: number | null
          attention_resolved_at?: string | null
          attention_resolved_by?: string | null
          candidate_id?: string | null
          channel: Database["public"]["Enums"]["document_channel"]
          created_at?: string
          file_sha256?: string | null
          file_size_bytes?: number | null
          id?: string
          inbound_message_id?: string | null
          is_current?: boolean
          mime_type?: string | null
          original_filename?: string | null
          processing_status?: Database["public"]["Enums"]["processing_status"]
          received_at?: string
          source_reference?: string | null
          storage_key?: string | null
          storage_provider?:
            | Database["public"]["Enums"]["storage_provider"]
            | null
          stored_at?: string | null
          superseded_by?: string | null
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          attachment_index?: number | null
          attention_resolved_at?: string | null
          attention_resolved_by?: string | null
          candidate_id?: string | null
          channel?: Database["public"]["Enums"]["document_channel"]
          created_at?: string
          file_sha256?: string | null
          file_size_bytes?: number | null
          id?: string
          inbound_message_id?: string | null
          is_current?: boolean
          mime_type?: string | null
          original_filename?: string | null
          processing_status?: Database["public"]["Enums"]["processing_status"]
          received_at?: string
          source_reference?: string | null
          storage_key?: string | null
          storage_provider?:
            | Database["public"]["Enums"]["storage_provider"]
            | null
          stored_at?: string | null
          superseded_by?: string | null
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "resumes_attention_resolved_by_fkey"
            columns: ["attention_resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resumes_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resumes_inbound_message_id_fkey"
            columns: ["inbound_message_id"]
            isOneToOne: false
            referencedRelation: "inbound_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resumes_superseded_by_fkey"
            columns: ["superseded_by"]
            isOneToOne: false
            referencedRelation: "resumes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resumes_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      unit_regions: {
        Row: {
          created_at: string
          created_by: string | null
          region_id: string
          unit_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          region_id: string
          unit_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          region_id?: string
          unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unit_regions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unit_regions_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unit_regions_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      units: {
        Row: {
          active: boolean
          code: string
          created_at: string
          id: string
          location: string | null
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          id?: string
          location?: string | null
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          id?: string
          location?: string | null
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      approve_candidate_profile: {
        Args: { p_analysis: string; p_candidate: string; p_data: Json }
        Returns: undefined
      }
      claim_ai_job: {
        Args: Record<PropertyKey, never>
        Returns: {
          analysis_id: string | null
          analysis_type: Database["public"]["Enums"]["ai_analysis_type"]
          application_id: string | null
          attempts: number
          created_at: string
          error_message: string | null
          finished_at: string | null
          id: string
          requested_by: string | null
          resume_id: string | null
          run_after: string
          started_at: string | null
          status: Database["public"]["Enums"]["ai_job_status"]
          unit_id: string | null
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "ai_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      classify_region: {
        Args: { declared: string }
        Returns: {
          region_id: string
          status: Database["public"]["Enums"]["region_status"]
        }[]
      }
      demo_mode: { Args: Record<PropertyKey, never>; Returns: boolean }
      demo_restore: { Args: { p_data: Json }; Returns: Json }
      duplicate_job: { Args: { p_job_id: string }; Returns: string }
      link_inbound_resume: {
        Args: {
          p_email: string
          p_name: string
          p_phone: string
          p_position: string
          p_region: string
          p_resume: string
        }
        Returns: {
          candidate_id: string
          current_key: string
          final_key: string
          outcome: string
        }[]
      }
      move_application: {
        Args: { p_application: string; p_reason?: string; p_stage: string }
        Returns: undefined
      }
      recruitment_metrics: {
        Args: { p_since?: string; p_unit?: string }
        Returns: Json
      }
      register_candidate: {
        Args: {
          p_desired_position: string
          p_email: string
          p_full_name: string
          p_phone: string
          p_region_declared: string
        }
        Returns: {
          candidate_id: string
          outcome: string
          region_status: Database["public"]["Enums"]["region_status"]
        }[]
      }
      register_inbound_message: {
        Args: {
          p_attachments: number
          p_channel: Database["public"]["Enums"]["document_channel"]
          p_external_id: string
          p_form?: Json
          p_received_at: string
          p_sender: string
          p_subject: string
        }
        Returns: {
          already_received: boolean
          message_id: string
        }[]
      }
      register_inbound_resume: {
        Args: {
          p_filename: string
          p_index: number
          p_message: string
          p_mime: string
          p_reason: string
          p_sha256: string
          p_size: number
          p_status: Database["public"]["Enums"]["processing_status"]
          p_storage_key: string
        }
        Returns: {
          outcome: string
          resume_id: string
        }[]
      }
      register_resume: {
        Args: {
          p_candidate_id: string
          p_make_current: boolean
          p_original_filename: string
          p_sha256: string
          p_storage_key: string
        }
        Returns: string
      }
      request_ai_analysis: {
        Args: {
          p_target: string
          p_type: Database["public"]["Enums"]["ai_analysis_type"]
        }
        Returns: string
      }
      resolve_inbound_attention: {
        Args: { p_resume: string }
        Returns: undefined
      }
      unit_team: {
        Args: { p_unit: string }
        Returns: {
          active: boolean
          full_name: string
          id: string
        }[]
      }
    }
    Enums: {
      ai_analysis_status: "sucesso" | "erro"
      ai_analysis_type: "extracao" | "compatibilidade"
      ai_job_status: "pendente" | "processando" | "concluido" | "erro"
      availability_source: "regiao" | "manual"
      availability_status: "ativo" | "revogado"
      document_channel: "whatsapp" | "email" | "upload"
      education_level:
        | "fundamental_incompleto"
        | "fundamental_completo"
        | "medio_incompleto"
        | "medio_completo"
        | "tecnico"
        | "superior_incompleto"
        | "superior_completo"
      interview_status: "marcada" | "realizada" | "cancelada" | "faltou"
      job_close_reason: "preenchida" | "cancelada" | "outro"
      job_status: "rascunho" | "aberta" | "pausada" | "encerrada"
      note_kind: "observacao" | "avaliacao" | "anotacao_privada"
      processing_status:
        | "recebido"
        | "armazenado"
        | "processando"
        | "processado"
        | "analisado"
        | "erro"
        | "sem_documento"
        | "rejeitado"
      region_status:
        | "identificada"
        | "ambigua"
        | "nao_identificada"
        | "revisada"
      stage_outcome: "em_andamento" | "aprovado" | "reprovado" | "desistente"
      storage_provider: "google_drive" | "supabase_storage"
      user_role: "admin_geral" | "admin_unidade" | "rh"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      ai_analysis_status: ["sucesso", "erro"],
      ai_analysis_type: ["extracao", "compatibilidade"],
      ai_job_status: ["pendente", "processando", "concluido", "erro"],
      availability_source: ["regiao", "manual"],
      availability_status: ["ativo", "revogado"],
      document_channel: ["whatsapp", "email", "upload"],
      education_level: [
        "fundamental_incompleto",
        "fundamental_completo",
        "medio_incompleto",
        "medio_completo",
        "tecnico",
        "superior_incompleto",
        "superior_completo",
      ],
      interview_status: ["marcada", "realizada", "cancelada", "faltou"],
      job_close_reason: ["preenchida", "cancelada", "outro"],
      job_status: ["rascunho", "aberta", "pausada", "encerrada"],
      note_kind: ["observacao", "avaliacao", "anotacao_privada"],
      processing_status: [
        "recebido",
        "armazenado",
        "processando",
        "processado",
        "analisado",
        "erro",
        "sem_documento",
        "rejeitado",
      ],
      region_status: [
        "identificada",
        "ambigua",
        "nao_identificada",
        "revisada",
      ],
      stage_outcome: ["em_andamento", "aprovado", "reprovado", "desistente"],
      storage_provider: ["google_drive", "supabase_storage"],
      user_role: ["admin_geral", "admin_unidade", "rh"],
    },
  },
} as const
