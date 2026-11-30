import { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useUserSettings } from "@/hooks/use-user-settings";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import {
  isMicroCompleted,
  getRecoveryXPClaimedDates,
  saveRecoveryXPClaimedDates,
  getMicroCompletionsMap,
  logMicroCompletion,
  removeMicroCompletion,
} from "@/lib/dashboard/microHabits";
import {
  canLogRestDay,
  canLogMicroHabit,
  isWithinCircadianWindow,
  CircadianWindowResult,
  RestDayValidationResult,
  MicroHabitValidationResult,
} from "@/lib/habits/agniEngine";
import { playHabitCompletionSound, audioEngine } from "@/lib/audio";
import { enqueueOfflineMutation, flushOfflineQueue, initOfflineSyncListener } from "@/lib/sync/offlineQueue";
import { formatLocalDate, getTodayStr as getLocalTodayStr } from "@/lib/dashboard/recommendations";

export { canLogRestDay, canLogMicroHabit, isWithinCircadianWindow };

export const CONFIG = {
  XP_PER_COMPLETION: 10,
  LEVEL_XP_THRESHOLD: 100,
  MAX_FREEZE_CREDITS: 2,
};

export interface Habit {
  id: string;
  name: string;
  category: string;
  priority: "High" | "Medium" | "Low" | "Optional";
  period: "Daily" | "Weekly" | "Monthly" | "Today";
  dueDate: string;
  completedDates: string[];
  streak: number;
  lastCompletedDate: string | null;
  freezeCredits: number;
  startTime?: string | null;
  endTime?: string | null;
  color?: string;
  archived?: boolean;
  startAlarm?: boolean;
  endAlarm?: boolean;
  requires_focus_timer?: boolean;
  focus_duration_minutes?: number;
  window_start?: string;
  window_end?: string;
}

interface HabitsContextType {
  habits: Habit[];
  loading: boolean;
  error: string | null;
  retryFetchHabits: () => Promise<void>;
  addHabit: (
    name: string,
    category: string,
    period: string,
    priority: string,
    startDate?: string | null,
    startTime?: string | null,
    endTime?: string | null,
    color?: string,
    startAlarm?: boolean,
    endAlarm?: boolean,
    requires_focus_timer?: boolean,
    focus_duration_minutes?: number,
    window_start?: string,
    window_end?: string
  ) => Promise<string | null>;
  deleteHabit: (id: string) => Promise<void>;
  updateHabit: (id: string, updates: Partial<Habit>) => Promise<void>;
  toggleCompletion: (id: string, targetDateStr?: string, forceBypass?: boolean, suppressToast?: boolean) => Promise<void>;
  completeHabit: (id: string, completionType?: "full" | "micro" | "rest", targetDateStr?: string) => Promise<void>;
  markAllDone: () => Promise<void>;
  useStreakFreeze: (habitId: string) => Promise<string | null>;
  applyStreakFreeze: (habitId: string) => Promise<string | null>;
  isHabitDueToday: (habit: Habit) => boolean;
  getTodayStr: () => string;
  calculateTotalXP: () => number;
  calculateLevel: () => number;
  calculateWeeklyPoints: () => number;
  getMaxStreak: () => number;
  getTotalFreezeCredits: () => number;
  resetAllData: () => Promise<void>;
  canLogRestDay: typeof canLogRestDay;
  canLogMicroHabit: typeof canLogMicroHabit;
  isWithinCircadianWindow: typeof isWithinCircadianWindow;
}

function getTodayStr(): string {
  return getLocalTodayStr();
}

function getToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function generateInitialDueDate(period: string): string {
  const today = new Date();
  if (period === "Weekly") today.setDate(today.getDate() + 7);
  else if (period === "Monthly") today.setMonth(today.getMonth() + 1);
  return today.toISOString();
}

function parseUTCDate(dateStr: string): number {
  if (!dateStr) return 0;
  const cleanStr = dateStr.split("T")[0];
  const parts = cleanStr.split("-").map(Number);
  if (parts.length === 3 && !parts.some(isNaN)) {
    return Date.UTC(parts[0], parts[1] - 1, parts[2]);
  }
  return new Date(dateStr).getTime();
}

function calculateStreakFromDates(dates: string[]): number {
  if (!dates || !dates.length) return 0;
  const sorted = [...dates].sort().reverse();
  let streak = 1;
  for (let i = 0; i < sorted.length - 1; i++) {
    const diff = Math.round((parseUTCDate(sorted[i]) - parseUTCDate(sorted[i + 1])) / 864e5);
    if (diff === 1) streak++;
    else break;
  }
  return streak;
}

const HabitsContext = createContext<HabitsContextType | null>(null);

