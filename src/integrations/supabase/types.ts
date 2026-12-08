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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      badges: {
        Row: {
          code: string
          description: string
          icon: string
          name: string
        }
        ComputedFields: never
        Insert: {
          code: string
          description: string
          icon: string
          name: string
        }
        Update: {
          code?: string
          description?: string
          icon?: string
          name?: string
        }
        Relationships: []
      }
      cleanup_evidence: {
        Row: {
          created_at: string
          id: string
          photo_path: string
          report_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          photo_path: string
          report_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          photo_path?: string
          report_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cleanup_evidence_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cleanup_evidence_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      municipality_notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          report_id: string
          simulated: boolean
          subject: string
          to_email: string
          ward_id: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          report_id: string
          simulated?: boolean
          subject: string
          to_email: string
          ward_id?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          report_id?: string
          simulated?: boolean
          subject?: string
          to_email?: string
          ward_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "municipality_notifications_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "municipality_notifications_ward_id_fkey"
            columns: ["ward_id"]
            isOneToOne: false
            referencedRelation: "wards"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          message: string
          read: boolean
          report_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          read?: boolean
          report_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          read?: boolean
          report_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      official_emails: {
        Row: {
          added_at: string
          email: string
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          email: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          added_at?: string
          email?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: []
      }
      points_events: {
        Row: {
          created_at: string
          id: number
          points: number
          reason: string
          report_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          points: number
          reason: string
          report_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: number
          points?: number
          reason?: string
          report_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "points_events_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "points_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          id: string
          points: number
          username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          points?: number
          username: string
        }
        Update: {
          created_at?: string
          id?: string
          points?: number
          username?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          acknowledged_at: string | null
          ai_category: string | null
          ai_confidence: number | null
          category: Database["public"]["Enums"]["report_category"]
          cleaned_at: string | null
          created_at: string
          id: string
          last_action_at: string
          lat: number
          lng: number
          note: string | null
          photo_url: string
          priority: Database["public"]["Enums"]["report_priority"]
          status: Database["public"]["Enums"]["report_status"]
          ticket_id: string
          user_id: string
          ward_id: string | null
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          ai_category?: string | null
          ai_confidence?: number | null
          category: Database["public"]["Enums"]["report_category"]
          cleaned_at?: string | null
          created_at?: string
          id?: string
          last_action_at?: string
          lat: number
          lng: number
          note?: string | null
          photo_url: string
          priority?: Database["public"]["Enums"]["report_priority"]
          status?: Database["public"]["Enums"]["report_status"]
          ticket_id?: string
          user_id: string
          ward_id?: string | null
        }
        Update: {
          acknowledged_at?: string | null
          ai_category?: string | null
          ai_confidence?: number | null
          category?: Database["public"]["Enums"]["report_category"]
          cleaned_at?: string | null
          created_at?: string
          id?: string
          last_action_at?: string
          lat?: number
          lng?: number
          note?: string | null
          photo_url?: string
          priority?: Database["public"]["Enums"]["report_priority"]
          status?: Database["public"]["Enums"]["report_status"]
          ticket_id?: string
          user_id?: string
          ward_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_ward_id_fkey"
            columns: ["ward_id"]
            isOneToOne: false
            referencedRelation: "wards"
            referencedColumns: ["id"]
          },
        ]
      }
      status_history: {
        Row: {
          changed_at: string
          changed_by: string | null
          changed_by_role: string
          id: number
          report_id: string
          status: Database["public"]["Enums"]["report_status"]
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          changed_by_role?: string
          id?: number
          report_id: string
          status: Database["public"]["Enums"]["report_status"]
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          changed_by_role?: string
          id?: number
          report_id?: string
          status?: Database["public"]["Enums"]["report_status"]
        }
        Relationships: [
          {
            foreignKeyName: "status_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "status_history_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
        ]
      }
      user_badges: {
        Row: {
          awarded_at: string
          badge_code: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          awarded_at?: string
          badge_code: string
          user_id: string
        }
        Update: {
          awarded_at?: string
          badge_code?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_badge_code_fkey"
            columns: ["badge_code"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "user_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      verifications: {
        Row: {
          after_photo_url: string
          created_at: string
          distance_m: number | null
          id: string
          kind: Database["public"]["Enums"]["verification_kind"]
          lat: number
          lng: number
          points_awarded: number
          report_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          after_photo_url: string
          created_at?: string
          distance_m?: number | null
          id?: string
          kind: Database["public"]["Enums"]["verification_kind"]
          lat: number
          lng: number
          points_awarded?: number
          report_id: string
          user_id: string
        }
        Update: {
          after_photo_url?: string
          created_at?: string
          distance_m?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["verification_kind"]
          lat?: number
          lng?: number
          points_awarded?: number
          report_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "verifications_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wards: {
        Row: {
          center_lat: number
          center_lng: number
          id: string
          municipality_email: string
          name: string
          radius_m: number
        }
        ComputedFields: never
        Insert: {
          center_lat: number
          center_lng: number
          id?: string
          municipality_email: string
          name: string
          radius_m: number
        }
        Update: {
          center_lat?: number
          center_lng?: number
          id?: string
          municipality_email?: string
          name?: string
          radius_m?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_list_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string
          email_confirmed: boolean
          id: string
          points: number
          roles: string[]
          username: string
        }[]
      }
      award_points: {
        Args: {
          p_points: number
          p_reason: string
          p_report: string
          p_user: string
        }
        Returns: undefined
      }
      check_badges: { Args: { p_user: string }; Returns: undefined }
      complete_municipality_cleanup: {
        Args: { p_photo: string; p_report: string }
        Returns: undefined
      }
      distance_m: {
        Args: { lat1: number; lat2: number; lng1: number; lng2: number }
        Returns: number
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      leaderboard: {
        Args: { p_period?: string }
        Returns: {
          points: number
          username: string
        }[]
      }
      public_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      status_label: {
        Args: { s: Database["public"]["Enums"]["report_status"] }
        Returns: string
      }
      sync_allowlisted_role: {
        Args: { p_confirmed: string; p_email: string; p_user: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "citizen" | "official" | "admin"
      report_category:
        | "plastic"
        | "organic"
        | "e_waste"
        | "construction"
        | "water_body"
        | "burning"
        | "medical_hazardous"
        | "stagnant_water"
      report_priority: "normal" | "urgent"
      report_status:
        | "reported"
        | "sent"
        | "acknowledged"
        | "in_progress"
        | "cleaned"
        | "verified"
      verification_kind: "reporter" | "volunteer"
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
      app_role: ["citizen", "official", "admin"],
      report_category: [
        "plastic",
        "organic",
        "e_waste",
        "construction",
        "water_body",
        "burning",
        "medical_hazardous",
        "stagnant_water",
      ],
      report_priority: ["normal", "urgent"],
      report_status: [
        "reported",
        "sent",
        "acknowledged",
        "in_progress",
        "cleaned",
        "verified",
      ],
      verification_kind: ["reporter", "volunteer"],
    },
  },
} as const
