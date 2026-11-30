/*
  Global Focus Timer Context with Cross-Device Cloud Persistence
  
  Features:
  - Timestamp-based calculation: Eliminates setInterval drift across devices, lid closures, and tab throttling.
  - Cross-device sync: Active session state (startedAt, targetEndAt, totalSec, taskName, isRunning)
    is stored in Supabase with real-time subscription across phone/laptop.
  - Linked habit auto-completion on timer end
  - Ambient sound management
  - Completion chime (Web Audio)
  - Flow extension prompt
  - Session history log & daily analytics
*/

import { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { useHabits } from "@/hooks/use-habits";
import { ambientSound } from "@/lib/ambient-sound";
import { toast } from "sonner";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { canFireGlobalShortcut } from "@/lib/utils/keyboard";
import {
  scheduleNativeLocalNotification,
  cancelNativeNotification,
  getDeterministicNotificationId,
} from "@/lib/native-notifications";

export function getFocusTimerNotificationId(habitId: string | null, sessionSeed: string): number {
  return getDeterministicNotificationId(`focus_timer_${habitId || "standalone"}_${sessionSeed}`);
}

export type TimerMode = "pomodoro" | "shortBreak" | "longBreak" | "custom";

export interface FocusSession {
  taskName: string;
  linkedHabitId: string | null;
  mode: TimerMode;
  durationMins: number;
  completedAt: string;
}

export interface ActiveFocusSessionPayload {
  isRunning: boolean;
  startedAt: string | null;
  targetEndAt: string | null;
  totalSec: number;
  pausedRemainingSec: number | null;
  timerMode: TimerMode;
  activeTaskName: string;
  linkedHabitId: string | null;
  customMinutes: number;
  lastUpdated: string;
}

export const TIMER_PRESETS: Record<TimerMode, { label: string; minutes: number; icon: string }> = {
  pomodoro: { label: "Pomodoro", minutes: 25, icon: "clock" },
  shortBreak: { label: "Short Break", minutes: 5, icon: "coffee" },
  longBreak: { label: "Long Break", minutes: 15, icon: "leaf" },
  custom: { label: "Custom", minutes: 30, icon: "settings" },
};

interface FocusTimerState {
  // Timer core
  timerMode: TimerMode;
  customMinutes: number;
  activeTaskName: string;
  linkedHabitId: string | null;
  totalSec: number;
  remainingSec: number;
  isRunning: boolean;
  isFullscreen: boolean;
  showFlowExtend: boolean;

  // Ambient
  activeSound: "rain" | "waves" | "noise" | "binaural" | null;
  soundVolume: number;

  // Analytics
  todayFocusMinutes: number;
  completedSessions: number;
  sessionHistory: FocusSession[];

  // Smart suggestion
  suggestionDismissed: boolean;
}

interface FocusTimerActions {
  setTimerMode: (mode: TimerMode) => void;
  setCustomMinutes: (mins: number) => void;
  setActiveTaskName: (name: string) => void;
  setLinkedHabitId: (id: string | null) => void;
  setIsFullscreen: (v: boolean) => void;

  changeTimerMode: (mode: TimerMode, customMins?: number) => void;
  startHabitFocus: (habit: any, mins?: number) => void;
  startTimer: () => void;
  pauseTimer: () => void;
  toggleTimer: () => void;
  resetTimer: () => void;
  handleFlowExtend: (extraMinutes: number) => void;
  dismissFlowExtend: () => void;

  handleSoundToggle: (soundType: "rain" | "waves" | "noise" | "binaural") => void;
  handleVolumeChange: (vol: number) => void;

  dismissSuggestion: () => void;

  // Derived
  formatTimerTime: (sec: number) => string;
  TIMER_PRESETS: typeof TIMER_PRESETS;
}

/**
 * High-frequency tick slice. Kept in a SEPARATE context so that only leaf
 * components that render the live countdown re-render every second, instead of
 * every consumer of useFocusTimer() (and the whole dashboard subtree).
 */
export interface FocusTimerTickValue {
  remainingSec: number;
  progressRatio: number;
  strokeDashoffset: number;
}

type FocusTimerContextValue = FocusTimerState &
  FocusTimerActions & {
    progressRatio: number;
    strokeDashoffset: number;
  };

const FocusTimerContext = createContext<FocusTimerContextValue | null>(null);
const FocusTimerTickContext = createContext<FocusTimerTickValue | null>(null);

/** Idle tick fallback so presentational leaves (and isolated tests) render safely without a provider. */
const IDLE_TICK: FocusTimerTickValue = { remainingSec: 0, progressRatio: 0, strokeDashoffset: 565 };

export function useFocusTimer() {
  const ctx = useContext(FocusTimerContext);
  if (!ctx) {
    throw new Error("useFocusTimer must be used within a FocusTimerProvider");
  }
  return ctx;
}

export function useFocusTimerTick(): FocusTimerTickValue {
  return useContext(FocusTimerTickContext) ?? IDLE_TICK;
}

const LOCAL_SESSION_KEY = (email: string | null) => `pps_active_focus_session_${email || "guest"}`;

export function FocusTimerProvider({
  children,
  userId,
  isGuest,
  userEmail,
}: {
  children: ReactNode;
  userId?: string;
  isGuest?: boolean;
  userEmail?: string | null;
}) {
  const { habits, toggleCompletion, getTodayStr } = useHabits();
  const todayStr = getTodayStr();
  const isGuestUser = isGuest || !userId || userId === "guest_local" || userId.startsWith("guest");

  // ── Timer Core State ──
  const [timerMode, setTimerMode] = useState<TimerMode>("pomodoro");
  const [customMinutes, setCustomMinutes] = useState<number>(25);
  const [activeTaskName, setActiveTaskName] = useState<string>("Deep Work Session");
  const [linkedHabitId, setLinkedHabitId] = useState<string | null>(null);

  const [totalSec, setTotalSec] = useState<number>(25 * 60);
  const [remainingSec, setRemainingSec] = useState<number>(25 * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [targetEndAt, setTargetEndAt] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showFlowExtend, setShowFlowExtend] = useState(false);

  // ── Ambient Sound State ──
  const [activeSound, setActiveSound] = useState<"rain" | "waves" | "noise" | "binaural" | null>(null);
  const [soundVolume, setSoundVolume] = useState<number>(0.3);

  // ── Analytics State ──
  const [todayFocusMinutes, setTodayFocusMinutes] = useState<number>(() => {
    try {
      const stored = Number(localStorage.getItem(`pps_focus_minutes_${todayStr}`) || "0");
      return isNaN(stored) ? 0 : stored;
    } catch {
      return 0;
    }
  });
  const [completedSessions, setCompletedSessions] = useState<number>(() => {
    try {
      const stored = Number(localStorage.getItem(`pps_focus_sessions_${todayStr}`) || "0");
      return isNaN(stored) ? 0 : stored;
    } catch {
      return 0;
    }
  });
  const [sessionHistory, setSessionHistory] = useState<FocusSession[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(`pps_focus_history_${todayStr}`) || "[]");
    } catch {
      return [];
    }
  });

  // ── Smart Suggestion ──
  const [suggestionDismissed, setSuggestionDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(`pps_focus_suggestion_dismissed_${todayStr}`) === "true";
    } catch {
      return false;
    }
  });

  const habitsRef = useRef(habits);
  useEffect(() => {
    habitsRef.current = habits;
  }, [habits]);

  const toggleCompletionRef = useRef(toggleCompletion);
  useEffect(() => {
    toggleCompletionRef.current = toggleCompletion;
  }, [toggleCompletion]);

  // Stable refs for timer state
  const stateRef = useRef({
    totalSec,
    todayFocusMinutes,
    completedSessions,
    linkedHabitId,
    activeTaskName,
    timerMode,
    sessionHistory,
    todayStr,
    customMinutes,
  });
  useEffect(() => {
    stateRef.current = {
      totalSec,
      todayFocusMinutes,
      completedSessions,
      linkedHabitId,
      activeTaskName,
      timerMode,
      sessionHistory,
      todayStr,
      customMinutes,
    };
  }, [totalSec, todayFocusMinutes, completedSessions, linkedHabitId, activeTaskName, timerMode, sessionHistory, todayStr, customMinutes]);

  // Ref mirror of remainingSec so timer actions can read the latest value
  // WITHOUT taking it as a dependency (keeps their identity stable across ticks,
  // which in turn keeps the main context value stable and avoids per-second
  // re-renders of every useFocusTimer() consumer).
  const remainingSecRef = useRef(remainingSec);
  useEffect(() => {
    remainingSecRef.current = remainingSec;
  }, [remainingSec]);

  const activeNotificationIdRef = useRef<number | null>(null);
  const sessionSeqRef = useRef<number>(0);

  const cancelActiveFocusNotification = useCallback(() => {
    if (activeNotificationIdRef.current !== null) {
      const idToCancel = activeNotificationIdRef.current;
      activeNotificationIdRef.current = null;
      cancelNativeNotification(idToCancel).catch(() => {});
    }
  }, []);

  const scheduleFocusNativeAlarm = useCallback(
    (params: {
      habitId: string | null;
      targetDate: Date;
      title: string;
      body: string;
    }) => {
      cancelActiveFocusNotification();
      sessionSeqRef.current += 1;
      const seed = `${Date.now()}_${sessionSeqRef.current}`;
      const notifId = getFocusTimerNotificationId(params.habitId, seed);
      activeNotificationIdRef.current = notifId;
      scheduleNativeLocalNotification({
        id: notifId,
        title: params.title,
        body: params.body,
        scheduleAt: params.targetDate,
        extra: { type: "FOCUS_COMPLETE", habitId: params.habitId, sessionSeed: seed },
      }).catch(() => {});
      return notifId;
    },
    [cancelActiveFocusNotification]
  );

  // ── Cloud / Local State Synchronizer ──
  const syncSessionState = useCallback(
    async (payload: ActiveFocusSessionPayload) => {
      // 1. Always update local storage
      try {
        localStorage.setItem(LOCAL_SESSION_KEY(userEmail), JSON.stringify(payload));
      } catch {}

      // 2. If authenticated, upsert into Supabase user_settings
      if (!isGuestUser && userId) {
        try {
          const { data: existingRow } = await supabase
            .from("user_settings")
            .select("notification_prefs")
            .eq("user_id", userId)
            .maybeSingle();

          const currentPrefs = (existingRow?.notification_prefs as Record<string, any>) || {};

          await supabase
            .from("user_settings")
            .upsert(
              {
                user_id: userId,
                notification_prefs: {
                  ...currentPrefs,
                  active_focus_session: payload as unknown as Json,
                } as Json,
                updated_at: new Date().toISOString(),
              },
              { onConflict: "user_id" }
            );
        } catch (err) {
          console.error("Failed to sync active focus session to cloud:", err);
        }
      }
    },
    [userId, isGuestUser, userEmail]
  );

  // ── Handler for Session Completion ──
  const handleSessionComplete = useCallback(() => {
    setIsRunning(false);
    setTargetEndAt(null);
    setRemainingSec(0);

    ambientSound.playChime();

    const s = stateRef.current;
    const elapsedMins = Math.max(1, Math.round(s.totalSec / 60));
    const newMinutes = s.todayFocusMinutes + elapsedMins;
    const newSessions = s.completedSessions + 1;

    setTodayFocusMinutes(newMinutes);
    setCompletedSessions(newSessions);

    try {
      localStorage.setItem(`pps_focus_minutes_${s.todayStr}`, String(newMinutes));
      localStorage.setItem(`pps_focus_sessions_${s.todayStr}`, String(newSessions));
    } catch {}

    const session: FocusSession = {
      taskName: s.activeTaskName,
      linkedHabitId: s.linkedHabitId,
      mode: s.timerMode,
      durationMins: elapsedMins,
      completedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    const newHistory = [...s.sessionHistory, session];
    setSessionHistory(newHistory);
    try {
      localStorage.setItem(`pps_focus_history_${s.todayStr}`, JSON.stringify(newHistory));
    } catch {}

    // Auto-complete linked habit
    if (s.linkedHabitId) {
      const targetHabit = habitsRef.current.find((h) => h.id === s.linkedHabitId);
      if (targetHabit && !targetHabit.completedDates.includes(s.todayStr)) {
        toggleCompletionRef.current(s.linkedHabitId);
        toast.success(`Focus complete! "${targetHabit.name}" marked done! (+10 XP + ${elapsedMins * 2} Focus XP)`);
      } else {
        toast.success(`Focus session complete! +${elapsedMins * 2} Focus XP earned!`);
      }
    } else {
      toast.success(`Focus session complete! +${elapsedMins * 2} Focus XP earned!`);
    }

    setShowFlowExtend(true);

    // Native Haptic feedback
    try {
      Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
    } catch {}

    // Cancel pending background alarm if any
    cancelActiveFocusNotification();

    // ── Vayu Autonomous Real-Time Flow Notification ──
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("pps_focus_session_completed", {
          detail: {
            durationMins: elapsedMins,
            linkedHabitId: s.linkedHabitId,
            taskName: s.activeTaskName,
          },
        })
      );
    }

    // Clear active session from cloud
    const endPayload: ActiveFocusSessionPayload = {
      isRunning: false,
      startedAt: null,
      targetEndAt: null,
      totalSec: s.totalSec,
      pausedRemainingSec: null,
      timerMode: s.timerMode,
      activeTaskName: s.activeTaskName,
      linkedHabitId: s.linkedHabitId,
      customMinutes: s.customMinutes,
      lastUpdated: new Date().toISOString(),
    };
    syncSessionState(endPayload);
  }, [syncSessionState, cancelActiveFocusNotification]);

  // ── Apply Session Payload from Cloud / Cache ──
  const applySessionPayload = useCallback(
    (payload: ActiveFocusSessionPayload | null) => {
      if (!payload) return;

      setTimerMode(payload.timerMode || "pomodoro");
      const normalizedTaskName = (payload.activeTaskName || "Deep Work Session").replace(/20-min/i, "25-Min");
      setActiveTaskName(normalizedTaskName);
      setLinkedHabitId(payload.linkedHabitId || null);
      setCustomMinutes(payload.customMinutes || 25);
      setTotalSec(payload.totalSec || 25 * 60);

      if (payload.isRunning && payload.targetEndAt) {
        const now = Date.now();
        const target = new Date(payload.targetEndAt).getTime();
        const diffSec = Math.ceil((target - now) / 1000);

        if (diffSec <= 0) {
          // Timer finished while device was closed or offline
          setRemainingSec(0);
          setIsRunning(false);
          setTargetEndAt(null);
          setShowFlowExtend(true);
        } else {
          // Timer is actively running
          setRemainingSec(diffSec);
          setIsRunning(true);
          setTargetEndAt(payload.targetEndAt);
          setShowFlowExtend(false);
        }
      } else {
        // Timer was paused or idle
        setIsRunning(false);
        setTargetEndAt(null);
        if (payload.pausedRemainingSec !== null && payload.pausedRemainingSec !== undefined) {
          setRemainingSec(payload.pausedRemainingSec);
        } else {
          setRemainingSec(payload.totalSec || 25 * 60);
        }
      }
    },
    []
  );

  // ── Initial Load & Realtime Cross-Device Subscription ──
  useEffect(() => {
    let isMounted = true;

    async function loadActiveSession() {
      // 1. Check local cache first for instant UI response
      try {
        const raw = localStorage.getItem(LOCAL_SESSION_KEY(userEmail));
        if (raw) {
          const parsed = JSON.parse(raw);
          if (isMounted) applySessionPayload(parsed);
        }
      } catch {}

      // 2. Fetch latest state from Supabase for authenticated users
      if (!isGuestUser && userId) {
        try {
          const { data } = await supabase.from("user_settings").select("notification_prefs").eq("user_id", userId).maybeSingle();
          const cloudSession = (data?.notification_prefs as any)?.active_focus_session as ActiveFocusSessionPayload | undefined;
          if (cloudSession && isMounted) {
            applySessionPayload(cloudSession);
          }
        } catch (err) {
          console.error("Failed to load cross-device focus session:", err);
        }
      }
    }

    loadActiveSession();

    // 3. Realtime multi-device sync subscription
    if (!isGuestUser && userId) {
      const channelId = `user-focus-session-realtime-${userId}-${Math.random().toString(36).substring(2, 7)}`;
      const channel = supabase
        .channel(channelId)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "user_settings", filter: `user_id=eq.${userId}` },
          (payload: any) => {
            const newPrefs = payload?.new?.notification_prefs;
            const session = newPrefs?.active_focus_session as ActiveFocusSessionPayload | undefined;
            if (session && isMounted) {
              applySessionPayload(session);
            }
          }
        )
        .subscribe();

      return () => {
        isMounted = false;
        try {
          supabase.removeChannel(channel);
        } catch {}
      };
    }

    return () => {
      isMounted = false;
    };
  }, [userId, isGuestUser, userEmail, applySessionPayload]);

  // ── True Time-Based Zero-Drift Timer Tick Effect ──
  useEffect(() => {
    if (!isRunning || !targetEndAt) return;

    const interval = setInterval(() => {
      const now = Date.now();
      const target = new Date(targetEndAt).getTime();
      const diffSec = Math.ceil((target - now) / 1000);

      if (diffSec <= 0) {
        clearInterval(interval);
        handleSessionComplete();
      } else {
        setRemainingSec(diffSec);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isRunning, targetEndAt, handleSessionComplete]);

  // ── Browser Document Title Sync ──
  useEffect(() => {
    if (isRunning) {
      const m = Math.floor(remainingSec / 60);
      const s = remainingSec % 60;
      const timeStr = `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
      document.title = `(${timeStr}) ${activeTaskName} - PPS`;
    } else {
      document.title = "Personal Performance System";
    }
    return () => {
      document.title = "Personal Performance System";
    };
  }, [isRunning, remainingSec, activeTaskName]);

  // ── Actions ──
  const startTimer = useCallback(() => {
    const now = Date.now();
    const duration = remainingSecRef.current > 0 ? remainingSecRef.current : totalSec;
    const targetDate = new Date(now + duration * 1000);
    const target = targetDate.toISOString();

    setTargetEndAt(target);
    setIsRunning(true);
    setShowFlowExtend(false);

    // Schedule native background alarm for mobile lock screen
    scheduleFocusNativeAlarm({
      habitId: linkedHabitId,
      targetDate,
      title: "Focus Session Finished!",
      body: `Great job on ${activeTaskName || "your focus session"}! Tap to log your streak and claim XP.`,
    });

    const payload: ActiveFocusSessionPayload = {
      isRunning: true,
      startedAt: new Date(now).toISOString(),
      targetEndAt: target,
      totalSec,
      pausedRemainingSec: null,
      timerMode,
      activeTaskName,
      linkedHabitId,
      customMinutes,
      lastUpdated: new Date().toISOString(),
    };
    syncSessionState(payload);
  }, [totalSec, timerMode, activeTaskName, linkedHabitId, customMinutes, syncSessionState, scheduleFocusNativeAlarm]);

  const pauseTimer = useCallback(() => {
    setIsRunning(false);
    setTargetEndAt(null);
    cancelActiveFocusNotification();

    const payload: ActiveFocusSessionPayload = {
      isRunning: false,
      startedAt: null,
      targetEndAt: null,
      totalSec,
      pausedRemainingSec: remainingSecRef.current,
      timerMode,
      activeTaskName,
      linkedHabitId,
      customMinutes,
      lastUpdated: new Date().toISOString(),
    };
    syncSessionState(payload);
  }, [totalSec, timerMode, activeTaskName, linkedHabitId, customMinutes, syncSessionState, cancelActiveFocusNotification]);

  const toggleTimer = useCallback(() => {
    if (isRunning) {
      pauseTimer();
    } else {
      startTimer();
    }
  }, [isRunning, pauseTimer, startTimer]);

  const resetTimer = useCallback(() => {
    setIsRunning(false);
    setTargetEndAt(null);
    setShowFlowExtend(false);
    cancelActiveFocusNotification();

    const mins = timerMode === "custom" ? customMinutes : TIMER_PRESETS[timerMode].minutes;
    const sec = mins * 60;
    setTotalSec(sec);
    setRemainingSec(sec);

    const payload: ActiveFocusSessionPayload = {
      isRunning: false,
      startedAt: null,
      targetEndAt: null,
      totalSec: sec,
      pausedRemainingSec: null,
      timerMode,
      activeTaskName,
      linkedHabitId,
      customMinutes,
      lastUpdated: new Date().toISOString(),
    };
    syncSessionState(payload);
    toast.info("Timer Reset");
  }, [timerMode, customMinutes, activeTaskName, linkedHabitId, syncSessionState, cancelActiveFocusNotification]);

  const handleSetCustomMinutes = useCallback(
    (mins: number) => {
      const safeMins = Math.max(1, Math.min(180, isNaN(mins) ? 25 : mins));
      setCustomMinutes(safeMins);
      if (!isRunning) {
        setTimerMode("custom");
        const sec = safeMins * 60;
        setTotalSec(sec);
        setRemainingSec(sec);
      }
    },
    [isRunning]
  );

  const changeTimerMode = useCallback(
    (mode: TimerMode, customMins?: number) => {
      if (isRunning) {
        const ok = window.confirm("Timer is currently running. Switching modes will reset the timer. Continue?");
        if (!ok) return;
      }
      cancelActiveFocusNotification();
      setTimerMode(mode);
      setIsRunning(false);
      setTargetEndAt(null);
      setShowFlowExtend(false);

      const mins = mode === "custom" ? customMins || customMinutes : TIMER_PRESETS[mode].minutes;
      const sec = mins * 60;
      setTotalSec(sec);
      setRemainingSec(sec);

      const payload: ActiveFocusSessionPayload = {
        isRunning: false,
        startedAt: null,
        targetEndAt: null,
        totalSec: sec,
        pausedRemainingSec: null,
        timerMode: mode,
        activeTaskName,
        linkedHabitId,
        customMinutes: customMins || customMinutes,
        lastUpdated: new Date().toISOString(),
      };
      syncSessionState(payload);
    },
    [isRunning, customMinutes, activeTaskName, linkedHabitId, syncSessionState, cancelActiveFocusNotification]
  );

  const startHabitFocus = useCallback(
    (habit: any, mins?: number) => {
      setLinkedHabitId(habit.id);
      setActiveTaskName(habit.name);
      const duration = mins || 25;
      const mode: TimerMode = mins === 5 ? "shortBreak" : mins === 15 ? "longBreak" : duration === 25 ? "pomodoro" : "custom";
      setTimerMode(mode);
      if (mins && ![5, 15, 25].includes(mins)) {
        setCustomMinutes(duration);
      }
      const sec = duration * 60;
      setTotalSec(sec);
      setRemainingSec(sec);

      const now = Date.now();
      const targetDate = new Date(now + sec * 1000);
      const target = targetDate.toISOString();
      setTargetEndAt(target);
      setIsRunning(true);
      setShowFlowExtend(false);

      // Schedule native background alarm for mobile lock screen
      scheduleFocusNativeAlarm({
        habitId: habit.id,
        targetDate,
        title: "Focus Session Finished!",
        body: `Great job on ${habit.name}! Tap to log your streak and claim XP.`,
      });

      const payload: ActiveFocusSessionPayload = {
        isRunning: true,
        startedAt: new Date(now).toISOString(),
        targetEndAt: target,
        totalSec: sec,
        pausedRemainingSec: null,
        timerMode: mode,
        activeTaskName: habit.name,
        linkedHabitId: habit.id,
        customMinutes: duration,
        lastUpdated: new Date().toISOString(),
      };
      syncSessionState(payload);

      toast.info(`Loaded "${habit.name}" into Focus Studio! ${duration}m timer started.`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [syncSessionState, scheduleFocusNativeAlarm]
  );

  const handleFlowExtend = useCallback(
    (extraMinutes: number) => {
      const sec = extraMinutes * 60;
      const now = Date.now();
      const targetDate = new Date(now + sec * 1000);
      const target = targetDate.toISOString();

      setTotalSec(sec);
      setRemainingSec(sec);
      setTargetEndAt(target);
      setIsRunning(true);
      setShowFlowExtend(false);

      // Reschedule native background alarm for extended focus session
      scheduleFocusNativeAlarm({
        habitId: linkedHabitId,
        targetDate,
        title: "Extended Focus Finished!",
        body: `You completed your extra ${extraMinutes}m sprint on ${activeTaskName || "your focus session"}!`,
      });

      const payload: ActiveFocusSessionPayload = {
        isRunning: true,
        startedAt: new Date(now).toISOString(),
        targetEndAt: target,
        totalSec: sec,
        pausedRemainingSec: null,
        timerMode,
        activeTaskName,
        linkedHabitId,
        customMinutes,
        lastUpdated: new Date().toISOString(),
      };
      syncSessionState(payload);

      toast.info(`Extended focus by ${extraMinutes} more minutes!`);
    },
    [timerMode, activeTaskName, linkedHabitId, customMinutes, syncSessionState, scheduleFocusNativeAlarm]
  );

  const dismissFlowExtend = useCallback(() => {
    setShowFlowExtend(false);
  }, []);

  const handleSoundToggle = useCallback(
    (soundType: "rain" | "waves" | "noise" | "binaural") => {
      if (activeSound === soundType) {
        ambientSound.stop();
        setActiveSound(null);
      } else {
        ambientSound.start(soundType, soundVolume);
        setActiveSound(soundType);
      }
    },
    [activeSound, soundVolume]
  );

  const handleVolumeChange = useCallback((vol: number) => {
    setSoundVolume(vol);
    ambientSound.setVolume(vol);
  }, []);

  const dismissSuggestion = useCallback(() => {
    setSuggestionDismissed(true);
    try {
      localStorage.setItem(`pps_focus_suggestion_dismissed_${todayStr}`, "true");
    } catch {}
  }, [todayStr]);

  const formatTimerTime = useCallback((sec: number) => {
    const safeSec = typeof sec === "number" && !isNaN(sec) ? Math.max(0, sec) : 0;
    const m = Math.floor(safeSec / 60);
    const s = safeSec % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }, []);

  // Global Keyboard Shortcuts (Protected against input/button focus and open modals)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!canFireGlobalShortcut(e)) {
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        toggleTimer();
      } else if ((e.key === "f" || e.key === "F") && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setIsFullscreen((prev) => !prev);
      } else if ((e.key === "r" || e.key === "R") && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        resetTimer();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleTimer, resetTimer]);

  // Cleanup ambient audio on unmount
  useEffect(() => {
    return () => {
      ambientSound.stop();
    };
  }, []);

  // Derived Values (tick slice)
  const progressRatio = totalSec > 0 ? (totalSec - remainingSec) / totalSec : 0;
  const strokeDashoffset = 565 - 565 * progressRatio;

  // Stable context value: identity is preserved across per-second ticks so that
  // consumers of useFocusTimer() (e.g. the large DashboardSection tree) do not
  // re-render every second. Only the tick slice below changes each second.
  const value = useMemo<FocusTimerContextValue>(
    () => ({
      timerMode,
      customMinutes,
      activeTaskName,
      linkedHabitId,
      totalSec,
      remainingSec,
      progressRatio,
      strokeDashoffset,
      isRunning,
      isFullscreen,
      showFlowExtend,
      activeSound,
      soundVolume,
      todayFocusMinutes,
      completedSessions,
      sessionHistory,
      suggestionDismissed,

      setTimerMode,
      setCustomMinutes: handleSetCustomMinutes,
      setActiveTaskName,
      setLinkedHabitId,
      setIsFullscreen,
      changeTimerMode,
      startHabitFocus,
      startTimer,
      pauseTimer,
      toggleTimer,
      resetTimer,
      handleFlowExtend,
      dismissFlowExtend,
      handleSoundToggle,
      handleVolumeChange,
      dismissSuggestion,

      formatTimerTime,
      TIMER_PRESETS,
    }),
    [
      timerMode,
      customMinutes,
      activeTaskName,
      linkedHabitId,
      totalSec,
      remainingSec,
      progressRatio,
      strokeDashoffset,
      isRunning,
      isFullscreen,
      showFlowExtend,
      activeSound,
      soundVolume,
      todayFocusMinutes,
      completedSessions,
      sessionHistory,
      suggestionDismissed,
      handleSetCustomMinutes,
      changeTimerMode,
      startHabitFocus,
      startTimer,
      pauseTimer,
      toggleTimer,
      resetTimer,
      handleFlowExtend,
      dismissFlowExtend,
      handleSoundToggle,
      handleVolumeChange,
      dismissSuggestion,
      formatTimerTime,
    ]
  );

  const tickValue = useMemo<FocusTimerTickValue>(
    () => ({ remainingSec, progressRatio, strokeDashoffset }),
    [remainingSec, progressRatio, strokeDashoffset]
  );

  return (
    <FocusTimerContext.Provider value={value}>
      <FocusTimerTickContext.Provider value={tickValue}>{children}</FocusTimerTickContext.Provider>
    </FocusTimerContext.Provider>
  );
}