export function HabitsProvider({
  children,
  userEmail,
  userId,
  maxHabits = Infinity,
  isGuest: isGuestProp = false,
}: {
  children: ReactNode;
  userEmail: string | null;
  userId?: string;
  maxHabits?: number;
  isGuest?: boolean;
}) {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [autoChecked, setAutoChecked] = useState(false);
  const { settings, loading: settingsLoading } = useUserSettings();
  const isGuest = isGuestProp || !userId || userId === "guest_local" || userId.startsWith("guest") || userId.startsWith("local_");

  const fetchHabits = useCallback(async () => {
    if (isGuest || !userId || userId === "guest_local" || userId.startsWith("guest") || userId.startsWith("local_")) return;
    setLoading(true);
    setError(null);
    try {
    const { data: habitsData, error } = await supabase
      .from("habits")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: true });

    if (error) { console.error("Failed to load habits:", error); setError(error.message || "Unable to load your cloud habits. Check your connection and retry."); return; }

    const habitIds = (habitsData || []).map(h => h.id);
    let completionsData: any[] = [];
    if (habitIds.length > 0) {
      const { data } = await supabase
        .from("habit_completions")
        .select("*")
        .in("habit_id", habitIds)
        .order("completed_date", { ascending: true });
      completionsData = data || [];
    }

    const mapped: Habit[] = (habitsData || []).map(h => {
      const dates = completionsData
        .filter(c => c.habit_id === h.id)
        .map(c => c.completed_date);
      return {
        id: h.id,
        name: h.name,
        category: h.category,
        priority: h.priority as Habit["priority"],
        period: h.period as Habit["period"],
        dueDate: h.due_date,
        completedDates: dates,
        streak: h.streak,
        lastCompletedDate: h.last_completed_date,
        freezeCredits: h.freeze_credits,
        startTime: h.start_time,
        endTime: h.end_time,
        color: h.color || "indigo",
        archived: h.archived || false,
        startAlarm: h.start_alarm || false,
        endAlarm: h.end_alarm || false,
        requires_focus_timer: h.requires_focus_timer || false,
        focus_duration_minutes: h.focus_duration_minutes || 25,
        window_start: h.window_start || undefined,
        window_end: h.window_end || undefined,
      };
    });
    setHabits(mapped);
    } catch (err) {
      console.error("Failed to load habits:", err);
      setError(err instanceof Error ? err.message : "Unable to load your cloud habits. Check your connection and retry.");
    } finally {
      setLoading(false);
    }
  }, [userId, isGuest]);

  // Load habits from database or localStorage
  useEffect(() => {
    if (isGuest) {
      try {
        const saved = localStorage.getItem(`habits_${userEmail || "guest"}`);
        if (saved === null) {
          const defaultHabits: Habit[] = [
            {
              id: "demo-1",
              name: "Drink water",
              category: "Health",
              priority: "High",
              period: "Daily",
              dueDate: new Date().toISOString(),
              completedDates: [],
              streak: 3,
              lastCompletedDate: null,
              freezeCredits: 2,
              color: "indigo",
              requires_focus_timer: false,
            },
            {
              id: "demo-2",
              name: "Read 20 min",
              category: "Learning",
              priority: "Medium",
              period: "Daily",
              dueDate: new Date().toISOString(),
              completedDates: [],
              streak: 2,
              lastCompletedDate: null,
              freezeCredits: 2,
              color: "emerald",
              requires_focus_timer: false,
            },
            {
              id: "demo-3",
              name: "Focus sprint 25m",
              category: "Productivity",
              priority: "High",
              period: "Daily",
              dueDate: new Date().toISOString(),
              completedDates: [],
              streak: 5,
              lastCompletedDate: null,
              freezeCredits: 2,
              color: "sky",
              requires_focus_timer: false,
              focus_duration_minutes: 25,
            }
          ];
          localStorage.setItem(`habits_${userEmail || "guest"}`, JSON.stringify(defaultHabits));
          setHabits(defaultHabits);
        } else {
          const parsed = JSON.parse(saved);
          let hasDiff = false;
          const normalized = (parsed || []).map((h: any) => {
            if (h.name && /20-min/i.test(h.name)) {
              hasDiff = true;
              return {
                ...h,
                name: h.name.replace(/20-min/i, "25-Min"),
                focus_duration_minutes: 25,
              };
            }
            return h;
          });
          if (hasDiff) {
            try {
              localStorage.setItem(`habits_${userEmail || "guest"}`, JSON.stringify(normalized));
            } catch {}
          }
          setHabits(normalized);
        }
      } catch (err) {
        setHabits([]);
      }
      setLoading(false);
      return;
    }

    fetchHabits();

    // Subscribe to realtime changes
    const channelId = `realtime-habits-${userId}-${Math.random().toString(36).slice(2, 7)}`;
    const channel = supabase
      .channel(channelId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'habits', filter: `user_id=eq.${userId}` }, () => {
        fetchHabits();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'habit_completions', filter: `user_id=eq.${userId}` }, () => {
        fetchHabits();
      })
      .subscribe();

    // Cross-device focus & visibility sync: when returning to tab/app, refresh habits and flush offline queue
    const handleVisibilityOrFocus = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        if (typeof navigator !== "undefined" && navigator.onLine) {
          flushOfflineQueue().then((res) => {
            if (res.processed > 0) fetchHabits();
          });
        }
        fetchHabits();
      }
    };
    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    // Initial flush if online
    if (typeof navigator !== "undefined" && navigator.onLine) {
      flushOfflineQueue().then((res) => {
        if (res.processed > 0) fetchHabits();
      });
    }

    const cleanupOfflineListener = initOfflineSyncListener(() => {
      return fetchHabits().then(() => true);
    });

    return () => {
      try {
        channel.unsubscribe();
        supabase.removeChannel(channel);
      } catch {}
      cleanupOfflineListener();
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, [userId, isGuest, userEmail, fetchHabits]);

  // Guest mode: save to localStorage (guarded by !loading to prevent overwriting on mount)
  useEffect(() => {
    if (isGuest && !loading) {
      localStorage.setItem(`habits_${userEmail || "guest"}`, JSON.stringify(habits));
    }
  }, [habits, isGuest, userEmail, loading]);


  const isHabitDueToday = useCallback((habit: Habit): boolean => {
    const today = getToday();
    const todayStr = getTodayStr();
    if (habit.completedDates.includes(todayStr)) {
      return true;
    }
    const due = new Date(habit.dueDate);
    due.setHours(0, 0, 0, 0);
    return (due.getTime() - today.getTime()) / 864e5 <= 0;
  }, []);

  const addHabit = useCallback(async (
    name: string,
    category: string,
    period: string,
    priority: string,
    startDate?: string | null,
    startTime?: string | null,
    endTime?: string | null,
    color: string = "indigo",
    startAlarm?: boolean,
    endAlarm?: boolean,
    requires_focus_timer?: boolean,
    focus_duration_minutes?: number,
    window_start?: string,
    window_end?: string
  ): Promise<string | null> => {
    if (habits.length >= maxHabits && maxHabits !== Infinity) {
      return "Habit limit reached. Please upgrade.";
    }

    const dueDate = startDate
      ? new Date(startDate + "T12:00:00").toISOString()
      : generateInitialDueDate(period);

    if (isGuest) {
      const newHabit: Habit = {
        id: Date.now().toString(),
        name, category: category || "Uncategorized",
        priority: priority as Habit["priority"],
        period: period as Habit["period"],
        dueDate, completedDates: [], streak: 0,
        lastCompletedDate: null, freezeCredits: CONFIG.MAX_FREEZE_CREDITS,
        startTime, endTime, color, archived: false,
        startAlarm: startAlarm || false,
        endAlarm: endAlarm || false,
        requires_focus_timer: requires_focus_timer || false,
        focus_duration_minutes: focus_duration_minutes || 25,
        window_start: window_start || undefined,
        window_end: window_end || undefined,
      };
      setHabits(prev => [...prev, newHabit]);
      return null;
    }

    const payload: any = {
      user_id: userId!,
      name,
      category: category || "Uncategorized",
      priority: priority || "Medium",
      period: period || "Daily",
      due_date: dueDate,
      streak: 0,
      freeze_credits: CONFIG.MAX_FREEZE_CREDITS,
      start_time: startTime || null,
      end_time: endTime || null,
      color,
      archived: false,
      start_alarm: startAlarm || false,
      end_alarm: endAlarm || false,
      requires_focus_timer: requires_focus_timer || false,
      focus_duration_minutes: focus_duration_minutes || 25,
      window_start: window_start || null,
      window_end: window_end || null,
    };

    const fallbackPayload: any = {
      user_id: userId!,
      name,
      category: category || "Uncategorized",
      priority: priority || "Medium",
      period: period || "Daily",
      due_date: dueDate,
      streak: 0,
    };

    const appendOptimisticHabit = () => {
      const localHabit: Habit = {
        id: `local_${Date.now()}`,
        name,
        category: category || "Uncategorized",
        priority: priority as Habit["priority"],
        period: period as Habit["period"],
        dueDate,
        completedDates: [],
        streak: 0,
        lastCompletedDate: null,
        freezeCredits: CONFIG.MAX_FREEZE_CREDITS,
        startTime,
        endTime,
        color,
        archived: false,
        startAlarm: startAlarm || false,
        endAlarm: endAlarm || false,
        requires_focus_timer: requires_focus_timer || false,
        focus_duration_minutes: focus_duration_minutes || 25,
        window_start: window_start || undefined,
        window_end: window_end || undefined,
      };
      setHabits((prev) => [...prev, localHabit]);
    };

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      appendOptimisticHabit();
      enqueueOfflineMutation("CREATE_HABIT", { userId: userId!, payload, fallbackPayload });
      toast.info("Saved offline", {
        description: "Habit queued locally and will sync automatically when back online.",
      });
      return null;
    }

    let { error } = await supabase.from("habits").insert(payload);

    // Defensive fallback: If PostgREST schema cache is missing optional columns, retry with baseline fields
    if (error && (error.message.includes("column") || error.message.includes("schema cache") || error.code === "PGRST204")) {
      console.warn("Retrying habit insertion with baseline schema fields...", error.message);
      const fallbackRes = await supabase.from("habits").insert(fallbackPayload);
      error = fallbackRes.error;
    }

    if (error) {
      const msg = (error.message || "").toLowerCase();
      if (msg.includes("fetch") || msg.includes("network") || msg.includes("failed to")) {
        appendOptimisticHabit();
        enqueueOfflineMutation("CREATE_HABIT", { userId: userId!, payload, fallbackPayload });
        toast.info("Saved offline", {
          description: "Network unreachable. Habit queued locally for sync.",
        });
        return null;
      }
      console.error("Failed to add habit:", error);
      return error.message;
    }
    await fetchHabits();
    return null;
  }, [habits.length, maxHabits, isGuest, userId, fetchHabits]);

  const applyStreakFreeze = useCallback(async (habitId: string): Promise<string | null> => {
    const habit = habits.find((h) => h.id === habitId);
    if (!habit) return "Habit not found.";
    if ((habit.freezeCredits || 0) <= 0) return "No freeze credits remaining.";

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = formatLocalDate(yesterday);

    if (habit.completedDates.includes(yesterdayStr)) {
      return "Yesterday was already completed — no freeze needed.";
    }

    const newCredits = habit.freezeCredits - 1;
    const newStreak = Math.max(habit.streak, 1);

    if (isGuest) {
      setHabits((prev) =>
        prev.map((h) =>
          h.id === habitId
            ? {
                ...h,
                freezeCredits: newCredits,
                streak: newStreak,
                completedDates: [...h.completedDates, yesterdayStr],
                lastCompletedDate: yesterdayStr,
              }
            : h
        )
      );
      return null;
    }

    await supabase.from("habit_completions").insert({
      habit_id: habitId,
      user_id: userId!,
      completed_date: yesterdayStr,
    });
    await supabase.from("habits").update({
      freeze_credits: newCredits,
      streak: newStreak,
      last_completed_date: yesterdayStr,
    }).eq("id", habitId).eq("user_id", userId!);
    await fetchHabits();
    return null;
  }, [habits, isGuest, userId, fetchHabits]);

  // Automatic streak freeze check on habits load
  useEffect(() => {
    if (loading || settingsLoading || autoChecked || !settings?.autoStreakFreeze) return;

    const checkAndAutoFreeze = async () => {
      setAutoChecked(true); // Set immediately to prevent concurrency issues
      
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split("T")[0];

      let anyFrozen = false;

      for (const habit of habits) {
        const lastCompleted = habit.lastCompletedDate;
        if (
          habit.streak > 0 &&
          habit.freezeCredits > 0 &&
          lastCompleted &&
          lastCompleted < yesterdayStr &&
          !habit.completedDates.includes(yesterdayStr) &&
          !habit.archived
        ) {
          const err = await applyStreakFreeze(habit.id);
          if (!err) {
            anyFrozen = true;
          }
        }
      }

      if (anyFrozen) {
        toast.success("Streak Shield auto-applied to preserve your streak!");
      }
    };

    checkAndAutoFreeze();
  }, [habits, loading, settingsLoading, autoChecked, settings?.autoStreakFreeze, applyStreakFreeze]);

  const deleteHabit = useCallback(async (id: string) => {
    const previousHabits = [...habits];

    // Optimistically update state
    setHabits(prev => prev.filter(h => h.id !== id));

    if (isGuest) return;

    try {
      const { error } = await supabase.from("habits").delete().eq("id", id).eq("user_id", userId!);
      if (error) throw error;
      fetchHabits();
    } catch (dbError) {
      console.error("Failed to delete habit:", dbError);
      setHabits(previousHabits);
      toast.error("Failed to delete habit. Reverting.");
    }
  }, [habits, isGuest, userId, fetchHabits]);

  const updateHabit = useCallback(async (id: string, updates: Partial<Habit>) => {
    const previousHabits = [...habits];

    // Optimistically update state
    setHabits(prev => prev.map(h => h.id === id ? { ...h, ...updates } : h));

    if (isGuest) return;

    const dbUpdates: any = {};
    if (updates.name !== undefined) dbUpdates.name = updates.name;
    if (updates.category !== undefined) dbUpdates.category = updates.category;
    if (updates.priority !== undefined) dbUpdates.priority = updates.priority;
    if (updates.period !== undefined) dbUpdates.period = updates.period;
    if (updates.dueDate !== undefined) dbUpdates.due_date = updates.dueDate;
    if (updates.streak !== undefined) dbUpdates.streak = updates.streak;
    if (updates.lastCompletedDate !== undefined) dbUpdates.last_completed_date = updates.lastCompletedDate;
    if (updates.freezeCredits !== undefined) dbUpdates.freeze_credits = updates.freezeCredits;
    if (updates.startTime !== undefined) dbUpdates.start_time = updates.startTime;
    if (updates.endTime !== undefined) dbUpdates.end_time = updates.endTime;
    if (updates.color !== undefined) dbUpdates.color = updates.color;
    if (updates.archived !== undefined) dbUpdates.archived = updates.archived;
    if (updates.startAlarm !== undefined) dbUpdates.start_alarm = updates.startAlarm;
    if (updates.endAlarm !== undefined) dbUpdates.end_alarm = updates.endAlarm;
    if (updates.requires_focus_timer !== undefined) dbUpdates.requires_focus_timer = updates.requires_focus_timer;
    if (updates.focus_duration_minutes !== undefined) dbUpdates.focus_duration_minutes = updates.focus_duration_minutes;
    if (updates.window_start !== undefined) dbUpdates.window_start = updates.window_start;
    if (updates.window_end !== undefined) dbUpdates.window_end = updates.window_end;

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      enqueueOfflineMutation("UPDATE_HABIT", { habitId: id, userId: userId!, updates: dbUpdates });
      toast.info("Updated offline", {
        description: "Habit edits queued locally for sync.",
      });
      return;
    }

    try {
      const { error } = await supabase.from("habits").update(dbUpdates).eq("id", id).eq("user_id", userId!);
      if (error) throw error;
      fetchHabits();
    } catch (dbError: any) {
      const msg = (dbError?.message || "").toLowerCase();
      if (msg.includes("fetch") || msg.includes("network")) {
        enqueueOfflineMutation("UPDATE_HABIT", { habitId: id, userId: userId!, updates: dbUpdates });
        toast.info("Updated offline", {
          description: "Network unreachable. Habit edits buffered locally.",
        });
        return;
      }
      console.error("Failed to update habit:", dbError);
      setHabits(previousHabits);
      toast.error("Failed to update habit. Reverting.");
    }
  }, [habits, isGuest, userId, fetchHabits]);

  const toggleCompletionRef = useRef<
    (id: string, targetDateStr?: string, forceBypass?: boolean, suppressToast?: boolean) => Promise<void>
  >(async () => {});

  const toggleCompletion = useCallback(async (id: string, targetDateStr?: string, forceBypass?: boolean, suppressToast?: boolean) => {
    const habit = habits.find(h => h.id === id);
    if (!habit) return;

    const dateToToggle = targetDateStr || getTodayStr();
    const isCompleted = habit.completedDates.includes(dateToToggle);
    const previousHabits = [...habits];

    // ── Task 1.2: Anti-Cheat Proof-of-Focus Mechanical Lock ──
    if (!isCompleted && habit.requires_focus_timer && !forceBypass) {
      toast.warning(`"${habit.name}" is Timer-Locked!`, {
        description: `This anchor habit requires a verified focus sprint (${habit.focus_duration_minutes || 25}m).`,
        action: {
          label: "Start Sprint",
          onClick: () => {
            if (typeof window !== "undefined") {
              window.dispatchEvent(
                new CustomEvent("pps_start_focus_timer", {
                  detail: {
                    habitId: habit.id,
                    habitName: habit.name,
                    durationMinutes: habit.focus_duration_minutes || 25,
                  },
                })
              );
            }
          },
        },
      });
      return;
    }

    // ── Task 1.3: Circadian Time-Window Gating ──
    if (!isCompleted && (habit.window_start || habit.window_end) && !forceBypass) {
      const windowCheck = isWithinCircadianWindow(habit.window_start, habit.window_end);
      if (!windowCheck.isOpen) {
        toast.warning(`Outside Circadian Window for "${habit.name}"`, {
          description: `${windowCheck.label}. Tap to log anyway with Grace Mode.`,
          action: {
            label: "Bypass (Grace)",
            onClick: () => {
              toggleCompletion(id, targetDateStr, true);
            },
          },
        });
        return;
      }
    }

    // Deduplicate and compute updated values
    let updatedCompletedDates = [...habit.completedDates];
    let updatedLastCompletedDate = habit.lastCompletedDate;
    let updatedStreak = habit.streak;
    let updatedDueDate = habit.dueDate;

    if (!isCompleted) {
      try {
        Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
      } catch {
        // Fallback silently in web or non-Capacitor environment
      }
      // Prevent duplicate dates in array
      if (!updatedCompletedDates.includes(dateToToggle)) {
        updatedCompletedDates = [...updatedCompletedDates, dateToToggle];
      }
      if (habit.lastCompletedDate) {
        const diff = Math.round((parseUTCDate(dateToToggle) - parseUTCDate(habit.lastCompletedDate)) / 864e5);
        if (diff === 1) updatedStreak = habit.streak + 1;
        else if (diff !== 0) updatedStreak = 1;
      } else {
        updatedStreak = 1;
      }
      updatedLastCompletedDate = dateToToggle;

      const nextDue = new Date();
      if (habit.period === "Daily") nextDue.setDate(nextDue.getDate() + 1);
      else if (habit.period === "Weekly") nextDue.setDate(nextDue.getDate() + 7);
      else if (habit.period === "Monthly") nextDue.setMonth(nextDue.getMonth() + 1);
      updatedDueDate = nextDue.toISOString();
    } else {
      updatedCompletedDates = updatedCompletedDates.filter(d => d !== dateToToggle);
      if (updatedCompletedDates.length > 0) {
        const sorted = [...updatedCompletedDates].sort();
        updatedLastCompletedDate = sorted[sorted.length - 1];
        updatedStreak = calculateStreakFromDates(updatedCompletedDates);
      } else {
        updatedLastCompletedDate = null;
        updatedStreak = 0;
      }
      updatedDueDate = new Date().toISOString();
    }

    // Apply local state update immediately (optimistic UI)
    setHabits(prev => prev.map(h => h.id === id ? {
      ...h,
      completedDates: updatedCompletedDates,
      lastCompletedDate: updatedLastCompletedDate,
      streak: updatedStreak,
      dueDate: updatedDueDate
    } : h));

    if (!suppressToast) {
      if (!isCompleted) {
        toast.success(`"${habit.name}" marked complete!`, {
          description: `Current streak: ${updatedStreak} ${updatedStreak === 1 ? "day" : "days"}`,
          action: {
            label: "Undo",
            onClick: () => {
              toggleCompletionRef.current(id, dateToToggle, true);
            },
          },
        });
      } else {
        toast.info(`"${habit.name}" unmarked.`);
      }
    }

    if (isGuest) return;

    // Check offline status first: buffer directly into durable queue without failing
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      enqueueOfflineMutation("TOGGLE_HABIT", {
        habitId: id,
        dateStr: dateToToggle,
        completed: !isCompleted,
        userId: userId!,
        streak: updatedStreak,
        lastCompletedDate: updatedLastCompletedDate,
        dueDate: updatedDueDate,
      });
      toast.info("Saved offline", {
        description: "Your completion is queued locally and will sync automatically when back online.",
      });
      return;
    }

    try {
      if (!isCompleted) {
        // Add completion - handle potential unique constraint error (code 23505) gracefully
        const { error: insertError } = await supabase.from("habit_completions").insert({
          habit_id: id,
          user_id: userId!,
          completed_date: dateToToggle,
        });
        if (insertError && insertError.code !== "23505") throw insertError;

        // Update streak and due date
        const { error: updateError } = await supabase.from("habits").update({
          streak: updatedStreak,
          last_completed_date: dateToToggle,
          due_date: updatedDueDate,
        }).eq("id", id).eq("user_id", userId!);
        if (updateError) throw updateError;
      } else {
        // Remove completion
        const { error: deleteError } = await supabase.from("habit_completions").delete()
          .eq("habit_id", id)
          .eq("user_id", userId!)
          .eq("completed_date", dateToToggle);
        if (deleteError) throw deleteError;

        // Revert streak and due date
        const { error: updateError } = await supabase.from("habits").update({
          streak: updatedStreak,
          last_completed_date: updatedLastCompletedDate,
          due_date: updatedDueDate,
        }).eq("id", id).eq("user_id", userId!);
        if (updateError) throw updateError;
      }
      fetchHabits();
    } catch (dbError: any) {
      console.error("Database update failed:", dbError);
      
      // Check for Session Expiry (401, JWT expired, etc.)
      const isAuthError = dbError?.status === 401 || 
        dbError?.message?.toLowerCase().includes("jwt") || 
        dbError?.message?.toLowerCase().includes("session") ||
        dbError?.code === "PGRST301";

      if (isAuthError) {
        enqueueOfflineMutation("TOGGLE_HABIT", {
          habitId: id,
          dateStr: dateToToggle,
          completed: !isCompleted,
          userId: userId!,
          streak: updatedStreak,
          lastCompletedDate: updatedLastCompletedDate,
          dueDate: updatedDueDate,
        });
        toast.error("Session expired — please log in again.", {
          description: "Your completion was preserved locally and will sync once re-authenticated.",
          duration: 7000,
        });
      } else {
        // Network / Supabase error: buffer into durable offline queue instead of reverting!
enqueueOfflineMutation("TOGGLE_HABIT", {
        habitId: id,
        dateStr: dateToToggle,
        completed: !isCompleted,
        userId: userId!,
        streak: updatedStreak,
        lastCompletedDate: updatedLastCompletedDate,
        dueDate: updatedDueDate,
      });
      toast.info("Synced offline", {
        description: "Database currently unreachable. Progress safely buffered locally.",
      });
    }
  }
}, [habits, isGuest, userId, fetchHabits]);

  toggleCompletionRef.current = toggleCompletion;

