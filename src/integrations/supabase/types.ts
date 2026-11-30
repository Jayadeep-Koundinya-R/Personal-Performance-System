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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      ai_conversations: {
        Row: {
          action_habits: Json | null
          content: string
          created_at: string
          id: string
          intent: string | null
          model: string | null
          role: string
          user_id: string
        }
        Insert: {
          action_habits?: Json | null
          content: string
          created_at?: string
          id?: string
          intent?: string | null
          model?: string | null
          role: string
          user_id: string
        }
        Update: {
          action_habits?: Json | null
          content?: string
          created_at?: string
          id?: string
          intent?: string | null
          model?: string | null
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      achievements: {
        Row: {
          badge_key: string
          id: string
          unlocked_at: string
          user_id: string
        }
        Insert: {
          badge_key: string
          id?: string
          unlocked_at?: string
          user_id: string
        }
        Update: {
          badge_key?: string
          id?: string
          unlocked_at?: string
          user_id?: string
        }
        Relationships: []
      }
      friendships: {
        Row: {
          addressee_id: string
          created_at: string
          id: string
          requester_id: string
          status: string
          updated_at: string
        }
        Insert: {
          addressee_id: string
          created_at?: string
          id?: string
          requester_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          addressee_id?: string
          created_at?: string
          id?: string
          requester_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      habit_completions: {
        Row: {
          completed_date: string
          created_at: string
          habit_id: string
          id: string
          user_id: string
        }
        Insert: {
          completed_date: string
          created_at?: string
          habit_id: string
          id?: string
          user_id: string
        }
        Update: {
          completed_date?: string
          created_at?: string
          habit_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "habit_completions_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
        ]
      }
      habits: {
        Row: {
          category: string
          created_at: string
          due_date: string
          freeze_credits: number
          id: string
          last_completed_date: string | null
          name: string
          period: string
          priority: string
          streak: number
          updated_at: string
          user_id: string
          start_time: string | null
          end_time: string | null
          last_start_triggered_at: string | null
          last_end_triggered_at: string | null
          color: string | null
          archived: boolean | null
          start_alarm: boolean
          end_alarm: boolean
          requires_focus_timer: boolean | null
          focus_duration_minutes: number | null
          window_start: string | null
          window_end: string | null
          title: string | null
          frequency: string | null
          target_count: number | null
          time_of_day: string | null
          status: string | null
        }
        Insert: {
          category?: string
          created_at?: string
          due_date?: string
          freeze_credits?: number
          id?: string
          last_completed_date?: string | null
          name: string
          period?: string
          priority?: string
          streak?: number
          updated_at?: string
          user_id: string
          start_time?: string | null
          end_time?: string | null
          last_start_triggered_at?: string | null
          last_end_triggered_at?: string | null
          color?: string | null
          archived?: boolean | null
          start_alarm?: boolean
          end_alarm?: boolean
          requires_focus_timer?: boolean | null
          focus_duration_minutes?: number | null
          window_start?: string | null
          window_end?: string | null
          title?: string | null
          frequency?: string | null
          target_count?: number | null
          time_of_day?: string | null
          status?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          due_date?: string
          freeze_credits?: number
          id?: string
          last_completed_date?: string | null
          name?: string
          period?: string
          priority?: string
          streak?: number
          updated_at?: string
          user_id?: string
          start_time?: string | null
          end_time?: string | null
          last_start_triggered_at?: string | null
          last_end_triggered_at?: string | null
          color?: string | null
          archived?: boolean | null
          start_alarm?: boolean
          end_alarm?: boolean
          requires_focus_timer?: boolean | null
          focus_duration_minutes?: number | null
          window_start?: string | null
          window_end?: string | null
          title?: string | null
          frequency?: string | null
          target_count?: number | null
          time_of_day?: string | null
          status?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          identity_class: string | null
          level: number
          longest_streak: number
          plan_tier: string
          referral_code: string | null
          role: string
          timezone: string | null
          total_xp: number
          updated_at: string
          user_id: string
          username: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          identity_class?: string | null
          level?: number
          longest_streak?: number
          plan_tier?: string
          referral_code?: string | null
          role?: string
          timezone?: string | null
          total_xp?: number
          updated_at?: string
          user_id: string
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          identity_class?: string | null
          level?: number
          longest_streak?: number
          plan_tier?: string
          referral_code?: string | null
          role?: string
          timezone?: string | null
          total_xp?: number
          updated_at?: string
          user_id?: string
          username?: string | null
        }
        Relationships: []
      }
      accountability_circles: {
        Row: {
          created_at: string
          id: string
          invite_code: string
          name: string
          owner_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          invite_code?: string
          name: string
          owner_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invite_code?: string
          name?: string
          owner_id?: string
        }
        Relationships: []
      }
      circle_members: {
        Row: {
          circle_id: string
          id: string
          joined_at: string
          user_id: string
        }
        Insert: {
          circle_id: string
          id?: string
          joined_at?: string
          user_id: string
        }
        Update: {
          circle_id?: string
          id?: string
          joined_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          icon: string
          id: string
          message: string
          read: boolean
          title: string
          type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          icon?: string
          id?: string
          message: string
          read?: boolean
          title: string
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          icon?: string
          id?: string
          message?: string
          read?: boolean
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      quests: {
        Row: {
          active: boolean
          description: string
          id: string
          quest_key: string
          quest_type: string
          target: number
          title: string
          xp_reward: number
        }
        Insert: {
          active?: boolean
          description: string
          id?: string
          quest_key: string
          quest_type?: string
          target?: number
          title: string
          xp_reward?: number
        }
        Update: {
          active?: boolean
          description?: string
          id?: string
          quest_key?: string
          quest_type?: string
          target?: number
          title?: string
          xp_reward?: number
        }
        Relationships: []
      }
      referrals: {
        Row: {
          code: string
          created_at: string
          id: string
          referred_id: string | null
          referrer_id: string
          status: string
        }
        Insert: {
          code: string
          created_at?: string
          id?: string
          referred_id?: string | null
          referrer_id: string
          status?: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          referred_id?: string | null
          referrer_id?: string
          status?: string
        }
        Relationships: []
      }
      reflections: {
        Row: {
          content: string
          created_at: string
          habits_log: Json | null
          id: string
          mood: string
          reflection_date: string
          updated_at: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          habits_log?: Json | null
          id?: string
          mood?: string
          reflection_date: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          habits_log?: Json | null
          id?: string
          mood?: string
          reflection_date?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      reminders: {
        Row: {
          channel: string
          created_at: string
          enabled: boolean
          habit_id: string | null
          id: string
          label: string
          reminder_time: string
          repeat_pattern: string
          updated_at: string
          user_id: string
          delivery_type: string
          snoozed_until: string | null
          last_triggered_at: string | null
        }
        Insert: {
          channel?: string
          created_at?: string
          enabled?: boolean
          habit_id?: string | null
          id?: string
          label: string
          reminder_time: string
          repeat_pattern?: string
          updated_at?: string
          user_id: string
          delivery_type?: string
          snoozed_until?: string | null
          last_triggered_at?: string | null
        }
        Update: {
          channel?: string
          created_at?: string
          enabled?: boolean
          habit_id?: string | null
          id?: string
          label?: string
          reminder_time?: string
          repeat_pattern?: string
          updated_at?: string
          user_id?: string
          delivery_type?: string
          snoozed_until?: string | null
          last_triggered_at?: string | null
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          created_at: string
          current_period_end: string | null
          id: string
          plan: string
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          current_period_end?: string | null
          id?: string
          plan?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_period_end?: string | null
          id?: string
          plan?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_quests: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          progress: number
          quest_id: string
          user_id: string
          week_start: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          progress?: number
          quest_id: string
          user_id: string
          week_start: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          progress?: number
          quest_id?: string
          user_id?: string
          week_start?: string
        }
        Relationships: []
      }
      user_settings: {
        Row: {
          created_at: string
          notification_prefs: Json
          onboarding_completed: boolean
          ritual_last_done: string | null
          theme: string | null
          updated_at: string
          user_id: string
          default_reminder_settings: Json
          auto_streak_freeze: boolean
        }
        Insert: {
          created_at?: string
          notification_prefs?: Json
          onboarding_completed?: boolean
          ritual_last_done?: string | null
          theme?: string | null
          updated_at?: string
          user_id: string
          default_reminder_settings?: Json
          auto_streak_freeze?: boolean
        }
        Update: {
          created_at?: string
          notification_prefs?: Json
          onboarding_completed?: boolean
          ritual_last_done?: string | null
          theme?: string | null
          updated_at?: string
          user_id?: string
          default_reminder_settings?: Json
          auto_streak_freeze?: boolean
        }
        Relationships: []
      }
      user_stats: {
        Row: {
          level: number
          longest_streak: number
          total_xp: number
          updated_at: string
          user_id: string
        }
        Insert: {
          level?: number
          longest_streak?: number
          total_xp?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          level?: number
          longest_streak?: number
          total_xp?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_suggestions: {
        Row: {
          id: string
          user_id: string
          type: string
          habit_id: string | null
          suggested_time: string | null
          alternative_habit_name: string | null
          reason: string
          status: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          type: string
          habit_id?: string | null
          suggested_time?: string | null
          alternative_habit_name?: string | null
          reason: string
          status?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          type?: string
          habit_id?: string | null
          suggested_time?: string | null
          alternative_habit_name?: string | null
          reason?: string
          status?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_suggestions_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          }
        ]
      }
      study_groups: {
        Row: {
          id: string
          name: string
          description: string
          invite_code: string
          created_by: string | null
          privacy: string
          max_members: number
          avatar_emoji: string
          study_topic: string
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          description?: string
          invite_code: string
          created_by?: string | null
          privacy?: string
          max_members?: number
          avatar_emoji?: string
          study_topic?: string
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          description?: string
          invite_code?: string
          created_by?: string | null
          privacy?: string
          max_members?: number
          avatar_emoji?: string
          study_topic?: string
          created_at?: string
        }
        Relationships: []
      }
      group_focus_sessions: {
        Row: {
          id: string
          group_id: string
          is_running: boolean
          started_at: string | null
          target_end_at: string | null
          total_sec: number
          paused_remaining_sec: number | null
          mode: string
          task_name: string
          started_by: string | null
          started_by_name: string
          last_updated: string
        }
        Insert: {
          id?: string
          group_id: string
          is_running?: boolean
          started_at?: string | null
          target_end_at?: string | null
          total_sec?: number
          paused_remaining_sec?: number | null
          mode?: string
          task_name?: string
          started_by?: string | null
          started_by_name?: string
          last_updated?: string
        }
        Update: {
          id?: string
          group_id?: string
          is_running?: boolean
          started_at?: string | null
          target_end_at?: string | null
          total_sec?: number
          paused_remaining_sec?: number | null
          mode?: string
          task_name?: string
          started_by?: string | null
          started_by_name?: string
          last_updated?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_focus_sessions_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: true
            referencedRelation: "study_groups"
            referencedColumns: ["id"]
          }
        ]
      }
      group_members: {
        Row: {
          id: string
          group_id: string
          user_id: string
          display_name: string
          avatar: string
          role: string
          status: string
          current_streak: number
          is_studying: boolean
          joined_at: string
        }
        Insert: {
          id?: string
          group_id: string
          user_id: string
          display_name?: string
          avatar?: string
          role?: string
          status?: string
          current_streak?: number
          is_studying?: boolean
          joined_at?: string
        }
        Update: {
          id?: string
          group_id?: string
          user_id?: string
          display_name?: string
          avatar?: string
          role?: string
          status?: string
          current_streak?: number
          is_studying?: boolean
          joined_at?: string
        }
        Relationships: []
      }
      group_channels: {
        Row: {
          id: string
          group_id: string
          name: string
          description: string
          type: string
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          group_id: string
          name: string
          description?: string
          type?: string
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          group_id?: string
          name?: string
          description?: string
          type?: string
          created_by?: string | null
          created_at?: string
        }
        Relationships: []
      }
      channel_messages: {
        Row: {
          id: string
          channel_id: string
          group_id: string
          sender_id: string | null
          sender_name: string
          sender_avatar: string
          content: string
          type: string
          link_url: string | null
          pinned: boolean
          created_at: string
        }
        Insert: {
          id?: string
          channel_id: string
          group_id: string
          sender_id?: string | null
          sender_name?: string
          sender_avatar?: string
          content: string
          type?: string
          link_url?: string | null
          pinned?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          channel_id?: string
          group_id?: string
          sender_id?: string | null
          sender_name?: string
          sender_avatar?: string
          content?: string
          type?: string
          link_url?: string | null
          pinned?: boolean
          created_at?: string
        }
        Relationships: []
      }
      vayu_daily_plans: {
        Row: {
          id: string
          user_id: string
          plan_date: string
          blocks: Json
          total_target_minutes: number
          completed_minutes: number
          completion_rate: number
          strategy_summary: string | null
          last_recalibrated_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          user_id: string
          plan_date?: string
          blocks?: Json
          total_target_minutes?: number
          completed_minutes?: number
          completion_rate?: number
          strategy_summary?: string | null
          last_recalibrated_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          plan_date?: string
          blocks?: Json
          total_target_minutes?: number
          completed_minutes?: number
          completion_rate?: number
          strategy_summary?: string | null
          last_recalibrated_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      complete_onboarding: {
        Args: { p_payload: Json }
        Returns: Json
      }
      lookup_user_by_username: {
        Args: { p_username: string }
        Returns: {
          user_id: string
          display_name: string | null
          username: string | null
        }[]
      }
      sync_user_stats: {
        Args: { p_user_id: string }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
  public: {
    Enums: {},
  },
} as const
