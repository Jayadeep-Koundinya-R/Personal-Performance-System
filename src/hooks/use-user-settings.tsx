import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getTodayStr } from "@/lib/dashboard/recommendations";
import { toast } from "sonner";

export type NotificationCategory =
  | "reminder"
  | "alarm"
  | "streak"
  | "levelup"
  | "achievement"
  | "curfew"
  | "circadian";

export interface NotificationPrefs {
  email: boolean;
  push: boolean;
  types?: Partial<Record<NotificationCategory, boolean>>;
  [key: string]: unknown;
}

export interface UserSettings {
  theme: string;
  onboardingCompleted: boolean;
  notificationPrefs: NotificationPrefs;
  ritualLastDone: string | null;
  identityClass: string | null;
  defaultReminderSettings: { repeat: string; channel: string; deliveryType: string };
  autoStreakFreeze: boolean;
}

export function isNotificationCategoryEnabled(
  prefs: NotificationPrefs | null | undefined,
  type: string
): boolean {
  const types = prefs?.types;
  if (!types) return true;
  if (type in types && types[type as NotificationCategory] === false) {
    return false;
  }
  return true;
}

interface UserSettingsContextType {
  settings: UserSettings;
  loading: boolean;
  updateSettings: (updates: Partial<UserSettings>) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  resetOnboarding: () => Promise<void>;
  markRitualDone: () => Promise<void>;
}

const defaultSettings: UserSettings = {
  theme: "system",
  onboardingCompleted: false,
  notificationPrefs: {
    email: true,
    push: false,
    types: {
      reminder: true,
      alarm: true,
      streak: true,
      levelup: true,
      achievement: true,
      curfew: true,
      circadian: true,
    },
  },
  ritualLastDone: null,
  identityClass: null,
  defaultReminderSettings: { repeat: "Daily", channel: "in_app", deliveryType: "notification" },
  autoStreakFreeze: false,
};

const UserSettingsContext = createContext<UserSettingsContextType | null>(null);
const ONBOARD_LOCAL_KEY = (email: string | null) => `pps_onboarded_${email || "guest"}`;

