import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export interface Profile {
  id: string;
  userId: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  avatarEmoji?: string;
  planTier: string;
  role: string;
  identityClass: string | null;
  referralCode: string | null;
  totalXp: number;
  level: number;
  longestStreak: number;
  streak?: number;
  timezone: string | null;
  onboarding_completed?: boolean;
  daily_focus_target_minutes?: number;
  primary_track?: string;
}

interface ProfileContextType {
  profile: Profile | null;
  loading: boolean;
  updateProfile: (updates: { displayName?: string; username?: string; identityClass?: string; timezone?: string; avatarEmoji?: string }) => Promise<string | null>;
  addXP: (delta: number) => Promise<void>;
  refresh: () => Promise<void>;
}

const ProfileContext = createContext<ProfileContextType | null>(null);

function mapProfile(row: Record<string, unknown>): Profile {
  const avatar = (row.avatar_url as string) || (row.avatar_emoji as string) || "star";
  return {
    id: row.id as string,
    userId: row.user_id as string,
    displayName: (row.display_name as string) || "User",
    username: (row.username as string) || "",
    avatarUrl: row.avatar_url as string | null,
    avatarEmoji: (row.avatar_emoji as string) || (avatar.length <= 12 ? avatar : "star"),
    planTier: (row.plan_tier as string) || "free",
    role: (row.role as string) || "member",
    identityClass: row.identity_class as string | null,
    referralCode: row.referral_code as string | null,
    totalXp: (row.total_xp as number) || 0,
    level: (row.level as number) || 1,
    longestStreak: (row.longest_streak as number) || 0,
    streak: (row.longest_streak as number) || 0,
    timezone: (row.timezone as string) || "UTC",
    onboarding_completed: Boolean(row.onboarding_completed),
    daily_focus_target_minutes: (row.daily_focus_target_minutes as number) || 60,
    primary_track: (row.primary_track as string) || (row.identity_class as string) || "placements",
  };
}

export function ProfileProvider({ children, userId, isGuest }: { children: ReactNode; userId?: string; isGuest?: boolean }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const isGuestUser = isGuest || !userId || userId === "guest_local" || userId.startsWith("guest");

  const refresh = useCallback(async () => {
    if (isGuestUser) {
      // Build a synthetic guest profile from localStorage
      const guestName = localStorage.getItem("pps_guest_name") || "Guest";
      const isOnboarded =
        localStorage.getItem("pps_onboarded_guest") === "true" ||
        localStorage.getItem("pps_guest_onboarded") === "true";

      setProfile({
        id: "guest",
        userId: "guest",
        displayName: guestName,
        username: "guest",
        avatarUrl: null,
        avatarEmoji: "star",
        planTier: "free",
        role: "member",
        identityClass: null,
        referralCode: null,
        totalXp: 0,
        level: 1,
        longestStreak: 0,
        streak: 0,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        onboarding_completed: isOnboarded,
        daily_focus_target_minutes: 60,
        primary_track: "placements",
      });
      setLoading(false);
      return;
    }
    if (!userId) {
      setProfile(null);
      setLoading(false);
      return;
    }
    try {
      const { data, error } = await supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle();
      if (error) console.error("Profile load error:", error);
      
      if (data) {
        setProfile(mapProfile(data));
        // Auto-update timezone in database if missing or different from browser
        const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (browserTimezone && data.timezone !== browserTimezone) {
          await supabase.from("profiles").update({ timezone: browserTimezone }).eq("user_id", userId);
        }
      } else {
        setProfile(null);
      }
    } catch {
      setProfile(null);
    }
    setLoading(false);
  }, [userId, isGuestUser]);

  useEffect(() => {
    refresh();

    if (!isGuestUser && userId) {
      const channelId = `realtime-profile-${userId}-${Math.random().toString(36).slice(2, 7)}`;
      const channel = supabase
        .channel(channelId)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "profiles", filter: `user_id=eq.${userId}` },
          () => {
            refresh();
          }
        )
        .subscribe();

      return () => {
        try {
          supabase.removeChannel(channel);
        } catch {}
      };
    }
  }, [refresh, isGuestUser, userId]);

  const updateProfile = useCallback(async (updates: { displayName?: string; username?: string; identityClass?: string; timezone?: string; avatarEmoji?: string }) => {
    if (isGuestUser) {
      // Guest profile updates persist to localStorage
      if (updates.displayName !== undefined) {
        localStorage.setItem("pps_guest_name", updates.displayName.trim());
      }
      if (updates.avatarEmoji !== undefined) {
        localStorage.setItem("pps_guest_avatar", updates.avatarEmoji);
      }
      if (profile) {
        setProfile({
          ...profile,
          ...(updates.displayName !== undefined ? { displayName: updates.displayName.trim() } : {}),
          ...(updates.identityClass !== undefined ? { identityClass: updates.identityClass } : {}),
          ...(updates.avatarEmoji !== undefined ? { avatarEmoji: updates.avatarEmoji } : {}),
          ...(updates.username !== undefined ? { username: updates.username.trim().toLowerCase() } : {}),
          ...(updates.timezone !== undefined ? { timezone: updates.timezone } : {}),
        });
      }
      return null;
    }
    if (!userId) return "Not signed in.";
    const payload: Database["public"]["Tables"]["profiles"]["Update"] = {};
    if (updates.displayName !== undefined) payload.display_name = updates.displayName.trim();
    if (updates.username !== undefined) {
      const u = updates.username.trim().toLowerCase();
      if (u.length < 3) return "Username must be at least 3 characters.";
      if (!/^[a-z0-9_]+$/.test(u)) return "Username can only contain letters, numbers, and underscores.";
      payload.username = u;
    }
    if (updates.identityClass !== undefined) payload.identity_class = updates.identityClass;
    if (updates.timezone !== undefined) payload.timezone = updates.timezone;

    const previousProfile = profile;

    if (profile) {
      setProfile({
        ...profile,
        ...(updates.displayName !== undefined ? { displayName: updates.displayName.trim() } : {}),
        ...(updates.username !== undefined ? { username: updates.username.trim().toLowerCase() } : {}),
        ...(updates.identityClass !== undefined ? { identityClass: updates.identityClass } : {}),
        ...(updates.timezone !== undefined ? { timezone: updates.timezone } : {}),
      });
    }

    const { error } = await supabase.from("profiles").update(payload).eq("user_id", userId);
    if (error) {
      setProfile(previousProfile);
      if (error.code === "23505") return "Username already taken.";
      return error.message;
    }
    await refresh();
    return null;
  }, [userId, isGuestUser, profile, refresh]);

  const addXP = useCallback(async (delta: number) => {
    if (!Number.isFinite(delta) || delta === 0) return;
    setProfile((prev) => {
      if (!prev) return prev;
      const nextXp = Math.max(0, (prev.totalXp || 0) + delta);
      const nextLevel = Math.floor(nextXp / 100) + 1;
      return { ...prev, totalXp: nextXp, level: nextLevel };
    });
    if (!isGuestUser && userId) {
      try {
        await supabase.rpc("sync_user_stats", { p_user_id: userId });
      } catch {
        // Non-critical stat sync failure
      }
    }
  }, [isGuestUser, userId]);

  return (
    <ProfileContext.Provider value={{ profile, loading, updateProfile, addXP, refresh }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error("useProfile must be used within ProfileProvider");
  return ctx;
}
