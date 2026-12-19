export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      activities: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          key: string
          organization_type:
            | Database["public"]["Enums"]["organization_type"]
            | null
          persona_type: Database["public"]["Enums"]["persona_type"] | null
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          key: string
          organization_type?:
            | Database["public"]["Enums"]["organization_type"]
            | null
          persona_type?: Database["public"]["Enums"]["persona_type"] | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          key?: string
          organization_type?:
            | Database["public"]["Enums"]["organization_type"]
            | null
          persona_type?: Database["public"]["Enums"]["persona_type"] | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      admin_cases: {
        Row: {
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          created_by: string
          details: string
          id: string
          organization_id: string | null
          subject_type: string
          title: string
          user_id: string | null
        }
        Insert: {
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by: string
          details: string
          id?: string
          organization_id?: string | null
          subject_type: string
          title: string
          user_id?: string | null
        }
        Update: {
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string
          details?: string
          id?: string
          organization_id?: string | null
          subject_type?: string
          title?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_cases_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_cases_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_cases_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_follow_ups: {
        Row: {
          action_type: Database["public"]["Enums"]["admin_follow_up_type"]
          assigned_to: string | null
          completed_at: string | null
          completed_by: string | null
          due_at: string | null
          id: string
          logged_at: string
          logged_by: string
          organization_id: string | null
          outcome: string
          subject_type: string
          user_id: string | null
        }
        Insert: {
          action_type: Database["public"]["Enums"]["admin_follow_up_type"]
          assigned_to?: string | null
          completed_at?: string | null
          completed_by?: string | null
          due_at?: string | null
          id?: string
          logged_at?: string
          logged_by: string
          organization_id?: string | null
          outcome: string
          subject_type: string
          user_id?: string | null
        }
        Update: {
          action_type?: Database["public"]["Enums"]["admin_follow_up_type"]
          assigned_to?: string | null
          completed_at?: string | null
          completed_by?: string | null
          due_at?: string | null
          id?: string
          logged_at?: string
          logged_by?: string
          organization_id?: string | null
          outcome?: string
          subject_type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_follow_ups_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_follow_ups_completed_by_fkey"
            columns: ["completed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_follow_ups_logged_by_fkey"
            columns: ["logged_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_follow_ups_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_follow_ups_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_notes: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          organization_id: string | null
          subject_type: string
          user_id: string | null
        }
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          organization_id?: string | null
          subject_type: string
          user_id?: string | null
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          organization_id?: string | null
          subject_type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_notes_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_notes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_notes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_permissions: {
        Row: {
          action: string
          created_at: string
          description: string
          is_active: boolean
          is_system: boolean
          key: string
          resource: string
          sort_order: number
        }
        Insert: {
          action: string
          created_at?: string
          description: string
          is_active?: boolean
          is_system?: boolean
          key: string
          resource: string
          sort_order: number
        }
        Update: {
          action?: string
          created_at?: string
          description?: string
          is_active?: boolean
          is_system?: boolean
          key?: string
          resource?: string
          sort_order?: number
        }
        Relationships: []
      }
      admin_role_assignments: {
        Row: {
          assigned_by: string | null
          created_at: string
          deactivated_at: string | null
          deactivated_by: string | null
          deactivation_kind:
            | Database["public"]["Enums"]["admin_deactivation_kind"]
            | null
          id: string
          is_active: boolean
          legacy_grant_id: string | null
          role_id: string
          scope_branch_id: string | null
          scope_organization_id: string | null
          scope_type: Database["public"]["Enums"]["admin_scope_type"]
          scope_user_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          assigned_by?: string | null
          created_at?: string
          deactivated_at?: string | null
          deactivated_by?: string | null
          deactivation_kind?:
            | Database["public"]["Enums"]["admin_deactivation_kind"]
            | null
          id?: string
          is_active?: boolean
          legacy_grant_id?: string | null
          role_id: string
          scope_branch_id?: string | null
          scope_organization_id?: string | null
          scope_type?: Database["public"]["Enums"]["admin_scope_type"]
          scope_user_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          assigned_by?: string | null
          created_at?: string
          deactivated_at?: string | null
          deactivated_by?: string | null
          deactivation_kind?:
            | Database["public"]["Enums"]["admin_deactivation_kind"]
            | null
          id?: string
          is_active?: boolean
          legacy_grant_id?: string | null
          role_id?: string
          scope_branch_id?: string | null
          scope_organization_id?: string | null
          scope_type?: Database["public"]["Enums"]["admin_scope_type"]
          scope_user_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_role_assignments_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_role_assignments_deactivated_by_fkey"
            columns: ["deactivated_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_role_assignments_legacy_grant_id_fkey"
            columns: ["legacy_grant_id"]
            isOneToOne: true
            referencedRelation: "platform_role_grants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_role_assignments_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "admin_roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_role_assignments_scope_branch_id_fkey"
            columns: ["scope_branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_role_assignments_scope_organization_id_fkey"
            columns: ["scope_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_role_assignments_scope_user_id_fkey"
            columns: ["scope_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_role_assignments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_role_permissions: {
        Row: {
          created_at: string
          granted_by: string | null
          is_locked: boolean
          permission_key: string
          role_id: string
        }
        Insert: {
          created_at?: string
          granted_by?: string | null
          is_locked?: boolean
          permission_key: string
          role_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          is_locked?: boolean
          permission_key?: string
          role_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_role_permissions_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_role_permissions_permission_key_fkey"
            columns: ["permission_key"]
            isOneToOne: false
            referencedRelation: "admin_permissions"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "admin_role_permissions_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "admin_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_roles: {
        Row: {
          archived_at: string | null
          created_at: string
          created_by: string | null
          description: string
          id: string
          is_system: boolean
          key: string
          name: string
          rank: number
          scope_type: Database["public"]["Enums"]["admin_scope_type"]
          status: Database["public"]["Enums"]["admin_role_status"]
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          is_system?: boolean
          key: string
          name: string
          rank: number
          scope_type?: Database["public"]["Enums"]["admin_scope_type"]
          status?: Database["public"]["Enums"]["admin_role_status"]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          is_system?: boolean
          key?: string
          name?: string
          rank?: number
          scope_type?: Database["public"]["Enums"]["admin_scope_type"]
          status?: Database["public"]["Enums"]["admin_role_status"]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_roles_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_roles_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_suspensions: {
        Row: {
          id: string
          organization_id: string | null
          previous_status: string
          reason: string
          restore_reason: string | null
          restored_at: string | null
          restored_by: string | null
          subject_type: string
          suspended_at: string
          suspended_by: string
          user_id: string | null
        }
        Insert: {
          id?: string
          organization_id?: string | null
          previous_status: string
          reason: string
          restore_reason?: string | null
          restored_at?: string | null
          restored_by?: string | null
          subject_type: string
          suspended_at?: string
          suspended_by: string
          user_id?: string | null
        }
        Update: {
          id?: string
          organization_id?: string | null
          previous_status?: string
          reason?: string
          restore_reason?: string | null
          restored_at?: string | null
          restored_by?: string | null
          subject_type?: string
          suspended_at?: string
          suspended_by?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_suspensions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_suspensions_restored_by_fkey"
            columns: ["restored_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_suspensions_suspended_by_fkey"
            columns: ["suspended_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_suspensions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_contacts: {
        Row: {
          assignment_id: string
          contact_name: string | null
          created_at: string
          email: string | null
          organization_id: string
          phone_e164: string | null
          source: string
        }
        Insert: {
          assignment_id: string
          contact_name?: string | null
          created_at?: string
          email?: string | null
          organization_id: string
          phone_e164?: string | null
          source: string
        }
        Update: {
          assignment_id?: string
          contact_name?: string | null
          created_at?: string
          email?: string | null
          organization_id?: string
          phone_e164?: string | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignment_contacts_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: true
            referencedRelation: "job_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_contacts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_role: Database["public"]["Enums"]["platform_role"] | null
          actor_user_id: string | null
          created_at: string
          id: string
          metadata: Json
          organization_id: string | null
          subject_id: string | null
          subject_type: string
        }
        Insert: {
          action: string
          actor_role?: Database["public"]["Enums"]["platform_role"] | null
          actor_user_id?: string | null
          created_at?: string
          id?: string
          metadata?: Json
          organization_id?: string | null
          subject_id?: string | null
          subject_type: string
        }
        Update: {
          action?: string
          actor_role?: Database["public"]["Enums"]["platform_role"] | null
          actor_user_id?: string | null
          created_at?: string
          id?: string
          metadata?: Json
          organization_id?: string | null
          subject_id?: string | null
          subject_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_user_id_fkey"
            columns: ["actor_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_log_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      avatar_uploads: {
        Row: {
          content_type: string
          created_at: string
          id: string
          object_key: string
          owner_user_id: string
          purpose: string
          state: Database["public"]["Enums"]["professional_asset_state"]
          updated_at: string
        }
        Insert: {
          content_type: string
          created_at?: string
          id?: string
          object_key: string
          owner_user_id: string
          purpose?: string
          state?: Database["public"]["Enums"]["professional_asset_state"]
          updated_at?: string
        }
        Update: {
          content_type?: string
          created_at?: string
          id?: string
          object_key?: string
          owner_user_id?: string
          purpose?: string
          state?: Database["public"]["Enums"]["professional_asset_state"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "avatar_uploads_owner_user_id_fkey"
            columns: ["owner_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      branches: {
        Row: {
          address_ar: string | null
          address_en: string | null
          city_custom_name: string | null
          city_key: string | null
          created_at: string
          deleted_at: string | null
          governorate_key: string | null
          id: string
          is_active: boolean
          locality_id: string | null
          name: string
          name_ar: string | null
          name_en: string | null
          organization_id: string
          public_identity: Json | null
          timezone: string | null
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          address_ar?: string | null
          address_en?: string | null
          city_custom_name?: string | null
          city_key?: string | null
          created_at?: string
          deleted_at?: string | null
          governorate_key?: string | null
          id?: string
          is_active?: boolean
          locality_id?: string | null
          name: string
          name_ar?: string | null
          name_en?: string | null
          organization_id: string
          public_identity?: Json | null
          timezone?: string | null
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          address_ar?: string | null
          address_en?: string | null
          city_custom_name?: string | null
          city_key?: string | null
          created_at?: string
          deleted_at?: string | null
          governorate_key?: string | null
          id?: string
          is_active?: boolean
          locality_id?: string | null
          name?: string
          name_ar?: string | null
          name_en?: string | null
          organization_id?: string
          public_identity?: Json | null
          timezone?: string | null
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "branches_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "branches_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      business_addresses: {
        Row: {
          apartment: string | null
          area_key: string
          branch_id: string
          building: string | null
          created_at: string
          district: string | null
          floor: string | null
          governorate_key: string
          id: string
          kind: string
          landmark: string | null
          latitude: number | null
          location_source: string
          longitude: number | null
          nickname: string | null
          organization_id: string
          street: string | null
          updated_at: string
        }
        Insert: {
          apartment?: string | null
          area_key: string
          branch_id: string
          building?: string | null
          created_at?: string
          district?: string | null
          floor?: string | null
          governorate_key: string
          id: string
          kind?: string
          landmark?: string | null
          latitude?: number | null
          location_source?: string
          longitude?: number | null
          nickname?: string | null
          organization_id: string
          street?: string | null
          updated_at?: string
        }
        Update: {
          apartment?: string | null
          area_key?: string
          branch_id?: string
          building?: string | null
          created_at?: string
          district?: string | null
          floor?: string | null
          governorate_key?: string
          id?: string
          kind?: string
          landmark?: string | null
          latitude?: number | null
          location_source?: string
          longitude?: number | null
          nickname?: string | null
          organization_id?: string
          street?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      business_creation_drafts: {
        Row: {
          activity_type: string | null
          city: string | null
          city_custom_name: string | null
          completed_at: string | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          description: string | null
          detailed_address: string | null
          display_name: string | null
          facebook_url: string | null
          governorate: string | null
          id: string
          instagram_url: string | null
          legal_name: string | null
          org_type: Database["public"]["Enums"]["organization_type"] | null
          organization_id: string | null
          primary_branch_name: string | null
          tiktok_url: string | null
          updated_at: string
          user_id: string
          website_url: string | null
        }
        Insert: {
          activity_type?: string | null
          city?: string | null
          city_custom_name?: string | null
          completed_at?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          description?: string | null
          detailed_address?: string | null
          display_name?: string | null
          facebook_url?: string | null
          governorate?: string | null
          id?: string
          instagram_url?: string | null
          legal_name?: string | null
          org_type?: Database["public"]["Enums"]["organization_type"] | null
          organization_id?: string | null
          primary_branch_name?: string | null
          tiktok_url?: string | null
          updated_at?: string
          user_id: string
          website_url?: string | null
        }
        Update: {
          activity_type?: string | null
          city?: string | null
          city_custom_name?: string | null
          completed_at?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          description?: string | null
          detailed_address?: string | null
          display_name?: string | null
          facebook_url?: string | null
          governorate?: string | null
          id?: string
          instagram_url?: string | null
          legal_name?: string | null
          org_type?: Database["public"]["Enums"]["organization_type"] | null
          organization_id?: string | null
          primary_branch_name?: string | null
          tiktok_url?: string | null
          updated_at?: string
          user_id?: string
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_creation_drafts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_creation_drafts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      business_onboarding: {
        Row: {
          city: string | null
          completed_at: string | null
          created_at: string
          description: string | null
          display_name: string | null
          governorate: string | null
          legal_name: string | null
          org_type: Database["public"]["Enums"]["organization_type"] | null
          organization_id: string | null
          owner_confirmed: boolean
          primary_branch_name: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          city?: string | null
          completed_at?: string | null
          created_at?: string
          description?: string | null
          display_name?: string | null
          governorate?: string | null
          legal_name?: string | null
          org_type?: Database["public"]["Enums"]["organization_type"] | null
          organization_id?: string | null
          owner_confirmed?: boolean
          primary_branch_name?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          city?: string | null
          completed_at?: string | null
          created_at?: string
          description?: string | null
          display_name?: string | null
          governorate?: string | null
          legal_name?: string | null
          org_type?: Database["public"]["Enums"]["organization_type"] | null
          organization_id?: string | null
          owner_confirmed?: boolean
          primary_branch_name?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_onboarding_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_onboarding_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      business_verification_documents: {
        Row: {
          content_type: string
          created_at: string
          created_by: string
          doc_type: string
          file_name: string
          id: string
          object_key: string
          organization_id: string
          size_bytes: number
          state: string
          submission_id: string | null
        }
        Insert: {
          content_type: string
          created_at?: string
          created_by: string
          doc_type: string
          file_name: string
          id?: string
          object_key: string
          organization_id: string
          size_bytes: number
          state?: string
          submission_id?: string | null
        }
        Update: {
          content_type?: string
          created_at?: string
          created_by?: string
          doc_type?: string
          file_name?: string
          id?: string
          object_key?: string
          organization_id?: string
          size_bytes?: number
          state?: string
          submission_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_verification_documents_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_verification_documents_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_verification_documents_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "business_verification_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      business_verification_submissions: {
        Row: {
          id: string
          note: string | null
          organization_id: string
          round: number
          submitted_at: string
          submitted_by: string
          verification_id: string
        }
        Insert: {
          id?: string
          note?: string | null
          organization_id: string
          round: number
          submitted_at?: string
          submitted_by: string
          verification_id: string
        }
        Update: {
          id?: string
          note?: string | null
          organization_id?: string
          round?: number
          submitted_at?: string
          submitted_by?: string
          verification_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_verification_submissions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_verification_submissions_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_verification_submissions_verification_id_fkey"
            columns: ["verification_id"]
            isOneToOne: false
            referencedRelation: "verifications"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_receipts: {
        Row: {
          accepted_at: string
          consent_type: Database["public"]["Enums"]["consent_type"]
          id: string
          locale: string
          user_id: string
          version: string
        }
        Insert: {
          accepted_at?: string
          consent_type: Database["public"]["Enums"]["consent_type"]
          id?: string
          locale: string
          user_id: string
          version: string
        }
        Update: {
          accepted_at?: string
          consent_type?: Database["public"]["Enums"]["consent_type"]
          id?: string
          locale?: string
          user_id?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "consent_receipts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      contacts: {
        Row: {
          channel: Database["public"]["Enums"]["contact_channel"]
          created_at: string
          id: string
          is_primary: boolean
          is_verified: boolean
          updated_at: string
          user_id: string
          value: string
          verified_at: string | null
        }
        Insert: {
          channel: Database["public"]["Enums"]["contact_channel"]
          created_at?: string
          id?: string
          is_primary?: boolean
          is_verified?: boolean
          updated_at?: string
          user_id: string
          value: string
          verified_at?: string | null
        }
        Update: {
          channel?: Database["public"]["Enums"]["contact_channel"]
          created_at?: string
          id?: string
          is_primary?: boolean
          is_verified?: boolean
          updated_at?: string
          user_id?: string
          value?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contacts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_read_state: {
        Row: {
          conversation_id: string
          id: string
          last_read_at: string
          user_id: string
        }
        Insert: {
          conversation_id: string
          id?: string
          last_read_at: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          id?: string
          last_read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_read_state_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_read_state_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          created_by: string
          id: string
          last_message_at: string | null
          requester_org_id: string
          subject_id: string
          subject_type: string
          supplier_org_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          last_message_at?: string | null
          requester_org_id: string
          subject_id: string
          subject_type: string
          supplier_org_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          last_message_at?: string | null
          requester_org_id?: string
          subject_id?: string
          subject_type?: string
          supplier_org_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_requester_org_id_fkey"
            columns: ["requester_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_supplier_org_id_fkey"
            columns: ["supplier_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          archived_at: string | null
          assigned_membership_id: string | null
          branch_id: string | null
          created_at: string
          created_by: string
          customer_type: Database["public"]["Enums"]["customer_type"]
          display_name: string
          email: string | null
          email_normalized: string | null
          id: string
          locality_id: string | null
          location_summary: string | null
          organization_id: string
          preferred_language: string | null
          primary_phone: string | null
          primary_phone_e164: string | null
          source: Database["public"]["Enums"]["sales_source"] | null
          status: Database["public"]["Enums"]["customer_status"]
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          assigned_membership_id?: string | null
          branch_id?: string | null
          created_at?: string
          created_by: string
          customer_type?: Database["public"]["Enums"]["customer_type"]
          display_name: string
          email?: string | null
          email_normalized?: string | null
          id?: string
          locality_id?: string | null
          location_summary?: string | null
          organization_id: string
          preferred_language?: string | null
          primary_phone?: string | null
          primary_phone_e164?: string | null
          source?: Database["public"]["Enums"]["sales_source"] | null
          status?: Database["public"]["Enums"]["customer_status"]
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          assigned_membership_id?: string | null
          branch_id?: string | null
          created_at?: string
          created_by?: string
          customer_type?: Database["public"]["Enums"]["customer_type"]
          display_name?: string
          email?: string | null
          email_normalized?: string | null
          id?: string
          locality_id?: string | null
          location_summary?: string | null
          organization_id?: string
          preferred_language?: string | null
          primary_phone?: string | null
          primary_phone_e164?: string | null
          source?: Database["public"]["Enums"]["sales_source"] | null
          status?: Database["public"]["Enums"]["customer_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customers_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_customers_assignee"
            columns: ["organization_id", "assigned_membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_customers_branch"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
        ]
      }
      dashboard_kpi_layouts: {
        Row: {
          card_order: Database["public"]["Enums"]["dashboard_kpi_card_key"][]
          id: string
          membership_id: string | null
          organization_id: string
          surface: string
          updated_at: string
          updated_by: string
        }
        Insert: {
          card_order: Database["public"]["Enums"]["dashboard_kpi_card_key"][]
          id?: string
          membership_id?: string | null
          organization_id: string
          surface?: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          card_order?: Database["public"]["Enums"]["dashboard_kpi_card_key"][]
          id?: string
          membership_id?: string | null
          organization_id?: string
          surface?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "dashboard_kpi_layouts_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dashboard_kpi_layouts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dashboard_kpi_layouts_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
        ]
      }
      follow_up_tasks: {
        Row: {
          assigned_membership_id: string
          branch_id: string | null
          completed_at: string | null
          created_at: string
          created_by: string
          customer_id: string | null
          description: string | null
          due_at: string | null
          id: string
          lead_id: string | null
          organization_id: string
          priority: Database["public"]["Enums"]["sales_priority"]
          status: Database["public"]["Enums"]["follow_up_status"]
          title: string
          updated_at: string
          version: number
        }
        Insert: {
          assigned_membership_id: string
          branch_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by: string
          customer_id?: string | null
          description?: string | null
          due_at?: string | null
          id?: string
          lead_id?: string | null
          organization_id: string
          priority?: Database["public"]["Enums"]["sales_priority"]
          status?: Database["public"]["Enums"]["follow_up_status"]
          title: string
          updated_at?: string
          version?: number
        }
        Update: {
          assigned_membership_id?: string
          branch_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string
          customer_id?: string | null
          description?: string | null
          due_at?: string | null
          id?: string
          lead_id?: string | null
          organization_id?: string
          priority?: Database["public"]["Enums"]["sales_priority"]
          status?: Database["public"]["Enums"]["follow_up_status"]
          title?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_follow_up_assignee"
            columns: ["organization_id", "assigned_membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_follow_up_branch"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_follow_up_customer"
            columns: ["organization_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_follow_up_lead"
            columns: ["organization_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_follow_up_lead"
            columns: ["organization_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "sales_my_open_leads"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "follow_up_tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follow_up_tasks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      individual_onboarding: {
        Row: {
          consumer_budget: string | null
          consumer_city: string | null
          consumer_completed_at: string | null
          consumer_governorate: string | null
          consumer_intent: string | null
          consumer_interests: string[] | null
          created_at: string
          prof_additional_services: string[] | null
          prof_availability: string | null
          prof_city: string | null
          prof_concrete_type: Database["public"]["Enums"]["persona_type"] | null
          prof_governorate: string | null
          prof_max_travel_km: number | null
          prof_offers_remote: boolean
          prof_service_areas: string[] | null
          prof_services: string[] | null
          prof_specialization: string | null
          prof_years_experience: number | null
          professional_completed_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          consumer_budget?: string | null
          consumer_city?: string | null
          consumer_completed_at?: string | null
          consumer_governorate?: string | null
          consumer_intent?: string | null
          consumer_interests?: string[] | null
          created_at?: string
          prof_additional_services?: string[] | null
          prof_availability?: string | null
          prof_city?: string | null
          prof_concrete_type?:
            | Database["public"]["Enums"]["persona_type"]
            | null
          prof_governorate?: string | null
          prof_max_travel_km?: number | null
          prof_offers_remote?: boolean
          prof_service_areas?: string[] | null
          prof_services?: string[] | null
          prof_specialization?: string | null
          prof_years_experience?: number | null
          professional_completed_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          consumer_budget?: string | null
          consumer_city?: string | null
          consumer_completed_at?: string | null
          consumer_governorate?: string | null
          consumer_intent?: string | null
          consumer_interests?: string[] | null
          created_at?: string
          prof_additional_services?: string[] | null
          prof_availability?: string | null
          prof_city?: string | null
          prof_concrete_type?:
            | Database["public"]["Enums"]["persona_type"]
            | null
          prof_governorate?: string | null
          prof_max_travel_km?: number | null
          prof_offers_remote?: boolean
          prof_service_areas?: string[] | null
          prof_services?: string[] | null
          prof_specialization?: string | null
          prof_years_experience?: number | null
          professional_completed_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "individual_onboarding_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      job_applications: {
        Row: {
          applicant_user_id: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          id: string
          job_id: string
          note: string | null
          status: Database["public"]["Enums"]["job_application_status"]
          updated_at: string
        }
        Insert: {
          applicant_user_id: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          id?: string
          job_id: string
          note?: string | null
          status?: Database["public"]["Enums"]["job_application_status"]
          updated_at?: string
        }
        Update: {
          applicant_user_id?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          id?: string
          job_id?: string
          note?: string | null
          status?: Database["public"]["Enums"]["job_application_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_applications_applicant_user_id_fkey"
            columns: ["applicant_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_applications_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_assignments: {
        Row: {
          agreed_amount: number
          agreed_currency: string
          application_id: string
          cancellation_reason: string | null
          cancelled_at: string | null
          completed_at: string | null
          created_at: string
          id: string
          installer_user_id: string
          job_id: string
          last_progress_at: string | null
          latest_progress_percent: number
          poster_org_id: string
          started_at: string | null
          status: Database["public"]["Enums"]["job_assignment_status"]
          updated_at: string
          version: number
        }
        Insert: {
          agreed_amount: number
          agreed_currency?: string
          application_id: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          installer_user_id: string
          job_id: string
          last_progress_at?: string | null
          latest_progress_percent?: number
          poster_org_id: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["job_assignment_status"]
          updated_at?: string
          version?: number
        }
        Update: {
          agreed_amount?: number
          agreed_currency?: string
          application_id?: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          installer_user_id?: string
          job_id?: string
          last_progress_at?: string | null
          latest_progress_percent?: number
          poster_org_id?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["job_assignment_status"]
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "job_assignments_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "job_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_assignments_installer_user_id_fkey"
            columns: ["installer_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_assignments_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_assignments_poster_org_id_fkey"
            columns: ["poster_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      job_progress_updates: {
        Row: {
          assignment_id: string
          author_user_id: string
          created_at: string
          id: string
          note: string | null
          progress_percent: number
          stage: string | null
        }
        Insert: {
          assignment_id: string
          author_user_id: string
          created_at?: string
          id?: string
          note?: string | null
          progress_percent: number
          stage?: string | null
        }
        Update: {
          assignment_id?: string
          author_user_id?: string
          created_at?: string
          id?: string
          note?: string | null
          progress_percent?: number
          stage?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_progress_updates_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "job_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_progress_updates_author_user_id_fkey"
            columns: ["author_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      job_review_moderations: {
        Row: {
          acted_by: string
          action: string
          created_at: string
          id: string
          reason: string
          review_id: string
          seq: number
        }
        Insert: {
          acted_by: string
          action: string
          created_at?: string
          id?: string
          reason: string
          review_id: string
          seq?: never
        }
        Update: {
          acted_by?: string
          action?: string
          created_at?: string
          id?: string
          reason?: string
          review_id?: string
          seq?: never
        }
        Relationships: [
          {
            foreignKeyName: "job_review_moderations_acted_by_fkey"
            columns: ["acted_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_review_moderations_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "job_reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      job_reviews: {
        Row: {
          assignment_id: string
          comment: string | null
          created_at: string
          id: string
          installer_user_id: string
          poster_org_id: string
          rating: number
          submitted_by: string
        }
        Insert: {
          assignment_id: string
          comment?: string | null
          created_at?: string
          id?: string
          installer_user_id: string
          poster_org_id: string
          rating: number
          submitted_by: string
        }
        Update: {
          assignment_id?: string
          comment?: string | null
          created_at?: string
          id?: string
          installer_user_id?: string
          poster_org_id?: string
          rating?: number
          submitted_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_reviews_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: true
            referencedRelation: "job_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_reviews_installer_user_id_fkey"
            columns: ["installer_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_reviews_poster_org_id_fkey"
            columns: ["poster_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_reviews_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      job_work_contacts: {
        Row: {
          contact_email: string | null
          contact_name: string | null
          contact_phone_e164: string | null
          created_at: string
          job_id: string
          updated_at: string
        }
        Insert: {
          contact_email?: string | null
          contact_name?: string | null
          contact_phone_e164?: string | null
          created_at?: string
          job_id: string
          updated_at?: string
        }
        Update: {
          contact_email?: string | null
          contact_name?: string | null
          contact_phone_e164?: string | null
          created_at?: string
          job_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_work_contacts_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: true
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          city: string | null
          city_key: string | null
          closed_at: string | null
          created_at: string
          created_by: string
          description: string | null
          ends_by: string | null
          expected_duration_days: number | null
          governorate: string | null
          governorate_key: string | null
          id: string
          offered_amount: number
          offered_currency: string
          poster_branch_id: string | null
          poster_org_id: string
          published_at: string | null
          required_specialty_id: string | null
          site_address: string | null
          starts_on: string | null
          status: Database["public"]["Enums"]["job_status"]
          title: string
          trade_id: string
          updated_at: string
          version: number
        }
        Insert: {
          city?: string | null
          city_key?: string | null
          closed_at?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          ends_by?: string | null
          expected_duration_days?: number | null
          governorate?: string | null
          governorate_key?: string | null
          id?: string
          offered_amount: number
          offered_currency?: string
          poster_branch_id?: string | null
          poster_org_id: string
          published_at?: string | null
          required_specialty_id?: string | null
          site_address?: string | null
          starts_on?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          title: string
          trade_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          city?: string | null
          city_key?: string | null
          closed_at?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          ends_by?: string | null
          expected_duration_days?: number | null
          governorate?: string | null
          governorate_key?: string | null
          id?: string
          offered_amount?: number
          offered_currency?: string
          poster_branch_id?: string | null
          poster_org_id?: string
          published_at?: string | null
          required_specialty_id?: string | null
          site_address?: string | null
          starts_on?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          title?: string
          trade_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_jobs_poster_branch"
            columns: ["poster_org_id", "poster_branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_jobs_required_specialty"
            columns: ["trade_id", "required_specialty_id"]
            isOneToOne: false
            referencedRelation: "trade_specialties"
            referencedColumns: ["trade_id", "id"]
          },
          {
            foreignKeyName: "jobs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_poster_org_id_fkey"
            columns: ["poster_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "trades"
            referencedColumns: ["id"]
          },
        ]
      }
      known_devices: {
        Row: {
          device_id: string
          first_seen_at: string
          last_seen_at: string
          last_session_id: string | null
          user_agent: string
          user_id: string
        }
        Insert: {
          device_id: string
          first_seen_at?: string
          last_seen_at?: string
          last_session_id?: string | null
          user_agent?: string
          user_id: string
        }
        Update: {
          device_id?: string
          first_seen_at?: string
          last_seen_at?: string
          last_session_id?: string | null
          user_agent?: string
          user_id?: string
        }
        Relationships: []
      }
      leads: {
        Row: {
          assigned_membership_id: string | null
          branch_id: string | null
          closed_at: string | null
          created_at: string
          created_by: string
          customer_id: string | null
          id: string
          lost_reason: string | null
          next_follow_up_at: string | null
          organization_id: string
          priority: Database["public"]["Enums"]["sales_priority"]
          source: Database["public"]["Enums"]["sales_source"] | null
          stage: Database["public"]["Enums"]["lead_stage"]
          status: Database["public"]["Enums"]["lead_status"]
          title: string
          updated_at: string
          version: number
        }
        Insert: {
          assigned_membership_id?: string | null
          branch_id?: string | null
          closed_at?: string | null
          created_at?: string
          created_by: string
          customer_id?: string | null
          id?: string
          lost_reason?: string | null
          next_follow_up_at?: string | null
          organization_id: string
          priority?: Database["public"]["Enums"]["sales_priority"]
          source?: Database["public"]["Enums"]["sales_source"] | null
          stage?: Database["public"]["Enums"]["lead_stage"]
          status?: Database["public"]["Enums"]["lead_status"]
          title: string
          updated_at?: string
          version?: number
        }
        Update: {
          assigned_membership_id?: string | null
          branch_id?: string | null
          closed_at?: string | null
          created_at?: string
          created_by?: string
          customer_id?: string | null
          id?: string
          lost_reason?: string | null
          next_follow_up_at?: string | null
          organization_id?: string
          priority?: Database["public"]["Enums"]["sales_priority"]
          source?: Database["public"]["Enums"]["sales_source"] | null
          stage?: Database["public"]["Enums"]["lead_stage"]
          status?: Database["public"]["Enums"]["lead_status"]
          title?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_leads_assignee"
            columns: ["organization_id", "assigned_membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_leads_branch"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_leads_customer"
            columns: ["organization_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "leads_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_attribute_definitions: {
        Row: {
          created_at: string
          data_type: string
          display_unit_ar: string | null
          display_unit_en: string | null
          id: string
          is_active: boolean
          key: string
          name_ar: string
          name_en: string
          unit_kind: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          data_type: string
          display_unit_ar?: string | null
          display_unit_en?: string | null
          id?: string
          is_active?: boolean
          key: string
          name_ar: string
          name_en: string
          unit_kind?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          data_type?: string
          display_unit_ar?: string | null
          display_unit_en?: string | null
          id?: string
          is_active?: boolean
          key?: string
          name_ar?: string
          name_en?: string
          unit_kind?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      marketplace_attribute_options: {
        Row: {
          attribute_id: string
          created_at: string
          id: string
          is_active: boolean
          key: string
          name_ar: string
          name_en: string
          sort_order: number
          swatch_hex: string | null
          updated_at: string
        }
        Insert: {
          attribute_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          key: string
          name_ar: string
          name_en: string
          sort_order?: number
          swatch_hex?: string | null
          updated_at?: string
        }
        Update: {
          attribute_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          key?: string
          name_ar?: string
          name_en?: string
          sort_order?: number
          swatch_hex?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_attribute_options_attribute_id_fkey"
            columns: ["attribute_id"]
            isOneToOne: false
            referencedRelation: "marketplace_attribute_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_categories: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          key: string
          name_ar: string
          name_en: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          key: string
          name_ar: string
          name_en: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          key?: string
          name_ar?: string
          name_en?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      marketplace_delivery_rates: {
        Row: {
          area_key: string | null
          created_at: string
          fee_egp: number | null
          governorate_key: string
          id: string
          seller_organization_id: string
          updated_at: string
        }
        Insert: {
          area_key?: string | null
          created_at?: string
          fee_egp?: number | null
          governorate_key: string
          id?: string
          seller_organization_id: string
          updated_at?: string
        }
        Update: {
          area_key?: string | null
          created_at?: string
          fee_egp?: number | null
          governorate_key?: string
          id?: string
          seller_organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_delivery_rates_seller_organization_id_fkey"
            columns: ["seller_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_image_moderation_events: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          detail: Json
          id: string
          image_id: string
          organization_id: string
          product_id: string
          sequence: number
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          detail?: Json
          id?: string
          image_id: string
          organization_id: string
          product_id: string
          sequence?: never
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          detail?: Json
          id?: string
          image_id?: string
          organization_id?: string
          product_id?: string
          sequence?: never
        }
        Relationships: []
      }
      marketplace_import_assets: {
        Row: {
          byte_size: number | null
          checksum_sha256: string | null
          created_at: string
          file_name: string
          id: string
          image_id: string | null
          job_id: string
          matched_by: string | null
          matched_row_id: string | null
          mime_type: string | null
          object_key: string
          organization_id: string
          sequence: number | null
          sku_key: string | null
          status: string
          storage_bucket: string
          storage_provider: string
        }
        Insert: {
          byte_size?: number | null
          checksum_sha256?: string | null
          created_at?: string
          file_name: string
          id?: string
          image_id?: string | null
          job_id: string
          matched_by?: string | null
          matched_row_id?: string | null
          mime_type?: string | null
          object_key: string
          organization_id: string
          sequence?: number | null
          sku_key?: string | null
          status?: string
          storage_bucket: string
          storage_provider?: string
        }
        Update: {
          byte_size?: number | null
          checksum_sha256?: string | null
          created_at?: string
          file_name?: string
          id?: string
          image_id?: string | null
          job_id?: string
          matched_by?: string | null
          matched_row_id?: string | null
          mime_type?: string | null
          object_key?: string
          organization_id?: string
          sequence?: number | null
          sku_key?: string | null
          status?: string
          storage_bucket?: string
          storage_provider?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_marketplace_import_assets_job"
            columns: ["job_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "marketplace_import_jobs"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "fk_marketplace_import_assets_row"
            columns: ["matched_row_id", "job_id"]
            isOneToOne: false
            referencedRelation: "marketplace_import_rows"
            referencedColumns: ["id", "job_id"]
          },
          {
            foreignKeyName: "marketplace_import_assets_image_id_fkey"
            columns: ["image_id"]
            isOneToOne: false
            referencedRelation: "marketplace_product_images"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_import_errors: {
        Row: {
          asset_id: string | null
          code: string
          created_at: string
          field: string | null
          id: string
          job_id: string
          message: string
          organization_id: string
          row_id: string | null
          row_number: number | null
          sequence: number
          severity: string
        }
        Insert: {
          asset_id?: string | null
          code: string
          created_at?: string
          field?: string | null
          id?: string
          job_id: string
          message: string
          organization_id: string
          row_id?: string | null
          row_number?: number | null
          sequence?: never
          severity: string
        }
        Update: {
          asset_id?: string | null
          code?: string
          created_at?: string
          field?: string | null
          id?: string
          job_id?: string
          message?: string
          organization_id?: string
          row_id?: string | null
          row_number?: number | null
          sequence?: never
          severity?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_marketplace_import_errors_asset"
            columns: ["asset_id", "job_id"]
            isOneToOne: false
            referencedRelation: "marketplace_import_assets"
            referencedColumns: ["id", "job_id"]
          },
          {
            foreignKeyName: "fk_marketplace_import_errors_job"
            columns: ["job_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "marketplace_import_jobs"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "fk_marketplace_import_errors_row"
            columns: ["row_id", "job_id"]
            isOneToOne: false
            referencedRelation: "marketplace_import_rows"
            referencedColumns: ["id", "job_id"]
          },
        ]
      }
      marketplace_import_job_events: {
        Row: {
          actor: string | null
          created_at: string
          from_status: string | null
          id: string
          job_id: string
          note: string | null
          sequence: number
          to_status: string
        }
        Insert: {
          actor?: string | null
          created_at?: string
          from_status?: string | null
          id?: string
          job_id: string
          note?: string | null
          sequence?: never
          to_status: string
        }
        Update: {
          actor?: string | null
          created_at?: string
          from_status?: string | null
          id?: string
          job_id?: string
          note?: string | null
          sequence?: never
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_import_job_events_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "marketplace_import_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_import_jobs: {
        Row: {
          applied_rows: number
          cancelled_at: string | null
          chunk_size: number
          created_at: string
          created_by: string
          errors_dropped: number
          errors_recorded: number
          failed_rows: number
          failure_reason: string | null
          finished_at: string | null
          id: string
          idempotency_key: string
          invalid_rows: number
          lease_expires_at: string | null
          locked_by: string | null
          metadata: Json
          mode: string
          organization_id: string
          source_checksum_sha256: string
          source_file_name: string
          source_format: string
          started_at: string | null
          status: string
          status_changed_at: string
          total_assets: number
          total_rows: number
          updated_at: string
          valid_rows: number
        }
        Insert: {
          applied_rows?: number
          cancelled_at?: string | null
          chunk_size?: number
          created_at?: string
          created_by: string
          errors_dropped?: number
          errors_recorded?: number
          failed_rows?: number
          failure_reason?: string | null
          finished_at?: string | null
          id?: string
          idempotency_key: string
          invalid_rows?: number
          lease_expires_at?: string | null
          locked_by?: string | null
          metadata?: Json
          mode: string
          organization_id: string
          source_checksum_sha256: string
          source_file_name: string
          source_format: string
          started_at?: string | null
          status?: string
          status_changed_at?: string
          total_assets?: number
          total_rows?: number
          updated_at?: string
          valid_rows?: number
        }
        Update: {
          applied_rows?: number
          cancelled_at?: string | null
          chunk_size?: number
          created_at?: string
          created_by?: string
          errors_dropped?: number
          errors_recorded?: number
          failed_rows?: number
          failure_reason?: string | null
          finished_at?: string | null
          id?: string
          idempotency_key?: string
          invalid_rows?: number
          lease_expires_at?: string | null
          locked_by?: string | null
          metadata?: Json
          mode?: string
          organization_id?: string
          source_checksum_sha256?: string
          source_file_name?: string
          source_format?: string
          started_at?: string | null
          status?: string
          status_changed_at?: string
          total_assets?: number
          total_rows?: number
          updated_at?: string
          valid_rows?: number
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_import_jobs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_import_rows: {
        Row: {
          action: string | null
          attempt_count: number
          attributes: Json
          brand: string | null
          created_at: string
          description_ar: string | null
          description_en: string | null
          external_ref: string | null
          id: string
          job_id: string
          name_ar: string | null
          name_en: string | null
          organization_id: string
          price_egp: number | null
          processed_at: string | null
          product_id: string | null
          product_type_key: string | null
          raw: Json
          row_hash: string
          row_number: number
          selling_unit: string | null
          sku: string | null
          status: string
          variant_id: string | null
        }
        Insert: {
          action?: string | null
          attempt_count?: number
          attributes?: Json
          brand?: string | null
          created_at?: string
          description_ar?: string | null
          description_en?: string | null
          external_ref?: string | null
          id?: string
          job_id: string
          name_ar?: string | null
          name_en?: string | null
          organization_id: string
          price_egp?: number | null
          processed_at?: string | null
          product_id?: string | null
          product_type_key?: string | null
          raw: Json
          row_hash: string
          row_number: number
          selling_unit?: string | null
          sku?: string | null
          status?: string
          variant_id?: string | null
        }
        Update: {
          action?: string | null
          attempt_count?: number
          attributes?: Json
          brand?: string | null
          created_at?: string
          description_ar?: string | null
          description_en?: string | null
          external_ref?: string | null
          id?: string
          job_id?: string
          name_ar?: string | null
          name_en?: string | null
          organization_id?: string
          price_egp?: number | null
          processed_at?: string | null
          product_id?: string | null
          product_type_key?: string | null
          raw?: Json
          row_hash?: string
          row_number?: number
          selling_unit?: string | null
          sku?: string | null
          status?: string
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_marketplace_import_rows_job"
            columns: ["job_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "marketplace_import_jobs"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "fk_marketplace_import_rows_product"
            columns: ["product_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "marketplace_products"
            referencedColumns: ["id", "seller_organization_id"]
          },
          {
            foreignKeyName: "fk_marketplace_import_rows_variant"
            columns: ["variant_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "marketplace_product_variants"
            referencedColumns: ["id", "seller_organization_id"]
          },
        ]
      }
      marketplace_inventory_levels: {
        Row: {
          available: number | null
          created_at: string
          location_id: string
          on_hand: number
          reserved: number
          seller_organization_id: string
          updated_at: string
          variant_id: string
        }
        Insert: {
          available?: number | null
          created_at?: string
          location_id: string
          on_hand?: number
          reserved?: number
          seller_organization_id: string
          updated_at?: string
          variant_id: string
        }
        Update: {
          available?: number | null
          created_at?: string
          location_id?: string
          on_hand?: number
          reserved?: number
          seller_organization_id?: string
          updated_at?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_marketplace_levels_location_seller"
            columns: ["location_id", "seller_organization_id"]
            isOneToOne: false
            referencedRelation: "marketplace_stock_locations"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "fk_marketplace_levels_variant_seller"
            columns: ["variant_id", "seller_organization_id"]
            isOneToOne: false
            referencedRelation: "marketplace_product_variants"
            referencedColumns: ["id", "seller_organization_id"]
          },
        ]
      }
      marketplace_order_events: {
        Row: {
          action: string
          actor_role: string
          actor_user_id: string | null
          created_at: string
          from_payment: string | null
          from_status: string | null
          id: string
          note: string | null
          order_id: string
          sequence: number
          to_payment: string | null
          to_status: string | null
        }
        Insert: {
          action: string
          actor_role: string
          actor_user_id?: string | null
          created_at?: string
          from_payment?: string | null
          from_status?: string | null
          id?: string
          note?: string | null
          order_id: string
          sequence?: never
          to_payment?: string | null
          to_status?: string | null
        }
        Update: {
          action?: string
          actor_role?: string
          actor_user_id?: string | null
          created_at?: string
          from_payment?: string | null
          from_status?: string | null
          id?: string
          note?: string | null
          order_id?: string
          sequence?: never
          to_payment?: string | null
          to_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_order_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "marketplace_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_order_items: {
        Row: {
          created_at: string
          id: string
          line_total_egp: number | null
          location_id: string
          name_ar: string
          name_en: string
          order_id: string
          product_id: string
          quantity: number
          selling_unit: string
          sku: string
          unit_price_egp: number
          variant_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          line_total_egp?: number | null
          location_id: string
          name_ar: string
          name_en: string
          order_id: string
          product_id: string
          quantity: number
          selling_unit: string
          sku: string
          unit_price_egp: number
          variant_id: string
        }
        Update: {
          created_at?: string
          id?: string
          line_total_egp?: number | null
          location_id?: string
          name_ar?: string
          name_en?: string
          order_id?: string
          product_id?: string
          quantity?: number
          selling_unit?: string
          sku?: string
          unit_price_egp?: number
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_order_items_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "marketplace_stock_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "marketplace_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "marketplace_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_order_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "marketplace_product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_orders: {
        Row: {
          address_text: string | null
          area_key: string | null
          buyer_name: string
          buyer_note: string | null
          buyer_phone: string
          buyer_user_id: string
          cancel_reason: string | null
          cancelled_at: string | null
          checkout_id: string
          confirmed_at: string | null
          created_at: string
          delivered_at: string | null
          delivery_fee_egp: number
          deposit_egp: number | null
          deposit_percent: number | null
          fulfilment: string
          governorate_key: string | null
          id: string
          idempotency_key: string
          instapay_account_name: string | null
          instapay_address: string | null
          order_number: string
          payment_method: string
          payment_status: string
          seller_organization_id: string
          status: string
          subtotal_egp: number
          total_egp: number
          updated_at: string
        }
        Insert: {
          address_text?: string | null
          area_key?: string | null
          buyer_name: string
          buyer_note?: string | null
          buyer_phone: string
          buyer_user_id: string
          cancel_reason?: string | null
          cancelled_at?: string | null
          checkout_id: string
          confirmed_at?: string | null
          created_at?: string
          delivered_at?: string | null
          delivery_fee_egp?: number
          deposit_egp?: number | null
          deposit_percent?: number | null
          fulfilment: string
          governorate_key?: string | null
          id?: string
          idempotency_key: string
          instapay_account_name?: string | null
          instapay_address?: string | null
          order_number?: string
          payment_method: string
          payment_status: string
          seller_organization_id: string
          status?: string
          subtotal_egp: number
          total_egp: number
          updated_at?: string
        }
        Update: {
          address_text?: string | null
          area_key?: string | null
          buyer_name?: string
          buyer_note?: string | null
          buyer_phone?: string
          buyer_user_id?: string
          cancel_reason?: string | null
          cancelled_at?: string | null
          checkout_id?: string
          confirmed_at?: string | null
          created_at?: string
          delivered_at?: string | null
          delivery_fee_egp?: number
          deposit_egp?: number | null
          deposit_percent?: number | null
          fulfilment?: string
          governorate_key?: string | null
          id?: string
          idempotency_key?: string
          instapay_account_name?: string | null
          instapay_address?: string | null
          order_number?: string
          payment_method?: string
          payment_status?: string
          seller_organization_id?: string
          status?: string
          subtotal_egp?: number
          total_egp?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_orders_buyer_user_id_fkey"
            columns: ["buyer_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_orders_seller_organization_id_fkey"
            columns: ["seller_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_payment_proofs: {
        Row: {
          byte_size: number | null
          checksum_sha256: string | null
          created_at: string
          created_by: string
          id: string
          mime_type: string
          object_key: string
          order_id: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          upload_state: string
        }
        Insert: {
          byte_size?: number | null
          checksum_sha256?: string | null
          created_at?: string
          created_by: string
          id?: string
          mime_type: string
          object_key: string
          order_id: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          upload_state?: string
        }
        Update: {
          byte_size?: number | null
          checksum_sha256?: string | null
          created_at?: string
          created_by?: string
          id?: string
          mime_type?: string
          object_key?: string
          order_id?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          upload_state?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_payment_proofs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_payment_proofs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "marketplace_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_payment_proofs_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_platform_events: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          detail: Json
          id: string
          sequence: number
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          detail?: Json
          id?: string
          sequence?: never
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          detail?: Json
          id?: string
          sequence?: never
        }
        Relationships: []
      }
      marketplace_platform_settings: {
        Row: {
          media_verification_ready: boolean
          singleton: boolean
          updated_at: string
        }
        Insert: {
          media_verification_ready?: boolean
          singleton?: boolean
          updated_at?: string
        }
        Update: {
          media_verification_ready?: boolean
          singleton?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      marketplace_product_attribute_values: {
        Row: {
          attribute_id: string
          created_at: string
          data_type: string
          id: string
          option_id: string | null
          product_id: string
          updated_at: string
          value_boolean: boolean | null
          value_number: number | null
          value_text: string | null
        }
        Insert: {
          attribute_id: string
          created_at?: string
          data_type: string
          id?: string
          option_id?: string | null
          product_id: string
          updated_at?: string
          value_boolean?: boolean | null
          value_number?: number | null
          value_text?: string | null
        }
        Update: {
          attribute_id?: string
          created_at?: string
          data_type?: string
          id?: string
          option_id?: string | null
          product_id?: string
          updated_at?: string
          value_boolean?: boolean | null
          value_number?: number | null
          value_text?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_marketplace_pav_option"
            columns: ["option_id", "attribute_id"]
            isOneToOne: false
            referencedRelation: "marketplace_attribute_options"
            referencedColumns: ["id", "attribute_id"]
          },
          {
            foreignKeyName: "marketplace_product_attribute_values_attribute_id_fkey"
            columns: ["attribute_id"]
            isOneToOne: false
            referencedRelation: "marketplace_attribute_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_product_attribute_values_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "marketplace_products"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_gallery_files: {
        Row: {
          byte_size: number | null
          checksum_sha256: string | null
          created_at: string
          created_by: string | null
          display_name: string | null
          id: string
          kind: string
          mime_type: string | null
          object_key: string
          organization_id: string
          updated_at: string
          upload_state: string
        }
        Insert: {
          byte_size?: number | null
          checksum_sha256?: string | null
          created_at?: string
          created_by?: string | null
          display_name?: string | null
          id?: string
          kind?: string
          mime_type?: string | null
          object_key: string
          organization_id: string
          updated_at?: string
          upload_state?: string
        }
        Update: {
          byte_size?: number | null
          checksum_sha256?: string | null
          created_at?: string
          created_by?: string | null
          display_name?: string | null
          id?: string
          kind?: string
          mime_type?: string | null
          object_key?: string
          organization_id?: string
          updated_at?: string
          upload_state?: string
        }
        Relationships: []
      }
      marketplace_product_audiences: {
        Row: {
          audience: string
          created_at: string
          product_id: string
        }
        Insert: {
          audience: string
          created_at?: string
          product_id: string
        }
        Update: {
          audience?: string
          created_at?: string
          product_id?: string
        }
        Relationships: []
      }
      marketplace_product_images: {
        Row: {
          alt_text_ar: string | null
          alt_text_en: string | null
          byte_size: number | null
          checksum_sha256: string | null
          content_checked_at: string | null
          content_format: string | null
          content_valid: boolean | null
          created_at: string
          created_by: string | null
          display_name: string | null
          height_px: number | null
          id: string
          is_primary: boolean
          mime_type: string | null
          moderated_at: string | null
          moderated_by: string | null
          moderation_reason: string | null
          object_key: string
          product_id: string
          replaces_image_id: string | null
          sort_order: number
          status: string
          updated_at: string
          upload_state: string
          variant_id: string | null
          width_px: number | null
        }
        Insert: {
          alt_text_ar?: string | null
          alt_text_en?: string | null
          byte_size?: number | null
          checksum_sha256?: string | null
          content_checked_at?: string | null
          content_format?: string | null
          content_valid?: boolean | null
          created_at?: string
          created_by?: string | null
          display_name?: string | null
          height_px?: number | null
          id?: string
          is_primary?: boolean
          mime_type?: string | null
          moderated_at?: string | null
          moderated_by?: string | null
          moderation_reason?: string | null
          object_key: string
          product_id: string
          replaces_image_id?: string | null
          sort_order?: number
          status?: string
          updated_at?: string
          upload_state?: string
          variant_id?: string | null
          width_px?: number | null
        }
        Update: {
          alt_text_ar?: string | null
          alt_text_en?: string | null
          byte_size?: number | null
          checksum_sha256?: string | null
          content_checked_at?: string | null
          content_format?: string | null
          content_valid?: boolean | null
          created_at?: string
          created_by?: string | null
          display_name?: string | null
          height_px?: number | null
          id?: string
          is_primary?: boolean
          mime_type?: string | null
          moderated_at?: string | null
          moderated_by?: string | null
          moderation_reason?: string | null
          object_key?: string
          product_id?: string
          replaces_image_id?: string | null
          sort_order?: number
          status?: string
          updated_at?: string
          upload_state?: string
          variant_id?: string | null
          width_px?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_marketplace_images_product"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "marketplace_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_marketplace_images_variant_product"
            columns: ["variant_id", "product_id"]
            isOneToOne: false
            referencedRelation: "marketplace_product_variants"
            referencedColumns: ["id", "product_id"]
          },
          {
            foreignKeyName: "marketplace_product_images_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_product_status_events: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          from_status: string
          id: string
          organization_id: string
          product_id: string
          sequence: number
          to_status: string
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          from_status: string
          id?: string
          organization_id: string
          product_id: string
          sequence?: never
          to_status: string
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          from_status?: string
          id?: string
          organization_id?: string
          product_id?: string
          sequence?: never
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_product_status_events_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "marketplace_products"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_product_type_attributes: {
        Row: {
          attribute_id: string
          created_at: string
          is_active: boolean
          is_filterable: boolean
          is_required: boolean
          is_variant_axis: boolean
          level: string
          name_ar_override: string | null
          name_en_override: string | null
          product_type_id: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          attribute_id: string
          created_at?: string
          is_active?: boolean
          is_filterable?: boolean
          is_required?: boolean
          is_variant_axis?: boolean
          level: string
          name_ar_override?: string | null
          name_en_override?: string | null
          product_type_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          attribute_id?: string
          created_at?: string
          is_active?: boolean
          is_filterable?: boolean
          is_required?: boolean
          is_variant_axis?: boolean
          level?: string
          name_ar_override?: string | null
          name_en_override?: string | null
          product_type_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_product_type_attributes_attribute_id_fkey"
            columns: ["attribute_id"]
            isOneToOne: false
            referencedRelation: "marketplace_attribute_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_product_type_attributes_product_type_id_fkey"
            columns: ["product_type_id"]
            isOneToOne: false
            referencedRelation: "marketplace_product_types"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_product_types: {
        Row: {
          category_id: string
          created_at: string
          id: string
          is_active: boolean
          key: string
          name_ar: string
          name_en: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          category_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          key: string
          name_ar: string
          name_en: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          key?: string
          name_ar?: string
          name_en?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_product_types_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "marketplace_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_product_variants: {
        Row: {
          created_at: string
          id: string
          option_signature: string | null
          price_egp: number | null
          product_id: string
          seller_organization_id: string
          selling_unit: string
          sku: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          option_signature?: string | null
          price_egp: number | null
          product_id: string
          seller_organization_id: string
          selling_unit: string
          sku: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          option_signature?: string | null
          price_egp?: number | null
          product_id?: string
          seller_organization_id?: string
          selling_unit?: string
          sku?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_marketplace_variants_product_seller"
            columns: ["product_id", "seller_organization_id"]
            isOneToOne: false
            referencedRelation: "marketplace_products"
            referencedColumns: ["id", "seller_organization_id"]
          },
        ]
      }
      marketplace_products: {
        Row: {
          brand: string | null
          created_at: string
          description_ar: string | null
          description_en: string | null
          external_ref: string | null
          id: string
          name_ar: string
          name_en: string
          product_type_id: string
          published_at: string | null
          seller_organization_id: string
          slug: string
          status: string
          updated_at: string
        }
        Insert: {
          brand?: string | null
          created_at?: string
          description_ar?: string | null
          description_en?: string | null
          external_ref?: string | null
          id?: string
          name_ar: string
          name_en: string
          product_type_id: string
          published_at?: string | null
          seller_organization_id: string
          slug: string
          status?: string
          updated_at?: string
        }
        Update: {
          brand?: string | null
          created_at?: string
          description_ar?: string | null
          description_en?: string | null
          external_ref?: string | null
          id?: string
          name_ar?: string
          name_en?: string
          product_type_id?: string
          published_at?: string | null
          seller_organization_id?: string
          slug?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_products_product_type_id_fkey"
            columns: ["product_type_id"]
            isOneToOne: false
            referencedRelation: "marketplace_product_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_products_seller_organization_id_fkey"
            columns: ["seller_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_seller_account_events: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          from_status: string | null
          id: string
          org_status_at_event: string | null
          org_type_at_event: string | null
          organization_id: string
          owner_message_ar: string | null
          owner_message_en: string | null
          preset_id: string | null
          reason: string | null
          sequence: number
          to_status: string
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          from_status?: string | null
          id?: string
          org_status_at_event?: string | null
          org_type_at_event?: string | null
          organization_id: string
          owner_message_ar?: string | null
          owner_message_en?: string | null
          preset_id?: string | null
          reason?: string | null
          sequence?: never
          to_status: string
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          from_status?: string | null
          id?: string
          org_status_at_event?: string | null
          org_type_at_event?: string | null
          organization_id?: string
          owner_message_ar?: string | null
          owner_message_en?: string | null
          preset_id?: string | null
          reason?: string | null
          sequence?: never
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_seller_account_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "marketplace_seller_accounts"
            referencedColumns: ["organization_id"]
          },
        ]
      }
      marketplace_seller_accounts: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          organization_id: string
          owner_message_ar: string | null
          owner_message_en: string | null
          rejected_at: string | null
          rejected_by: string | null
          requested_at: string
          revoked_at: string | null
          revoked_by: string | null
          status: string
          status_changed_at: string
          status_reason: string | null
          suspended_at: string | null
          suspended_by: string | null
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          organization_id: string
          owner_message_ar?: string | null
          owner_message_en?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          requested_at?: string
          revoked_at?: string | null
          revoked_by?: string | null
          status?: string
          status_changed_at?: string
          status_reason?: string | null
          suspended_at?: string | null
          suspended_by?: string | null
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          organization_id?: string
          owner_message_ar?: string | null
          owner_message_en?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          requested_at?: string
          revoked_at?: string | null
          revoked_by?: string | null
          status?: string
          status_changed_at?: string
          status_reason?: string | null
          suspended_at?: string | null
          suspended_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_seller_accounts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_seller_payment_settings: {
        Row: {
          cod_enabled: boolean
          created_at: string
          instapay_account_name: string | null
          instapay_address: string | null
          instapay_deposit_percent: number | null
          instapay_enabled: boolean
          seller_organization_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          cod_enabled?: boolean
          created_at?: string
          instapay_account_name?: string | null
          instapay_address?: string | null
          instapay_deposit_percent?: number | null
          instapay_enabled?: boolean
          seller_organization_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          cod_enabled?: boolean
          created_at?: string
          instapay_account_name?: string | null
          instapay_address?: string | null
          instapay_deposit_percent?: number | null
          instapay_enabled?: boolean
          seller_organization_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_seller_payment_settings_seller_organization_id_fkey"
            columns: ["seller_organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_seller_payment_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_stock_locations: {
        Row: {
          branch_id: string | null
          created_at: string
          id: string
          is_active: boolean
          key: string
          kind: string
          name_ar: string
          name_en: string
          organization_id: string
          supports_delivery: boolean
          supports_pickup: boolean
          updated_at: string
        }
        Insert: {
          branch_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          key: string
          kind?: string
          name_ar: string
          name_en: string
          organization_id: string
          supports_delivery?: boolean
          supports_pickup?: boolean
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          key?: string
          kind?: string
          name_ar?: string
          name_en?: string
          organization_id?: string
          supports_delivery?: boolean
          supports_pickup?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_stock_locations_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_stock_locations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_stock_movements: {
        Row: {
          actor_user_id: string | null
          created_at: string
          delta_on_hand: number
          delta_reserved: number
          id: string
          idempotency_key: string
          location_id: string
          movement_type: string
          on_hand_after: number
          reason: string
          reference_id: string | null
          reference_type: string | null
          request_quantity: number
          reserved_after: number
          seller_organization_id: string
          sequence: number
          source: string
          variant_id: string
        }
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          delta_on_hand: number
          delta_reserved: number
          id?: string
          idempotency_key: string
          location_id: string
          movement_type: string
          on_hand_after: number
          reason: string
          reference_id?: string | null
          reference_type?: string | null
          request_quantity: number
          reserved_after: number
          seller_organization_id: string
          sequence?: never
          source: string
          variant_id: string
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          delta_on_hand?: number
          delta_reserved?: number
          id?: string
          idempotency_key?: string
          location_id?: string
          movement_type?: string
          on_hand_after?: number
          reason?: string
          reference_id?: string | null
          reference_type?: string | null
          request_quantity?: number
          reserved_after?: number
          seller_organization_id?: string
          sequence?: never
          source?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_marketplace_movements_location_seller"
            columns: ["location_id", "seller_organization_id"]
            isOneToOne: false
            referencedRelation: "marketplace_stock_locations"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "fk_marketplace_movements_variant_seller"
            columns: ["variant_id", "seller_organization_id"]
            isOneToOne: false
            referencedRelation: "marketplace_product_variants"
            referencedColumns: ["id", "seller_organization_id"]
          },
        ]
      }
      marketplace_variant_attribute_values: {
        Row: {
          attribute_id: string
          created_at: string
          data_type: string
          id: string
          option_id: string | null
          updated_at: string
          value_boolean: boolean | null
          value_number: number | null
          value_text: string | null
          variant_id: string
        }
        Insert: {
          attribute_id: string
          created_at?: string
          data_type: string
          id?: string
          option_id?: string | null
          updated_at?: string
          value_boolean?: boolean | null
          value_number?: number | null
          value_text?: string | null
          variant_id: string
        }
        Update: {
          attribute_id?: string
          created_at?: string
          data_type?: string
          id?: string
          option_id?: string | null
          updated_at?: string
          value_boolean?: boolean | null
          value_number?: number | null
          value_text?: string | null
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_marketplace_vav_option"
            columns: ["option_id", "attribute_id"]
            isOneToOne: false
            referencedRelation: "marketplace_attribute_options"
            referencedColumns: ["id", "attribute_id"]
          },
          {
            foreignKeyName: "marketplace_variant_attribute_values_attribute_id_fkey"
            columns: ["attribute_id"]
            isOneToOne: false
            referencedRelation: "marketplace_attribute_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_variant_attribute_values_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "marketplace_product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_video_events: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          detail: Json
          id: string
          organization_id: string
          product_id: string
          sequence: number
          video_id: string
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          detail?: Json
          id?: string
          organization_id: string
          product_id: string
          sequence?: number
          video_id: string
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          detail?: Json
          id?: string
          organization_id?: string
          product_id?: string
          sequence?: number
          video_id?: string
        }
        Relationships: []
      }
      measurement_units: {
        Row: {
          code: Database["public"]["Enums"]["product_unit"]
          is_original: boolean
          kind: string
          sort_order: number
        }
        Insert: {
          code: Database["public"]["Enums"]["product_unit"]
          is_original?: boolean
          kind: string
          sort_order: number
        }
        Update: {
          code?: Database["public"]["Enums"]["product_unit"]
          is_original?: boolean
          kind?: string
          sort_order?: number
        }
        Relationships: []
      }
      media_historical_purge_journal: {
        Row: {
          bucket: string
          namespace: string
          object_key: string
          owner_user_id: string | null
          purged_at: string | null
          retired_at: string
          size_bytes: number | null
          storage_removed_at: string | null
        }
        Insert: {
          bucket: string
          namespace: string
          object_key: string
          owner_user_id?: string | null
          purged_at?: string | null
          retired_at?: string
          size_bytes?: number | null
          storage_removed_at?: string | null
        }
        Update: {
          bucket?: string
          namespace?: string
          object_key?: string
          owner_user_id?: string | null
          purged_at?: string | null
          retired_at?: string
          size_bytes?: number | null
          storage_removed_at?: string | null
        }
        Relationships: []
      }
      media_limit_events: {
        Row: {
          actor_id: string
          at: string
          id: number
          kind: string
          new_bytes: number
          old_bytes: number
          place: string
          reason: string
        }
        Insert: {
          actor_id: string
          at?: string
          id?: number
          kind: string
          new_bytes: number
          old_bytes: number
          place: string
          reason: string
        }
        Update: {
          actor_id?: string
          at?: string
          id?: number
          kind?: string
          new_bytes?: number
          old_bytes?: number
          place?: string
          reason?: string
        }
        Relationships: []
      }
      media_limits: {
        Row: {
          default_bytes: number
          kind: string
          max_bytes: number
          place: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          default_bytes: number
          kind: string
          max_bytes: number
          place: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          default_bytes?: number
          kind?: string
          max_bytes?: number
          place?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      media_migration_ledger: {
        Row: {
          namespace: string
          object_key: string
          owner_user_id: string
          rolled_back_at: string | null
          sha256: string
          size_bytes: number
          source_provider: string
          switched_at: string
        }
        Insert: {
          namespace: string
          object_key: string
          owner_user_id: string
          rolled_back_at?: string | null
          sha256: string
          size_bytes: number
          source_provider?: string
          switched_at?: string
        }
        Update: {
          namespace?: string
          object_key?: string
          owner_user_id?: string
          rolled_back_at?: string | null
          sha256?: string
          size_bytes?: number
          source_provider?: string
          switched_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "media_migration_ledger_owner_user_id_fkey"
            columns: ["owner_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      media_storage_locations: {
        Row: {
          cleaned_at: string | null
          content_type: string
          created_at: string
          namespace: string
          object_key: string
          organization_id: string | null
          owner_user_id: string
          provider: string
          sha256: string | null
          size_bytes: number | null
          variants: Json
          verified_at: string | null
        }
        Insert: {
          cleaned_at?: string | null
          content_type: string
          created_at?: string
          namespace: string
          object_key: string
          organization_id?: string | null
          owner_user_id: string
          provider: string
          sha256?: string | null
          size_bytes?: number | null
          variants?: Json
          verified_at?: string | null
        }
        Update: {
          cleaned_at?: string | null
          content_type?: string
          created_at?: string
          namespace?: string
          object_key?: string
          organization_id?: string | null
          owner_user_id?: string
          provider?: string
          sha256?: string | null
          size_bytes?: number | null
          variants?: Json
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "media_storage_locations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_storage_locations_owner_user_id_fkey"
            columns: ["owner_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      media_videos: {
        Row: {
          attempts: number
          content_type: string
          created_at: string
          declared_bytes: number
          deleted_at: string | null
          duration_seconds: number | null
          failure_code: string | null
          has_poster: boolean
          height: number | null
          id: string
          lease_until: string | null
          marketplace_product_id: string | null
          owner_user_id: string
          product_id: string | null
          project_id: string | null
          provider: string
          provider_ref: string | null
          publisher_id: string | null
          purged_at: string | null
          ready_at: string | null
          renditions: string[]
          review_message_ar: string | null
          review_message_en: string | null
          review_reason: string | null
          review_status: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          revision: string | null
          scope: Database["public"]["Enums"]["media_video_scope"]
          seller_organization_id: string | null
          size_bytes: number | null
          slot: number | null
          sort_order: number | null
          state: Database["public"]["Enums"]["media_video_state"]
          title: string
          updated_at: string
          upload_id: string | null
          upload_touched_at: string
          uploaded_at: string | null
          visibility: Database["public"]["Enums"]["portfolio_visibility"]
          width: number | null
        }
        Insert: {
          attempts?: number
          content_type: string
          created_at?: string
          declared_bytes: number
          deleted_at?: string | null
          duration_seconds?: number | null
          failure_code?: string | null
          has_poster?: boolean
          height?: number | null
          id?: string
          lease_until?: string | null
          marketplace_product_id?: string | null
          owner_user_id: string
          product_id?: string | null
          project_id?: string | null
          provider?: string
          provider_ref?: string | null
          publisher_id?: string | null
          purged_at?: string | null
          ready_at?: string | null
          renditions?: string[]
          review_message_ar?: string | null
          review_message_en?: string | null
          review_reason?: string | null
          review_status?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision?: string | null
          scope: Database["public"]["Enums"]["media_video_scope"]
          seller_organization_id?: string | null
          size_bytes?: number | null
          slot?: number | null
          sort_order?: number | null
          state?: Database["public"]["Enums"]["media_video_state"]
          title: string
          updated_at?: string
          upload_id?: string | null
          upload_touched_at?: string
          uploaded_at?: string | null
          visibility?: Database["public"]["Enums"]["portfolio_visibility"]
          width?: number | null
        }
        Update: {
          attempts?: number
          content_type?: string
          created_at?: string
          declared_bytes?: number
          deleted_at?: string | null
          duration_seconds?: number | null
          failure_code?: string | null
          has_poster?: boolean
          height?: number | null
          id?: string
          lease_until?: string | null
          marketplace_product_id?: string | null
          owner_user_id?: string
          product_id?: string | null
          project_id?: string | null
          provider?: string
          provider_ref?: string | null
          publisher_id?: string | null
          purged_at?: string | null
          ready_at?: string | null
          renditions?: string[]
          review_message_ar?: string | null
          review_message_en?: string | null
          review_reason?: string | null
          review_status?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision?: string | null
          scope?: Database["public"]["Enums"]["media_video_scope"]
          seller_organization_id?: string | null
          size_bytes?: number | null
          slot?: number | null
          sort_order?: number | null
          state?: Database["public"]["Enums"]["media_video_state"]
          title?: string
          updated_at?: string
          upload_id?: string | null
          upload_touched_at?: string
          uploaded_at?: string | null
          visibility?: Database["public"]["Enums"]["portfolio_visibility"]
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "media_videos_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_videos_seller_organization_id_fkey"
            columns: ["seller_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_videos_owner_user_id_fkey"
            columns: ["owner_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_videos_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_videos_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "portfolio_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_videos_publisher_id_fkey"
            columns: ["publisher_id"]
            isOneToOne: false
            referencedRelation: "publishers"
            referencedColumns: ["id"]
          },
        ]
      }
      membership_branch_access: {
        Row: {
          branch_id: string
          created_at: string
          id: string
          membership_id: string
        }
        Insert: {
          branch_id: string
          created_at?: string
          id?: string
          membership_id: string
        }
        Update: {
          branch_id?: string
          created_at?: string
          id?: string
          membership_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "membership_branch_access_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_branch_access_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
        ]
      }
      membership_capabilities: {
        Row: {
          capability_key: string
          created_at: string
          id: string
          membership_id: string
        }
        Insert: {
          capability_key: string
          created_at?: string
          id?: string
          membership_id: string
        }
        Update: {
          capability_key?: string
          created_at?: string
          id?: string
          membership_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "membership_capabilities_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
        ]
      }
      memberships: {
        Row: {
          accepted_at: string | null
          created_at: string
          id: string
          invited_by: string | null
          organization_id: string
          primary_branch_id: string | null
          status: Database["public"]["Enums"]["membership_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          id?: string
          invited_by?: string | null
          organization_id: string
          primary_branch_id?: string | null
          status?: Database["public"]["Enums"]["membership_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          id?: string
          invited_by?: string | null
          organization_id?: string
          primary_branch_id?: string | null
          status?: Database["public"]["Enums"]["membership_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_primary_branch_id_fkey"
            columns: ["primary_branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          id: string
          sender_organization_id: string
          sender_user_id: string
        }
        Insert: {
          body: string
          conversation_id: string
          created_at?: string
          id?: string
          sender_organization_id: string
          sender_user_id: string
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          id?: string
          sender_organization_id?: string
          sender_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_organization_id_fkey"
            columns: ["sender_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_user_id_fkey"
            columns: ["sender_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      network_candidates: {
        Row: {
          business_type: string | null
          candidate_kind: string
          city: string | null
          contact_email: string | null
          contact_phone: string | null
          contact_whatsapp: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          display_name: string
          governorate: string | null
          id: string
          note: string | null
          status: string
          submitted_by: string
          submitted_by_org_id: string
          trade_key: string | null
          updated_at: string
        }
        Insert: {
          business_type?: string | null
          candidate_kind: string
          city?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          contact_whatsapp?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          display_name: string
          governorate?: string | null
          id?: string
          note?: string | null
          status?: string
          submitted_by: string
          submitted_by_org_id: string
          trade_key?: string | null
          updated_at?: string
        }
        Update: {
          business_type?: string | null
          candidate_kind?: string
          city?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          contact_whatsapp?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          display_name?: string
          governorate?: string | null
          id?: string
          note?: string | null
          status?: string
          submitted_by?: string
          submitted_by_org_id?: string
          trade_key?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "network_candidates_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "network_candidates_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "network_candidates_submitted_by_org_id_fkey"
            columns: ["submitted_by_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "network_candidates_trade_key_fkey"
            columns: ["trade_key"]
            isOneToOne: false
            referencedRelation: "trades"
            referencedColumns: ["key"]
          },
        ]
      }
      network_referrals: {
        Row: {
          city: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          display_name: string | null
          governorate: string | null
          id: string
          note: string | null
          organization_id: string | null
          origin: Database["public"]["Enums"]["network_referral_origin"]
          phone: string | null
          referred_by: string
          status: Database["public"]["Enums"]["network_referral_status"]
          updated_at: string
        }
        Insert: {
          city?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          display_name?: string | null
          governorate?: string | null
          id?: string
          note?: string | null
          organization_id?: string | null
          origin: Database["public"]["Enums"]["network_referral_origin"]
          phone?: string | null
          referred_by: string
          status?: Database["public"]["Enums"]["network_referral_status"]
          updated_at?: string
        }
        Update: {
          city?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          display_name?: string | null
          governorate?: string | null
          id?: string
          note?: string | null
          organization_id?: string | null
          origin?: Database["public"]["Enums"]["network_referral_origin"]
          phone?: string | null
          referred_by?: string
          status?: Database["public"]["Enums"]["network_referral_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "network_referrals_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "network_referrals_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "network_referrals_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body_key: string | null
          content: Json | null
          created_at: string
          deep_link: string
          event_type: string
          id: string
          organization_id: string | null
          params: Json
          read_at: string | null
          recipient_user_id: string
          subject_id: string | null
          subject_type: string
          title_key: string
        }
        Insert: {
          body_key?: string | null
          content?: Json | null
          created_at?: string
          deep_link: string
          event_type: string
          id?: string
          organization_id?: string | null
          params?: Json
          read_at?: string | null
          recipient_user_id: string
          subject_id?: string | null
          subject_type: string
          title_key: string
        }
        Update: {
          body_key?: string | null
          content?: Json | null
          created_at?: string
          deep_link?: string
          event_type?: string
          id?: string
          organization_id?: string | null
          params?: Json
          read_at?: string | null
          recipient_user_id?: string
          subject_id?: string | null
          subject_type?: string
          title_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_user_id_fkey"
            columns: ["recipient_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      offer_audience_types: {
        Row: {
          code: string
          feed_ready: boolean
          kind: string
          sort_order: number
        }
        Insert: {
          code: string
          feed_ready?: boolean
          kind: string
          sort_order?: number
        }
        Update: {
          code?: string
          feed_ready?: boolean
          kind?: string
          sort_order?: number
        }
        Relationships: []
      }
      onboarding_progress: {
        Row: {
          account_type_completed_at: string | null
          completed_at: string | null
          contact_completed_at: string | null
          created_at: string
          phone: string | null
          profile_completed_at: string | null
          selected_org_type:
            | Database["public"]["Enums"]["organization_type"]
            | null
          selected_persona: Database["public"]["Enums"]["persona_type"] | null
          selected_track: Database["public"]["Enums"]["onboarding_track"] | null
          updated_at: string
          user_id: string
        }
        Insert: {
          account_type_completed_at?: string | null
          completed_at?: string | null
          contact_completed_at?: string | null
          created_at?: string
          phone?: string | null
          profile_completed_at?: string | null
          selected_org_type?:
            | Database["public"]["Enums"]["organization_type"]
            | null
          selected_persona?: Database["public"]["Enums"]["persona_type"] | null
          selected_track?:
            | Database["public"]["Enums"]["onboarding_track"]
            | null
          updated_at?: string
          user_id: string
        }
        Update: {
          account_type_completed_at?: string | null
          completed_at?: string | null
          contact_completed_at?: string | null
          created_at?: string
          phone?: string | null
          profile_completed_at?: string | null
          selected_org_type?:
            | Database["public"]["Enums"]["organization_type"]
            | null
          selected_persona?: Database["public"]["Enums"]["persona_type"] | null
          selected_track?:
            | Database["public"]["Enums"]["onboarding_track"]
            | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          line_total: number | null
          order_id: string
          product_name: string
          quantity: number
          unit: Database["public"]["Enums"]["product_unit"]
          unit_price: number
        }
        Insert: {
          created_at?: string
          id?: string
          line_total?: number | null
          order_id: string
          product_name: string
          quantity: number
          unit: Database["public"]["Enums"]["product_unit"]
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          line_total?: number | null
          order_id?: string
          product_name?: string
          quantity?: number
          unit?: Database["public"]["Enums"]["product_unit"]
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "order_category_spend"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "order_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          cancelled_at: string | null
          completed_at: string | null
          confirmed_at: string
          created_at: string
          created_by: string
          id: string
          note: string | null
          quotation_id: string
          requester_branch_id: string | null
          requester_org_id: string
          rfq_id: string
          started_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          supplier_org_id: string
          title: string
          total: number
          updated_at: string
          version: number
        }
        Insert: {
          cancelled_at?: string | null
          completed_at?: string | null
          confirmed_at?: string
          created_at?: string
          created_by: string
          id?: string
          note?: string | null
          quotation_id: string
          requester_branch_id?: string | null
          requester_org_id: string
          rfq_id: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number
          supplier_org_id: string
          title: string
          total?: number
          updated_at?: string
          version?: number
        }
        Update: {
          cancelled_at?: string | null
          completed_at?: string | null
          confirmed_at?: string
          created_at?: string
          created_by?: string
          id?: string
          note?: string | null
          quotation_id?: string
          requester_branch_id?: string | null
          requester_org_id?: string
          rfq_id?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number
          supplier_org_id?: string
          title?: string
          total?: number
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_orders_requester_branch"
            columns: ["requester_org_id", "requester_branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: true
            referencedRelation: "quotation_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: true
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_requester_org_id_fkey"
            columns: ["requester_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_rfq_id_fkey"
            columns: ["rfq_id"]
            isOneToOne: false
            referencedRelation: "rfq_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_rfq_id_fkey"
            columns: ["rfq_id"]
            isOneToOne: false
            referencedRelation: "rfqs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_supplier_org_id_fkey"
            columns: ["supplier_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      org_co_owners: {
        Row: {
          created_at: string
          id: string
          organization_id: string
          revoked_at: string | null
          revoked_by: string | null
          revoked_reason: string | null
          status: string
          user_id: string
          verification_id: string
          verified_at: string
          verified_by: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          organization_id: string
          revoked_at?: string | null
          revoked_by?: string | null
          revoked_reason?: string | null
          status?: string
          user_id: string
          verification_id: string
          verified_at?: string
          verified_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string
          revoked_at?: string | null
          revoked_by?: string | null
          revoked_reason?: string | null
          status?: string
          user_id?: string
          verification_id?: string
          verified_at?: string
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "org_co_owners_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_co_owners_revoked_by_fkey"
            columns: ["revoked_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_co_owners_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_co_owners_verification_id_fkey"
            columns: ["verification_id"]
            isOneToOne: true
            referencedRelation: "verifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_co_owners_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_activities: {
        Row: {
          activity_id: string
          created_at: string
          organization_id: string
        }
        Insert: {
          activity_id: string
          created_at?: string
          organization_id: string
        }
        Update: {
          activity_id?: string
          created_at?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_activities_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_activities_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_activity_events: {
        Row: {
          actor_user_id: string | null
          audit_log_id: string
          created_at: string
          event_type: string
          id: string
          organization_id: string
          params: Json
          subject_id: string | null
          subject_type: string
        }
        Insert: {
          actor_user_id?: string | null
          audit_log_id: string
          created_at?: string
          event_type: string
          id?: string
          organization_id: string
          params?: Json
          subject_id?: string | null
          subject_type: string
        }
        Update: {
          actor_user_id?: string | null
          audit_log_id?: string
          created_at?: string
          event_type?: string
          id?: string
          organization_id?: string
          params?: Json
          subject_id?: string | null
          subject_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_activity_events_actor_user_id_fkey"
            columns: ["actor_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_activity_events_audit_log_id_fkey"
            columns: ["audit_log_id"]
            isOneToOne: false
            referencedRelation: "audit_log"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_activity_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_contacts: {
        Row: {
          contact_email: string | null
          created_at: string
          organization_id: string
          phone_e164: string | null
          show_email: boolean
          show_phone: boolean
          show_whatsapp: boolean
          updated_at: string
          updated_by: string | null
          whatsapp_e164: string | null
        }
        Insert: {
          contact_email?: string | null
          created_at?: string
          organization_id: string
          phone_e164?: string | null
          show_email?: boolean
          show_phone?: boolean
          show_whatsapp?: boolean
          updated_at?: string
          updated_by?: string | null
          whatsapp_e164?: string | null
        }
        Update: {
          contact_email?: string | null
          created_at?: string
          organization_id?: string
          phone_e164?: string | null
          show_email?: boolean
          show_phone?: boolean
          show_whatsapp?: boolean
          updated_at?: string
          updated_by?: string | null
          whatsapp_e164?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organization_contacts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_contacts_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_duplicate_resolutions: {
        Row: {
          canonical_org_id: string
          duplicate_org_id: string
          id: string
          provenance: Json
          reason: string
          resolution: string
          resolved_at: string
          resolved_by: string
        }
        Insert: {
          canonical_org_id: string
          duplicate_org_id: string
          id?: string
          provenance: Json
          reason: string
          resolution: string
          resolved_at?: string
          resolved_by: string
        }
        Update: {
          canonical_org_id?: string
          duplicate_org_id?: string
          id?: string
          provenance?: Json
          reason?: string
          resolution?: string
          resolved_at?: string
          resolved_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_duplicate_resolutions_canonical_org_id_fkey"
            columns: ["canonical_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_duplicate_resolutions_duplicate_org_id_fkey"
            columns: ["duplicate_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_duplicate_resolutions_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_images: {
        Row: {
          content_type: string
          created_at: string
          created_by: string
          id: string
          object_key: string
          organization_id: string
          retired_at: string | null
          state: Database["public"]["Enums"]["professional_asset_state"]
          updated_at: string
        }
        Insert: {
          content_type: string
          created_at?: string
          created_by: string
          id?: string
          object_key: string
          organization_id: string
          retired_at?: string | null
          state?: Database["public"]["Enums"]["professional_asset_state"]
          updated_at?: string
        }
        Update: {
          content_type?: string
          created_at?: string
          created_by?: string
          id?: string
          object_key?: string
          organization_id?: string
          retired_at?: string | null
          state?: Database["public"]["Enums"]["professional_asset_state"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_images_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_images_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_invitations: {
        Row: {
          accepted_at: string | null
          accepted_user_id: string | null
          created_at: string
          email: string | null
          expires_at: string
          id: string
          invited_by: string | null
          organization_id: string
          phone: string | null
          primary_branch_id: string | null
          status: Database["public"]["Enums"]["invitation_status"]
          token: string
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_user_id?: string | null
          created_at?: string
          email?: string | null
          expires_at: string
          id?: string
          invited_by?: string | null
          organization_id: string
          phone?: string | null
          primary_branch_id?: string | null
          status?: Database["public"]["Enums"]["invitation_status"]
          token: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_user_id?: string | null
          created_at?: string
          email?: string | null
          expires_at?: string
          id?: string
          invited_by?: string | null
          organization_id?: string
          phone?: string | null
          primary_branch_id?: string | null
          status?: Database["public"]["Enums"]["invitation_status"]
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_invitations_accepted_user_id_fkey"
            columns: ["accepted_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_invitations_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_invitations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_invitations_primary_branch_id_fkey"
            columns: ["primary_branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_join_requests: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          id: string
          membership_id: string | null
          note: string | null
          organization_id: string
          requested_branch_id: string | null
          status: Database["public"]["Enums"]["affiliation_request_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          id?: string
          membership_id?: string | null
          note?: string | null
          organization_id: string
          requested_branch_id?: string | null
          status?: Database["public"]["Enums"]["affiliation_request_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          id?: string
          membership_id?: string | null
          note?: string | null
          organization_id?: string
          requested_branch_id?: string | null
          status?: Database["public"]["Enums"]["affiliation_request_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_join_requests_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_join_requests_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_join_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_join_requests_requested_branch_id_fkey"
            columns: ["requested_branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_join_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_referrals: {
        Row: {
          city: string | null
          created_at: string
          decision_reason: string | null
          description: string | null
          display_name: string | null
          governorate: string | null
          id: string
          join_request_id: string | null
          legal_name: string | null
          org_type: Database["public"]["Enums"]["organization_type"]
          organization_id: string | null
          primary_branch_name: string | null
          referred_by: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["referral_status"]
          updated_at: string
        }
        Insert: {
          city?: string | null
          created_at?: string
          decision_reason?: string | null
          description?: string | null
          display_name?: string | null
          governorate?: string | null
          id?: string
          join_request_id?: string | null
          legal_name?: string | null
          org_type?: Database["public"]["Enums"]["organization_type"]
          organization_id?: string | null
          primary_branch_name?: string | null
          referred_by: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["referral_status"]
          updated_at?: string
        }
        Update: {
          city?: string | null
          created_at?: string
          decision_reason?: string | null
          description?: string | null
          display_name?: string | null
          governorate?: string | null
          id?: string
          join_request_id?: string | null
          legal_name?: string | null
          org_type?: Database["public"]["Enums"]["organization_type"]
          organization_id?: string | null
          primary_branch_name?: string | null
          referred_by?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["referral_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_referrals_join_request_id_fkey"
            columns: ["join_request_id"]
            isOneToOne: false
            referencedRelation: "organization_join_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_referrals_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_referrals_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_referrals_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          business_verification_id: string | null
          business_verified_at: string | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          created_by: string
          deleted_at: string | null
          description: string | null
          facebook_url: string | null
          id: string
          instagram_url: string | null
          is_verified: boolean
          legal_name: string | null
          locality_id: string | null
          logo_media_id: string | null
          name: string
          name_ar: string | null
          name_en: string | null
          org_type: Database["public"]["Enums"]["organization_type"]
          primary_locale: string
          referred_by_user_id: string | null
          slug: string | null
          source: string
          status: Database["public"]["Enums"]["org_status"]
          tiktok_url: string | null
          timezone: string | null
          updated_at: string
          website_url: string | null
        }
        Insert: {
          business_verification_id?: string | null
          business_verified_at?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by: string
          deleted_at?: string | null
          description?: string | null
          facebook_url?: string | null
          id?: string
          instagram_url?: string | null
          is_verified?: boolean
          legal_name?: string | null
          locality_id?: string | null
          logo_media_id?: string | null
          name: string
          name_ar?: string | null
          name_en?: string | null
          org_type: Database["public"]["Enums"]["organization_type"]
          primary_locale?: string
          referred_by_user_id?: string | null
          slug?: string | null
          source?: string
          status?: Database["public"]["Enums"]["org_status"]
          tiktok_url?: string | null
          timezone?: string | null
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          business_verification_id?: string | null
          business_verified_at?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          description?: string | null
          facebook_url?: string | null
          id?: string
          instagram_url?: string | null
          is_verified?: boolean
          legal_name?: string | null
          locality_id?: string | null
          logo_media_id?: string | null
          name?: string
          name_ar?: string | null
          name_en?: string | null
          org_type?: Database["public"]["Enums"]["organization_type"]
          primary_locale?: string
          referred_by_user_id?: string | null
          slug?: string | null
          source?: string
          status?: Database["public"]["Enums"]["org_status"]
          tiktok_url?: string | null
          timezone?: string | null
          updated_at?: string
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_organizations_logo_media_id"
            columns: ["logo_media_id"]
            isOneToOne: false
            referencedRelation: "organization_images"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organizations_business_verification_id_fkey"
            columns: ["business_verification_id"]
            isOneToOne: false
            referencedRelation: "verifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organizations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organizations_referred_by_user_id_fkey"
            columns: ["referred_by_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      phone_cooldown_overrides: {
        Row: {
          created_at: string
          id: string
          overridden_by: string
          phone_e164: string
          reason: string
        }
        Insert: {
          created_at?: string
          id?: string
          overridden_by: string
          phone_e164: string
          reason: string
        }
        Update: {
          created_at?: string
          id?: string
          overridden_by?: string
          phone_e164?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "phone_cooldown_overrides_overridden_by_fkey"
            columns: ["overridden_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      phone_verification_challenges: {
        Row: {
          attempts: number
          code_hash: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          phone_e164: string
          purpose: string
        }
        Insert: {
          attempts?: number
          code_hash: string
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          phone_e164: string
          purpose: string
        }
        Update: {
          attempts?: number
          code_hash?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          phone_e164?: string
          purpose?: string
        }
        Relationships: []
      }
      personal_projects: {
        Row: { created_at: string; id: string; location: string | null; owner_id: string; space_type: string; stage: string; title: string; updated_at: string }
        Insert: { created_at?: string; id?: string; location?: string | null; owner_id: string; space_type: string; stage?: string; title: string; updated_at?: string }
        Update: { created_at?: string; id?: string; location?: string | null; owner_id?: string; space_type?: string; stage?: string; title?: string; updated_at?: string }
        Relationships: []
      }
      plan_feature_groups: {
        Row: {
          icon: string
          id: string
          key: string
          position: number
          title: Json
        }
        Insert: {
          icon: string
          id?: string
          key: string
          position: number
          title: Json
        }
        Update: {
          icon?: string
          id?: string
          key?: string
          position?: number
          title?: Json
        }
        Relationships: []
      }
      plan_feature_values: {
        Row: {
          feature_id: string
          included: boolean
          limit_value: number | null
          plan_id: string
        }
        Insert: {
          feature_id: string
          included: boolean
          limit_value?: number | null
          plan_id: string
        }
        Update: {
          feature_id?: string
          included?: boolean
          limit_value?: number | null
          plan_id?: string
        }
        Relationships: []
      }
      plan_features: {
        Row: {
          group_id: string
          id: string
          key: string
          position: number
          title: Json
          type: string
        }
        Insert: {
          group_id: string
          id?: string
          key: string
          position: number
          title: Json
          type: string
        }
        Update: {
          group_id?: string
          id?: string
          key?: string
          position?: number
          title?: Json
          type?: string
        }
        Relationships: []
      }
      plan_page_drafts: {
        Row: {
          draft_updated_at: string | null
          draft_updated_by: string | null
          draft_version: number
          id: boolean
          page: Json
          published_version_id: number | null
        }
        Insert: {
          draft_updated_at?: string | null
          draft_updated_by?: string | null
          draft_version?: number
          id?: boolean
          page: Json
          published_version_id?: number | null
        }
        Update: {
          draft_updated_at?: string | null
          draft_updated_by?: string | null
          draft_version?: number
          id?: boolean
          page?: Json
          published_version_id?: number | null
        }
        Relationships: []
      }
      plan_page_events: {
        Row: {
          action: string
          actor_id: string
          at: string
          id: number
          reason: string
          version_number: number | null
        }
        Insert: {
          action: string
          actor_id: string
          at?: string
          id?: number
          reason: string
          version_number?: number | null
        }
        Update: {
          action?: string
          actor_id?: string
          at?: string
          id?: number
          reason?: string
          version_number?: number | null
        }
        Relationships: []
      }
      plan_page_versions: {
        Row: {
          content: Json
          id: number
          number: number
          published_at: string
          published_by: string
        }
        Insert: {
          content: Json
          id?: number
          number: number
          published_at?: string
          published_by: string
        }
        Update: {
          content?: Json
          id?: number
          number?: number
          published_at?: string
          published_by?: string
        }
        Relationships: []
      }
      platform_flags: {
        Row: {
          enabled: boolean
          key: string
          updated_at: string
        }
        Insert: {
          enabled?: boolean
          key: string
          updated_at?: string
        }
        Update: {
          enabled?: boolean
          key?: string
          updated_at?: string
        }
        Relationships: []
      }
      platform_role_grants: {
        Row: {
          created_at: string
          granted_by: string | null
          id: string
          role: Database["public"]["Enums"]["platform_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          granted_by?: string | null
          id?: string
          role: Database["public"]["Enums"]["platform_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          id?: string
          role?: Database["public"]["Enums"]["platform_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_role_grants_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_role_grants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      points_ledger: {
        Row: {
          awarded_by_user_id: string | null
          created_at: string
          event_type: string
          id: string
          metadata: Json
          organization_id: string | null
          points_delta: number
          reason_code: string | null
          reverses_entry_id: string | null
          source_id: string
          source_type: string
          user_id: string
        }
        Insert: {
          awarded_by_user_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          metadata?: Json
          organization_id?: string | null
          points_delta: number
          reason_code?: string | null
          reverses_entry_id?: string | null
          source_id: string
          source_type: string
          user_id: string
        }
        Update: {
          awarded_by_user_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          metadata?: Json
          organization_id?: string | null
          points_delta?: number
          reason_code?: string | null
          reverses_entry_id?: string | null
          source_id?: string
          source_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "points_ledger_awarded_by_user_id_fkey"
            columns: ["awarded_by_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "points_ledger_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "points_ledger_reverses_entry_id_fkey"
            columns: ["reverses_entry_id"]
            isOneToOne: false
            referencedRelation: "points_ledger"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "points_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      portfolio_items: {
        Row: {
          content_type: string
          created_at: string
          description: string | null
          id: string
          object_key: string
          owner_user_id: string
          project_id: string | null
          sort_order: number
          state: Database["public"]["Enums"]["professional_asset_state"]
          title: string
          updated_at: string
          visibility: Database["public"]["Enums"]["portfolio_visibility"]
        }
        Insert: {
          content_type: string
          created_at?: string
          description?: string | null
          id?: string
          object_key: string
          owner_user_id: string
          project_id?: string | null
          sort_order?: number
          state?: Database["public"]["Enums"]["professional_asset_state"]
          title: string
          updated_at?: string
          visibility?: Database["public"]["Enums"]["portfolio_visibility"]
        }
        Update: {
          content_type?: string
          created_at?: string
          description?: string | null
          id?: string
          object_key?: string
          owner_user_id?: string
          project_id?: string | null
          sort_order?: number
          state?: Database["public"]["Enums"]["professional_asset_state"]
          title?: string
          updated_at?: string
          visibility?: Database["public"]["Enums"]["portfolio_visibility"]
        }
        Relationships: [
          {
            foreignKeyName: "portfolio_items_owner_user_id_fkey"
            columns: ["owner_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "portfolio_items_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "portfolio_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      portfolio_projects: {
        Row: {
          cover_id: string | null
          cover_kind: string | null
          created_at: string
          description: string | null
          id: string
          location: string | null
          owner_user_id: string
          sort_order: number
          title: string
          updated_at: string
          visibility: Database["public"]["Enums"]["portfolio_visibility"]
        }
        Insert: {
          cover_id?: string | null
          cover_kind?: string | null
          created_at?: string
          description?: string | null
          id?: string
          location?: string | null
          owner_user_id: string
          sort_order?: number
          title: string
          updated_at?: string
          visibility?: Database["public"]["Enums"]["portfolio_visibility"]
        }
        Update: {
          cover_id?: string | null
          cover_kind?: string | null
          created_at?: string
          description?: string | null
          id?: string
          location?: string | null
          owner_user_id?: string
          sort_order?: number
          title?: string
          updated_at?: string
          visibility?: Database["public"]["Enums"]["portfolio_visibility"]
        }
        Relationships: [
          {
            foreignKeyName: "portfolio_projects_owner_user_id_fkey"
            columns: ["owner_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      product_audience_types: {
        Row: {
          code: string
          kind: string
          sort_order: number
        }
        Insert: {
          code: string
          kind: string
          sort_order: number
        }
        Update: {
          code?: string
          kind?: string
          sort_order?: number
        }
        Relationships: []
      }
      product_audiences: {
        Row: {
          audience: string
          created_at: string
          product_id: string
        }
        Insert: {
          audience: string
          created_at?: string
          product_id: string
        }
        Update: {
          audience?: string
          created_at?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_audiences_audience_fkey"
            columns: ["audience"]
            isOneToOne: false
            referencedRelation: "product_audience_types"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "product_audiences_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_categories: {
        Row: {
          code: string
          created_at: string
          is_active: boolean
          label_ar: string
          label_en: string
          sort_order: number
        }
        Insert: {
          code: string
          created_at?: string
          is_active?: boolean
          label_ar: string
          label_en: string
          sort_order: number
        }
        Update: {
          code?: string
          created_at?: string
          is_active?: boolean
          label_ar?: string
          label_en?: string
          sort_order?: number
        }
        Relationships: []
      }
      product_image_grants: {
        Row: {
          expires_at: string
          object_key: string
          user_id: string
          workspace_org_id: string | null
        }
        Insert: {
          expires_at: string
          object_key: string
          user_id: string
          workspace_org_id?: string | null
        }
        Update: {
          expires_at?: string
          object_key?: string
          user_id?: string
          workspace_org_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_image_grants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      product_images: {
        Row: {
          content_type: string
          created_at: string
          created_by: string
          id: string
          object_key: string
          organization_id: string | null
          product_id: string
          publisher_id: string
          slot: number
          state: Database["public"]["Enums"]["professional_asset_state"]
          updated_at: string
        }
        Insert: {
          content_type: string
          created_at?: string
          created_by: string
          id?: string
          object_key: string
          organization_id?: string | null
          product_id: string
          publisher_id: string
          slot: number
          state?: Database["public"]["Enums"]["professional_asset_state"]
          updated_at?: string
        }
        Update: {
          content_type?: string
          created_at?: string
          created_by?: string
          id?: string
          object_key?: string
          organization_id?: string | null
          product_id?: string
          publisher_id?: string
          slot?: number
          state?: Database["public"]["Enums"]["professional_asset_state"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_product_images_product"
            columns: ["organization_id", "product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_product_images_publisher"
            columns: ["publisher_id", "product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["publisher_id", "id"]
          },
          {
            foreignKeyName: "product_images_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      product_offer_audiences: {
        Row: {
          audience: string
          offer_id: string
        }
        Insert: {
          audience: string
          offer_id: string
        }
        Update: {
          audience?: string
          offer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_offer_audiences_audience_fkey"
            columns: ["audience"]
            isOneToOne: false
            referencedRelation: "offer_audience_types"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "product_offer_audiences_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "own_product_offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_offer_audiences_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "product_offers"
            referencedColumns: ["id"]
          },
        ]
      }
      product_offer_items: {
        Row: {
          id: string
          marketplace_product_id: string | null
          offer_id: string
          organization_id: string | null
          position: number
          product_id: string | null
          publisher_id: string
          quantity: number
        }
        Insert: {
          id?: string
          marketplace_product_id?: string | null
          offer_id: string
          organization_id?: string | null
          position?: number
          product_id?: string | null
          publisher_id: string
          quantity?: number
        }
        Update: {
          id?: string
          marketplace_product_id?: string | null
          offer_id?: string
          organization_id?: string | null
          position?: number
          product_id?: string | null
          publisher_id?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_offer_items_offer"
            columns: ["offer_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "own_product_offers"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "fk_offer_items_offer"
            columns: ["offer_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "product_offers"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "fk_offer_items_offer_publisher"
            columns: ["offer_id", "publisher_id"]
            isOneToOne: false
            referencedRelation: "own_product_offers"
            referencedColumns: ["id", "publisher_id"]
          },
          {
            foreignKeyName: "fk_offer_items_offer_publisher"
            columns: ["offer_id", "publisher_id"]
            isOneToOne: false
            referencedRelation: "product_offers"
            referencedColumns: ["id", "publisher_id"]
          },
          {
            foreignKeyName: "fk_offer_items_product"
            columns: ["product_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "fk_offer_items_product_publisher"
            columns: ["product_id", "publisher_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id", "publisher_id"]
          },
        ]
      }
      product_offers: {
        Row: {
          archived_at: string | null
          created_at: string
          created_by: string
          currency: string
          description: string | null
          ends_at: string
          id: string
          organization_id: string | null
          published_at: string | null
          publisher_id: string
          reference_price: number | null
          starts_at: string
          status: Database["public"]["Enums"]["offer_status"]
          title: string
          total_price: number
          updated_at: string
          version: number
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          created_by: string
          currency?: string
          description?: string | null
          ends_at: string
          id?: string
          organization_id?: string | null
          published_at?: string | null
          publisher_id: string
          reference_price?: number | null
          starts_at: string
          status?: Database["public"]["Enums"]["offer_status"]
          title: string
          total_price: number
          updated_at?: string
          version?: number
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          created_by?: string
          currency?: string
          description?: string | null
          ends_at?: string
          id?: string
          organization_id?: string | null
          published_at?: string | null
          publisher_id?: string
          reference_price?: number | null
          starts_at?: string
          status?: Database["public"]["Enums"]["offer_status"]
          title?: string
          total_price?: number
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_offers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_offers_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_offers_publisher_id_fkey"
            columns: ["publisher_id"]
            isOneToOne: false
            referencedRelation: "publishers"
            referencedColumns: ["id"]
          },
        ]
      }
      product_prices: {
        Row: {
          base_price: number
          created_at: string
          organization_id: string | null
          product_id: string
          publisher_id: string
          updated_at: string
        }
        Insert: {
          base_price: number
          created_at?: string
          organization_id?: string | null
          product_id: string
          publisher_id: string
          updated_at?: string
        }
        Update: {
          base_price?: number
          created_at?: string
          organization_id?: string | null
          product_id?: string
          publisher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_product_prices_publisher"
            columns: ["publisher_id", "product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["publisher_id", "id"]
          },
          {
            foreignKeyName: "product_prices_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_prices_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          archived_at: string | null
          brand: string | null
          category: Database["public"]["Enums"]["product_category"]
          category_code: string | null
          code_normalized: string | null
          color_items: Json
          colors: string[]
          created_at: string
          created_by: string
          deleted_at: string | null
          id: string
          image_ref: string | null
          name: string
          organization_id: string | null
          published_at: string | null
          publisher_id: string
          short_description: string | null
          size_label: string | null
          sku: string | null
          status: Database["public"]["Enums"]["product_status"]
          unit: Database["public"]["Enums"]["product_unit"]
          updated_at: string
          version: number
          weight_kg: number | null
        }
        Insert: {
          archived_at?: string | null
          brand?: string | null
          category: Database["public"]["Enums"]["product_category"]
          category_code?: string | null
          code_normalized?: string | null
          color_items?: Json
          colors?: string[]
          created_at?: string
          created_by: string
          deleted_at?: string | null
          id?: string
          image_ref?: string | null
          name: string
          organization_id?: string | null
          published_at?: string | null
          publisher_id: string
          short_description?: string | null
          size_label?: string | null
          sku?: string | null
          status?: Database["public"]["Enums"]["product_status"]
          unit: Database["public"]["Enums"]["product_unit"]
          updated_at?: string
          version?: number
          weight_kg?: number | null
        }
        Update: {
          archived_at?: string | null
          brand?: string | null
          category?: Database["public"]["Enums"]["product_category"]
          category_code?: string | null
          code_normalized?: string | null
          color_items?: Json
          colors?: string[]
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          id?: string
          image_ref?: string | null
          name?: string
          organization_id?: string | null
          published_at?: string | null
          publisher_id?: string
          short_description?: string | null
          size_label?: string | null
          sku?: string | null
          status?: Database["public"]["Enums"]["product_status"]
          unit?: Database["public"]["Enums"]["product_unit"]
          updated_at?: string
          version?: number
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "products_category_code_fkey"
            columns: ["category_code"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "products_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_publisher_id_fkey"
            columns: ["publisher_id"]
            isOneToOne: false
            referencedRelation: "publishers"
            referencedColumns: ["id"]
          },
        ]
      }
      professional_certificates: {
        Row: {
          content_type: string
          created_at: string
          expires_on: string | null
          id: string
          issued_on: string | null
          issuer: string | null
          object_path: string
          original_filename: string | null
          owner_user_id: string
          state: Database["public"]["Enums"]["professional_asset_state"]
          title: string
          updated_at: string
        }
        Insert: {
          content_type: string
          created_at?: string
          expires_on?: string | null
          id?: string
          issued_on?: string | null
          issuer?: string | null
          object_path: string
          original_filename?: string | null
          owner_user_id: string
          state?: Database["public"]["Enums"]["professional_asset_state"]
          title: string
          updated_at?: string
        }
        Update: {
          content_type?: string
          created_at?: string
          expires_on?: string | null
          id?: string
          issued_on?: string | null
          issuer?: string | null
          object_path?: string
          original_filename?: string | null
          owner_user_id?: string
          state?: Database["public"]["Enums"]["professional_asset_state"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "professional_certificates_owner_user_id_fkey"
            columns: ["owner_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_contact_visibility: {
        Row: {
          show_email: boolean
          show_phone: boolean
          show_whatsapp: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          show_email?: boolean
          show_phone?: boolean
          show_whatsapp?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          show_email?: boolean
          show_phone?: boolean
          show_whatsapp?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_contact_visibility_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          gender: string | null
          first_name: string | null
          last_name: string | null
          nationality_iso2: string | null
          availability_updated_at: string | null
          available_for_work: boolean
          avatar_media_id: string | null
          bio: string | null
          city_custom_name: string | null
          city_key: string | null
          cover_media_id: string | null
          created_at: string
          deleted_at: string | null
          display_name: string
          display_name_ar: string | null
          display_name_confirmed_at: string | null
          display_name_en: string | null
          governorate_key: string | null
          headline: string | null
          id: string
          languages: string[] | null
          locality_id: string | null
          phone_country_iso2: string | null
          phone_e164: string | null
          phone_national: string | null
          phone_verified_at: string | null
          public_profile_status: Database["public"]["Enums"]["public_profile_status"]
          updated_at: string
          user_id: string
          username: string | null
          username_normalized: string | null
        }
        Insert: {
          gender?: string | null
          first_name?: string | null
          last_name?: string | null
          nationality_iso2?: string | null
          availability_updated_at?: string | null
          available_for_work?: boolean
          avatar_media_id?: string | null
          bio?: string | null
          city_custom_name?: string | null
          city_key?: string | null
          cover_media_id?: string | null
          created_at?: string
          deleted_at?: string | null
          display_name: string
          display_name_ar?: string | null
          display_name_confirmed_at?: string | null
          display_name_en?: string | null
          governorate_key?: string | null
          headline?: string | null
          id?: string
          languages?: string[] | null
          locality_id?: string | null
          phone_country_iso2?: string | null
          phone_e164?: string | null
          phone_national?: string | null
          phone_verified_at?: string | null
          public_profile_status?: Database["public"]["Enums"]["public_profile_status"]
          updated_at?: string
          user_id: string
          username?: string | null
          username_normalized?: string | null
        }
        Update: {
          gender?: string | null
          first_name?: string | null
          last_name?: string | null
          nationality_iso2?: string | null
          availability_updated_at?: string | null
          available_for_work?: boolean
          avatar_media_id?: string | null
          bio?: string | null
          city_custom_name?: string | null
          city_key?: string | null
          cover_media_id?: string | null
          created_at?: string
          deleted_at?: string | null
          display_name?: string
          display_name_ar?: string | null
          display_name_confirmed_at?: string | null
          display_name_en?: string | null
          governorate_key?: string | null
          headline?: string | null
          id?: string
          languages?: string[] | null
          locality_id?: string | null
          phone_country_iso2?: string | null
          phone_e164?: string | null
          phone_national?: string | null
          phone_verified_at?: string | null
          public_profile_status?: Database["public"]["Enums"]["public_profile_status"]
          updated_at?: string
          user_id?: string
          username?: string | null
          username_normalized?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_profiles_avatar_media_id"
            columns: ["avatar_media_id"]
            isOneToOne: false
            referencedRelation: "avatar_uploads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_cover_media_id_fkey"
            columns: ["cover_media_id"]
            isOneToOne: false
            referencedRelation: "avatar_uploads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          activated_at: string | null
          branch_id: string | null
          completed_at: string | null
          created_at: string
          created_by: string
          description: string | null
          executing_org_id: string
          id: string
          location: string | null
          order_id: string
          requester_org_id: string
          start_date: string | null
          status: Database["public"]["Enums"]["project_status"]
          target_date: string | null
          title: string
          updated_at: string
          version: number
        }
        Insert: {
          activated_at?: string | null
          branch_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          executing_org_id: string
          id?: string
          location?: string | null
          order_id: string
          requester_org_id: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          target_date?: string | null
          title: string
          updated_at?: string
          version?: number
        }
        Update: {
          activated_at?: string | null
          branch_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          executing_org_id?: string
          id?: string
          location?: string | null
          order_id?: string
          requester_org_id?: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          target_date?: string | null
          title?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_projects_branch"
            columns: ["requester_org_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "projects_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_executing_org_id_fkey"
            columns: ["executing_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "order_category_spend"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "projects_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "order_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_requester_org_id_fkey"
            columns: ["requester_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      publishers: {
        Row: {
          approval_id: string | null
          approved_at: string | null
          approved_by: string | null
          created_at: string
          display_name: string | null
          id: string
          kind: Database["public"]["Enums"]["publisher_kind"]
          organization_id: string | null
          revoked_at: string | null
          revoked_by: string | null
          status: Database["public"]["Enums"]["publisher_status"]
          status_reason: string | null
          suspended_at: string | null
          suspended_by: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          approval_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          kind: Database["public"]["Enums"]["publisher_kind"]
          organization_id?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          status?: Database["public"]["Enums"]["publisher_status"]
          status_reason?: string | null
          suspended_at?: string | null
          suspended_by?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          approval_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["publisher_kind"]
          organization_id?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          status?: Database["public"]["Enums"]["publisher_status"]
          status_reason?: string | null
          suspended_at?: string | null
          suspended_by?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "publishers_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: false
            referencedRelation: "verifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publishers_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publishers_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publishers_revoked_by_fkey"
            columns: ["revoked_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publishers_suspended_by_fkey"
            columns: ["suspended_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publishers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_request_images: {
        Row: {
          content_type: string
          created_at: string
          created_by: string
          id: string
          item_id: string
          object_key: string
          owner_scope: string
          request_id: string
          slot: number
          state: Database["public"]["Enums"]["professional_asset_state"]
          updated_at: string
        }
        Insert: {
          content_type: string
          created_at?: string
          created_by: string
          id?: string
          item_id: string
          object_key: string
          owner_scope: string
          request_id: string
          slot: number
          state?: Database["public"]["Enums"]["professional_asset_state"]
          updated_at?: string
        }
        Update: {
          content_type?: string
          created_at?: string
          created_by?: string
          id?: string
          item_id?: string
          object_key?: string
          owner_scope?: string
          request_id?: string
          slot?: number
          state?: Database["public"]["Enums"]["professional_asset_state"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_pri_img_item"
            columns: ["request_id", "item_id"]
            isOneToOne: false
            referencedRelation: "purchase_request_items"
            referencedColumns: ["request_id", "id"]
          },
          {
            foreignKeyName: "purchase_request_images_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_request_items: {
        Row: {
          category_code: string
          code: string | null
          color_items: Json
          created_at: string
          id: string
          name: string
          position: number
          quantity: number
          request_id: string
          specs: string | null
          unit: Database["public"]["Enums"]["product_unit"]
          updated_at: string
        }
        Insert: {
          category_code: string
          code?: string | null
          color_items?: Json
          created_at?: string
          id?: string
          name: string
          position: number
          quantity: number
          request_id: string
          specs?: string | null
          unit: Database["public"]["Enums"]["product_unit"]
          updated_at?: string
        }
        Update: {
          category_code?: string
          code?: string | null
          color_items?: Json
          created_at?: string
          id?: string
          name?: string
          position?: number
          quantity?: number
          request_id?: string
          specs?: string | null
          unit?: Database["public"]["Enums"]["product_unit"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_request_items_category_code_fkey"
            columns: ["category_code"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "purchase_request_items_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "purchase_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_request_response_items: {
        Row: {
          id: string
          line_total: number | null
          note: string | null
          offered_quantity: number
          request_item_id: string
          requested_quantity: number
          response_id: string
          unit: Database["public"]["Enums"]["product_unit"]
          unit_price: number
        }
        Insert: {
          id?: string
          line_total?: number | null
          note?: string | null
          offered_quantity: number
          request_item_id: string
          requested_quantity: number
          response_id: string
          unit: Database["public"]["Enums"]["product_unit"]
          unit_price: number
        }
        Update: {
          id?: string
          line_total?: number | null
          note?: string | null
          offered_quantity?: number
          request_item_id?: string
          requested_quantity?: number
          response_id?: string
          unit?: Database["public"]["Enums"]["product_unit"]
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_request_response_items_request_item_id_fkey"
            columns: ["request_item_id"]
            isOneToOne: false
            referencedRelation: "purchase_request_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_request_response_items_response_id_fkey"
            columns: ["response_id"]
            isOneToOne: false
            referencedRelation: "purchase_request_responses"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_request_responses: {
        Row: {
          coverage: string
          created_at: string
          currency: string
          id: string
          note: string | null
          request_id: string
          responder_org_id: string
          shortlisted: boolean
          shortlisted_at: string | null
          shortlisted_by: string | null
          status: Database["public"]["Enums"]["purchase_response_status"]
          submitted_by: string
          total: number
          updated_at: string
          valid_until: string | null
          version: number
        }
        Insert: {
          coverage: string
          created_at?: string
          currency?: string
          id?: string
          note?: string | null
          request_id: string
          responder_org_id: string
          shortlisted?: boolean
          shortlisted_at?: string | null
          shortlisted_by?: string | null
          status?: Database["public"]["Enums"]["purchase_response_status"]
          submitted_by: string
          total: number
          updated_at?: string
          valid_until?: string | null
          version?: number
        }
        Update: {
          coverage?: string
          created_at?: string
          currency?: string
          id?: string
          note?: string | null
          request_id?: string
          responder_org_id?: string
          shortlisted?: boolean
          shortlisted_at?: string | null
          shortlisted_by?: string | null
          status?: Database["public"]["Enums"]["purchase_response_status"]
          submitted_by?: string
          total?: number
          updated_at?: string
          valid_until?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_request_responses_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "purchase_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_request_responses_responder_org_id_fkey"
            columns: ["responder_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_request_responses_shortlisted_by_fkey"
            columns: ["shortlisted_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_request_responses_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_requests: {
        Row: {
          cancelled_at: string | null
          closed_at: string | null
          created_at: string
          id: string
          needed_by: string | null
          notes: string | null
          published_at: string | null
          requester_audience: string
          requester_org_id: string | null
          requester_user_id: string
          share_with_showrooms: boolean
          status: Database["public"]["Enums"]["purchase_request_status"]
          title: string
          updated_at: string
          version: number
        }
        Insert: {
          cancelled_at?: string | null
          closed_at?: string | null
          created_at?: string
          id?: string
          needed_by?: string | null
          notes?: string | null
          published_at?: string | null
          requester_audience: string
          requester_org_id?: string | null
          requester_user_id: string
          share_with_showrooms?: boolean
          status?: Database["public"]["Enums"]["purchase_request_status"]
          title: string
          updated_at?: string
          version?: number
        }
        Update: {
          cancelled_at?: string | null
          closed_at?: string | null
          created_at?: string
          id?: string
          needed_by?: string | null
          notes?: string | null
          published_at?: string | null
          requester_audience?: string
          requester_org_id?: string | null
          requester_user_id?: string
          share_with_showrooms?: boolean
          status?: Database["public"]["Enums"]["purchase_request_status"]
          title?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_requests_requester_audience_fkey"
            columns: ["requester_audience"]
            isOneToOne: false
            referencedRelation: "product_audience_types"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "purchase_requests_requester_org_id_fkey"
            columns: ["requester_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_requests_requester_user_id_fkey"
            columns: ["requester_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      quotation_items: {
        Row: {
          created_at: string
          id: string
          line_total: number | null
          product_name: string
          quantity: number
          quotation_id: string
          rfq_item_id: string
          unit: Database["public"]["Enums"]["product_unit"]
          unit_price: number
        }
        Insert: {
          created_at?: string
          id?: string
          line_total?: number | null
          product_name: string
          quantity: number
          quotation_id: string
          rfq_item_id: string
          unit: Database["public"]["Enums"]["product_unit"]
          unit_price?: number
        }
        Update: {
          created_at?: string
          id?: string
          line_total?: number | null
          product_name?: string
          quantity?: number
          quotation_id?: string
          rfq_item_id?: string
          unit?: Database["public"]["Enums"]["product_unit"]
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_quotation_items_quotation"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "quotation_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_quotation_items_quotation"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_quotation_items_rfq_item"
            columns: ["rfq_item_id"]
            isOneToOne: false
            referencedRelation: "rfq_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_items_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "quotation_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_items_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
        ]
      }
      quotations: {
        Row: {
          created_at: string
          created_by: string
          decided_at: string | null
          decided_by: string | null
          id: string
          note: string | null
          requester_org_id: string
          rfq_id: string
          status: Database["public"]["Enums"]["quotation_status"]
          submitted_at: string | null
          subtotal: number
          supplier_org_id: string
          total: number
          updated_at: string
          validity_date: string | null
          version: number
        }
        Insert: {
          created_at?: string
          created_by: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          note?: string | null
          requester_org_id: string
          rfq_id: string
          status?: Database["public"]["Enums"]["quotation_status"]
          submitted_at?: string | null
          subtotal?: number
          supplier_org_id: string
          total?: number
          updated_at?: string
          validity_date?: string | null
          version?: number
        }
        Update: {
          created_at?: string
          created_by?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          note?: string | null
          requester_org_id?: string
          rfq_id?: string
          status?: Database["public"]["Enums"]["quotation_status"]
          submitted_at?: string | null
          subtotal?: number
          supplier_org_id?: string
          total?: number
          updated_at?: string
          validity_date?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "quotations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_requester_org_id_fkey"
            columns: ["requester_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_rfq_id_fkey"
            columns: ["rfq_id"]
            isOneToOne: false
            referencedRelation: "rfq_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_rfq_id_fkey"
            columns: ["rfq_id"]
            isOneToOne: false
            referencedRelation: "rfqs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_supplier_org_id_fkey"
            columns: ["supplier_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      request_image_grants: {
        Row: {
          expires_at: string
          object_key: string
          user_id: string
          workspace_org_id: string
        }
        Insert: {
          expires_at: string
          object_key: string
          user_id: string
          workspace_org_id: string
        }
        Update: {
          expires_at?: string
          object_key?: string
          user_id?: string
          workspace_org_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "request_image_grants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      reserved_usernames: {
        Row: {
          normalized: string
        }
        Insert: {
          normalized: string
        }
        Update: {
          normalized?: string
        }
        Relationships: []
      }
      rfq_items: {
        Row: {
          created_at: string
          id: string
          note: string | null
          product_id: string | null
          product_name: string
          quantity: number
          rfq_id: string
          unit: Database["public"]["Enums"]["product_unit"]
        }
        Insert: {
          created_at?: string
          id?: string
          note?: string | null
          product_id?: string | null
          product_name: string
          quantity: number
          rfq_id: string
          unit: Database["public"]["Enums"]["product_unit"]
        }
        Update: {
          created_at?: string
          id?: string
          note?: string | null
          product_id?: string | null
          product_name?: string
          quantity?: number
          rfq_id?: string
          unit?: Database["public"]["Enums"]["product_unit"]
        }
        Relationships: [
          {
            foreignKeyName: "fk_rfq_items_product"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rfq_items_rfq_id_fkey"
            columns: ["rfq_id"]
            isOneToOne: false
            referencedRelation: "rfq_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rfq_items_rfq_id_fkey"
            columns: ["rfq_id"]
            isOneToOne: false
            referencedRelation: "rfqs"
            referencedColumns: ["id"]
          },
        ]
      }
      rfqs: {
        Row: {
          closed_at: string | null
          created_at: string
          created_by: string
          id: string
          note: string | null
          requester_branch_id: string | null
          requester_org_id: string
          required_date: string | null
          status: Database["public"]["Enums"]["rfq_status"]
          submitted_at: string | null
          supplier_org_id: string
          title: string
          updated_at: string
          version: number
        }
        Insert: {
          closed_at?: string | null
          created_at?: string
          created_by: string
          id?: string
          note?: string | null
          requester_branch_id?: string | null
          requester_org_id: string
          required_date?: string | null
          status?: Database["public"]["Enums"]["rfq_status"]
          submitted_at?: string | null
          supplier_org_id: string
          title: string
          updated_at?: string
          version?: number
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          created_by?: string
          id?: string
          note?: string | null
          requester_branch_id?: string | null
          requester_org_id?: string
          required_date?: string | null
          status?: Database["public"]["Enums"]["rfq_status"]
          submitted_at?: string | null
          supplier_org_id?: string
          title?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_rfqs_requester_branch"
            columns: ["requester_org_id", "requester_branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "rfqs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rfqs_requester_org_id_fkey"
            columns: ["requester_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rfqs_supplier_org_id_fkey"
            columns: ["supplier_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_activities: {
        Row: {
          activity_type: Database["public"]["Enums"]["sales_activity_type"]
          actor_membership_id: string
          branch_id: string | null
          created_at: string
          created_by: string
          customer_id: string | null
          id: string
          lead_id: string | null
          metadata: Json
          occurred_at: string
          organization_id: string
          summary: string
        }
        Insert: {
          activity_type: Database["public"]["Enums"]["sales_activity_type"]
          actor_membership_id: string
          branch_id?: string | null
          created_at?: string
          created_by: string
          customer_id?: string | null
          id?: string
          lead_id?: string | null
          metadata?: Json
          occurred_at?: string
          organization_id: string
          summary: string
        }
        Update: {
          activity_type?: Database["public"]["Enums"]["sales_activity_type"]
          actor_membership_id?: string
          branch_id?: string | null
          created_at?: string
          created_by?: string
          customer_id?: string | null
          id?: string
          lead_id?: string | null
          metadata?: Json
          occurred_at?: string
          organization_id?: string
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_sales_activity_actor"
            columns: ["organization_id", "actor_membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_sales_activity_branch"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_sales_activity_customer"
            columns: ["organization_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_sales_activity_lead"
            columns: ["organization_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_sales_activity_lead"
            columns: ["organization_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "sales_my_open_leads"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "sales_activities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_activities_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_jobs: {
        Row: {
          created_at: string
          job_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          job_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          job_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_jobs_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_jobs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_product_offers: {
        Row: {
          created_at: string
          offer_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          offer_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          offer_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_product_offers_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "own_product_offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_product_offers_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "product_offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_product_offers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_products: {
        Row: {
          created_at: string
          note: string | null
          organization_id: string
          product_id: string
          saved_by: string
        }
        Insert: {
          created_at?: string
          note?: string | null
          organization_id: string
          product_id: string
          saved_by: string
        }
        Update: {
          created_at?: string
          note?: string | null
          organization_id?: string
          product_id?: string
          saved_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_products_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_products_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_products_saved_by_fkey"
            columns: ["saved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_searches: {
        Row: {
          created_at: string
          filters: Json
          id: string
          name: string
          scope: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          filters?: Json
          id?: string
          name: string
          scope: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          filters?: Json
          id?: string
          name?: string
          scope?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_searches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      secondary_phone_reservations: {
        Row: {
          created_at: string
          ended_at: string | null
          expires_at: string
          id: string
          phone_e164: string
          renewal_count: number
          renewed_at: string | null
          status: Database["public"]["Enums"]["secondary_phone_status"]
          user_id: string
        }
        Insert: {
          created_at?: string
          ended_at?: string | null
          expires_at: string
          id?: string
          phone_e164: string
          renewal_count?: number
          renewed_at?: string | null
          status?: Database["public"]["Enums"]["secondary_phone_status"]
          user_id: string
        }
        Update: {
          created_at?: string
          ended_at?: string | null
          expires_at?: string
          id?: string
          phone_e164?: string
          renewal_count?: number
          renewed_at?: string | null
          status?: Database["public"]["Enums"]["secondary_phone_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "secondary_phone_reservations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      site_page_events: {
        Row: {
          action: string
          actor_id: string
          at: string
          id: number
          page_key: string
          reason: string
          version_number: number | null
        }
        Insert: {
          action: string
          actor_id: string
          at?: string
          id?: number
          page_key: string
          reason: string
          version_number?: number | null
        }
        Update: {
          action?: string
          actor_id?: string
          at?: string
          id?: number
          page_key?: string
          reason?: string
          version_number?: number | null
        }
        Relationships: []
      }
      site_page_versions: {
        Row: {
          content: Json
          id: number
          number: number
          page_key: string
          published_at: string
          published_by: string
        }
        Insert: {
          content: Json
          id?: number
          number: number
          page_key: string
          published_at?: string
          published_by: string
        }
        Update: {
          content?: Json
          id?: number
          number?: number
          page_key?: string
          published_at?: string
          published_by?: string
        }
        Relationships: []
      }
      site_pages: {
        Row: {
          draft: Json | null
          draft_updated_at: string | null
          draft_updated_by: string | null
          draft_version: number
          key: string
          kind: string
          published_version_id: number | null
        }
        Insert: {
          draft?: Json | null
          draft_updated_at?: string | null
          draft_updated_by?: string | null
          draft_version?: number
          key: string
          kind: string
          published_version_id?: number | null
        }
        Update: {
          draft?: Json | null
          draft_updated_at?: string | null
          draft_updated_by?: string | null
          draft_version?: number
          key?: string
          kind?: string
          published_version_id?: number | null
        }
        Relationships: []
      }
      subscription_plans: {
        Row: {
          bullets: Json
          icon: string
          id: string
          key: string
          name: string
          position: number
          status: string
        }
        Insert: {
          bullets?: Json
          icon: string
          id?: string
          key: string
          name: string
          position: number
          status: string
        }
        Update: {
          bullets?: Json
          icon?: string
          id?: string
          key?: string
          name?: string
          position?: number
          status?: string
        }
        Relationships: []
      }
      trade_specialties: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          key: string
          sort_order: number
          trade_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          key: string
          sort_order?: number
          trade_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          key?: string
          sort_order?: number
          trade_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_specialties_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "trades"
            referencedColumns: ["id"]
          },
        ]
      }
      trades: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          key: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          key: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          key?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      user_activities: {
        Row: {
          activity_id: string
          created_at: string
          user_id: string
        }
        Insert: {
          activity_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          activity_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_activities_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_activities_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_availability_windows: {
        Row: {
          available_from: string
          available_to: string | null
          created_at: string
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          available_from: string
          available_to?: string | null
          created_at?: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          available_from?: string
          available_to?: string | null
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_availability_windows_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_service_areas: {
        Row: {
          city_key: string | null
          created_at: string
          governorate_key: string
          id: string
          is_primary: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          city_key?: string | null
          created_at?: string
          governorate_key: string
          id?: string
          is_primary?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          city_key?: string | null
          created_at?: string
          governorate_key?: string
          id?: string
          is_primary?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_service_areas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_trade_specialties: {
        Row: {
          created_at: string
          specialty_id: string
          trade_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          specialty_id: string
          trade_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          specialty_id?: string
          trade_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_user_trade_specialties_specialty"
            columns: ["trade_id", "specialty_id"]
            isOneToOne: false
            referencedRelation: "trade_specialties"
            referencedColumns: ["trade_id", "id"]
          },
          {
            foreignKeyName: "fk_user_trade_specialties_user_trade"
            columns: ["user_id", "trade_id"]
            isOneToOne: false
            referencedRelation: "user_trades"
            referencedColumns: ["user_id", "trade_id"]
          },
          {
            foreignKeyName: "user_trade_specialties_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_trades: {
        Row: {
          created_at: string
          is_primary: boolean
          trade_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          is_primary?: boolean
          trade_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          is_primary?: boolean
          trade_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_trades_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "trades"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_trades_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          birth_date: string | null
          created_at: string
          id: string
          is_verified: boolean
          locale: string
          primary_account_type:
            | Database["public"]["Enums"]["persona_type"]
            | null
          status: Database["public"]["Enums"]["user_status"]
          updated_at: string
        }
        Insert: {
          birth_date?: string | null
          created_at?: string
          id: string
          is_verified?: boolean
          locale?: string
          primary_account_type?:
            | Database["public"]["Enums"]["persona_type"]
            | null
          status?: Database["public"]["Enums"]["user_status"]
          updated_at?: string
        }
        Update: {
          birth_date?: string | null
          created_at?: string
          id?: string
          is_verified?: boolean
          locale?: string
          primary_account_type?:
            | Database["public"]["Enums"]["persona_type"]
            | null
          status?: Database["public"]["Enums"]["user_status"]
          updated_at?: string
        }
        Relationships: []
      }
      verification_documents: {
        Row: {
          created_at: string
          doc_type: string
          id: string
          storage_object_path: string | null
          verification_id: string
        }
        Insert: {
          created_at?: string
          doc_type: string
          id?: string
          storage_object_path?: string | null
          verification_id: string
        }
        Update: {
          created_at?: string
          doc_type?: string
          id?: string
          storage_object_path?: string | null
          verification_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "verification_documents_verification_id_fkey"
            columns: ["verification_id"]
            isOneToOne: false
            referencedRelation: "verifications"
            referencedColumns: ["id"]
          },
        ]
      }
      verifications: {
        Row: {
          applied_at: string | null
          created_at: string
          decided_at: string | null
          expires_at: string | null
          grants_public_listing: boolean
          id: string
          metadata: Json
          organization_id: string | null
          reason: string | null
          requested_account_type:
            | Database["public"]["Enums"]["persona_type"]
            | null
          reviewer_id: string | null
          status: Database["public"]["Enums"]["verification_status"]
          subject_type: Database["public"]["Enums"]["verification_subject"]
          submitted_at: string
          updated_at: string
          user_id: string | null
          verification_type: Database["public"]["Enums"]["verification_type"]
        }
        Insert: {
          applied_at?: string | null
          created_at?: string
          decided_at?: string | null
          expires_at?: string | null
          grants_public_listing?: boolean
          id?: string
          metadata?: Json
          organization_id?: string | null
          reason?: string | null
          requested_account_type?:
            | Database["public"]["Enums"]["persona_type"]
            | null
          reviewer_id?: string | null
          status?: Database["public"]["Enums"]["verification_status"]
          subject_type: Database["public"]["Enums"]["verification_subject"]
          submitted_at?: string
          updated_at?: string
          user_id?: string | null
          verification_type: Database["public"]["Enums"]["verification_type"]
        }
        Update: {
          applied_at?: string | null
          created_at?: string
          decided_at?: string | null
          expires_at?: string | null
          grants_public_listing?: boolean
          id?: string
          metadata?: Json
          organization_id?: string | null
          reason?: string | null
          requested_account_type?:
            | Database["public"]["Enums"]["persona_type"]
            | null
          reviewer_id?: string | null
          status?: Database["public"]["Enums"]["verification_status"]
          subject_type?: Database["public"]["Enums"]["verification_subject"]
          submitted_at?: string
          updated_at?: string
          user_id?: string | null
          verification_type?: Database["public"]["Enums"]["verification_type"]
        }
        Relationships: [
          {
            foreignKeyName: "verifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verifications_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      job_applicants: {
        Row: {
          application_id: string | null
          applied_at: string | null
          avatar_media_id: string | null
          decided_at: string | null
          decision_reason: string | null
          display_name: string | null
          headline: string | null
          job_id: string | null
          note: string | null
          primary_trade_key: string | null
          public_profile_id: string | null
          service_areas: string[] | null
          status: Database["public"]["Enums"]["job_application_status"] | null
          trade_keys: string[] | null
          years_experience: number | null
        }
        Relationships: []
      }
      job_trade_labels: {
        Row: {
          job_id: string | null
          trade_is_active: boolean | null
          trade_key: string | null
        }
        Relationships: []
      }
      my_assignment_contacts: {
        Row: {
          assignment_id: string | null
          contact_name: string | null
          email: string | null
          org_name: string | null
          phone: string | null
        }
        Relationships: []
      }
      my_job_applications: {
        Row: {
          city: string | null
          created_at: string | null
          decided_at: string | null
          decision_reason: string | null
          ends_by: string | null
          expected_duration_days: number | null
          governorate: string | null
          id: string | null
          job_description: string | null
          job_id: string | null
          job_status: Database["public"]["Enums"]["job_status"] | null
          job_title: string | null
          note: string | null
          offered_amount: number | null
          offered_currency: string | null
          poster_org_name: string | null
          published_at: string | null
          starts_on: string | null
          status: Database["public"]["Enums"]["job_application_status"] | null
          trade_key: string | null
        }
        Relationships: []
      }
      my_job_assignments: {
        Row: {
          agreed_amount: number | null
          agreed_currency: string | null
          application_id: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          city: string | null
          completed_at: string | null
          created_at: string | null
          ends_by: string | null
          expected_duration_days: number | null
          governorate: string | null
          id: string | null
          job_description: string | null
          job_id: string | null
          job_status: Database["public"]["Enums"]["job_status"] | null
          job_title: string | null
          last_progress_at: string | null
          latest_progress_percent: number | null
          poster_org_name: string | null
          published_at: string | null
          site_address: string | null
          started_at: string | null
          starts_on: string | null
          status: Database["public"]["Enums"]["job_assignment_status"] | null
          trade_is_active: boolean | null
          trade_key: string | null
          version: number | null
        }
        Relationships: []
      }
      my_job_reviews: {
        Row: {
          comment: string | null
          created_at: string | null
          id: string | null
          job_title: string | null
          org_name: string | null
          rating: number | null
          trade_key: string | null
        }
        Relationships: []
      }
      my_network_candidates: {
        Row: {
          business_type: string | null
          candidate_kind: string | null
          city: string | null
          contact_email: string | null
          contact_phone: string | null
          contact_whatsapp: string | null
          created_at: string | null
          decided_at: string | null
          decision_reason: string | null
          display_name: string | null
          governorate: string | null
          id: string | null
          note: string | null
          status: string | null
          submitted_by: string | null
          submitted_by_org_id: string | null
          trade_key: string | null
        }
        Insert: {
          business_type?: string | null
          candidate_kind?: string | null
          city?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          contact_whatsapp?: string | null
          created_at?: string | null
          decided_at?: string | null
          decision_reason?: string | null
          display_name?: string | null
          governorate?: string | null
          id?: string | null
          note?: string | null
          status?: string | null
          submitted_by?: string | null
          submitted_by_org_id?: string | null
          trade_key?: string | null
        }
        Update: {
          business_type?: string | null
          candidate_kind?: string | null
          city?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          contact_whatsapp?: string | null
          created_at?: string | null
          decided_at?: string | null
          decision_reason?: string | null
          display_name?: string | null
          governorate?: string | null
          id?: string | null
          note?: string | null
          status?: string | null
          submitted_by?: string | null
          submitted_by_org_id?: string | null
          trade_key?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "network_candidates_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "network_candidates_submitted_by_org_id_fkey"
            columns: ["submitted_by_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "network_candidates_trade_key_fkey"
            columns: ["trade_key"]
            isOneToOne: false
            referencedRelation: "trades"
            referencedColumns: ["key"]
          },
        ]
      }
      my_network_organizations: {
        Row: {
          completed_count: number | null
          first_completed_at: string | null
          last_completed_at: string | null
          latest_assignment_id: string | null
          latest_job_title: string | null
          org_id: string | null
          org_name: string | null
          review_count: number | null
          trade_keys: string[] | null
        }
        Relationships: []
      }
      my_network_referrals: {
        Row: {
          city: string | null
          created_at: string | null
          decided_at: string | null
          decision_reason: string | null
          display_name: string | null
          governorate: string | null
          id: string | null
          note: string | null
          organization_id: string | null
          organization_name: string | null
          origin: Database["public"]["Enums"]["network_referral_origin"] | null
          phone: string | null
          status: Database["public"]["Enums"]["network_referral_status"] | null
        }
        Relationships: []
      }
      my_network_work_history: {
        Row: {
          agreed_amount: number | null
          agreed_currency: string | null
          assignment_id: string | null
          completed_at: string | null
          job_title: string | null
          org_id: string | null
          org_name: string | null
          trade_key: string | null
        }
        Relationships: []
      }
      open_job_opportunities: {
        Row: {
          city: string | null
          description: string | null
          ends_by: string | null
          expected_duration_days: number | null
          governorate: string | null
          has_applied: boolean | null
          id: string | null
          offered_amount: number | null
          offered_currency: string | null
          poster_org_id: string | null
          poster_org_name: string | null
          published_at: string | null
          starts_on: string | null
          title: string | null
          trade_key: string | null
        }
        Relationships: []
      }
      order_category_spend: {
        Row: {
          amount: number | null
          category: Database["public"]["Enums"]["product_category"] | null
          confirmed_at: string | null
          order_id: string | null
          requester_branch_id: string | null
          requester_org_id: string | null
          status: Database["public"]["Enums"]["order_status"] | null
          supplier_org_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_orders_requester_branch"
            columns: ["requester_org_id", "requester_branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "orders_requester_org_id_fkey"
            columns: ["requester_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_supplier_org_id_fkey"
            columns: ["supplier_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      order_list: {
        Row: {
          completed_at: string | null
          confirmed_at: string | null
          created_at: string | null
          has_project: boolean | null
          id: string | null
          item_count: number | null
          quotation_id: string | null
          requester_branch_id: string | null
          requester_name: string | null
          requester_org_id: string | null
          rfq_id: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["order_status"] | null
          supplier_name: string | null
          supplier_org_id: string | null
          title: string | null
          total: number | null
          updated_at: string | null
          version: number | null
        }
        Insert: {
          completed_at?: string | null
          confirmed_at?: string | null
          created_at?: string | null
          has_project?: never
          id?: string | null
          item_count?: never
          quotation_id?: string | null
          requester_branch_id?: string | null
          requester_name?: never
          requester_org_id?: string | null
          rfq_id?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["order_status"] | null
          supplier_name?: never
          supplier_org_id?: string | null
          title?: string | null
          total?: number | null
          updated_at?: string | null
          version?: number | null
        }
        Update: {
          completed_at?: string | null
          confirmed_at?: string | null
          created_at?: string | null
          has_project?: never
          id?: string | null
          item_count?: never
          quotation_id?: string | null
          requester_branch_id?: string | null
          requester_name?: never
          requester_org_id?: string | null
          rfq_id?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["order_status"] | null
          supplier_name?: never
          supplier_org_id?: string | null
          title?: string | null
          total?: number | null
          updated_at?: string | null
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_orders_requester_branch"
            columns: ["requester_org_id", "requester_branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "orders_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: true
            referencedRelation: "quotation_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: true
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_requester_org_id_fkey"
            columns: ["requester_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_rfq_id_fkey"
            columns: ["rfq_id"]
            isOneToOne: false
            referencedRelation: "rfq_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_rfq_id_fkey"
            columns: ["rfq_id"]
            isOneToOne: false
            referencedRelation: "rfqs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_supplier_org_id_fkey"
            columns: ["supplier_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_public_directory: {
        Row: {
          id: string | null
          is_verified: boolean | null
          locality_id: string | null
          logo_media_id: string | null
          name: string | null
          org_type: Database["public"]["Enums"]["organization_type"] | null
          primary_locale: string | null
          slug: string | null
        }
        Relationships: []
      }
      organization_public_location: {
        Row: {
          city_key: string | null
          governorate_key: string | null
          id: string | null
        }
        Relationships: []
      }
      own_product_offer_links: {
        Row: {
          offer_id: string | null
          organization_id: string | null
          phase: string | null
          product_id: string | null
          quantity: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_offer_items_offer"
            columns: ["offer_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "own_product_offers"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "fk_offer_items_offer"
            columns: ["offer_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "product_offers"
            referencedColumns: ["id", "organization_id"]
          },
          {
            foreignKeyName: "fk_offer_items_product"
            columns: ["product_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id", "organization_id"]
          },
        ]
      }
      own_product_offers: {
        Row: {
          archived_at: string | null
          audiences: string[] | null
          created_at: string | null
          created_by: string | null
          currency: string | null
          description: string | null
          ends_at: string | null
          id: string | null
          invalid_item_count: number | null
          item_count: number | null
          organization_id: string | null
          phase: string | null
          published_at: string | null
          publisher_id: string | null
          reference_price: number | null
          search_text: string | null
          starts_at: string | null
          status: Database["public"]["Enums"]["offer_status"] | null
          title: string | null
          total_price: number | null
          total_quantity: number | null
          updated_at: string | null
          version: number | null
        }
        Insert: {
          archived_at?: string | null
          audiences?: never
          created_at?: string | null
          created_by?: string | null
          currency?: string | null
          description?: string | null
          ends_at?: string | null
          id?: string | null
          invalid_item_count?: never
          item_count?: never
          organization_id?: string | null
          phase?: never
          published_at?: string | null
          publisher_id?: string | null
          reference_price?: number | null
          search_text?: never
          starts_at?: string | null
          status?: Database["public"]["Enums"]["offer_status"] | null
          title?: string | null
          total_price?: number | null
          total_quantity?: never
          updated_at?: string | null
          version?: number | null
        }
        Update: {
          archived_at?: string | null
          audiences?: never
          created_at?: string | null
          created_by?: string | null
          currency?: string | null
          description?: string | null
          ends_at?: string | null
          id?: string | null
          invalid_item_count?: never
          item_count?: never
          organization_id?: string | null
          phase?: never
          published_at?: string | null
          publisher_id?: string | null
          reference_price?: number | null
          search_text?: never
          starts_at?: string | null
          status?: Database["public"]["Enums"]["offer_status"] | null
          title?: string | null
          total_price?: number | null
          total_quantity?: never
          updated_at?: string | null
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "product_offers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_offers_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_offers_publisher_id_fkey"
            columns: ["publisher_id"]
            isOneToOne: false
            referencedRelation: "publishers"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_public_directory: {
        Row: {
          availability_updated_at: string | null
          available_for_work: boolean | null
          avatar_media_id: string | null
          bio: string | null
          display_name: string | null
          headline: string | null
          id: string | null
          languages: string[] | null
          locality_id: string | null
          persona: Database["public"]["Enums"]["persona_type"] | null
          primary_trade_key: string | null
          service_areas: string[] | null
          services: string[] | null
          specialization: string | null
          trade_keys: string[] | null
          years_experience: number | null
        }
        Relationships: []
      }
      project_list: {
        Row: {
          activated_at: string | null
          branch_id: string | null
          completed_at: string | null
          created_at: string | null
          executing_name: string | null
          executing_org_id: string | null
          id: string | null
          location: string | null
          order_id: string | null
          order_total: number | null
          requester_name: string | null
          requester_org_id: string | null
          start_date: string | null
          status: Database["public"]["Enums"]["project_status"] | null
          target_date: string | null
          title: string | null
          updated_at: string | null
          version: number | null
        }
        Insert: {
          activated_at?: string | null
          branch_id?: string | null
          completed_at?: string | null
          created_at?: string | null
          executing_name?: never
          executing_org_id?: string | null
          id?: string | null
          location?: string | null
          order_id?: string | null
          order_total?: never
          requester_name?: never
          requester_org_id?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["project_status"] | null
          target_date?: string | null
          title?: string | null
          updated_at?: string | null
          version?: number | null
        }
        Update: {
          activated_at?: string | null
          branch_id?: string | null
          completed_at?: string | null
          created_at?: string | null
          executing_name?: never
          executing_org_id?: string | null
          id?: string | null
          location?: string | null
          order_id?: string | null
          order_total?: never
          requester_name?: never
          requester_org_id?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["project_status"] | null
          target_date?: string | null
          title?: string | null
          updated_at?: string | null
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_projects_branch"
            columns: ["requester_org_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "projects_executing_org_id_fkey"
            columns: ["executing_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "order_category_spend"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "projects_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "order_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_requester_org_id_fkey"
            columns: ["requester_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      public_portfolio_items: {
        Row: {
          description: string | null
          id: string | null
          profile_id: string | null
          sort_order: number | null
          title: string | null
        }
        Relationships: []
      }
      public_profile_reviews: {
        Row: {
          comment: string | null
          created_at: string | null
          id: string | null
          job_title: string | null
          org_name: string | null
          profile_id: string | null
          rating: number | null
          trade_key: string | null
        }
        Relationships: []
      }
      quotation_list: {
        Row: {
          created_at: string | null
          decided_at: string | null
          id: string | null
          item_count: number | null
          requester_name: string | null
          requester_org_id: string | null
          rfq_id: string | null
          rfq_title: string | null
          status: Database["public"]["Enums"]["quotation_status"] | null
          submitted_at: string | null
          subtotal: number | null
          supplier_name: string | null
          supplier_org_id: string | null
          total: number | null
          updated_at: string | null
          validity_date: string | null
          version: number | null
        }
        Relationships: [
          {
            foreignKeyName: "quotations_requester_org_id_fkey"
            columns: ["requester_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_rfq_id_fkey"
            columns: ["rfq_id"]
            isOneToOne: false
            referencedRelation: "rfq_list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_rfq_id_fkey"
            columns: ["rfq_id"]
            isOneToOne: false
            referencedRelation: "rfqs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotations_supplier_org_id_fkey"
            columns: ["supplier_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      rfq_list: {
        Row: {
          created_at: string | null
          id: string | null
          item_count: number | null
          requester_branch_id: string | null
          requester_name: string | null
          requester_org_id: string | null
          required_date: string | null
          status: Database["public"]["Enums"]["rfq_status"] | null
          submitted_at: string | null
          supplier_name: string | null
          supplier_org_id: string | null
          title: string | null
          updated_at: string | null
          version: number | null
        }
        Insert: {
          created_at?: string | null
          id?: string | null
          item_count?: never
          requester_branch_id?: string | null
          requester_name?: never
          requester_org_id?: string | null
          required_date?: string | null
          status?: Database["public"]["Enums"]["rfq_status"] | null
          submitted_at?: string | null
          supplier_name?: never
          supplier_org_id?: string | null
          title?: string | null
          updated_at?: string | null
          version?: number | null
        }
        Update: {
          created_at?: string | null
          id?: string | null
          item_count?: never
          requester_branch_id?: string | null
          requester_name?: never
          requester_org_id?: string | null
          required_date?: string | null
          status?: Database["public"]["Enums"]["rfq_status"] | null
          submitted_at?: string | null
          supplier_name?: never
          supplier_org_id?: string | null
          title?: string | null
          updated_at?: string | null
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_rfqs_requester_branch"
            columns: ["requester_org_id", "requester_branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "rfqs_requester_org_id_fkey"
            columns: ["requester_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rfqs_supplier_org_id_fkey"
            columns: ["supplier_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_follow_ups_due_today: {
        Row: {
          assigned_membership_id: string | null
          branch_id: string | null
          completed_at: string | null
          created_at: string | null
          created_by: string | null
          customer_id: string | null
          description: string | null
          due_at: string | null
          id: string | null
          lead_id: string | null
          organization_id: string | null
          priority: Database["public"]["Enums"]["sales_priority"] | null
          status: Database["public"]["Enums"]["follow_up_status"] | null
          title: string | null
          updated_at: string | null
          version: number | null
        }
        Insert: {
          assigned_membership_id?: string | null
          branch_id?: string | null
          completed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          customer_id?: string | null
          description?: string | null
          due_at?: string | null
          id?: string | null
          lead_id?: string | null
          organization_id?: string | null
          priority?: Database["public"]["Enums"]["sales_priority"] | null
          status?: Database["public"]["Enums"]["follow_up_status"] | null
          title?: string | null
          updated_at?: string | null
          version?: number | null
        }
        Update: {
          assigned_membership_id?: string | null
          branch_id?: string | null
          completed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          customer_id?: string | null
          description?: string | null
          due_at?: string | null
          id?: string | null
          lead_id?: string | null
          organization_id?: string | null
          priority?: Database["public"]["Enums"]["sales_priority"] | null
          status?: Database["public"]["Enums"]["follow_up_status"] | null
          title?: string | null
          updated_at?: string | null
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_follow_up_assignee"
            columns: ["organization_id", "assigned_membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_follow_up_branch"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_follow_up_customer"
            columns: ["organization_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_follow_up_lead"
            columns: ["organization_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_follow_up_lead"
            columns: ["organization_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "sales_my_open_leads"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "follow_up_tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follow_up_tasks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_lead_stage_counts: {
        Row: {
          lead_count: number | null
          organization_id: string | null
          stage: Database["public"]["Enums"]["lead_stage"] | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_my_open_leads: {
        Row: {
          assigned_membership_id: string | null
          branch_id: string | null
          closed_at: string | null
          created_at: string | null
          created_by: string | null
          customer_id: string | null
          id: string | null
          lost_reason: string | null
          next_follow_up_at: string | null
          organization_id: string | null
          priority: Database["public"]["Enums"]["sales_priority"] | null
          source: Database["public"]["Enums"]["sales_source"] | null
          stage: Database["public"]["Enums"]["lead_stage"] | null
          status: Database["public"]["Enums"]["lead_status"] | null
          title: string | null
          updated_at: string | null
          version: number | null
        }
        Insert: {
          assigned_membership_id?: string | null
          branch_id?: string | null
          closed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          customer_id?: string | null
          id?: string | null
          lost_reason?: string | null
          next_follow_up_at?: string | null
          organization_id?: string | null
          priority?: Database["public"]["Enums"]["sales_priority"] | null
          source?: Database["public"]["Enums"]["sales_source"] | null
          stage?: Database["public"]["Enums"]["lead_stage"] | null
          status?: Database["public"]["Enums"]["lead_status"] | null
          title?: string | null
          updated_at?: string | null
          version?: number | null
        }
        Update: {
          assigned_membership_id?: string | null
          branch_id?: string | null
          closed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          customer_id?: string | null
          id?: string | null
          lost_reason?: string | null
          next_follow_up_at?: string | null
          organization_id?: string | null
          priority?: Database["public"]["Enums"]["sales_priority"] | null
          source?: Database["public"]["Enums"]["sales_source"] | null
          stage?: Database["public"]["Enums"]["lead_stage"] | null
          status?: Database["public"]["Enums"]["lead_status"] | null
          title?: string | null
          updated_at?: string | null
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_leads_assignee"
            columns: ["organization_id", "assigned_membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_leads_branch"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_leads_customer"
            columns: ["organization_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "leads_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_overdue_follow_ups: {
        Row: {
          assigned_membership_id: string | null
          branch_id: string | null
          completed_at: string | null
          created_at: string | null
          created_by: string | null
          customer_id: string | null
          description: string | null
          due_at: string | null
          id: string | null
          lead_id: string | null
          organization_id: string | null
          priority: Database["public"]["Enums"]["sales_priority"] | null
          status: Database["public"]["Enums"]["follow_up_status"] | null
          title: string | null
          updated_at: string | null
          version: number | null
        }
        Insert: {
          assigned_membership_id?: string | null
          branch_id?: string | null
          completed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          customer_id?: string | null
          description?: string | null
          due_at?: string | null
          id?: string | null
          lead_id?: string | null
          organization_id?: string | null
          priority?: Database["public"]["Enums"]["sales_priority"] | null
          status?: Database["public"]["Enums"]["follow_up_status"] | null
          title?: string | null
          updated_at?: string | null
          version?: number | null
        }
        Update: {
          assigned_membership_id?: string | null
          branch_id?: string | null
          completed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          customer_id?: string | null
          description?: string | null
          due_at?: string | null
          id?: string | null
          lead_id?: string | null
          organization_id?: string | null
          priority?: Database["public"]["Enums"]["sales_priority"] | null
          status?: Database["public"]["Enums"]["follow_up_status"] | null
          title?: string | null
          updated_at?: string | null
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_follow_up_assignee"
            columns: ["organization_id", "assigned_membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_follow_up_branch"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_follow_up_customer"
            columns: ["organization_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_follow_up_lead"
            columns: ["organization_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_follow_up_lead"
            columns: ["organization_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "sales_my_open_leads"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "follow_up_tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follow_up_tasks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_recent_activities: {
        Row: {
          activity_type:
            | Database["public"]["Enums"]["sales_activity_type"]
            | null
          actor_membership_id: string | null
          branch_id: string | null
          created_at: string | null
          created_by: string | null
          customer_id: string | null
          id: string | null
          lead_id: string | null
          metadata: Json | null
          occurred_at: string | null
          organization_id: string | null
          summary: string | null
        }
        Insert: {
          activity_type?:
            | Database["public"]["Enums"]["sales_activity_type"]
            | null
          actor_membership_id?: string | null
          branch_id?: string | null
          created_at?: string | null
          created_by?: string | null
          customer_id?: string | null
          id?: string | null
          lead_id?: string | null
          metadata?: Json | null
          occurred_at?: string | null
          organization_id?: string | null
          summary?: string | null
        }
        Update: {
          activity_type?:
            | Database["public"]["Enums"]["sales_activity_type"]
            | null
          actor_membership_id?: string | null
          branch_id?: string | null
          created_at?: string | null
          created_by?: string | null
          customer_id?: string | null
          id?: string | null
          lead_id?: string | null
          metadata?: Json | null
          occurred_at?: string | null
          organization_id?: string | null
          summary?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_sales_activity_actor"
            columns: ["organization_id", "actor_membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_sales_activity_branch"
            columns: ["organization_id", "branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_sales_activity_customer"
            columns: ["organization_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_sales_activity_lead"
            columns: ["organization_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "fk_sales_activity_lead"
            columns: ["organization_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "sales_my_open_leads"
            referencedColumns: ["organization_id", "id"]
          },
          {
            foreignKeyName: "sales_activities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_activities_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_job_opportunities: {
        Row: {
          job_id: string | null
          saved_at: string | null
        }
        Relationships: [
          {
            foreignKeyName: "saved_jobs_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      account_basics_set: {
        Args: {
          p_city: string
          p_city_custom: string
          p_governorate: string
          p_specialties: string[]
        }
        Returns: undefined
      }
      account_entry_allowed: { Args: { p_kind: string }; Returns: boolean }
      account_password_confirm: {
        Args: { p_operation: string; p_password: string; p_target: string }
        Returns: Json
      }
      activate_project: {
        Args: { p_expected_version: number; p_project_id: string }
        Returns: number
      }
      add_rfq_item: {
        Args: {
          p_note?: string
          p_product_id: string
          p_quantity: number
          p_rfq_id: string
        }
        Returns: string
      }
      add_sales_activity: {
        Args: {
          p_activity_type: Database["public"]["Enums"]["sales_activity_type"]
          p_customer_id?: string
          p_lead_id?: string
          p_metadata?: Json
          p_occurred_at?: string
          p_org_id: string
          p_summary: string
        }
        Returns: string
      }
      adjust_points: {
        Args: {
          p_organization_id?: string
          p_points_delta: number
          p_reason_code: string
          p_user_id: string
        }
        Returns: string
      }
      admin_assignment_change_scope: {
        Args: { p_assignment_id: string; p_reason?: string; p_scope_id: string }
        Returns: undefined
      }
      admin_backup_activate: {
        Args: {
          p_actor: string
          p_confirmation: string
          p_enabled: boolean
          p_reason: string
          p_receipt: string
        }
        Returns: boolean
      }
      admin_backup_initialize: {
        Args: { p_actor: string; p_environment: string }
        Returns: string
      }
      admin_backup_mark_dispatched: {
        Args: {
          p_actor: string
          p_code?: string
          p_github_run_id?: number
          p_github_run_url?: string
          p_ok: boolean
          p_run: string
        }
        Returns: string
      }
      admin_backup_reconcile: {
        Args: {
          p_actor: string
          p_conclusion: string
          p_github_run_id: number
          p_github_run_url: string
          p_run: string
          p_status: string
          p_summary: Json
        }
        Returns: string
      }
      admin_backup_request: {
        Args: { p_actor: string; p_kind: string; p_reason: string; p_receipt: string }
        Returns: Json
      }
      admin_backup_runs: {
        Args: {
          p_include_skipped?: boolean
          p_kind?: string
          p_page?: number
          p_status?: string
        }
        Returns: Json
      }
      admin_backup_save_schedule: {
        Args: {
          p_acceptance_schedule: string
          p_actor: string
          p_config: Json
          p_expected_version: number
          p_production_restore_schedule_enabled: boolean
        }
        Returns: number
      }
      admin_backup_set_production: {
        Args: { p_actor: string; p_enabled: boolean }
        Returns: boolean
      }
      admin_backup_status: { Args: never; Returns: Json }
      admin_backup_update_schedule: {
        Args: {
          p_acceptance_schedule: string
          p_config?: Json;
          p_actor: string
          p_expected_version: number
          p_production_restore_schedule_enabled: boolean
          p_reason: string
          p_receipt: string
        }
        Returns: number
      }
      admin_case_create: {
        Args: {
          p_contact_email?: string
          p_contact_name?: string
          p_contact_phone?: string
          p_details: string
          p_subject_id: string
          p_subject_type: string
          p_title: string
        }
        Returns: string
      }
      admin_cases_list: {
        Args: { p_subject_id: string; p_subject_type: string }
        Returns: Json
      }
      admin_entity_timeline: {
        Args: { p_subject_id: string; p_subject_type: string }
        Returns: Json
      }
      admin_follow_up_assignees: { Args: never; Returns: Json }
      admin_follow_up_complete: {
        Args: { p_follow_up_id: string }
        Returns: Json
      }
      admin_follow_up_log: {
        Args: {
          p_action_type: Database["public"]["Enums"]["admin_follow_up_type"]
          p_assigned_to?: string
          p_due_at?: string
          p_outcome: string
          p_subject_id: string
          p_subject_type: string
        }
        Returns: string
      }
      admin_follow_ups_list: {
        Args: { p_subject_id: string; p_subject_type: string }
        Returns: Json
      }
      admin_marketplace_media_approve: {
        Args: { p_image_ids: string[] }
        Returns: Json
      }
      admin_marketplace_media_queue: {
        Args: { p_limit?: number; p_offset?: number; p_status?: string }
        Returns: Json
      }
      admin_marketplace_media_record_validation: {
        Args: {
          p_byte_size: number
          p_format: string
          p_height: number
          p_image_id: string
          p_note?: string
          p_sha256: string
          p_valid: boolean
          p_width: number
        }
        Returns: Json
      }
      admin_marketplace_media_reject: {
        Args: { p_image_ids: string[]; p_reason: string }
        Returns: Json
      }
      admin_marketplace_media_settings: { Args: never; Returns: Json }
      admin_marketplace_pending_videos: {
        Args: { p_limit?: number }
        Returns: {
          name_ar: string
          name_en: string
          oldest_uploaded_at: string
          organization_id: string
          pending_count: number
          product_id: string
        }[]
      }
      admin_marketplace_platform_status: { Args: never; Returns: Json }
      admin_marketplace_set_open: {
        Args: { p_open: boolean; p_reason: string }
        Returns: boolean
      }
      admin_marketplace_product_review_approve: {
        Args: { p_product_id: string }
        Returns: Json
      }
      admin_marketplace_product_review_queue: {
        Args: { p_limit?: number; p_offset?: number; p_tab?: string }
        Returns: Json
      }
      admin_marketplace_product_review_reject: {
        Args: {
          p_image_ids: string[]
          p_message_ar: string | null
          p_message_en: string | null
          p_preset_id: string | null
          p_product_id: string
          p_reason: string
        }
        Returns: Json
      }
      admin_marketplace_payment_complaint_decide: { Args: { p_complaint_id: string; p_decision: string; p_note: string }; Returns: Json }
      admin_marketplace_payment_complaint_get: { Args: { p_complaint_id: string }; Returns: Json }
      admin_marketplace_payment_complaint_take: { Args: { p_complaint_id: string }; Returns: Json }
      admin_marketplace_payment_complaints: { Args: { p_limit?: number; p_offset?: number; p_state?: string }; Returns: Json }
      admin_plans: { Args: never; Returns: Json }
      admin_plans_publish: {
        Args: { p_expected_draft_version: number; p_reason: string }
        Returns: number
      }
      admin_plans_restore: {
        Args: { p_expected_draft_version: number; p_number: number; p_reason: string }
        Returns: number
      }
      admin_plans_save_draft: {
        Args: { p_content: Json; p_expected_draft_version: number }
        Returns: number
      }
      admin_plans_unpublish: { Args: { p_reason: string }; Returns: boolean }
      admin_site_page: { Args: { p_key: string }; Returns: Json }
      admin_site_page_discard_draft: {
        Args: { p_expected_draft_version: number; p_key: string; p_reason: string }
        Returns: number
      }
      admin_site_page_publish: {
        Args: { p_expected_draft_version: number; p_key: string; p_reason: string }
        Returns: number
      }
      admin_site_page_restore: {
        Args: { p_expected_draft_version: number; p_key: string; p_number: number; p_reason: string }
        Returns: number
      }
      admin_site_page_save_draft: {
        Args: { p_content: Json; p_expected_draft_version: number; p_key: string }
        Returns: number
      }
      admin_site_page_unpublish: { Args: { p_key: string; p_reason: string }; Returns: boolean }
      admin_site_pages: {
        Args: never
        Returns: {
          draft_updated_at: string
          draft_version: number
          has_draft: boolean
          key: string
          kind: string
          published_at: string
          published_number: number
        }[]
      }
      engineer_collection_change: {
        Args: { p_action: string; p_collection_id?: string; p_name?: string; p_entity_type?: string; p_entity_id?: string }
        Returns: string
      }
      engineer_collections_read: { Args: Record<PropertyKey, never>; Returns: Json }
      engineer_request_context_read: { Args: { p_request_id: string }; Returns: Json }
      engineer_request_location: { Args: { p_request_id: string; p_org_id: string }; Returns: string }
      engineer_request_save: {
        Args: { p_request_id: string; p_expected_version: number; p_title: string; p_notes: string; p_needed_by: string; p_items: Json; p_location: string; p_showroom_ids: string[] }
        Returns: string
      }
      forget_known_device: {
        Args: { p_device_id: string }
        Returns: boolean
      }
      marketplace_payment_complaint_file: { Args: { p_note?: string; p_order_id: string; p_reason: string }; Returns: Json }
      admin_marketplace_product_review_summary: { Args: never; Returns: Json }
      admin_marketplace_product_videos: {
        Args: { p_product_id: string }
        Returns: {
          created_at: string
          duration_seconds: number
          has_poster: boolean
          height: number
          id: string
          review_message_ar: string
          review_message_en: string
          review_reason: string
          review_status: string
          reviewed_at: string
          slot: number
          state: Database["public"]["Enums"]["media_video_state"]
          title: string
          width: number
        }[]
      }
      admin_marketplace_seller_approve: {
        Args: { p_message_ar: string | null; p_message_en: string | null; p_organization_id: string; p_preset_id: string | null; p_reason: string | null }
        Returns: string
      }
      admin_marketplace_seller_history_v2: {
        Args: { p_organization_id: string }
        Returns: {
          action: string
          actor_user_id: string
          created_at: string
          from_status: string
          org_status_at_event: string
          org_type_at_event: string
          owner_message_ar: string
          owner_message_en: string
          preset_id: string
          reason: string
          sequence: number
          to_status: string
        }[]
      }
      admin_marketplace_seller_overview_v2: {
        Args: never
        Returns: {
          approved_at: string
          approved_by_name: string
          eligible: boolean
          org_deleted: boolean
          org_status: string
          org_type: string
          organization_id: string
          organization_name: string
          owner_message_ar: string
          owner_message_en: string
          products_draft: number
          products_published: number
          products_total: number
          requested_at: string
          seller_status: string
          status_changed_at: string
          status_reason: string
        }[]
      }
      admin_marketplace_seller_preset_save: {
        Args: {
          p_action: string
          p_id: string
          p_is_active: boolean
          p_label_ar: string
          p_label_en: string
          p_reason: string
          p_sort_order: number
          p_text_ar: string
          p_text_en: string
        }
        Returns: string
      }
      admin_marketplace_seller_presets: {
        Args: never
        Returns: {
          action: string
          id: string
          is_active: boolean
          label_ar: string
          label_en: string
          sort_order: number
          text_ar: string
          text_en: string
        }[]
      }
      admin_marketplace_seller_reinstate: {
        Args: { p_message_ar: string | null; p_message_en: string | null; p_organization_id: string; p_preset_id: string | null; p_reason: string }
        Returns: string
      }
      admin_marketplace_seller_reject: {
        Args: { p_message_ar: string | null; p_message_en: string | null; p_organization_id: string; p_preset_id: string | null; p_reason: string }
        Returns: string
      }
      admin_marketplace_seller_revoke: {
        Args: { p_message_ar: string | null; p_message_en: string | null; p_organization_id: string; p_preset_id: string | null; p_reason: string }
        Returns: string
      }
      admin_marketplace_seller_suspend: {
        Args: { p_message_ar: string | null; p_message_en: string | null; p_organization_id: string; p_preset_id: string | null; p_reason: string }
        Returns: string
      }
      admin_marketplace_sellers: {
        Args: never
        Returns: {
          approved_at: string
          approved_by: string
          eligible: boolean
          org_status: string
          org_type: string
          organization_deleted: boolean
          organization_id: string
          organization_name: string
          requested_at: string
          revoked_at: string
          revoked_by: string
          status: string
          status_reason: string
          suspended_at: string
          suspended_by: string
        }[]
      }
      admin_marketplace_set_media_verification_ready: {
        Args: { p_ready: boolean; p_reason: string }
        Returns: boolean
      }
      admin_marketplace_video_review: {
        Args: { p_decision: string; p_message_ar: string | null; p_message_en: string | null; p_reason: string | null; p_video_id: string }
        Returns: undefined
      }
      admin_media_limit_events: {
        Args: { p_limit?: number }
        Returns: {
          actor_id: string
          at: string
          id: number
          kind: string
          new_bytes: number
          old_bytes: number
          place: string
          reason: string
        }[]
      }
      admin_media_limit_set: {
        Args: { p_kind: string; p_max_bytes: number; p_place: string; p_reason: string }
        Returns: Json
      }
      admin_notification_template_events: {
        Args: { p_limit?: number }
        Returns: {
          action: string
          actor_id: string
          at: string
          id: number
          reason: string
          template_key: string
        }[]
      }
      admin_notification_template_reset: {
        Args: { p_key: string; p_reason: string }
        Returns: Json
      }
      admin_notification_template_set: {
        Args: { p_body_ar: string; p_body_en: string; p_key: string; p_reason: string; p_title_ar: string; p_title_en: string }
        Returns: Json
      }
      admin_notification_templates: {
        Args: never
        Returns: {
          body_ar: string
          body_en: string
          default_body_ar: string
          default_body_en: string
          default_title_ar: string
          default_title_en: string
          event_type: string
          is_edited: boolean
          key: string
          title_ar: string
          title_en: string
          updated_at: string
          updated_by: string
          variables: string[]
          version: number
        }[]
      }
      admin_my_access: { Args: never; Returns: Json }
      admin_network_referrals_list: {
        Args: { p_pending_only?: boolean }
        Returns: {
          city: string
          created_at: string
          decided_at: string
          decision_reason: string
          display_name: string
          governorate: string
          id: string
          match_count: number
          match_id: string
          match_name: string
          note: string
          organization_id: string
          organization_name: string
          phone: string
          referred_by: string
          referrer_email: string
          referrer_name: string
          referrer_persona: Database["public"]["Enums"]["persona_type"]
          status: Database["public"]["Enums"]["network_referral_status"]
        }[]
      }
      admin_note_add: {
        Args: { p_body: string; p_subject_id: string; p_subject_type: string }
        Returns: string
      }
      admin_notes_list: {
        Args: { p_subject_id: string; p_subject_type: string }
        Returns: Json
      }
      admin_organization_detail: {
        Args: { p_organization_id: string }
        Returns: Json
      }
      admin_organization_dismiss_duplicate: {
        Args: {
          p_organization_id: string
          p_other_org_id: string
          p_reason: string
        }
        Returns: Json
      }
      admin_organization_duplicates: {
        Args: { p_organization_id: string }
        Returns: Json
      }
      admin_organization_link_duplicate: {
        Args: {
          p_canonical_org_id: string
          p_duplicate_org_id: string
          p_reason: string
        }
        Returns: Json
      }
      admin_organization_restore: {
        Args: { p_organization_id: string; p_reason?: string }
        Returns: Json
      }
      admin_account_approval_set: {
        Args: { p_user_id: string; p_approved: boolean; p_reason?: string }
        Returns: Json
      }
      admin_verification_revoke: {
        Args: { p_user_id: string; p_reason?: string }
        Returns: Json
      }
      admin_organization_approval_set: {
        Args: { p_organization_id: string; p_approved: boolean; p_reason?: string }
        Returns: Json
      }
      admin_organization_verification_revoke: {
        Args: { p_organization_id: string; p_reason?: string }
        Returns: Json
      }
      admin_subject_review_state: {
        Args: { p_subject_type: string; p_subject_id: string }
        Returns: Json
      }
      admin_organization_suspend: {
        Args: { p_organization_id: string; p_reason: string }
        Returns: Json
      }
      admin_organizations_list: {
        Args: {
          p_org_type?: Database["public"]["Enums"]["organization_type"]
          p_page?: number
          p_page_size?: number
          p_search?: string
          p_sort?: string
          p_status?: string
        }
        Returns: Json
      }
      admin_phone_cooldown_override: {
        Args: { p_phone: string; p_reason: string }
        Returns: string
      }
      admin_phone_cooldown_status: { Args: { p_phone: string }; Returns: Json }
      admin_whatsapp_otp_view_check: { Args: never; Returns: boolean }
      admin_whatsapp_otp_settings_begin: {
        Args: { p_actor: string; p_expected_version: number; p_old: Json; p_new: Json; p_reason: string }
        Returns: Json
      }
      admin_whatsapp_otp_settings_finish: {
        Args: { p_actor: string; p_request: string; p_status: string; p_version?: number; p_code?: string }
        Returns: string
      }
      admin_whatsapp_otp_settings_reconcile: { Args: { p_applied: Json }; Returns: Json }
      admin_whatsapp_otp_delivery_begin: {
        Args: { p_actor: string; p_expected_version: number; p_old: boolean | null; p_new: boolean; p_reason: string }
        Returns: Json
      }
      admin_whatsapp_otp_delivery_finish: {
        Args: { p_actor: string; p_request: string; p_status: string; p_version?: number; p_code?: string }
        Returns: string
      }
      admin_whatsapp_otp_delivery_reconcile: { Args: { p_applied: Json; p_drift?: Json }; Returns: Json }
      admin_whatsapp_otp_delivery_authorized: { Args: never; Returns: Json }
      marketplace_product_video_list: {
        Args: { p_product_id: string }
        Returns: {
          created_at: string
          duration_seconds: number
          failure_code: string
          has_poster: boolean
          height: number
          id: string
          review_message_ar: string
          review_message_en: string
          review_status: string
          slot: number
          state: Database["public"]["Enums"]["media_video_state"]
          title: string
          width: number
        }[]
      }
      plans_published: { Args: never; Returns: Json }
      site_published_page: { Args: { p_key: string }; Returns: Json }
      my_active_sessions: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          user_agent: string | null
          ip: string | null
          created_at: string | null
          last_active_at: string | null
          is_current: boolean
        }[]
      }
      profile_set_gender: { Args: { p_gender: string }; Returns: undefined }
      profile_set_name_parts: { Args: { p_first: string; p_last: string }; Returns: undefined }
      profile_set_nationality: { Args: { p_iso2: string }; Returns: undefined }
      profile_set_birth_date_once: { Args: { p_birth_date: string }; Returns: undefined }
      profile_set_birth_date: { Args: { p_birth_date: string }; Returns: undefined }
      my_birth_date: { Args: Record<PropertyKey, never>; Returns: string | null }
      revoke_my_session: {
        Args: { p_session_id: string }
        Returns: boolean
      }
      touch_known_device: {
        Args: { p_device_id: string; p_user_agent: string }
        Returns: undefined
      }
      whatsapp_otp_notification_record: {
        Args: { p_event_key: string; p_kind: string; p_source_env: string; p_occurred_at: number; p_stats: Json }
        Returns: Json
      }
      admin_rbac_permissions: {
        Args: never
        Returns: {
          action: string
          description: string
          key: string
          resource: string
          sort_order: number
        }[]
      }
      admin_rbac_roles: {
        Args: never
        Returns: {
          created_at: string
          description: string
          id: string
          is_system: boolean
          key: string
          locked_permissions: string[]
          name: string
          permissions: string[]
          rank: number
          scope_type: Database["public"]["Enums"]["admin_scope_type"]
          staff_count: number
          status: Database["public"]["Enums"]["admin_role_status"]
          updated_at: string
        }[]
      }
      admin_rbac_staff: {
        Args: never
        Returns: {
          account_status: Database["public"]["Enums"]["user_status"]
          assignments: Json
          display_name: string
          email: string
          first_assigned_at: string
          is_active: boolean
          last_sign_in_at: string
          user_id: string
        }[]
      }
      admin_role_create: {
        Args: {
          p_description: string
          p_name: string
          p_permissions: string[]
          p_rank: number
          p_reason?: string
          p_scope_type: Database["public"]["Enums"]["admin_scope_type"]
        }
        Returns: string
      }
      admin_role_set_archived: {
        Args: { p_archived: boolean; p_reason?: string; p_role_id: string }
        Returns: undefined
      }
      admin_role_update: {
        Args: {
          p_description: string
          p_name: string
          p_permissions: string[]
          p_rank: number
          p_reason?: string
          p_role_id: string
        }
        Returns: undefined
      }
      admin_showroom_referrals_list: {
        Args: { p_pending_only?: boolean }
        Returns: {
          city: string
          created_at: string
          decision_reason: string
          description: string
          display_name: string
          governorate: string
          id: string
          legal_name: string
          match_count: number
          match_id: string
          match_name: string
          org_type: Database["public"]["Enums"]["organization_type"]
          organization_id: string
          organization_name: string
          primary_branch_name: string
          referred_by: string
          referrer_email: string
          referrer_name: string
          referrer_persona: Database["public"]["Enums"]["persona_type"]
          reviewed_at: string
          status: Database["public"]["Enums"]["referral_status"]
        }[]
      }
      admin_staff_assign_role: {
        Args: {
          p_reason?: string
          p_role_id: string
          p_scope_id?: string
          p_scope_type?: Database["public"]["Enums"]["admin_scope_type"]
          p_user_id: string
        }
        Returns: string
      }
      admin_staff_change_role: {
        Args: { p_reason?: string; p_role_id: string; p_user_id: string }
        Returns: string
      }
      admin_staff_set_disabled: {
        Args: { p_disabled: boolean; p_reason?: string; p_user_id: string }
        Returns: undefined
      }
      admin_staff_unassign: {
        Args: { p_assignment_id: string; p_reason?: string }
        Returns: undefined
      }
      admin_upload_exemption_add: { Args: { p_reason: string; p_subject_id: string; p_subject_type: string }; Returns: Json }
      admin_upload_exemption_remove: { Args: { p_id: string; p_reason: string }; Returns: Json }
      admin_upload_gallery_limit_set: { Args: { p_max_files: number; p_reason: string }; Returns: Json }
      admin_upload_limits_get: { Args: never; Returns: Json }
      admin_upload_limits_set: {
        Args: { p_hourly_attempts: number; p_hourly_uploads: number; p_reason: string; p_storage_quota_mb: number }
        Returns: Json
      }
      admin_upload_subject_search: {
        Args: { p_query: string }
        Returns: { detail: string; label: string; subject_id: string; subject_type: string }[]
      }
      admin_subject_suspension: {
        Args: { p_subject_id: string; p_subject_type: string }
        Returns: Json
      }
      admin_user_detail: { Args: { p_user_id: string }; Returns: Json }
      admin_user_restore: {
        Args: { p_reason?: string; p_user_id: string }
        Returns: Json
      }
      admin_user_suspend: {
        Args: { p_reason: string; p_user_id: string }
        Returns: Json
      }
      admin_users_directory: {
        Args: {
          p_account_type?: string
          p_governorate?: string
          p_page?: number
          p_page_size?: number
          p_search?: string
          p_sort?: string
          p_status?: string
          p_verification?: string
        }
        Returns: Json
      }
      admin_users_list: {
        Args: {
          p_account_type?: Database["public"]["Enums"]["persona_type"]
          p_governorate?: string
          p_page?: number
          p_page_size?: number
          p_search?: string
          p_sort?: string
          p_status?: string
          p_verification?: string
        }
        Returns: Json
      }
      admin_view_as_begin: {
        Args: { p_kind?: string; p_subject: string }
        Returns: Json
      }
      admin_view_as_current: {
        Args: { p_kind?: string; p_subject: string }
        Returns: Json
      }
      admin_view_as_end: {
        Args: { p_kind?: string; p_subject: string }
        Returns: boolean
      }
      admin_view_as_attach_session: {
        Args: { p_kind?: string; p_subject: string; p_subject_auth_session: string }
        Returns: boolean
      }
      admin_view_as_end_all: { Args: never; Returns: number }
      admin_view_craftsman_dashboard: { Args: { p_subject: string }; Returns: Json }
      admin_view_craftsman_points: { Args: { p_limit?: number; p_subject: string }; Returns: Json }
      admin_view_craftsman_portfolio: { Args: { p_subject: string }; Returns: Json }
      admin_view_craftsman_profile: { Args: { p_subject: string }; Returns: Json }
      admin_view_craftsman_reviews: { Args: { p_limit?: number; p_subject: string }; Returns: Json }
      admin_view_craftsman_work: { Args: { p_limit?: number; p_subject: string }; Returns: Json }
      apply_account_upgrade: {
        Args: { p_verification_id: string }
        Returns: undefined
      }
      apply_organization_verification: {
        Args: { p_verification_id: string }
        Returns: undefined
      }
      assign_lead: {
        Args: {
          p_assignee_membership_id: string
          p_expected_version: number
          p_lead_id: string
        }
        Returns: number
      }
      avatar_confirm_upload: { Args: { p_object_key: string }; Returns: string }
      avatar_delete_current: { Args: never; Returns: string }
      avatar_request_upload: {
        Args: { p_content_type: string }
        Returns: string
      }
      backup_report_run: {
        Args: {
          p_code?: string
          p_conclusion?: string
          p_environment: string
          p_github_run_id: number
          p_kind: string
          p_status: string
          p_summary?: Json
        }
        Returns: string
      }
      backup_schedule_read: { Args: never; Returns: Json }
      branch_assign: {
        Args: { p_branch_id: string; p_membership_id: string }
        Returns: string
      }
      branch_create: {
        Args: {
          p_address_ar?: string
          p_address_en?: string
          p_locality_id?: string
          p_name: string
          p_name_ar?: string
          p_name_en?: string
          p_org_id: string
          p_timezone?: string
        }
        Returns: string
      }
      branch_location_set: {
        Args: {
          p_branch_id: string
          p_city: string
          p_city_custom: string
          p_governorate: string
        }
        Returns: undefined
      }
      branch_set_active: {
        Args: { p_active: boolean; p_branch_id: string }
        Returns: undefined
      }
      branch_set_locality: {
        Args: { p_branch_id: string; p_locality_id: string }
        Returns: undefined
      }
      branch_unassign: {
        Args: { p_branch_id: string; p_membership_id: string }
        Returns: undefined
      }
      branch_update_i18n: {
        Args: {
          p_address_ar: string
          p_address_en: string
          p_branch_id: string
          p_name_ar: string
          p_name_en: string
          p_timezone: string
        }
        Returns: undefined
      }
      branch_verification_request: {
        Args: { p_branch_id: string }
        Returns: string
      }
      branch_verification_revoke: {
        Args: { p_branch_id: string; p_reason: string }
        Returns: undefined
      }
      business_address_delete: { Args: { p_id: string; p_org: string }; Returns: undefined }
      business_address_save: { Args: { p_address: Json; p_branch: string; p_org: string }; Returns: Json }
      business_contact: {
        Args: { p_organization_id: string; p_viewer_org_id: string }
        Returns: {
          email: string
          phone: string
          whatsapp: string
        }[]
      }
      business_draft_save: {
        Args: {
          p_city?: string
          p_city_custom_name?: string
          p_description?: string
          p_display_name?: string
          p_draft_id?: string
          p_governorate?: string
          p_legal_name?: string
          p_org_type?: Database["public"]["Enums"]["organization_type"]
          p_primary_branch_name?: string
        }
        Returns: string
      }
      business_draft_save_v2: {
        Args: {
          p_activity_type?: string
          p_city?: string
          p_city_custom_name?: string
          p_contact_email?: string
          p_contact_phone?: string
          p_description?: string
          p_detailed_address?: string
          p_display_name?: string
          p_draft_id?: string
          p_governorate?: string
          p_legal_name?: string
          p_org_type?: Database["public"]["Enums"]["organization_type"]
          p_primary_branch_name?: string
        }
        Returns: string
      }
      business_draft_save_v3: {
        Args: {
          p_activity_type?: string
          p_city?: string
          p_city_custom_name?: string
          p_contact_email?: string
          p_contact_phone?: string
          p_description?: string
          p_detailed_address?: string
          p_display_name?: string
          p_draft_id?: string
          p_facebook_url?: string
          p_governorate?: string
          p_instagram_url?: string
          p_legal_name?: string
          p_org_type?: Database["public"]["Enums"]["organization_type"]
          p_primary_branch_name?: string
          p_tiktok_url?: string
          p_website_url?: string
        }
        Returns: string
      }
      business_draft_submit: { Args: { p_draft_id?: string }; Returns: string }
      business_draft_submit_v2: {
        Args: { p_draft_id?: string }
        Returns: string
      }
      business_draft_submit_v3: {
        Args: { p_draft_id?: string }
        Returns: string
      }
      business_save: {
        Args: {
          p_city?: string
          p_description?: string
          p_display_name?: string
          p_governorate?: string
          p_legal_name?: string
          p_org_type?: Database["public"]["Enums"]["organization_type"]
          p_owner_confirmed?: boolean
          p_primary_branch_name?: string
        }
        Returns: undefined
      }
      business_submit: { Args: never; Returns: string }
      business_verification_approve: {
        Args: { p_reason: string; p_verification_id: string }
        Returns: undefined
      }
      business_verification_detail: {
        Args: { p_verification_id: string }
        Returns: Json
      }
      business_verification_document_confirm: {
        Args: { p_object_key: string }
        Returns: string
      }
      business_verification_document_remove: {
        Args: { p_document_id: string }
        Returns: string
      }
      business_verification_document_request_upload: {
        Args: {
          p_content_type: string
          p_doc_type: string
          p_file_name: string
          p_org_id: string
          p_size_bytes: number
        }
        Returns: string
      }
      business_verification_queue: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_org_type?: Database["public"]["Enums"]["organization_type"]
          p_search?: string
          p_status?: string[]
        }
        Returns: Json
      }
      business_verification_reject: {
        Args: { p_reason: string; p_verification_id: string }
        Returns: undefined
      }
      business_verification_request_info: {
        Args: { p_reason: string; p_verification_id: string }
        Returns: undefined
      }
      business_verification_start_review: {
        Args: { p_verification_id: string }
        Returns: undefined
      }
      business_verification_submit: {
        Args: { p_note?: string; p_org_id: string }
        Returns: string
      }
      caller_has_service_location: { Args: never; Returns: boolean }
      cancel_follow_up: { Args: { p_follow_up_id: string }; Returns: undefined }
      cancel_order: { Args: { p_order_id: string }; Returns: undefined }
      cancel_rfq: { Args: { p_rfq_id: string }; Returns: undefined }
      catalog_product_images: {
        Args: { p_org_id: string; p_product_ids: string[] }
        Returns: {
          id: string
          object_key: string
          product_id: string
          slot: number
        }[]
      }
      catalog_products: {
        Args: { p_org_id?: string }
        Returns: {
          brand: string
          category: Database["public"]["Enums"]["product_category"]
          category_code: string
          color_items: Json
          colors: string[]
          id: string
          image_ref: string
          name: string
          organization_id: string
          primary_image_key: string
          published_at: string
          short_description: string
          size_label: string
          sku: string
          supplier_name: string
          supplier_slug: string
          supplier_verified: boolean
          unit: Database["public"]["Enums"]["product_unit"]
          weight_kg: number
        }[]
      }
      certificate_create: {
        Args: {
          p_content_type: string
          p_expires_on: string
          p_issued_on: string
          p_issuer: string
          p_original_filename: string
          p_title: string
        }
        Returns: {
          item_id: string
          object_path: string
        }[]
      }
      certificate_delete: { Args: { p_item_id: string }; Returns: undefined }
      certificate_finalize: { Args: { p_item_id: string }; Returns: undefined }
      certificate_purge: { Args: { p_item_id: string }; Returns: undefined }
      certificate_update: {
        Args: {
          p_expires_on: string
          p_issued_on: string
          p_issuer: string
          p_item_id: string
          p_title: string
        }
        Returns: undefined
      }
      complete_follow_up: {
        Args: { p_follow_up_id: string }
        Returns: undefined
      }
      complete_project: {
        Args: { p_expected_version: number; p_project_id: string }
        Returns: number
      }
      contact_email_claim_confirm: {
        Args: {
          p_explicit_action: boolean
          p_token_hash: string
          p_user_id: string
        }
        Returns: {
          outcome: string
        }[]
      }
      contact_email_claim_start: {
        Args: {
          p_email: string
          p_receipt_id: string
          p_token_hash: string
          p_ttl_seconds?: number
          p_user_id: string
        }
        Returns: {
          claim_id: string
          deliver: boolean
          expires_at: string
          outcome: string
        }[]
      }
      contact_email_release: {
        Args: { p_receipt_id?: string; p_user_id: string }
        Returns: {
          outcome: string
        }[]
      }
      contact_email_status: {
        Args: { p_user_id: string }
        Returns: {
          email: string
          release_reason: string
          status: string
          token_expires_at: string
          verified_at: string
          verified_via: string
        }[]
      }
      contact_email_support_find: {
        Args: { p_email: string; p_operator_id: string }
        Returns: {
          claim_id: string
          owner_user_id: string
          sign_in_owner: string
          status: string
        }[]
      }
      contact_email_support_release: {
        Args: {
          p_case_ref: string
          p_claim_id: string
          p_operator_id: string
          p_reason: string
        }
        Returns: boolean
      }
      contact_email_token_peek: {
        Args: { p_token_hash: string; p_user_id: string }
        Returns: {
          expires_at: string
          masked_email: string
          state: string
        }[]
      }
      cover_confirm_upload: { Args: { p_object_key: string }; Returns: string }
      cover_delete_current: { Args: never; Returns: string }
      cover_request_upload: {
        Args: { p_content_type: string }
        Returns: string
      }
      admin_initiate_verification: {
        Args: { p_subject_type: string; p_subject_id: string; p_reason?: string }
        Returns: Json
      }
      craftsman_profile_verification_submit: { Args: { p_after_rejection?: boolean }; Returns: Json }
      craftsman_contact: {
        Args: { p_profile_id: string; p_viewer_org_id: string }
        Returns: {
          email: string
          phone: string
          whatsapp: string
        }[]
      }
      create_customer: {
        Args: {
          p_assigned_membership_id?: string
          p_branch_id?: string
          p_customer_type?: Database["public"]["Enums"]["customer_type"]
          p_display_name: string
          p_email?: string
          p_location_summary?: string
          p_org_id: string
          p_preferred_language?: string
          p_primary_phone?: string
          p_source?: Database["public"]["Enums"]["sales_source"]
        }
        Returns: string
      }
      create_follow_up: {
        Args: {
          p_assignee_membership_id: string
          p_customer_id?: string
          p_description?: string
          p_due_at?: string
          p_lead_id?: string
          p_org_id: string
          p_priority?: Database["public"]["Enums"]["sales_priority"]
          p_title: string
        }
        Returns: string
      }
      create_lead: {
        Args: {
          p_assigned_membership_id?: string
          p_branch_id?: string
          p_customer_id?: string
          p_next_follow_up_at?: string
          p_org_id: string
          p_priority?: Database["public"]["Enums"]["sales_priority"]
          p_source?: Database["public"]["Enums"]["sales_source"]
          p_title: string
        }
        Returns: string
      }
      create_order_from_quotation: {
        Args: { p_quotation_id: string }
        Returns: string
      }
      create_product: {
        Args: {
          p_brand?: string
          p_category: Database["public"]["Enums"]["product_category"]
          p_image_ref?: string
          p_name: string
          p_org_id: string
          p_short_description?: string
          p_sku?: string
          p_unit: Database["public"]["Enums"]["product_unit"]
        }
        Returns: string
      }
      create_project_from_order: {
        Args: {
          p_description?: string
          p_location?: string
          p_order_id: string
          p_start_date?: string
          p_target_date?: string
          p_title: string
        }
        Returns: string
      }
      create_quotation: {
        Args: { p_note?: string; p_rfq_id: string; p_validity_date?: string }
        Returns: string
      }
      create_rfq: {
        Args: {
          p_branch_id?: string
          p_note?: string
          p_requester_org_id: string
          p_required_date?: string
          p_supplier_org_id: string
          p_title: string
        }
        Returns: string
      }
      dashboard_kpi_layout_reset_personal: {
        Args: { p_org_id: string; p_surface?: string }
        Returns: undefined
      }
      dashboard_kpi_layout_reset_team_default: {
        Args: { p_org_id: string; p_surface?: string }
        Returns: undefined
      }
      dashboard_kpi_layout_set_personal: {
        Args: {
          p_card_order: Database["public"]["Enums"]["dashboard_kpi_card_key"][]
          p_org_id: string
          p_surface?: string
        }
        Returns: undefined
      }
      dashboard_kpi_layout_set_team_default: {
        Args: {
          p_card_order: Database["public"]["Enums"]["dashboard_kpi_card_key"][]
          p_org_id: string
          p_surface?: string
        }
        Returns: undefined
      }
      decide_quotation: {
        Args: {
          p_accept: boolean
          p_expected_version: number
          p_quotation_id: string
        }
        Returns: number
      }
      identity_password_change_audit: {
        Args: { p_receipt_id: string; p_user_id: string }
        Returns: boolean
      }
      identity_password_change_authorize: {
        Args: { p_receipt_id: string; p_user_id: string }
        Returns: boolean
      }
      independent_publisher_request: {
        Args: { p_note?: string }
        Returns: string
      }
      individual_complete_consumer: { Args: never; Returns: undefined }
      individual_save_consumer: {
        Args: {
          p_budget?: string
          p_city?: string
          p_governorate?: string
          p_intent?: string
          p_interests?: string[]
        }
        Returns: undefined
      }
      individual_save_professional: {
        Args: {
          p_additional_services?: string[]
          p_availability?: string
          p_bio?: string
          p_city?: string
          p_concrete_type: Database["public"]["Enums"]["persona_type"]
          p_governorate?: string
          p_headline?: string
          p_languages?: string[]
          p_max_travel_km?: number
          p_offers_remote?: boolean
          p_service_areas?: string[]
          p_services?: string[]
          p_specialization?: string
          p_years_experience?: number
        }
        Returns: undefined
      }
      individual_submit_professional: { Args: never; Returns: string }
      installer_alias_exception_issue: {
        Args: {
          p_new_alias: string
          p_operator_id: string
          p_reason: string
          p_ttl_seconds?: number
          p_user_id: string
        }
        Returns: string
      }
      installer_alias_exception_revoke: {
        Args: { p_exception_id: string; p_operator_id: string }
        Returns: boolean
      }
      installer_alias_guard_status: { Args: never; Returns: boolean }
      installer_phone_change_begin: {
        Args: {
          p_country_iso2: string
          p_e164: string
          p_national: string
          p_receipt_id: string
          p_request_id: string
          p_user_id: string
        }
        Returns: {
          change_id: string
          new_alias: string
          old_alias: string
          replayed: boolean
          state: string
        }[]
      }
      installer_phone_change_recoverable: {
        Args: { p_limit?: number }
        Returns: {
          change_id: string
          user_id: string
        }[]
      }
      installer_phone_change_settle: {
        Args: {
          p_attempt_finished?: boolean
          p_change_id: string
          p_user_id: string
        }
        Returns: {
          resolution: string
          state: string
        }[]
      }
      installer_phone_change_status: {
        Args: { p_user_id: string }
        Returns: {
          change_id: string
          lease_expired: boolean
          resolution: string
          state: string
        }[]
      }
      invitation_accept: { Args: { p_token: string }; Returns: string }
      invitation_create: {
        Args: {
          p_email?: string
          p_org_id: string
          p_phone?: string
          p_primary_branch_id?: string
        }
        Returns: string
      }
      admin_staff_invite: {
        Args: { p_email: string; p_role_id: string; p_reason: string }
        Returns: Json
      }
      admin_staff_invitation_revoke: {
        Args: { p_id: string; p_reason: string }
        Returns: undefined
      }
      admin_staff_invitations_list: {
        Args: never
        Returns: {
          id: string
          email_masked: string
          role_key: string
          role_name: string
          status: string
          expires_at: string
          created_at: string
          invited_by: string
          invited_by_name: string
          inviter_authorized: boolean
        }[]
      }
      staff_invitation_lookup: {
        Args: { p_token: string }
        Returns: { status: string; role_name: string; email_masked: string; matches_caller: boolean; consent_complete: boolean }[]
      }
      staff_invitation_registration_check: {
        Args: { p_token: string; p_email: string }
        Returns: boolean
      }
      staff_invitation_accept: {
        Args: { p_token: string }
        Returns: Json
      }
      invitation_lookup: {
        Args: { p_token: string }
        Returns: {
          channel: string
          contact_masked: string
          matches_caller: boolean
          organization_name: string
          status: string
        }[]
      }
      job_application_accept: {
        Args: { p_application_id: string }
        Returns: string
      }
      job_application_reject: {
        Args: { p_application_id: string; p_reason: string }
        Returns: undefined
      }
      job_application_submit: {
        Args: { p_job_id: string; p_note?: string }
        Returns: string
      }
      job_application_withdraw: {
        Args: { p_application_id: string }
        Returns: undefined
      }
      job_assignment_cancel: {
        Args: {
          p_assignment_id: string
          p_expected_version: number
          p_reason: string
        }
        Returns: number
      }
      job_assignment_complete: {
        Args: { p_assignment_id: string; p_expected_version: number }
        Returns: number
      }
      job_assignment_start: {
        Args: { p_assignment_id: string; p_expected_version: number }
        Returns: number
      }
      job_cancel: {
        Args: {
          p_expected_version: number
          p_job_id: string
          p_reason?: string
        }
        Returns: number
      }
      job_close: {
        Args: { p_expected_version: number; p_job_id: string }
        Returns: number
      }
      job_create: {
        Args: {
          p_branch_id?: string
          p_city?: string
          p_city_key?: string
          p_description?: string
          p_ends_by?: string
          p_expected_duration_days?: number
          p_governorate?: string
          p_governorate_key?: string
          p_offered_amount: number
          p_org_id: string
          p_required_specialty_id?: string
          p_site_address?: string
          p_starts_on?: string
          p_title: string
          p_trade_key: string
        }
        Returns: string
      }
      job_matches: {
        Args: { p_job_ids: string[] }
        Returns: {
          availability_points: number
          availability_reason: string
          job_id: string
          location_points: number
          location_reason: string
          overall_percent: number
          specialty_points: number
          specialty_reason: string
          trade_points: number
          trade_reason: string
        }[]
      }
      job_opportunities_page: {
        Args: {
          p_after_amount?: number
          p_after_id?: string
          p_after_published_at?: string
          p_after_tier?: number
          p_applied?: boolean
          p_city_key?: string
          p_governorate_key?: string
          p_limit?: number
          p_max_amount?: number
          p_max_duration?: number
          p_min_amount?: number
          p_min_duration?: number
          p_saved?: boolean
          p_search?: string
          p_sort?: string
          p_trade_keys?: string[]
        }
        Returns: {
          availability_points: number
          availability_reason: string
          city: string
          city_key: string
          description: string
          ends_by: string
          expected_duration_days: number
          governorate: string
          governorate_key: string
          has_applied: boolean
          id: string
          is_saved: boolean
          location_points: number
          location_reason: string
          offered_amount: number
          offered_currency: string
          overall_percent: number
          poster_org_id: string
          poster_org_name: string
          proximity_tier: number
          published_at: string
          required_specialty_key: string
          skill_rank: number
          specialty_points: number
          specialty_reason: string
          starts_on: string
          title: string
          trade_key: string
          trade_points: number
          trade_reason: string
        }[]
      }
      job_opportunities_total: {
        Args: {
          p_applied?: boolean
          p_city_key?: string
          p_governorate_key?: string
          p_max_amount?: number
          p_max_duration?: number
          p_min_amount?: number
          p_min_duration?: number
          p_saved?: boolean
          p_search?: string
          p_trade_keys?: string[]
        }
        Returns: number
      }
      job_progress_add: {
        Args: {
          p_assignment_id: string
          p_note?: string
          p_progress_percent: number
          p_stage?: string
        }
        Returns: string
      }
      job_publish: {
        Args: { p_expected_version: number; p_job_id: string }
        Returns: number
      }
      job_review_moderate: {
        Args: { p_action: string; p_reason: string; p_review_id: string }
        Returns: undefined
      }
      job_review_submit: {
        Args: { p_assignment_id: string; p_comment?: string; p_rating: number }
        Returns: string
      }
      job_save: { Args: { p_job_id: string }; Returns: undefined }
      job_unsave: { Args: { p_job_id: string }; Returns: undefined }
      job_update: {
        Args: {
          p_city?: string
          p_city_key?: string
          p_description?: string
          p_ends_by?: string
          p_expected_duration_days?: number
          p_expected_version: number
          p_governorate?: string
          p_governorate_key?: string
          p_job_id: string
          p_offered_amount: number
          p_required_specialty_id?: string
          p_site_address?: string
          p_starts_on?: string
          p_title: string
          p_trade_key: string
        }
        Returns: number
      }
      job_work_contact_set: {
        Args: {
          p_contact_name: string
          p_email: string
          p_job_id: string
          p_phone_e164: string
        }
        Returns: undefined
      }
      mark_all_notifications_read: {
        Args: { p_org_id?: string }
        Returns: number
      }
      mark_conversation_read: {
        Args: { p_conversation_id: string }
        Returns: undefined
      }
      mark_notification_read: { Args: { p_id: string }; Returns: undefined }
      admin_marketplace_return_decide: { Args: { p_decision: string; p_message_ar?: string; p_message_en?: string; p_note: string; p_return_id: string }; Returns: Json }
      admin_marketplace_return_get: { Args: { p_return_id: string }; Returns: Json }
      admin_marketplace_return_remind_seller: { Args: { p_return_id: string }; Returns: Json }
      admin_marketplace_returns: { Args: { p_limit?: number; p_offset?: number; p_queue?: string; p_state?: string }; Returns: Json }
      marketplace_buyer_refund_confirm: { Args: { p_return_id: string }; Returns: Json }
      marketplace_buyer_return_cancel: { Args: { p_return_id: string }; Returns: Json }
      marketplace_buyer_return_create: { Args: { p_evidence_ids: string[]; p_idempotency_key: string; p_kind: string; p_lines: Json; p_note: string; p_order_id: string; p_reason_preset_id: string; p_remedy: string }; Returns: Json }
      marketplace_buyer_return_eligibility: { Args: { p_order_id: string }; Returns: Json }
      marketplace_buyer_return_evidence_confirm: { Args: { p_evidence_id: string }; Returns: Json }
      marketplace_buyer_return_evidence_remove: { Args: { p_evidence_id: string }; Returns: Json }
      marketplace_buyer_return_get: { Args: { p_return_id: string }; Returns: Json }
      marketplace_buyer_return_mark_shipped: { Args: { p_return_id: string; p_tracking?: string }; Returns: Json }
      marketplace_buyer_return_request_upload: { Args: { p_content_type: string; p_order_id: string }; Returns: Json }
      marketplace_buyer_returns: { Args: { p_limit?: number; p_offset?: number }; Returns: Json }
      marketplace_return_complaint_file: { Args: { p_note: string; p_return_id: string }; Returns: Json }
      marketplace_seller_product_returnability_set: { Args: { p_non_returnable: boolean; p_organization_id: string; p_product_id: string }; Returns: boolean }
      marketplace_seller_return_decide: { Args: { p_decision: string; p_message_ar?: string; p_message_en?: string; p_partial_refund_egp?: number; p_preset_id?: string; p_return_id: string }; Returns: Json }
      marketplace_seller_return_get: { Args: { p_return_id: string }; Returns: Json }
      marketplace_seller_return_receive: { Args: { p_return_id: string; p_sellable?: Json }; Returns: Json }
      marketplace_seller_return_settings_get: { Args: { p_organization_id: string }; Returns: Json }
      marketplace_seller_return_settings_save: { Args: { p_organization_id: string; p_settings: Json }; Returns: Json }
      marketplace_seller_returns_page: { Args: { p_limit?: number; p_offset?: number; p_organization_id: string; p_state?: string }; Returns: Json }
      marketplace_seller_exchange_fulfil: { Args: { p_note?: string; p_return_id: string }; Returns: Json }
      marketplace_seller_refund_record: { Args: { p_amount_egp: number; p_reference_note?: string; p_return_id: string }; Returns: Json }
      marketplace_buyer_address_delete: { Args: { p_id: string }; Returns: boolean }
      marketplace_buyer_address_save: { Args: { p_address: Json }; Returns: Json }
      marketplace_buyer_address_set_default: {
        Args: { p_id: string }
        Returns: boolean
      }
      marketplace_buyer_addresses: { Args: never; Returns: Json }
      marketplace_buyer_checkout_readiness: {
        Args: { p_address_id?: string }
        Returns: Json
      }
      marketplace_buyer_order_cancel: {
        Args: { p_order_id: string; p_reason?: string }
        Returns: Json
      }
      marketplace_buyer_order_get: {
        Args: { p_order_id: string }
        Returns: Json
      }
      marketplace_buyer_orders: {
        Args: { p_limit?: number; p_offset?: number }
        Returns: Json
      }
      marketplace_buyer_order_get_v2: { Args: { p_order_id: string }; Returns: Json }
      marketplace_buyer_orders_v2: {
        Args: { p_limit?: number; p_offset?: number; p_period?: string; p_search?: string; p_status?: string }
        Returns: Json
      }
      marketplace_seller_order_get_v2: { Args: { p_order_id: string }; Returns: Json }
      marketplace_seller_orders_page_v2: {
        Args: {
          p_from?: string
          p_limit?: number
          p_offset?: number
          p_organization_id: string
          p_search?: string
          p_tab?: string
          p_to?: string
        }
        Returns: Json
      }
      marketplace_seller_order_shipment_update: {
        Args: { p_carrier_name?: string; p_order_id: string; p_tracking_number?: string }
        Returns: Json
      }
      marketplace_order_invoice_get: { Args: { p_order_id: string }; Returns: Json }
      marketplace_order_waybill_get: { Args: { p_order_id: string }; Returns: Json }
      marketplace_buyer_phone_status: { Args: never; Returns: Json }
      marketplace_buyer_proof_confirm: {
        Args: { p_proof_id: string }
        Returns: Json
      }
      marketplace_buyer_proof_request_upload: {
        Args: { p_content_type: string; p_order_id: string }
        Returns: Json
      }
      marketplace_cart_get: { Args: never; Returns: Json }
      marketplace_cart_merge: { Args: { p_lines: Json; p_merge_key: string }; Returns: Json }
      marketplace_cart_own_sellers: { Args: never; Returns: Json }
      marketplace_cart_replace: { Args: { p_lines: Json }; Returns: Json }
      marketplace_buyer_order_cancel_v2: { Args: { p_note?: string; p_order_id: string; p_preset_id?: string }; Returns: Json }
      marketplace_buyer_receipt_resubmit_confirm: { Args: { p_proof_id: string }; Returns: Json }
      marketplace_buyer_receipt_resubmit_request_upload: { Args: { p_content_type: string; p_order_id: string }; Returns: Json }
      marketplace_checkout_confirm: {
        Args: { p_buyer_note?: string; p_idempotency_key: string; p_quote_hash: string; p_session_id: string }
        Returns: Json
      }
      marketplace_checkout_prepare: {
        Args: { p_address_id?: string; p_delivery_speed: string; p_fulfilment: string; p_lines: Json; p_payment_method: string; p_session_id?: string }
        Returns: Json
      }
      marketplace_checkout_receipt_confirm: { Args: { p_proof_id: string }; Returns: Json }
      marketplace_checkout_receipt_remove: { Args: { p_proof_id: string }; Returns: Json }
      marketplace_checkout_receipt_request_upload: { Args: { p_content_type: string; p_session_id: string }; Returns: Json }
      marketplace_checkout_sessions_purge: { Args: { p_limit?: number; p_retention?: string }; Returns: number }
      marketplace_order_reason_presets: { Args: { p_action: string }; Returns: Json }
      marketplace_seller_order_action: { Args: { p_action: string; p_order_id: string; p_payload?: Json }; Returns: Json }
      marketplace_checkout_place: {
        Args: {
          p_contact: Json
          p_idempotency_key: string
          p_lines: Json
          p_sellers: Json
        }
        Returns: Json
      }
      marketplace_import_apply_next: {
        Args: { p_job: string; p_worker: string }
        Returns: {
          job_status: string
          processed: number
          remaining: number
        }[]
      }
      marketplace_import_cancel: {
        Args: { p_actor: string; p_job: string }
        Returns: string
      }
      marketplace_import_claim: {
        Args: { p_job: string; p_lease_seconds?: number; p_worker: string }
        Returns: boolean
      }
      marketplace_import_complete_dry_run: {
        Args: { p_job: string }
        Returns: string
      }
      marketplace_import_create: {
        Args: {
          p_actor: string
          p_checksum: string
          p_chunk_size?: number
          p_file_name: string
          p_format: string
          p_idempotency_key?: string
          p_mode?: string
          p_organization_id: string
        }
        Returns: string
      }
      marketplace_import_job_cancel: {
        Args: { p_job: string }
        Returns: string
      }
      marketplace_import_job_create: {
        Args: {
          p_checksum: string
          p_chunk_size?: number
          p_file_name: string
          p_format: string
          p_idempotency_key?: string
          p_mode?: string
          p_organization_id: string
        }
        Returns: string
      }
      marketplace_import_job_report: {
        Args: { p_job: string }
        Returns: {
          code: string
          external_ref: string
          field: string
          file_name: string
          message: string
          row_number: number
          severity: string
          sku: string
        }[]
      }
      marketplace_import_purge_staging: {
        Args: { p_job: string }
        Returns: number
      }
      marketplace_import_release: {
        Args: { p_job: string; p_worker: string }
        Returns: undefined
      }
      marketplace_import_retry_failed: {
        Args: { p_job: string }
        Returns: number
      }
      marketplace_import_seal: { Args: { p_job: string }; Returns: Json }
      marketplace_import_stage_assets: {
        Args: { p_assets: Json; p_job: string }
        Returns: number
      }
      marketplace_import_stage_rows: {
        Args: { p_job: string; p_rows: Json }
        Returns: number
      }
      marketplace_import_validate_next: {
        Args: { p_job: string; p_worker: string }
        Returns: {
          job_status: string
          processed: number
          remaining: number
        }[]
      }
      marketplace_product_publish: {
        Args: { p_product_id: string }
        Returns: string
      }
      marketplace_product_unpublish: {
        Args: { p_archive?: boolean; p_product_id: string }
        Returns: string
      }
      marketplace_public_cart: {
        Args: { p_area?: string; p_governorate?: string; p_lines: Json }
        Returns: Json
      }
      marketplace_public_catalog: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_query?: string
          p_type_key?: string
        }
        Returns: {
          brand: string
          category_key: string
          description_ar: string
          description_en: string
          from_price_egp: number
          in_stock: boolean
          name_ar: string
          name_en: string
          primary_image_id: string
          product_type_key: string
          published_at: string
          slug: string
        }[]
      }
      marketplace_public_catalog_page: {
        Args: {
          p_attrs?: Json
          p_category?: string
          p_in_stock?: boolean
          p_limit?: number
          p_offset?: number
          p_price_max?: number
          p_price_min?: number
          p_query?: string
          p_sort?: string
          p_type?: string
        }
        Returns: Json
      }
      marketplace_public_browse: {
        Args: {
          p_area?: string
          p_attrs?: Json
          p_category?: string
          p_free_shipping?: boolean
          p_governorate?: string
          p_limit?: number
          p_max_days?: number
          p_offset?: number
          p_price_max?: number
          p_price_min?: number
          p_query?: string
          p_seller?: string
          p_sort?: string
          p_type?: string
        }
        Returns: Json
      }
      marketplace_public_delivery: {
        Args: { p_area?: string; p_governorate?: string; p_sku?: string; p_slug: string }
        Returns: Json
      }
      marketplace_public_facets: { Args: { p_type?: string }; Returns: Json }
      marketplace_public_seller: { Args: { p_slug: string }; Returns: Json }
      marketplace_public_reviews: { Args: { p_slug: string; p_limit?: number; p_offset?: number }; Returns: Json }
      marketplace_review_pending: { Args: { p_order_id?: string }; Returns: Json }
      marketplace_review_submit: { Args: { p_slug: string; p_rating: number; p_title?: string; p_body?: string }; Returns: Json }
      admin_marketplace_review_set_hidden: { Args: { p_review_id: string; p_hidden: boolean; p_reason?: string }; Returns: Json }
      marketplace_public_status: { Args: never; Returns: Json }
      marketplace_public_image_ref: {
        Args: { p_image_id: string }
        Returns: {
          checksum_sha256: string
          mime_type: string
          object_key: string
        }[]
      }
      marketplace_public_product: { Args: { p_slug: string }; Returns: Json }
      marketplace_seller_request_approval: {
        Args: { p_organization_id: string }
        Returns: string
      }
      marketplace_seller_default_location: {
        Args: { p_organization_id: string }
        Returns: string
      }
      marketplace_seller_delivery_areas_save: {
        Args: { p_areas: Json; p_organization_id: string }
        Returns: Json
      }
      marketplace_seller_delivery_get: {
        Args: { p_organization_id: string }
        Returns: Json
      }
      marketplace_seller_delivery_prices_save: {
        Args: { p_organization_id: string; p_prices: Json }
        Returns: Json
      }
      marketplace_gallery_file_confirm_upload: {
        Args: { p_file_id: string }
        Returns: Json
      }
      marketplace_gallery_file_key: {
        Args: { p_file_id: string }
        Returns: string
      }
      marketplace_gallery_file_remove: {
        Args: { p_file_id: string }
        Returns: string
      }
      marketplace_gallery_file_remove_finalize: {
        Args: { p_file_id: string }
        Returns: Json
      }
      marketplace_gallery_file_request_upload: {
        Args: { p_content_type: string; p_organization_id: string }
        Returns: Json
      }
      marketplace_gallery_file_set_name: {
        Args: { p_file_id: string; p_name: string }
        Returns: undefined
      }
      marketplace_seller_pdf_set: {
        Args: { p_file_id: string; p_product_id: string }
        Returns: Json
      }
      marketplace_seller_product_link: {
        Args: { p_product_id: string }
        Returns: Json
      }
      marketplace_public_product_by_code: {
        Args: { p_code: string }
        Returns: { slug: string; path: string[] }[]
      }
      marketplace_public_warranty: {
        Args: { p_slug: string }
        Returns: number
      }
      marketplace_public_units: {
        Args: { p_slug: string }
        Returns: Json
      }
      marketplace_seller_units_get: {
        Args: { p_product_id: string }
        Returns: Json
      }
      b2b_product_images: {
        Args: { p_product_ids: string[] }
        Returns: { image_id: string; is_primary: boolean; object_key: string; product_id: string; sort_order: number; variant_id: string }[]
      }
      b2b_catalog_page: {
        Args: { p_category?: string; p_ids?: string[]; p_limit?: number; p_offset?: number; p_org_id?: string; p_query?: string; p_saved_only?: boolean; p_supplier?: string }
        Returns: Json
      }
      b2b_catalog_product_get: { Args: { p_org_id?: string; p_product_id: string }; Returns: Json }
      save_marketplace_product: { Args: { p_note?: string; p_organization_id: string; p_product_id: string }; Returns: undefined }
      unsave_marketplace_product: { Args: { p_organization_id: string; p_product_id: string }; Returns: undefined }
      saved_marketplace_products_for: {
        Args: { p_organization_id: string }
        Returns: { brand: string; id: string; name_ar: string; name_en: string; note: string; organization_id: string; product_type_key: string; saved_at: string; supplier_name: string }[]
      }
      marketplace_seller_catalog_page: {
        Args: {
          p_organization_id: string
          p_query?: string | null
          p_category?: string | null
          p_tab?: string | null
          p_sort?: string
          p_limit?: number
          p_offset?: number
        }
        Returns: Json
      }
      marketplace_seller_product_archive_set: {
        Args: { p_product_id: string; p_archived: boolean }
        Returns: Json
      }
      marketplace_seller_b2b_visibility_set: {
        Args: { p_product_id: string; p_visible: boolean }
        Returns: Json
      }
      marketplace_seller_product_audiences_set: {
        Args: { p_product_id: string; p_audiences: string[] }
        Returns: undefined
      }
      marketplace_seller_units_set: {
        Args: { p_product_id: string; p_units: Json }
        Returns: Json
      }
      marketplace_seller_warranty_get: {
        Args: { p_product_id: string }
        Returns: number
      }
      marketplace_seller_warranty_set: {
        Args: { p_product_id: string; p_months: number }
        Returns: Json
      }
      marketplace_seller_pdf_get: {
        Args: { p_product_id: string }
        Returns: Json
      }
      marketplace_seller_pdf_clear: {
        Args: { p_product_id: string }
        Returns: undefined
      }
      marketplace_seller_delivery_type_areas_get: {
        Args: { p_organization_id: string }
        Returns: Json
      }
      marketplace_seller_delivery_type_areas_save: {
        Args: { p_organization_id: string; p_type_key: string; p_places: Json }
        Returns: Json
      }
      admin_marketplace_video_queue: {
        Args: { p_limit?: number }
        Returns: {
          video_id: string
          organization_id: string
          organization_name: string
          title: string
          uploaded_at: string
          duration_seconds: number
          width: number
          height: number
          has_poster: boolean
          used_by: number
        }[]
      }
      marketplace_gallery_video_begin: {
        Args: { p_organization_id: string; p_title: string; p_content_type: string; p_bytes: number }
        Returns: string
      }
      marketplace_product_video_set: {
        Args: { p_product_id: string; p_video_id: string }
        Returns: undefined
      }
      marketplace_product_video_clear: {
        Args: { p_product_id: string }
        Returns: undefined
      }
      marketplace_product_video_position_set: {
        Args: { p_product_id: string; p_position: number }
        Returns: undefined
      }
      marketplace_seller_product_colors_set: {
        Args: { p_product_id: string; p_colors: Json }
        Returns: Json
      }
      marketplace_seller_product_colors_get: {
        Args: { p_product_id: string }
        Returns: Json
      }
      marketplace_product_video_position: {
        Args: { p_product_id: string }
        Returns: number | null
      }
      marketplace_gallery_video_list: {
        Args: { p_organization_id: string }
        Returns: {
          id: string
          title: string
          state: Database["public"]["Enums"]["media_video_state"]
          review_status: string
          review_message_ar: string
          review_message_en: string
          duration_seconds: number
          width: number
          height: number
          has_poster: boolean
          failure_code: string
          created_at: string
          product_ids: string[]
        }[]
      }
      marketplace_public_video: {
        Args: { p_slug: string }
        Returns: {
          video_id: string
          title: string
          duration_seconds: number
          width: number
          height: number
          has_poster: boolean
        }[]
      }
      marketplace_public_pdf_ref: {
        Args: { p_slug: string }
        Returns: {
          object_key: string
          mime_type: string
          checksum_sha256: string
          display_name: string
        }[]
      }
      marketplace_seller_image_attach: {
        Args: { p_product_id: string; p_source_file_id: string; p_variant_id?: string }
        Returns: Json
      }
      marketplace_seller_gallery_list: {
        Args: {
          p_kind?: string
          p_limit?: number
          p_offset?: number
          p_organization_id: string
          p_query?: string
        }
        Returns: Json
      }
      marketplace_seller_image_confirm_upload: {
        Args: { p_image_id: string }
        Returns: Json
      }
      marketplace_seller_image_remove: {
        Args: { p_image_id: string }
        Returns: string
      }
      marketplace_seller_image_remove_finalize: {
        Args: { p_image_id: string }
        Returns: Json
      }
      marketplace_seller_image_replace_request_upload: {
        Args: { p_content_type: string; p_image_id: string }
        Returns: Json
      }
      marketplace_seller_image_request_upload: {
        Args: {
          p_content_type: string
          p_product_id: string
          p_variant_id?: string
        }
        Returns: Json
      }
      marketplace_seller_image_set_name: {
        Args: { p_image_id: string; p_name: string }
        Returns: undefined
      }
      marketplace_seller_images_pending_removal: {
        Args: { p_product_id: string }
        Returns: Json
      }
      marketplace_seller_images_update: {
        Args: { p_images: Json; p_product_id: string }
        Returns: undefined
      }
      marketplace_seller_import_step: {
        Args: { p_job: string; p_payload?: Json; p_step: string }
        Returns: Json
      }
      marketplace_seller_order_get: {
        Args: { p_order_id: string }
        Returns: Json
      }
      marketplace_seller_order_transition: {
        Args: { p_action: string; p_note?: string; p_order_id: string }
        Returns: Json
      }
      marketplace_seller_orders_page: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_organization_id: string
          p_status?: string
        }
        Returns: Json
      }
      marketplace_seller_payment_settings_get: {
        Args: { p_organization_id: string }
        Returns: Json
      }
      marketplace_seller_commerce_readiness: {
        Args: { p_organization_id: string }
        Returns: Json
      }
      marketplace_seller_delivery_terms_save: {
        Args: { p_areas?: Json; p_organization_id: string; p_settings: Json }
        Returns: Json
      }
      marketplace_seller_free_shipping_products_get: {
        Args: { p_limit?: number; p_organization_id: string; p_search?: string }
        Returns: Json
      }
      marketplace_seller_product_free_shipping_set: {
        Args: { p_enabled: boolean; p_organization_id: string; p_product_id: string }
        Returns: Json
      }
      marketplace_seller_payment_settings_save: {
        Args: { p_organization_id: string; p_settings: Json }
        Returns: Json
      }
      marketplace_seller_pickup_set: {
        Args: { p_enabled: boolean; p_organization_id: string }
        Returns: Json
      }
      marketplace_seller_product_get: {
        Args: { p_product_id: string }
        Returns: Json
      }
      marketplace_seller_product_readiness: {
        Args: { p_product_id: string }
        Returns: string[]
      }
      marketplace_seller_product_publication_state: {
        Args: { p_product_id: string }
        Returns: Json
      }
      marketplace_seller_product_save: {
        Args: { p_payload: Json }
        Returns: Json
      }
      marketplace_seller_products_page: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_organization_id: string
          p_query?: string
          p_status?: string
          p_stock?: string
          p_type?: string
        }
        Returns: Json
      }
      marketplace_seller_proof_review: {
        Args: { p_accept: boolean; p_note?: string; p_proof_id: string }
        Returns: Json
      }
      marketplace_seller_publish_ready: {
        Args: { p_limit?: number; p_organization_id: string }
        Returns: Json
      }
      marketplace_seller_stock_adjust: {
        Args: {
          p_delta: number
          p_expected_on_hand?: number
          p_idempotency_key: string
          p_location_id: string
          p_reason?: string
          p_variant_id: string
        }
        Returns: Json
      }
      marketplace_stock_apply: {
        Args: {
          p_actor_user_id?: string
          p_idempotency_key: string
          p_location_id: string
          p_movement_type: string
          p_quantity: number
          p_reason: string
          p_reference_id?: string
          p_reference_type?: string
          p_seller_organization_id: string
          p_source?: string
          p_variant_id: string
        }
        Returns: {
          applied: boolean
          available: number
          movement_id: string
          on_hand: number
          reserved: number
        }[]
      }
      media_cleanup_candidates: {
        Args: { p_limit?: number }
        Returns: {
          namespace: string
          object_key: string
          owner_user_id: string
          provider: string
        }[]
      }
      media_cleanup_complete: {
        Args: { p_key: string; p_namespace: string; p_owner: string }
        Returns: undefined
      }
      media_cleanup_retire: {
        Args: { p_key: string; p_namespace: string; p_owner: string }
        Returns: undefined
      }
      media_edge_authorize: {
        Args: {
          p_expires_at: string
          p_key: string
          p_namespace: string
          p_session: string
          p_variant: string
          p_viewer: string
          p_workspace: string
        }
        Returns: Json
      }
      media_edge_public: {
        Args: { p_id: string; p_namespace: string; p_variant: string }
        Returns: Json
      }
      media_edge_video: {
        Args: {
          p_expires_at: string
          p_session: string
          p_video: string
          p_viewer: string
          p_workspace: string
        }
        Returns: Json
      }
      media_limits_get: {
        Args: never
        Returns: {
          ceiling_bytes: number
          default_bytes: number
          kind: string
          max_bytes: number
          place: string
          updated_at: string
        }[]
      }
      media_historical_purge_finalize: {
        Args: { p_limit?: number }
        Returns: number
      }
      media_historical_purge_inventory: {
        Args: { p_cutoff: string }
        Returns: Json
      }
      media_historical_purge_retire: {
        Args: { p_cutoff: string; p_limit?: number }
        Returns: {
          bucket: string
          namespace: string
          object_key: string
        }[]
      }
      media_historical_purge_storage_removed: {
        Args: { p_key: string; p_namespace: string }
        Returns: boolean
      }
      media_migration_inventory: {
        Args: { p_after?: string; p_limit?: number }
        Returns: {
          content_type: string
          cursor_key: string
          max_bytes: number
          migration_tracked: boolean
          namespace: string
          object_key: string
          owner_user_id: string
          provider: string
          source_exists: boolean
        }[]
      }
      media_migration_rollback: {
        Args: { p_key: string; p_namespace: string; p_sha256: string }
        Returns: undefined
      }
      media_migration_switch: {
        Args: {
          p_content_type: string
          p_key: string
          p_namespace: string
          p_owner: string
          p_sha256: string
          p_size: number
        }
        Returns: undefined
      }
      media_source_inventory_summary: { Args: never; Returns: Json }
      media_storage_attest: {
        Args: {
          p_content_type: string
          p_key: string
          p_namespace: string
          p_owner: string
          p_provider: string
          p_sha256: string
          p_size: number
        }
        Returns: undefined
      }
      media_storage_metrics: { Args: never; Returns: Json }
      media_storage_record_variants: {
        Args: {
          p_key: string
          p_namespace: string
          p_owner: string
          p_variants: Json
        }
        Returns: undefined
      }
      media_upload_abandon: {
        Args: { p_key: string; p_namespace: string }
        Returns: boolean
      }
      media_storage_reserve: {
        Args: {
          p_key: string
          p_namespace: string
          p_owner?: string
          p_provider: string
        }
        Returns: undefined
      }
      media_storage_resolve: {
        Args: { p_key: string; p_namespace: string; p_operation: string }
        Returns: Json
      }
      membership_activate: {
        Args: { p_membership_id: string }
        Returns: undefined
      }
      membership_invite: {
        Args: {
          p_org_id: string
          p_primary_branch_id?: string
          p_user_id: string
        }
        Returns: string
      }
      membership_revoke: {
        Args: { p_membership_id: string }
        Returns: undefined
      }
      membership_set_capabilities: {
        Args: { p_capabilities: string[]; p_membership_id: string }
        Returns: undefined
      }
      membership_suspend: {
        Args: { p_membership_id: string }
        Returns: undefined
      }
      my_account_status: { Args: never; Returns: Json }
      my_branches: {
        Args: { p_org_id: string }
        Returns: {
          address_ar: string
          address_en: string
          has_unreviewed_changes: boolean
          id: string
          is_active: boolean
          locality_id: string
          location_verified: boolean
          name: string
          name_ar: string
          name_en: string
          review_reason: string
          review_status: string
          timezone: string
          verified_at: string
        }[]
      }
      my_business_verification: { Args: { p_org_id: string }; Returns: Json }
      my_co_owner_state: {
        Args: never
        Returns: {
          can_request: boolean
          name: string
          organization_id: string
          reason: string
          relationship: string
          request_id: string
          request_status: string
        }[]
      }
      my_independent_publisher: {
        Args: never
        Returns: {
          can_request: boolean
          display_name: string
          eligible_kind: string
          publisher_id: string
          reason: string
          request_status: string
          status: string
        }[]
      }
      my_organization_application_slot: { Args: never; Returns: string }
      my_organization_applications: {
        Args: never
        Returns: {
          application_status: string
          can_abandon: boolean
          can_submit: boolean
          decided_at: string
          name: string
          org_type: Database["public"]["Enums"]["organization_type"]
          organization_id: string
          reason: string
          submitted_at: string
        }[]
      }
      my_points_overview: {
        Args: never
        Returns: {
          balance: number
          entries: number
          month_deducted: number
          month_earned: number
        }[]
      }
      my_profile_completion: { Args: never; Returns: Json }
      my_account_basics: { Args: never; Returns: Json }
      my_registration_state: { Args: never; Returns: string }
      my_review_monthly: {
        Args: { p_months?: number }
        Returns: {
          average: number
          month: string
          reviews: number
        }[]
      }
      my_secondary_phone: { Args: never; Returns: Json }
      my_showroom_affiliations: {
        Args: never
        Returns: {
          branch_name: string
          created_at: string
          decided_at: string
          decision_reason: string
          is_verified: boolean
          org_type: Database["public"]["Enums"]["organization_type"]
          organization_id: string
          organization_name: string
          request_id: string
          status: Database["public"]["Enums"]["affiliation_request_status"]
          via_referral: boolean
        }[]
      }
      my_showroom_referrals: {
        Args: never
        Returns: {
          city: string
          created_at: string
          decision_reason: string
          description: string
          display_name: string
          governorate: string
          id: string
          legal_name: string
          org_type: Database["public"]["Enums"]["organization_type"]
          organization_id: string
          primary_branch_name: string
          reviewed_at: string
          status: Database["public"]["Enums"]["referral_status"]
        }[]
      }
      my_upload_exempt: { Args: { p_key: string; p_namespace: string }; Returns: boolean }
      my_work_companies: {
        Args: never
        Returns: {
          company: string
        }[]
      }
      my_work_counts: {
        Args: never
        Returns: {
          assignment_count: number
          status: Database["public"]["Enums"]["job_assignment_status"]
        }[]
      }
      my_work_page: {
        Args: {
          p_after_id?: string
          p_after_key?: string
          p_after_key2?: string
          p_company?: string
          p_contact?: string
          p_from?: string
          p_limit?: number
          p_search?: string
          p_sort?: string
          p_states?: string[]
          p_to?: string
        }
        Returns: {
          agreed_amount: number
          agreed_currency: string
          application_id: string
          cancellation_reason: string
          cancelled_at: string
          city: string
          completed_at: string
          contact_email: string
          contact_name: string
          contact_phone: string
          created_at: string
          ends_by: string
          expected_duration_days: number
          governorate: string
          id: string
          job_description: string
          job_id: string
          job_status: Database["public"]["Enums"]["job_status"]
          job_title: string
          last_progress_at: string
          latest_progress_percent: number
          poster_org_name: string
          published_at: string
          site_address: string
          started_at: string
          starts_on: string
          status: Database["public"]["Enums"]["job_assignment_status"]
          total_count: number
          trade_is_active: boolean
          trade_key: string
          version: number
        }[]
      }
      my_workspaces: {
        Args: never
        Returns: {
          is_approved: boolean
          kind: string
          name: string
          org_type: Database["public"]["Enums"]["organization_type"]
          organization_id: string
          persona: Database["public"]["Enums"]["persona_type"]
          relationship: string
        }[]
      }
      network_candidate_approve: {
        Args: { p_candidate_id: string; p_note?: string }
        Returns: undefined
      }
      network_candidate_cancel: {
        Args: { p_candidate_id: string }
        Returns: undefined
      }
      network_candidate_create: {
        Args: {
          p_business_type?: string
          p_city?: string
          p_display_name: string
          p_email?: string
          p_governorate?: string
          p_kind: string
          p_note?: string
          p_org_id: string
          p_phone?: string
          p_trade_key?: string
          p_whatsapp?: string
        }
        Returns: string
      }
      network_candidate_reject: {
        Args: { p_candidate_id: string; p_reason: string }
        Returns: undefined
      }
      network_referral_approve: {
        Args: {
          p_city?: string
          p_city_custom_name?: string
          p_governorate?: string
          p_legal_name?: string
          p_link_organization_id?: string
          p_referral_id: string
        }
        Returns: string
      }
      network_referral_cancel: {
        Args: { p_referral_id: string }
        Returns: undefined
      }
      network_referral_create_existing: {
        Args: { p_note?: string; p_organization_id: string }
        Returns: string
      }
      network_referral_create_new: {
        Args: {
          p_city: string
          p_display_name: string
          p_governorate: string
          p_note?: string
          p_phone?: string
        }
        Returns: string
      }
      network_referral_reject: {
        Args: { p_reason: string; p_referral_id: string }
        Returns: undefined
      }
      offer_detail: {
        Args: { p_offer_id: string; p_org_id?: string }
        Returns: Json
      }
      offer_set_saved: {
        Args: { p_offer_id: string; p_org_id?: string; p_saved: boolean }
        Returns: boolean
      }
      offers_feed: {
        Args: { p_limit?: number; p_org_id?: string }
        Returns: Json
      }
      offers_feed_page: {
        Args: {
          p_category?: string
          p_limit?: number
          p_offset?: number
          p_org_id?: string
          p_period?: string
          p_saved_only?: boolean
          p_search?: string
          p_seller_type?: string
          p_sort?: string
        }
        Returns: Json
      }
      onboarding_save_contact: { Args: { p_phone: string }; Returns: undefined }
      onboarding_save_profile: {
        Args: { p_display_name: string; p_locale: string }
        Returns: undefined
      }
      onboarding_select_account_type: {
        Args: {
          p_account_type?: string
          p_track: Database["public"]["Enums"]["onboarding_track"]
        }
        Returns: undefined
      }
      open_conversation: {
        Args: { p_subject_id: string; p_subject_type: string }
        Returns: string
      }
      org_co_owner_request: {
        Args: { p_note?: string; p_org_id: string }
        Returns: string
      }
      org_co_owner_revoke: {
        Args: { p_org_id: string; p_reason: string; p_user_id: string }
        Returns: undefined
      }
      org_join_request_approve: {
        Args: { p_branch_id?: string; p_request_id: string }
        Returns: string
      }
      org_join_request_reject: {
        Args: { p_reason: string; p_request_id: string }
        Returns: undefined
      }
      org_join_requests_list: {
        Args: { p_org_id: string }
        Returns: {
          branch_id: string
          branch_name: string
          created_at: string
          decided_at: string
          decision_reason: string
          display_name: string
          email_masked: string
          note: string
          persona: Database["public"]["Enums"]["persona_type"]
          request_id: string
          status: Database["public"]["Enums"]["affiliation_request_status"]
          user_id: string
        }[]
      }
      org_members_list: {
        Args: { p_org_id: string }
        Returns: {
          accepted_at: string
          branch_ids: string[]
          capabilities: string[]
          display_name: string
          email_masked: string
          invited_at: string
          membership_id: string
          primary_account_type: Database["public"]["Enums"]["persona_type"]
          primary_branch_id: string
          status: Database["public"]["Enums"]["membership_status"]
          user_id: string
        }[]
      }
      organization_activities_set: {
        Args: { p_activity_keys: string[]; p_org_id: string }
        Returns: undefined
      }
      organization_application_abandon: {
        Args: { p_org_id: string }
        Returns: undefined
      }
      organization_application_submit: {
        Args: { p_org_id: string }
        Returns: string
      }
      organization_contact_set: {
        Args: {
          p_contact_email: string
          p_org_id: string
          p_phone_e164: string
          p_show_email: boolean
          p_show_phone: boolean
          p_show_whatsapp: boolean
          p_whatsapp_e164: string
        }
        Returns: undefined
      }
      organization_description_set: {
        Args: { p_description: string; p_org_id: string }
        Returns: string
      }
      organization_identity_change_request: {
        Args: {
          p_name?: string
          p_name_ar?: string
          p_name_en?: string
          p_org_id: string
          p_slug?: string
        }
        Returns: string
      }
      organization_identity_change_withdraw: {
        Args: { p_org_id: string }
        Returns: undefined
      }
      organization_identity_state: {
        Args: { p_org_id: string }
        Returns: {
          decided_at: string
          locked: boolean
          name: string
          name_ar: string
          name_en: string
          proposed: Json
          reason: string
          request_id: string
          request_status: string
          requested_at: string
          slug: string
        }[]
      }
      organization_cover_confirm_upload: {
        Args: { p_object_key: string }
        Returns: string
      }
      organization_cover_current: {
        Args: { p_org_id: string }
        Returns: string
      }
      organization_cover_remove: { Args: { p_org_id: string }; Returns: string }
      organization_cover_request_upload: {
        Args: { p_content_type: string; p_org_id: string }
        Returns: string
      }
      organization_image_confirm_upload: {
        Args: { p_object_key: string }
        Returns: string
      }
      organization_image_current: {
        Args: { p_org_id: string }
        Returns: string
      }
      organization_image_remove: { Args: { p_org_id: string }; Returns: string }
      organization_image_request_upload: {
        Args: { p_content_type: string; p_org_id: string }
        Returns: string
      }
      organization_legal_name_set: {
        Args: { p_legal_name: string; p_org_id: string }
        Returns: string
      }
      organization_media_read_keys: {
        Args: { p_keys: string[]; p_namespace: string; p_workspace?: string }
        Returns: string[]
      }
      organization_media_read_providers: {
        Args: { p_keys: string[]; p_namespace: string; p_workspace?: string }
        Returns: Json
      }
      organization_media_resolve: {
        Args: {
          p_key: string
          p_namespace: string
          p_operation: string
          p_workspace?: string
        }
        Returns: Json
      }
      organization_social_links_set: {
        Args: {
          p_facebook_url: string
          p_instagram_url: string
          p_org_id: string
          p_tiktok_url: string
          p_website_url: string
        }
        Returns: Json
      }
      organization_update_i18n: {
        Args: {
          p_name_ar: string
          p_name_en: string
          p_org_id: string
          p_timezone: string
        }
        Returns: undefined
      }
      own_offer_save: {
        Args: {
          p_audiences: string[]
          p_description: string
          p_ends_at: string
          p_expected_version: number
          p_items: Json
          p_offer_id: string
          p_org_id: string
          p_reference_price: number
          p_starts_at: string
          p_title: string
          p_total_price: number
        }
        Returns: Json
      }
      own_offer_set_status: {
        Args: {
          p_action: string
          p_expected_version: number
          p_offer_id: string
        }
        Returns: number
      }
      own_product_create: {
        Args: {
          p_base_price?: number
          p_brand?: string
          p_category_code: string
          p_code: string
          p_color_items?: Json
          p_description?: string
          p_name: string
          p_org_id: string
          p_size_label?: string
          p_unit: Database["public"]["Enums"]["product_unit"]
          p_weight_kg?: number
        }
        Returns: string
      }
      own_product_set_archived: {
        Args: {
          p_archived: boolean
          p_expected_version: number
          p_product_id: string
        }
        Returns: number
      }
      own_product_update: {
        Args: {
          p_base_price?: number
          p_brand?: string
          p_category_code: string
          p_code: string
          p_color_items?: Json
          p_description?: string
          p_expected_version: number
          p_name: string
          p_product_id: string
          p_size_label?: string
          p_unit: Database["public"]["Enums"]["product_unit"]
          p_weight_kg?: number
        }
        Returns: number
      }
      pending_registration_consume: {
        Args: never
        Returns: {
          audience_kind: Database["public"]["Enums"]["activity_audience_kind"]
          audience_value: string
          username: string | null
        }[]
      }
      pending_registration_save:
        | {
            Args: {
              p_audience_kind: Database["public"]["Enums"]["activity_audience_kind"]
              p_audience_value: string
              p_ttl_minutes?: number
              p_user_id: string
            }
            Returns: boolean
          }
        | {
            Args: {
              p_audience_kind: Database["public"]["Enums"]["activity_audience_kind"]
              p_audience_value: string
              p_ttl_minutes?: number
              p_user_id: string
              p_username: string
            }
            Returns: boolean
          }
      phone_auth_consume_limit: {
        Args: { p_action: string; p_ip_key: string; p_phone_key: string }
        Returns: boolean
      }
      phone_password_account_allowed: {
        Args: { p_kind: string; p_phone: string }
        Returns: boolean
      }
      points_balance: { Args: { p_user_id?: string }; Returns: number }
      personal_project_delete: { Args: { p_id: string }; Returns: undefined }
      personal_project_save: {
        Args: { p_id: string; p_title: string; p_space_type: string; p_location?: string; p_stage?: string }
        Returns: string
      }
      portfolio_item_create: {
        Args: { p_content_type: string; p_description: string; p_title: string }
        Returns: {
          item_id: string
          object_key: string
        }[]
      }
      portfolio_item_delete: { Args: { p_item_id: string }; Returns: undefined }
      portfolio_item_finalize: {
        Args: { p_item_id: string }
        Returns: undefined
      }
      portfolio_item_move: {
        Args: { p_direction: string; p_item_id: string }
        Returns: undefined
      }
      portfolio_item_purge: { Args: { p_item_id: string }; Returns: undefined }
      portfolio_item_set_visibility: {
        Args: { p_item_id: string; p_public: boolean }
        Returns: undefined
      }
      portfolio_item_update: {
        Args: { p_description: string; p_item_id: string; p_title: string }
        Returns: undefined
      }
      portfolio_media_move: {
        Args: { p_direction: string; p_id: string; p_kind: string }
        Returns: undefined
      }
      portfolio_project_attach: {
        Args: { p_id: string; p_kind: string; p_project_id: string }
        Returns: undefined
      }
      portfolio_project_create: {
        Args: { p_description: string; p_location: string; p_title: string }
        Returns: string
      }
      portfolio_project_delete: {
        Args: { p_project_id: string }
        Returns: undefined
      }
      portfolio_project_reorder: {
        Args: { p_items: Json; p_project_id: string }
        Returns: undefined
      }
      portfolio_project_set_cover: {
        Args: { p_id: string; p_kind: string; p_project_id: string }
        Returns: undefined
      }
      portfolio_project_set_visibility: {
        Args: { p_project_id: string; p_public: boolean }
        Returns: undefined
      }
      portfolio_project_update: {
        Args: {
          p_description: string
          p_location: string
          p_project_id: string
          p_title: string
        }
        Returns: undefined
      }
      portfolio_projects_reorder: {
        Args: { p_ids: string[] }
        Returns: undefined
      }
      product_audiences_set: {
        Args: { p_audiences: string[]; p_product_id: string }
        Returns: undefined
      }
      product_image_access_grant: {
        Args: { p_keys: string[]; p_org_id: string }
        Returns: string[]
      }
      product_image_confirm_upload: {
        Args: { p_object_key: string }
        Returns: string
      }
      product_image_remove: { Args: { p_image_id: string }; Returns: string }
      product_image_reorder: {
        Args: { p_image_ids: string[]; p_product_id: string }
        Returns: undefined
      }
      product_image_request_upload: {
        Args: { p_content_type: string; p_product_id: string }
        Returns: string
      }
      product_media_reorder: {
        Args: { p_items: Json; p_product_id: string }
        Returns: undefined
      }
      product_videos: {
        Args: { p_product_id: string; p_workspace?: string }
        Returns: {
          duration_seconds: number
          has_poster: boolean
          height: number
          id: string
          slot: number
          title: string
          width: number
        }[]
      }
      profile_contact_visibility_set: {
        Args: {
          p_show_email: boolean
          p_show_phone: boolean
          p_show_whatsapp: boolean
        }
        Returns: undefined
      }
      profile_set_display_name: {
        Args: { p_display_name: string }
        Returns: undefined
      }
      profile_set_phone: {
        Args: { p_country_iso2: string; p_e164: string; p_national: string }
        Returns: undefined
      }
      profile_set_username: { Args: { p_username: string }; Returns: undefined }
      public_media_edge_sources: {
        Args: { p_ids: string[]; p_namespace: string }
        Returns: Json
      }
      public_portfolio_media_key: {
        Args: { p_item_id: string }
        Returns: string
      }
      public_portfolio_project_media: {
        Args: { p_profile_id: string }
        Returns: {
          id: string
          kind: string
          project_id: string
          sort_order: number
          title: string
        }[]
      }
      public_portfolio_projects: {
        Args: { p_profile_id: string }
        Returns: {
          cover_id: string
          cover_kind: string
          description: string
          id: string
          location: string
          media_count: number
          sort_order: number
          title: string
        }[]
      }
      public_portfolio_videos: {
        Args: { p_profile_id: string }
        Returns: {
          created_at: string
          duration_seconds: number
          has_poster: boolean
          height: number
          id: string
          sort_order: number
          title: string
          width: number
        }[]
      }
      public_profile_cover_key: {
        Args: { p_profile_id: string }
        Returns: string
      }
      publisher_offer_save: {
        Args: {
          p_audiences: string[]
          p_description: string
          p_ends_at: string
          p_expected_version: number
          p_items: Json
          p_offer_id: string
          p_publisher_id: string
          p_reference_price: number
          p_starts_at: string
          p_title: string
          p_total_price: number
        }
        Returns: Json
      }
      publisher_product_create: {
        Args: {
          p_base_price?: number
          p_brand?: string
          p_category_code: string
          p_code: string
          p_color_items?: Json
          p_description?: string
          p_name: string
          p_publisher_id: string
          p_size_label?: string
          p_unit: Database["public"]["Enums"]["product_unit"]
          p_weight_kg?: number
        }
        Returns: string
      }
      publisher_reinstate: {
        Args: { p_publisher_id: string; p_reason: string }
        Returns: undefined
      }
      publisher_revoke: {
        Args: { p_publisher_id: string; p_reason: string }
        Returns: undefined
      }
      publisher_suspend: {
        Args: { p_publisher_id: string; p_reason: string }
        Returns: undefined
      }
      purchase_request_cancel: {
        Args: { p_expected_version: number; p_request_id: string }
        Returns: number
      }
      purchase_request_close: {
        Args: { p_expected_version: number; p_request_id: string }
        Returns: number
      }
      purchase_request_detail: {
        Args: { p_org_id: string; p_request_id: string }
        Returns: Json
      }
      purchase_request_image_confirm_upload: {
        Args: { p_object_key: string }
        Returns: string
      }
      purchase_request_image_remove: {
        Args: { p_image_id: string }
        Returns: string
      }
      purchase_request_image_request_upload: {
        Args: { p_content_type: string; p_item_id: string }
        Returns: string
      }
      purchase_request_publish: {
        Args: { p_expected_version: number; p_request_id: string }
        Returns: number
      }
      purchase_request_response_save: {
        Args: {
          p_items: Json
          p_note: string
          p_org_id: string
          p_request_id: string
          p_valid_until: string
        }
        Returns: string
      }
      purchase_request_response_shortlist: {
        Args: { p_response_id: string; p_shortlisted: boolean }
        Returns: undefined
      }
      purchase_request_response_withdraw: {
        Args: { p_response_id: string }
        Returns: undefined
      }
      purchase_request_responses_for_requester: {
        Args: { p_request_id: string }
        Returns: Json
      }
      purchase_request_save: {
        Args: {
          p_expected_version: number
          p_items: Json
          p_needed_by: string
          p_notes: string
          p_org_id: string
          p_request_id: string
          p_share_with_showrooms: boolean
          p_title: string
        }
        Returns: string
      }
      purchase_requests_discover: {
        Args: { p_org_id: string }
        Returns: {
          category_codes: string[]
          id: string
          item_count: number
          my_response_id: string
          my_response_status: string
          needed_by: string
          notes: string
          published_at: string
          requester_audience: string
          requester_name: string
          requester_org_id: string
          requester_verified: boolean
          title: string
        }[]
      }
      reassign_follow_up: {
        Args: {
          p_assignee_membership_id: string
          p_expected_version?: number
          p_follow_up_id: string
        }
        Returns: undefined
      }
      record_consent: {
        Args: {
          p_locale: string
          p_types: Database["public"]["Enums"]["consent_type"][]
        }
        Returns: undefined
      }
      remove_rfq_item: { Args: { p_item_id: string }; Returns: undefined }
      reopen_follow_up: { Args: { p_follow_up_id: string }; Returns: undefined }
      request_account_upgrade: {
        Args: {
          p_requested_account_type: Database["public"]["Enums"]["persona_type"]
        }
        Returns: string
      }
      request_image_access_grant: {
        Args: { p_keys: string[]; p_org_id: string }
        Returns: string[]
      }
      reverse_points_entry: {
        Args: { p_entry_id: string; p_reason_code: string }
        Returns: string
      }
      review_approve: {
        Args: { p_grant_public_listing?: boolean; p_verification_id: string }
        Returns: undefined
      }
      review_context: { Args: { p_verification_id: string }; Returns: Json }
      review_reject: {
        Args: { p_reason: string; p_verification_id: string }
        Returns: undefined
      }
      review_request_changes: {
        Args: { p_reason: string; p_verification_id: string }
        Returns: undefined
      }
      review_start: { Args: { p_verification_id: string }; Returns: undefined }
      sales_assignable_members: {
        Args: { p_branch_id?: string; p_org_id: string }
        Returns: {
          display_name: string
          membership_id: string
        }[]
      }
      save_product: {
        Args: {
          p_note?: string
          p_organization_id: string
          p_product_id: string
        }
        Returns: undefined
      }
      saved_products_for: {
        Args: { p_org_id: string }
        Returns: {
          brand: string
          category: Database["public"]["Enums"]["product_category"]
          category_code: string
          image_ref: string
          name: string
          note: string
          organization_id: string
          product_id: string
          saved_at: string
          saved_by: string
          short_description: string
          sku: string
          supplier_name: string
          supplier_org_id: string
          supplier_verified: boolean
          unit: Database["public"]["Enums"]["product_unit"]
        }[]
      }
      saved_search_create: {
        Args: { p_filters: Json; p_name: string; p_scope: string }
        Returns: string
      }
      saved_search_delete: { Args: { p_id: string }; Returns: undefined }
      saved_search_update: {
        Args: { p_filters?: Json; p_id: string; p_name?: string }
        Returns: undefined
      }
      secondary_phone_cancel: { Args: never; Returns: undefined }
      secondary_phone_change: {
        Args: { p_phone: string; p_receipt: string }
        Returns: Json
      }
      secondary_phone_make_primary: {
        Args: {
          p_country_iso2?: string
          p_national?: string
          p_receipt: string
        }
        Returns: undefined
      }
      secondary_phone_renew: { Args: never; Returns: Json }
      secondary_phone_reserve: {
        Args: { p_phone: string; p_receipt: string }
        Returns: Json
      }
      send_message: {
        Args: { p_body: string; p_conversation_id: string }
        Returns: string
      }
      set_customer_ownership: {
        Args: {
          p_change_assignee?: boolean
          p_change_branch?: boolean
          p_customer_id: string
          p_expected_updated_at: string
          p_new_assignee_membership_id?: string
          p_new_branch_id?: string
        }
        Returns: undefined
      }
      set_lead_source_branch: {
        Args: {
          p_change_branch?: boolean
          p_change_source?: boolean
          p_expected_version: number
          p_lead_id: string
          p_new_branch_id?: string
          p_new_source?: Database["public"]["Enums"]["sales_source"]
          p_reassign?: boolean
          p_reassign_membership_id?: string
        }
        Returns: number
      }
      set_product_published: {
        Args: {
          p_expected_version: number
          p_product_id: string
          p_published: boolean
        }
        Returns: number
      }
      set_profile_hidden: { Args: { p_user_id: string }; Returns: undefined }
      set_quotation_item_price: {
        Args: { p_item_id: string; p_unit_price: number }
        Returns: undefined
      }
      showroom_branches: {
        Args: { p_org_id: string }
        Returns: {
          id: string
          name: string
        }[]
      }
      showroom_directory_search: {
        Args: { p_limit?: number; p_query: string }
        Returns: {
          id: string
          is_verified: boolean
          locality_id: string
          logo_media_id: string
          name: string
          org_type: Database["public"]["Enums"]["organization_type"]
          primary_locale: string
          slug: string
        }[]
      }
      showroom_home_metrics: {
        Args: {
          p_from: string
          p_org_id: string
          p_timezone?: string
          p_to: string
        }
        Returns: Json
      }
      showroom_join_request_cancel: {
        Args: { p_request_id: string }
        Returns: undefined
      }
      showroom_join_request_create: {
        Args: {
          p_branch_id?: string
          p_note?: string
          p_organization_id: string
        }
        Returns: string
      }
      showroom_referral_approve: {
        Args: {
          p_city?: string
          p_city_custom_name?: string
          p_governorate?: string
          p_legal_name?: string
          p_link_organization_id?: string
          p_referral_id: string
        }
        Returns: string
      }
      showroom_referral_reject: {
        Args: { p_reason: string; p_referral_id: string }
        Returns: undefined
      }
      showroom_referral_save: {
        Args: {
          p_city?: string
          p_description?: string
          p_display_name?: string
          p_governorate?: string
          p_legal_name?: string
          p_primary_branch_name?: string
          p_referral_id?: string
        }
        Returns: string
      }
      showroom_referral_submit: {
        Args: { p_referral_id?: string }
        Returns: string
      }
      start_order: {
        Args: { p_expected_version: number; p_order_id: string }
        Returns: number
      }
      submit_quotation: {
        Args: { p_expected_version: number; p_quotation_id: string }
        Returns: number
      }
      submit_rfq: {
        Args: { p_expected_version: number; p_rfq_id: string }
        Returns: number
      }
      transition_lead: {
        Args: {
          p_expected_version: number
          p_lead_id: string
          p_lost_reason?: string
          p_new_stage?: Database["public"]["Enums"]["lead_stage"]
          p_new_status?: Database["public"]["Enums"]["lead_status"]
        }
        Returns: number
      }
      unsave_product: {
        Args: { p_organization_id: string; p_product_id: string }
        Returns: undefined
      }
      update_customer: {
        Args: {
          p_archive?: boolean
          p_clear_email?: boolean
          p_clear_location?: boolean
          p_clear_phone?: boolean
          p_customer_id: string
          p_display_name?: string
          p_email?: string
          p_expected_updated_at?: string
          p_location_summary?: string
          p_preferred_language?: string
          p_primary_phone?: string
          p_source?: Database["public"]["Enums"]["sales_source"]
        }
        Returns: undefined
      }
      update_follow_up: {
        Args: {
          p_clear_description?: boolean
          p_clear_due?: boolean
          p_description?: string
          p_due_at?: string
          p_expected_version?: number
          p_follow_up_id: string
          p_priority?: Database["public"]["Enums"]["sales_priority"]
          p_title?: string
        }
        Returns: undefined
      }
      update_lead_details: {
        Args: {
          p_clear_next_follow_up?: boolean
          p_customer_id?: string
          p_expected_version: number
          p_lead_id: string
          p_next_follow_up_at?: string
          p_priority?: Database["public"]["Enums"]["sales_priority"]
          p_title?: string
        }
        Returns: number
      }
      update_product: {
        Args: {
          p_brand?: string
          p_category?: Database["public"]["Enums"]["product_category"]
          p_clear_brand?: boolean
          p_clear_description?: boolean
          p_clear_sku?: boolean
          p_expected_version: number
          p_image_ref?: string
          p_name?: string
          p_product_id: string
          p_short_description?: string
          p_sku?: string
          p_unit?: Database["public"]["Enums"]["product_unit"]
        }
        Returns: number
      }
      update_quotation: {
        Args: {
          p_clear_note?: boolean
          p_clear_validity?: boolean
          p_expected_version: number
          p_note?: string
          p_quotation_id: string
          p_validity_date?: string
        }
        Returns: number
      }
      update_rfq: {
        Args: {
          p_clear_note?: boolean
          p_clear_required_date?: boolean
          p_expected_version: number
          p_note?: string
          p_required_date?: string
          p_rfq_id: string
          p_title?: string
        }
        Returns: number
      }
      user_activities_set: {
        Args: { p_activity_keys: string[] }
        Returns: undefined
      }
      user_service_areas_set: {
        Args: { p_areas?: Json; p_primary_governorate_key: string }
        Returns: undefined
      }
      user_trade_specialties_set: {
        Args: { p_specialty_ids: string[] }
        Returns: undefined
      }
      user_trades_set: {
        Args: { p_primary_key?: string; p_trade_keys: string[] }
        Returns: undefined
      }
      username_available: { Args: { p_username: string }; Returns: boolean }
      video_delete: { Args: { p_id: string }; Returns: string }
      video_job_claim: {
        Args: { p_lease_seconds?: number }
        Returns: {
          attempts: number
          content_type: string
          id: string
          size_bytes: number
        }[]
      }
      video_job_expire: { Args: never; Returns: number }
      video_job_fail: {
        Args: { p_code: string; p_id: string; p_retry: boolean }
        Returns: undefined
      }
      video_job_finish: {
        Args: {
          p_duration: number
          p_has_poster: boolean
          p_height: number
          p_id: string
          p_renditions: string[]
          p_revision: string
          p_width: number
        }
        Returns: undefined
      }
      video_job_renew: {
        Args: { p_id: string; p_lease_seconds?: number }
        Returns: boolean
      }
      video_mark_purged: { Args: { p_id: string }; Returns: undefined }
      video_purge_candidates: {
        Args: { p_limit?: number }
        Returns: {
          id: string
          revision: string
          upload_id: string
        }[]
      }
      video_set_visibility: {
        Args: { p_id: string; p_public: boolean }
        Returns: undefined
      }
      video_update: {
        Args: { p_id: string; p_title: string }
        Returns: undefined
      }
      video_upload_attach: {
        Args: { p_id: string; p_upload_id: string }
        Returns: undefined
      }
      video_upload_begin: {
        Args: {
          p_bytes: number
          p_content_type: string
          p_product_id: string
          p_scope: string
          p_title: string
        }
        Returns: string
      }
      video_upload_complete: {
        Args: { p_id: string; p_size: number }
        Returns: undefined
      }
      view_as_context: { Args: never; Returns: Json }
      video_upload_resolve: { Args: { p_id: string }; Returns: Json }
    }
    Enums: {
      activity_audience_kind: "organization_type" | "persona_type"
      admin_deactivation_kind:
        | "unassigned"
        | "role_changed"
        | "staff_disabled"
        | "legacy_revoked"
      admin_follow_up_type:
        | "call"
        | "whatsapp"
        | "email"
        | "verification_follow_up"
        | "other"
      admin_role_status: "active" | "archived"
      admin_scope_type:
        | "platform"
        | "organization"
        | "branch"
        | "department"
        | "user"
      affiliation_request_status:
        | "pending"
        | "approved"
        | "rejected"
        | "cancelled"
      consent_type: "terms" | "privacy" | "pilot"
      contact_channel: "whatsapp" | "email"
      customer_status: "active" | "archived"
      customer_type: "individual" | "company"
      dashboard_kpi_card_key:
        | "overdue_followups"
        | "due_today"
        | "quotations_to_review"
        | "open_purchase_requests"
        | "orders_in_progress"
        | "total_purchases"
        | "projects"
        | "saved_products"
        | "rfqs_sent"
        | "quotes_received"
        | "customer_rfqs_received"
        | "customer_quotes_sent"
        | "total_sales"
        | "completed_orders"
        | "orders_awaiting_execution"
      follow_up_status: "open" | "completed" | "cancelled"
      invitation_status: "pending" | "accepted" | "revoked" | "expired"
      job_application_status:
        | "submitted"
        | "accepted"
        | "rejected"
        | "withdrawn"
      job_assignment_status:
        | "scheduled"
        | "in_progress"
        | "completed"
        | "cancelled"
      job_status:
        | "draft"
        | "open"
        | "awarded"
        | "completed"
        | "closed"
        | "cancelled"
      lead_stage:
        | "new"
        | "contacted"
        | "qualified"
        | "proposal_pending"
        | "decision_pending"
      lead_status: "active" | "won" | "lost" | "archived"
      media_video_scope: "portfolio" | "product" | "marketplace"
      media_video_state:
        | "uploading"
        | "processing"
        | "ready"
        | "failed"
        | "deleted"
      membership_status: "invited" | "active" | "suspended" | "revoked"
      network_referral_origin: "known_organization" | "new_showroom"
      network_referral_status: "pending" | "joined" | "cancelled"
      offer_status: "draft" | "published" | "paused" | "archived"
      onboarding_track: "consumer" | "professional" | "business"
      order_status: "confirmed" | "in_progress" | "completed" | "cancelled"
      org_status:
        | "draft"
        | "pending_verification"
        | "active"
        | "suspended"
        | "archived"
      organization_type:
        | "showroom_dealer"
        | "supplier"
        | "manufacturer"
        | "importer"
        | "contractor"
        | "engineer"
      persona_type:
        | "end_consumer"
        | "engineer"
        | "installer_technician"
        | "contractor"
        | "sales"
      platform_role: "support" | "moderator" | "administrator"
      portfolio_visibility: "private" | "public"
      product_category:
        | "finishing"
        | "construction"
        | "interior_design"
        | "furnishing"
        | "supply"
        | "tools"
        | "other"
      product_status: "draft" | "published"
      product_unit:
        | "piece"
        | "box"
        | "set"
        | "meter"
        | "square_meter"
        | "linear_meter"
        | "kilogram"
        | "ton"
        | "liter"
        | "roll"
        | "bag"
        | "pack"
        | "gallon"
        | "pail"
        | "sheet"
      professional_asset_state: "pending" | "ready" | "deleted"
      project_status: "planned" | "active" | "completed"
      public_profile_status: "hidden" | "listed"
      publisher_kind:
        | "organization"
        | "independent_contractor"
        | "independent_engineer"
      publisher_status: "active" | "suspended" | "revoked"
      purchase_request_status: "draft" | "published" | "closed" | "cancelled"
      purchase_response_status: "submitted" | "withdrawn"
      quotation_status: "draft" | "submitted" | "accepted" | "rejected"
      referral_status: "draft" | "submitted" | "approved" | "rejected"
      rfq_status: "draft" | "submitted" | "quoted" | "closed" | "cancelled"
      sales_activity_type:
        | "note"
        | "call"
        | "meeting"
        | "follow_up"
        | "status_change"
        | "assignment_change"
      sales_priority: "low" | "normal" | "high" | "urgent"
      sales_source:
        | "referral"
        | "walk_in"
        | "phone"
        | "whatsapp"
        | "website"
        | "campaign"
        | "other"
      secondary_phone_status: "active" | "expired" | "cancelled" | "converted"
      user_status:
        | "pending_verification"
        | "active"
        | "suspended"
        | "deactivated"
      verification_status:
        | "draft"
        | "submitted"
        | "under_review"
        | "approved"
        | "rejected"
        | "needs_more_info"
        | "expired"
        | "cancelled"
      verification_subject: "user" | "organization"
      verification_type:
        | "identity"
        | "professional"
        | "organization"
        | "organization_identity"
        | "co_owner"
        | "branch_location"
        | "independent_publisher"
        | "business"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      activity_audience_kind: ["organization_type", "persona_type"],
      admin_deactivation_kind: [
        "unassigned",
        "role_changed",
        "staff_disabled",
        "legacy_revoked",
      ],
      admin_follow_up_type: [
        "call",
        "whatsapp",
        "email",
        "verification_follow_up",
        "other",
      ],
      admin_role_status: ["active", "archived"],
      admin_scope_type: [
        "platform",
        "organization",
        "branch",
        "department",
        "user",
      ],
      affiliation_request_status: [
        "pending",
        "approved",
        "rejected",
        "cancelled",
      ],
      consent_type: ["terms", "privacy", "pilot"],
      contact_channel: ["whatsapp", "email"],
      customer_status: ["active", "archived"],
      customer_type: ["individual", "company"],
      dashboard_kpi_card_key: [
        "overdue_followups",
        "due_today",
        "quotations_to_review",
        "open_purchase_requests",
        "orders_in_progress",
        "total_purchases",
        "projects",
        "saved_products",
        "rfqs_sent",
        "quotes_received",
        "customer_rfqs_received",
        "customer_quotes_sent",
        "total_sales",
        "completed_orders",
        "orders_awaiting_execution",
      ],
      follow_up_status: ["open", "completed", "cancelled"],
      invitation_status: ["pending", "accepted", "revoked", "expired"],
      job_application_status: [
        "submitted",
        "accepted",
        "rejected",
        "withdrawn",
      ],
      job_assignment_status: [
        "scheduled",
        "in_progress",
        "completed",
        "cancelled",
      ],
      job_status: [
        "draft",
        "open",
        "awarded",
        "completed",
        "closed",
        "cancelled",
      ],
      lead_stage: [
        "new",
        "contacted",
        "qualified",
        "proposal_pending",
        "decision_pending",
      ],
      lead_status: ["active", "won", "lost", "archived"],
      media_video_scope: ["portfolio", "product", "marketplace"],
      media_video_state: [
        "uploading",
        "processing",
        "ready",
        "failed",
        "deleted",
      ],
      membership_status: ["invited", "active", "suspended", "revoked"],
      network_referral_origin: ["known_organization", "new_showroom"],
      network_referral_status: ["pending", "joined", "cancelled"],
      offer_status: ["draft", "published", "paused", "archived"],
      onboarding_track: ["consumer", "professional", "business"],
      order_status: ["confirmed", "in_progress", "completed", "cancelled"],
      org_status: [
        "draft",
        "pending_verification",
        "active",
        "suspended",
        "archived",
      ],
      organization_type: [
        "showroom_dealer",
        "supplier",
        "manufacturer",
        "importer",
        "contractor",
        "engineer",
      ],
      persona_type: [
        "end_consumer",
        "engineer",
        "installer_technician",
        "contractor",
        "sales",
      ],
      platform_role: ["support", "moderator", "administrator"],
      portfolio_visibility: ["private", "public"],
      product_category: [
        "finishing",
        "construction",
        "interior_design",
        "furnishing",
        "supply",
        "tools",
        "other",
      ],
      product_status: ["draft", "published"],
      product_unit: [
        "piece",
        "box",
        "set",
        "meter",
        "square_meter",
        "linear_meter",
        "kilogram",
        "ton",
        "liter",
        "roll",
        "bag",
        "pack",
        "gallon",
        "pail",
        "sheet",
      ],
      professional_asset_state: ["pending", "ready", "deleted"],
      project_status: ["planned", "active", "completed"],
      public_profile_status: ["hidden", "listed"],
      publisher_kind: [
        "organization",
        "independent_contractor",
        "independent_engineer",
      ],
      publisher_status: ["active", "suspended", "revoked"],
      purchase_request_status: ["draft", "published", "closed", "cancelled"],
      purchase_response_status: ["submitted", "withdrawn"],
      quotation_status: ["draft", "submitted", "accepted", "rejected"],
      referral_status: ["draft", "submitted", "approved", "rejected"],
      rfq_status: ["draft", "submitted", "quoted", "closed", "cancelled"],
      sales_activity_type: [
        "note",
        "call",
        "meeting",
        "follow_up",
        "status_change",
        "assignment_change",
      ],
      sales_priority: ["low", "normal", "high", "urgent"],
      sales_source: [
        "referral",
        "walk_in",
        "phone",
        "whatsapp",
        "website",
        "campaign",
        "other",
      ],
      secondary_phone_status: ["active", "expired", "cancelled", "converted"],
      user_status: [
        "pending_verification",
        "active",
        "suspended",
        "deactivated",
      ],
      verification_status: [
        "draft",
        "submitted",
        "under_review",
        "approved",
        "rejected",
        "needs_more_info",
        "expired",
        "cancelled",
      ],
      verification_subject: ["user", "organization"],
      verification_type: [
        "identity",
        "professional",
        "organization",
        "organization_identity",
        "co_owner",
        "branch_location",
        "independent_publisher",
        "business",
      ],
    },
  },
} as const