export function UserSettingsProvider({
  children,
  userId,
  userEmail = null,
  isGuest,
}: {
  children: ReactNode;
  userId?: string;
  userEmail?: string | null;
  isGuest?: boolean;
}) {
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const isGuestUser = isGuest || !userId || userId === "guest_local" || userId.startsWith("guest");

  const load = useCallback(async () => {
    // Check localStorage as a reliable same-device fallback for onboarding
    let localOnboarded = false;
    try {
      localOnboarded = localStorage.getItem(ONBOARD_LOCAL_KEY(userEmail)) === "true";
    } catch {}

    if (isGuestUser) {
      let guestSettings = defaultSettings;
      try {
        const stored = localStorage.getItem(`pps_settings_${userEmail || "guest"}`);
        if (stored) {
          guestSettings = JSON.parse(stored);
        }
      } catch {}
      setSettings({ ...guestSettings, onboardingCompleted: localOnboarded });
      setLoading(false);
      return;
    }

    try {
      const { data } = await supabase.from("user_settings").select("*").eq("user_id", userId).maybeSingle();
      if (data) {
        setSettings({
          theme: data.theme || "system",
          // Use DB value OR localStorage fallback — if either says "completed", trust it
          onboardingCompleted: data.onboarding_completed || localOnboarded,
          notificationPrefs: {
            ...defaultSettings.notificationPrefs,
            ...((data.notification_prefs as NotificationPrefs) || {}),
            types: {
              ...defaultSettings.notificationPrefs.types,
              ...(((data.notification_prefs as NotificationPrefs)?.types) || {}),
            },
          },
          ritualLastDone: data.ritual_last_done,
          identityClass: null,
          defaultReminderSettings: (data.default_reminder_settings as UserSettings["defaultReminderSettings"]) || defaultSettings.defaultReminderSettings,
          autoStreakFreeze: data.auto_streak_freeze ?? defaultSettings.autoStreakFreeze,
        });
      } else {
        // No DB row yet (trigger may not have fired) — use localStorage fallback
        setSettings({ ...defaultSettings, onboardingCompleted: localOnboarded });
      }
    } catch (err) {
      console.error("Failed to load user settings:", err);
      // On error, still use localStorage fallback so onboarding doesn't re-show
      setSettings({ ...defaultSettings, onboardingCompleted: localOnboarded });
    }
    setLoading(false);
  }, [userId, isGuestUser, userEmail]);

  useEffect(() => {
    load();

    if (!isGuestUser && userId) {
      const channelId = `realtime-settings-${userId}-${Math.random().toString(36).slice(2, 7)}`;
      const channel = supabase
        .channel(channelId)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "user_settings", filter: `user_id=eq.${userId}` },
          () => {
            load();
          }
        )
        .subscribe();

      return () => {
        try {
          supabase.removeChannel(channel);
        } catch {}
      };
    }
  }, [load, isGuestUser, userId]);

  const updateSettings = useCallback(async (updates: Partial<UserSettings>) => {
    const previousSettings = settings;
    const baseSettings = settings || defaultSettings;
    const mergedNotificationPrefs = updates.notificationPrefs
      ? {
          ...baseSettings.notificationPrefs,
          ...updates.notificationPrefs,
          types: {
            ...defaultSettings.notificationPrefs.types,
            ...(baseSettings.notificationPrefs?.types || {}),
            ...(updates.notificationPrefs.types || {}),
          },
        }
      : undefined;
    const nextUpdates: Partial<UserSettings> = mergedNotificationPrefs
      ? { ...updates, notificationPrefs: mergedNotificationPrefs }
      : updates;

    setSettings((prev) => (prev ? { ...prev, ...nextUpdates } : null));

    if (isGuestUser) {
      try {
        const updated = { ...baseSettings, ...nextUpdates };
        localStorage.setItem(`pps_settings_${userEmail || "guest"}`, JSON.stringify(updated));
      } catch (e) {
        console.error("Failed to save guest settings:", e);
      }
      return;
    }

    const payload: Record<string, unknown> = {};
    if (nextUpdates.theme !== undefined) payload.theme = nextUpdates.theme;
    if (nextUpdates.onboardingCompleted !== undefined) payload.onboarding_completed = nextUpdates.onboardingCompleted;
    if (nextUpdates.notificationPrefs !== undefined) payload.notification_prefs = nextUpdates.notificationPrefs;
    if (nextUpdates.ritualLastDone !== undefined) payload.ritual_last_done = nextUpdates.ritualLastDone;
    if (nextUpdates.defaultReminderSettings !== undefined) payload.default_reminder_settings = nextUpdates.defaultReminderSettings;
    if (nextUpdates.autoStreakFreeze !== undefined) payload.auto_streak_freeze = nextUpdates.autoStreakFreeze;

    try {
      const { error } = await supabase.from("user_settings").upsert({ user_id: userId, ...payload }, { onConflict: "user_id" });
      if (error) throw error;
    } catch (err) {
      console.warn("User settings database sync notice:", err);
      if (nextUpdates.onboardingCompleted !== undefined) {
        // P0 Resilience: NEVER revert onboardingCompleted state locally so users are not trapped in onboarding loops
        setSettings((prev) => (prev ? { ...prev, onboardingCompleted: nextUpdates.onboardingCompleted! } : null));
      } else {
        setSettings(previousSettings);
        toast.error("Failed to sync settings with database. Reverting.");
      }
    }
  }, [userId, isGuestUser, settings, userEmail]);

  const completeOnboarding = useCallback(async () => {
    // Always persist to localStorage as a reliable same-device fallback,
    // so even if the DB write fails, onboarding won't re-appear on refresh
    try {
      localStorage.setItem(ONBOARD_LOCAL_KEY(userEmail), "true");
      localStorage.setItem("pps_onboarding_completed", "true");
      localStorage.setItem("pps_onboarded_guest", "true");
      localStorage.setItem("pps_guest_onboarded", "true");
    } catch {}
    await updateSettings({ onboardingCompleted: true });
  }, [userEmail, updateSettings]);

  const resetOnboarding = useCallback(async () => {
    try { localStorage.removeItem(ONBOARD_LOCAL_KEY(userEmail)); } catch {}
    await updateSettings({ onboardingCompleted: false });
  }, [userEmail, updateSettings]);

  const markRitualDone = useCallback(async () => {
    const today = getTodayStr();
    await updateSettings({ ritualLastDone: today });
  }, [updateSettings]);

  return (
    <UserSettingsContext.Provider value={{ settings, loading, updateSettings, completeOnboarding, resetOnboarding, markRitualDone }}>
      {children}
    </UserSettingsContext.Provider>
  );
}

export function useUserSettings() {
  const ctx = useContext(UserSettingsContext);
  if (!ctx) throw new Error("useUserSettings must be used within UserSettingsProvider");
  return ctx;
}

export function useOptionalUserSettings() {
  return useContext(UserSettingsContext);
}
