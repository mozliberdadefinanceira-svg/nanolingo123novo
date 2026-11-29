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
      admin_cash_withdrawals: {
        Row: {
          amount: number
          created_at: string
          created_by: string
          currency: string
          id: string
          note: string
        }
        Insert: {
          amount: number
          created_at?: string
          created_by: string
          currency: string
          id?: string
          note?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string
          currency?: string
          id?: string
          note?: string
        }
        Relationships: []
      }
      partner_commissions: {
        Row: {
          amount: number
          available_at: string
          buyer_id: string
          created_at: string
          currency: string
          id: string
          partner_id: string
          payment_request_id: string
          plan: string
        }
        Insert: {
          amount: number
          available_at: string
          buyer_id: string
          created_at?: string
          currency: string
          id?: string
          partner_id: string
          payment_request_id: string
          plan: string
        }
        Update: {
          amount?: number
          available_at?: string
          buyer_id?: string
          created_at?: string
          currency?: string
          id?: string
          partner_id?: string
          payment_request_id?: string
          plan?: string
        }
        Relationships: []
      }
      partner_payout_details: {
        Row: {
          account: string
          currency: string
          holder: string
          key_type: string
          method: string
          updated_at: string
          user_id: string
        }
        Insert: {
          account: string
          currency: string
          holder: string
          key_type?: string
          method: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account?: string
          currency?: string
          holder?: string
          key_type?: string
          method?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      partner_withdrawals: {
        Row: {
          account: string
          amount: number
          created_at: string
          currency: string
          holder: string
          id: string
          key_type: string
          method: string
          partner_id: string
          rejection_reason: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        Insert: {
          account: string
          amount: number
          created_at?: string
          currency: string
          holder: string
          id?: string
          key_type?: string
          method: string
          partner_id: string
          rejection_reason?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          account?: string
          amount?: number
          created_at?: string
          currency?: string
          holder?: string
          id?: string
          key_type?: string
          method?: string
          partner_id?: string
          rejection_reason?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: []
      }
      payment_requests: {
        Row: {
          amount: string
          country: string
          created_at: string
          id: string
          method: string
          plan: string
          proof_path: string
          reference: string
          rejection_reason: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_id: string
        }
        Insert: {
          amount?: string
          country: string
          created_at?: string
          id?: string
          method: string
          plan: string
          proof_path?: string
          reference?: string
          rejection_reason?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
        }
        Update: {
          amount?: string
          country?: string
          created_at?: string
          id?: string
          method?: string
          plan?: string
          proof_path?: string
          reference?: string
          rejection_reason?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_settings: {
        Row: {
          data: Json
          id: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          data?: Json
          id?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          data?: Json
          id?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          contact_method: string
          country: string
          created_at: string
          id: string
          name: string
          referral_code: string | null
          updated_at: string
        }
        Insert: {
          contact_method?: string
          country?: string
          created_at?: string
          id: string
          name?: string
          referral_code?: string | null
          updated_at?: string
        }
        Update: {
          contact_method?: string
          country?: string
          created_at?: string
          id?: string
          name?: string
          referral_code?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      referrals: {
        Row: {
          created_at: string
          points: number
          referred_id: string
          referrer_id: string
        }
        Insert: {
          created_at?: string
          points?: number
          referred_id: string
          referrer_id: string
        }
        Update: {
          created_at?: string
          points?: number
          referred_id?: string
          referrer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referrals_referred_id_fkey"
            columns: ["referred_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_access: {
        Row: {
          changed_by: string | null
          full_access: boolean
          plan: string
          plan_expires_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          changed_by?: string | null
          full_access?: boolean
          plan?: string
          plan_expires_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          changed_by?: string | null
          full_access?: boolean
          plan?: string
          plan_expires_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_access_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_activity: {
        Row: {
          last_access_at: string
          user_id: string
        }
        Insert: {
          last_access_at?: string
          user_id: string
        }
        Update: {
          last_access_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_activity_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_progress: {
        Row: {
          data: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          data?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          data?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_partner_finance: { Args: never; Returns: Json }
      admin_partner_network: { Args: never; Returns: Json }
      admin_students: { Args: never; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      money: { Args: { t: string }; Returns: number }
      my_partner_overview: { Args: never; Returns: Json }
      my_plan: { Args: never; Returns: string }
      my_plan_expiry: { Args: never; Returns: string }
      my_referrals: {
        Args: never
        Returns: {
          active: boolean
          contact: string
          contact_method: string
          joined_at: string
          name: string
        }[]
      }
      partner_wallet: { Args: { _cur: string; _uid: string }; Returns: Json }
      record_admin_cash_withdrawal: {
        Args: { _amount: number; _currency: string; _note: string }
        Returns: undefined
      }
      record_student_visit: { Args: never; Returns: undefined }
      request_partner_withdrawal: {
        Args: {
          _account: string
          _currency: string
          _holder: string
          _key_type: string
          _method: string
        }
        Returns: number
      }
      review_partner_withdrawal: {
        Args: { _id: string; _pay: boolean; _reason: string }
        Returns: undefined
      }
      save_partner_payout: {
        Args: {
          _account: string
          _currency: string
          _holder: string
          _key_type: string
          _method: string
        }
        Returns: undefined
      }
      student_payment_info: { Args: never; Returns: Json }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