// ── Task 1.1: Multi-Tier Habit Completion Engine ──
const completeHabit = useCallback(
  async (
    id: string,
    completionType: "full" | "micro" | "rest" = "full",
    targetDateStr?: string
  ) => {
    const habit = habits.find((h) => h.id === id);
    if (!habit && completionType !== "rest") return;

    const dateToLog = targetDateStr || getTodayStr();
    const habitCategory = habit?.category || "General";

    if (completionType === "rest") {
      const recoveryDates = getRecoveryXPClaimedDates();
      const check = canLogRestDay(dateToLog, recoveryDates);
      if (!check.allowed) {
        toast.warning(check.reason || "Maximum 2 rest days per week reached. Time to rebuild momentum!");
        return;
      }
      saveRecoveryXPClaimedDates([...recoveryDates, dateToLog]);
      playHabitCompletionSound("rest", habitCategory);
      toast.success("Rest Day verified! (+5 Recovery XP)", {
        description: "Streak protected. Recovery fuels long-term consistency.",
      });
      return;
    }

      if (completionType === "micro") {
        const microMap = getMicroCompletionsMap();
        const check = canLogMicroHabit(id, dateToLog, microMap);
        if (!check.allowed) {
          toast.warning(check.reason || "Weekly micro-habit limit (3/3) reached for this task.");
          return;
        }
        logMicroCompletion(id, dateToLog);
        playHabitCompletionSound("micro", habitCategory);
        toast.success(`2-Minute Micro-Habit logged: "${habit?.name}"!`, {
          description: "+2 XP awarded. Streak protected!",
        });
        if (habit && !habit.completedDates.includes(dateToLog)) {
          await toggleCompletion(id, dateToLog, true, true);
        }
        return;
      }

      // 'full' completion
      if (habit) {
        removeMicroCompletion(id, dateToLog);
        playHabitCompletionSound("full", habitCategory);
        if (!habit.completedDates.includes(dateToLog)) {
          await toggleCompletion(id, dateToLog, true, true);
        }
        toast.success(`Habit completed: "${habit.name}"! (+10 XP)`);
      }
    },
    [habits, toggleCompletion]
  );

  // ── Task 1.2: Window listener for pps_focus_session_completed ──
  useEffect(() => {
    const handleFocusCompleted = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      const targetHabitId = detail?.habitId || detail?.linkedHabitId;
      if (!targetHabitId) return;

      const targetHabit = habits.find((h) => h.id === targetHabitId);
      if (!targetHabit) return;

      const today = getTodayStr();
      if (!targetHabit.completedDates.includes(today)) {
        completeHabit(targetHabitId, "full", today);
        toast.success(`Verified Focus Proof Accepted! (+10 XP)`, {
          description: `Sprint completed for "${targetHabit.name}". Anti-cheat unlocked!`,
        });
      }
    };

    window.addEventListener("pps_focus_session_completed", handleFocusCompleted);
    return () => {
      window.removeEventListener("pps_focus_session_completed", handleFocusCompleted);
    };
  }, [habits, completeHabit]);

  const markAllDone = useCallback(async (): Promise<void> => {
    const todayStr = getTodayStr();
    const habitsToComplete = habits.filter(h => !h.archived && isHabitDueToday(h) && !h.completedDates.includes(todayStr));
    if (habitsToComplete.length === 0) return;

    try {
      Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
    } catch {
      // Fallback silently in web or non-Capacitor environment
    }

    const previousHabits = [...habits];
    const updatedHabitsMap = new Map<string, Partial<Habit>>();
    
    habitsToComplete.forEach(habit => {
      let updatedStreak = habit.streak;
      if (habit.lastCompletedDate) {
        const diff = Math.round((new Date(todayStr).getTime() - new Date(habit.lastCompletedDate).getTime()) / 864e5);
        if (diff === 1) updatedStreak = habit.streak + 1;
        else if (diff !== 0) updatedStreak = 1;
      } else {
        updatedStreak = 1;
      }

      const nextDue = new Date();
      if (habit.period === "Daily") nextDue.setDate(nextDue.getDate() + 1);
      else if (habit.period === "Weekly") nextDue.setDate(nextDue.getDate() + 7);
      else if (habit.period === "Monthly") nextDue.setMonth(nextDue.getMonth() + 1);
      const updatedDueDate = nextDue.toISOString();

      updatedHabitsMap.set(habit.id, {
        completedDates: [...habit.completedDates, todayStr],
        lastCompletedDate: todayStr,
        streak: updatedStreak,
        dueDate: updatedDueDate
      });
    });

    // Optimistically update React state in a single call
    setHabits(prev => prev.map(h => {
      const updates = updatedHabitsMap.get(h.id);
      return updates ? { ...h, ...updates } : h;
    }));

    if (isGuest) {
      toast.success(`Completed all ${habitsToComplete.length} due habits!`);
      return;
    }

    try {
      const completions = habitsToComplete.map(h => ({
        habit_id: h.id,
        user_id: userId!,
        completed_date: todayStr
      }));
      const { error: insertError } = await supabase.from("habit_completions").insert(completions);
      if (insertError) throw insertError;

      const updatePromises = habitsToComplete.map(h => {
        const updates = updatedHabitsMap.get(h.id)!;
        return supabase.from("habits").update({
          streak: updates.streak,
          last_completed_date: todayStr,
          due_date: updates.dueDate,
        }).eq("id", h.id).eq("user_id", userId!);
      });

      const results = await Promise.all(updatePromises);
      for (const res of results) {
        if (res.error) throw res.error;
      }
      
      toast.success(`Completed all ${habitsToComplete.length} due habits!`);
      fetchHabits();
    } catch (err) {
      console.error("Failed to bulk complete habits:", err);
      setHabits(previousHabits);
      toast.error("Failed to complete all habits. Reverting.");
    }
  }, [habits, isGuest, userId, fetchHabits, isHabitDueToday]);

  const calculateTotalXP = useCallback((): number => {
    const microMap = getMicroCompletionsMap();
    let microXP = 0;
    Object.values(microMap).forEach((dates) => {
      microXP += (dates || []).length * 2;
    });
    const recoveryDates = getRecoveryXPClaimedDates();
    const recoveryXP = (recoveryDates || []).length * 5;

    const fullXP = habits.reduce((sum, h) => {
      const fullCompletions = (h.completedDates || []).filter((d) => !isMicroCompleted(h.id, d, microMap));
      return sum + fullCompletions.length * CONFIG.XP_PER_COMPLETION;
    }, 0);

    return fullXP + microXP + recoveryXP;
  }, [habits]);

  const calculateLevel = useCallback((): number => {
    return Math.floor(calculateTotalXP() / CONFIG.LEVEL_XP_THRESHOLD) + 1;
  }, [calculateTotalXP]);

  const calculateWeeklyPoints = useCallback((): number => {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const microMap = getMicroCompletionsMap();
    let microWeeklyXP = 0;
    Object.values(microMap).forEach((dates) => {
      microWeeklyXP += (dates || []).filter((d) => new Date(d) >= weekAgo).length * 2;
    });
    const recoveryDates = getRecoveryXPClaimedDates();
    const recoveryWeeklyXP = (recoveryDates || []).filter((d) => new Date(d) >= weekAgo).length * 5;

    const fullWeeklyXP = habits.reduce((sum, h) => {
      const fullWeekCompletions = (h.completedDates || []).filter(
        (d) => !isMicroCompleted(h.id, d, microMap) && new Date(d) >= weekAgo
      );
      return sum + fullWeekCompletions.length * CONFIG.XP_PER_COMPLETION;
    }, 0);

    return fullWeeklyXP + microWeeklyXP + recoveryWeeklyXP;
  }, [habits]);

  const getMaxStreak = useCallback((): number => {
    return habits.reduce((max, h) => Math.max(max, h.streak || 0), 0);
  }, [habits]);

  const getTotalFreezeCredits = useCallback((): number => {
    return habits.reduce((sum, h) => sum + (h.freezeCredits || 0), 0);
  }, [habits]);

  const resetAllData = useCallback(async () => {
    if (isGuest) { setHabits([]); return; }
    // Delete all habits (completions cascade)
    await supabase.from("habits").delete().eq("user_id", userId!);
    await fetchHabits();
  }, [isGuest, userId, fetchHabits]);

  return (
    <HabitsContext.Provider
      value={{
        habits, loading, error, retryFetchHabits: fetchHabits, addHabit, deleteHabit, updateHabit, toggleCompletion, completeHabit, markAllDone,
        useStreakFreeze: applyStreakFreeze,
        applyStreakFreeze,
        isHabitDueToday, getTodayStr, calculateTotalXP, calculateLevel,
        calculateWeeklyPoints, getMaxStreak, getTotalFreezeCredits, resetAllData,
        canLogRestDay, canLogMicroHabit, isWithinCircadianWindow,
      }}
    >
      {children}
    </HabitsContext.Provider>
  );
}

export function useHabits() {
  const context = useContext(HabitsContext);
  if (!context) throw new Error("useHabits must be used within HabitsProvider");
  return context;
}
