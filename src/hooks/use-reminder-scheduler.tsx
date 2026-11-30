import { useEffect, useRef } from "react";
import { useReminders, useOptionalReminders, Reminder } from "@/hooks/use-reminders";
import { useHabits } from "@/hooks/use-habits";
import { useNotifications } from "@/hooks/use-notifications";
import { isNotificationCategoryEnabled, useOptionalUserSettings } from "@/hooks/use-user-settings";
import {
  getDeterministicNotificationId,
  initNativeNotificationListeners,
  initNativeNotifications,
  isNativeMobile,
  scheduleNativeLocalNotification,
} from "@/lib/native-notifications";
import { toast } from "sonner";

/**
 * Evaluates whether a reminder's repeat pattern allows firing on `now`.
 */
export function shouldFireReminderOnDate(reminder: Reminder, now: Date): boolean {
  const repeat = (reminder.repeat || "Daily").trim().toLowerCase();

  if (repeat === "one-time") {
    if (reminder.lastTriggeredAt) return false;
    try {
      if (localStorage.getItem(`pps_onetime_fired_${reminder.id}`) === "true") {
        return false;
      }
    } catch {
      // Ignore storage read issues
    }
    return true;
  }

  if (repeat === "weekly") {
    if (!reminder.createdAt) return true;
    const created = new Date(reminder.createdAt);
    if (Number.isNaN(created.getTime())) return true;
    return now.getDay() === created.getDay();
  }

  if (repeat === "monthly") {
    if (!reminder.createdAt) return true;
    const created = new Date(reminder.createdAt);
    if (Number.isNaN(created.getTime())) return true;
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const targetDay = Math.min(created.getDate(), daysInMonth);
    return now.getDate() === targetDay;
  }

  return true;
}

/**
 * Checks whether a reminder is currently suppressed by an active snooze window
 * or whether a expired snooze alarm is due to fire now.
 */
export function evaluateReminderSnooze(
  reminder: Reminder,
  nowMs: number
): { snoozed: boolean; snoozeDueNow: boolean } {
  if (!reminder.snoozedUntil) {
    return { snoozed: false, snoozeDueNow: false };
  }
  const snoozeMs = Date.parse(reminder.snoozedUntil);
  if (Number.isNaN(snoozeMs)) {
    return { snoozed: false, snoozeDueNow: false };
  }
  if (nowMs < snoozeMs) {
    return { snoozed: true, snoozeDueNow: false };
  }
  const lastTriggeredMs = reminder.lastTriggeredAt ? Date.parse(reminder.lastTriggeredAt) : NaN;
  const alreadyFiredAfterSnooze = !Number.isNaN(lastTriggeredMs) && lastTriggeredMs >= snoozeMs;
  const withinCatchUpWindow = nowMs - snoozeMs <= 5 * 60_000;
  return {
    snoozed: false,
    snoozeDueNow: !alreadyFiredAfterSnooze && withinCatchUpWindow,
  };
}

function buildTodayDateForHHMM(hhmm: string, now: Date): Date | null {
  const parts = hhmm.split(":");
  if (parts.length < 2) return null;
  const hh = Number(parts[0]);
  const mm = Number(parts[1]);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return null;
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0, 0);
  return target;
}

/**
 * In-app + native reminder scheduler.
 *
 * - Evaluates user reminders (Daily / Weekly / Monthly / One-time) and persistent snoozedUntil state
 * - Evaluates habit start/end alarms for uncompleted due habits
 * - Persists lastTriggeredAt after each trigger
 * - Generates deterministic collision-free notification IDs
 * - Pre-schedules upcoming native notifications on mobile so alerts fire even when closed
 * - Respects notification category preferences and delivery channels
 */
export function useReminderScheduler() {
  const optionalReminders = useOptionalReminders();
  const fallbackReminders = useReminders();
  const remindersCtx = optionalReminders || fallbackReminders;
  const { reminders } = remindersCtx;
  const markReminderTriggered = remindersCtx.markReminderTriggered;

  const { habits, getTodayStr, isHabitDueToday } = useHabits();
  const { addNotification } = useNotifications();
  const userSettings = useOptionalUserSettings()?.settings;

  const remindersRef = useRef(reminders);
  const habitsRef = useRef(habits);
  const getTodayStrRef = useRef(getTodayStr);
  const isHabitDueTodayRef = useRef(isHabitDueToday);
  const addNotificationRef = useRef(addNotification);
  const markReminderTriggeredRef = useRef(markReminderTriggered);
  const prefsRef = useRef(userSettings?.notificationPrefs);

  remindersRef.current = reminders;
  habitsRef.current = habits;
  getTodayStrRef.current = getTodayStr;
  isHabitDueTodayRef.current = isHabitDueToday;
  addNotificationRef.current = addNotification;
  markReminderTriggeredRef.current = markReminderTriggered;
  prefsRef.current = userSettings?.notificationPrefs;

  // Deduplication guards across interval ticks
  const firedTodayRef = useRef<Set<string>>(new Set());
  const prescheduledNativeKeysRef = useRef<Set<string>>(new Set());
  const lastDateRef = useRef<string>("");

  // Pre-schedule future same-day notifications on Capacitor Android/iOS so closed-app alarms still fire
  useEffect(() => {
    if (!isNativeMobile()) return;

    const now = new Date();
    const todayStr = getTodayStrRef.current();
    const prefs = prefsRef.current;

    for (const r of reminders) {
      if (!r.enabled || r.channel === "email") continue;
      if (!shouldFireReminderOnDate(r, now)) continue;
      const { snoozed } = evaluateReminderSnooze(r, now.getTime());
      if (snoozed) continue;

      const category = r.deliveryType === "alarm" ? "alarm" : "reminder";
      if (!isNotificationCategoryEnabled(prefs, category)) continue;

      const rTime = (r.time || "").slice(0, 5);
      const targetAt = buildTodayDateForHHMM(rTime, now);
      if (!targetAt || targetAt.getTime() <= now.getTime()) continue;

      const key = `reminder_${r.id}_${todayStr}_${rTime}`;
      if (prescheduledNativeKeysRef.current.has(key)) continue;
      prescheduledNativeKeysRef.current.add(key);

      const habitName = r.habitId
        ? habits.find((h) => h.id === r.habitId)?.name
        : null;
      const isAlarm = r.deliveryType === "alarm";

      scheduleNativeLocalNotification({
        id: getDeterministicNotificationId(`reminder_${r.id}_${todayStr}`),
        title: isAlarm ? "⏰ Habit Alarm!" : "🔔 Reminder",
        body: isAlarm && habitName ? `Time to complete "${habitName}"` : r.label,
        scheduleAt: targetAt,
        extra: {
          reminderId: r.id,
          habitId: r.habitId || undefined,
          type: isAlarm ? "alarm" : "reminder",
        },
      }).catch(() => {});
    }

    for (const habit of habits) {
      if (habit.archived) continue;
      if (!isHabitDueTodayRef.current(habit)) continue;
      if (habit.completedDates.includes(todayStr)) continue;

      if (habit.startAlarm && habit.startTime && isNotificationCategoryEnabled(prefs, "reminder")) {
        const st = (habit.startTime || "").slice(0, 5);
        const startAt = buildTodayDateForHHMM(st, now);
        if (startAt && startAt.getTime() > now.getTime()) {
          const key = `habit_${habit.id}_start_${todayStr}_${st}`;
          if (!prescheduledNativeKeysRef.current.has(key)) {
            prescheduledNativeKeysRef.current.add(key);
            scheduleNativeLocalNotification({
              id: getDeterministicNotificationId(`habit_${habit.id}_start_${todayStr}`),
              title: "🟢 Time to Start!",
              body: `Time to start "${habit.name}"`,
              scheduleAt: startAt,
              extra: { habitId: habit.id, type: "start" },
            }).catch(() => {});
          }
        }
      }

      if (habit.endAlarm && habit.endTime && isNotificationCategoryEnabled(prefs, "alarm")) {
        const et = (habit.endTime || "").slice(0, 5);
        const endAt = buildTodayDateForHHMM(et, now);
        if (endAt && endAt.getTime() > now.getTime()) {
          const key = `habit_${habit.id}_end_${todayStr}_${et}`;
          if (!prescheduledNativeKeysRef.current.has(key)) {
            prescheduledNativeKeysRef.current.add(key);
            scheduleNativeLocalNotification({
              id: getDeterministicNotificationId(`habit_${habit.id}_end_${todayStr}`),
              title: "🔴 Time's Up!",
              body: `Deadline reached for "${habit.name}" — complete it now!`,
              scheduleAt: endAt,
              extra: { habitId: habit.id, type: "end" },
            }).catch(() => {});
          }
        }
      }
    }
  }, [reminders, habits, userSettings?.notificationPrefs]);

  useEffect(() => {
    const check = () => {
      try {
        const now = new Date();
        const nowMs = now.getTime();
        const hh = String(now.getHours()).padStart(2, "0");
        const mm = String(now.getMinutes()).padStart(2, "0");
        const currentTime = `${hh}:${mm}`;
        const todayStr = getTodayStrRef.current();
        const prefs = prefsRef.current;

        if (lastDateRef.current !== todayStr) {
          firedTodayRef.current.clear();
          prescheduledNativeKeysRef.current.clear();
          lastDateRef.current = todayStr;
        }

        // ── 1. User-created reminders ──────────────────────────────
        for (const r of remindersRef.current) {
          if (!r.enabled) continue;
          if (r.channel === "email") continue; // email handled server-side

          const { snoozed, snoozeDueNow } = evaluateReminderSnooze(r, nowMs);
          if (snoozed) continue;

          const rTime = (r.time || "").slice(0, 5);
          const timeMatches = rTime === currentTime;
          if (!timeMatches && !snoozeDueNow) continue;

          if (!snoozeDueNow && !shouldFireReminderOnDate(r, now)) {
            continue;
          }

          const fireKey = snoozeDueNow ? `reminder_snooze_${r.id}_${r.snoozedUntil}` : `reminder_${r.id}_${todayStr}`;
          if (firedTodayRef.current.has(fireKey)) continue;

          // Also prevent duplicate re-fire within the same minute across page refreshes
          if (!snoozeDueNow && r.lastTriggeredAt) {
            const lastMs = Date.parse(r.lastTriggeredAt);
            if (!Number.isNaN(lastMs) && nowMs - lastMs < 60_000) {
              continue;
            }
          }

          // Skip if linked habit is already completed today
          if (r.habitId) {
            const linked = habitsRef.current.find((h) => h.id === r.habitId);
            if (linked?.completedDates.includes(todayStr)) continue;
          }

          const isAlarm = r.deliveryType === "alarm";
          const category = isAlarm ? "alarm" : "reminder";
          if (!isNotificationCategoryEnabled(prefs, category)) continue;

          firedTodayRef.current.add(fireKey);

          if ((r.repeat || "").toLowerCase() === "one-time") {
            try {
              localStorage.setItem(`pps_onetime_fired_${r.id}`, "true");
            } catch {
              /* localStorage unavailable */
            }
          }

          markReminderTriggeredRef.current?.(r.id, now.toISOString()).catch(() => {});

          const habitName = r.habitId
            ? habitsRef.current.find((h) => h.id === r.habitId)?.name
            : null;
          const nativeId = getDeterministicNotificationId(
            snoozeDueNow ? `reminder_${r.id}_snooze` : `reminder_${r.id}_${todayStr}`
          );
          const title = isAlarm ? "⏰ Habit Alarm!" : "🔔 Reminder";
          const body = isAlarm && habitName ? `Time to complete "${habitName}"` : r.label;
          const preKey = `reminder_${r.id}_${todayStr}_${rTime}`;
          const alreadyPreScheduled = prescheduledNativeKeysRef.current.has(preKey);

          const deliverToastAndInApp = () => {
            addNotificationRef.current({
              type: category,
              title,
              message: body,
              icon: isAlarm ? "alarm-clock" : "bell",
              actionPayload: {
                section: r.habitId ? "dashboard" : "reminders",
                habitId: r.habitId || undefined,
                reminderId: r.id,
              },
            });
            if (!isAlarm) {
              toast.info(r.label, {
                description: snoozeDueNow ? "Snoozed reminder" : "Scheduled reminder",
                duration: 8000,
              });
            }
          };

          if (r.channel === "push") {
            if (!alreadyPreScheduled) {
              scheduleNativeLocalNotification({
                id: nativeId,
                title,
                body,
                extra: { reminderId: r.id, habitId: r.habitId || undefined, type: category },
                onFallback: deliverToastAndInApp,
              }).then((delivered) => {
                if (delivered) {
                  // Record in bell history quietly without double toast
                  addNotificationRef.current({
                    type: category,
                    title,
                    message: body,
                    icon: isAlarm ? "alarm-clock" : "bell",
                    actionPayload: {
                      section: r.habitId ? "dashboard" : "reminders",
                      habitId: r.habitId || undefined,
                      reminderId: r.id,
                    },
                  });
                }
              }).catch(() => {
                deliverToastAndInApp();
              });
            }
          } else {
            deliverToastAndInApp();
            if (!alreadyPreScheduled) {
              scheduleNativeLocalNotification({
                id: nativeId,
                title,
                body,
                extra: { reminderId: r.id, habitId: r.habitId || undefined, type: category },
              }).catch(() => {});
            }
          }
        }

        // ── 2. Habit-level start/end time alerts ───────────────────
        for (const habit of habitsRef.current) {
          if (habit.archived) continue;
          if (!isHabitDueTodayRef.current(habit)) continue;
          if (habit.completedDates.includes(todayStr)) continue;

          // Start time alert → gentle notification
          if (habit.startAlarm && habit.startTime && isNotificationCategoryEnabled(prefs, "reminder")) {
            const st = (habit.startTime || "").slice(0, 5);
            if (st === currentTime) {
              const fk = `start_${habit.id}_${todayStr}`;
              if (!firedTodayRef.current.has(fk)) {
                firedTodayRef.current.add(fk);
                addNotificationRef.current({
                  type: "reminder",
                  title: "🟢 Time to Start!",
                  message: `Time to start "${habit.name}"`,
                  icon: "play",
                  actionPayload: { section: "dashboard", habitId: habit.id },
                });
                toast.info(`Time to start: ${habit.name}`, {
                  description: "Habit start time reached",
                  duration: 8000,
                });
                const preKey = `habit_${habit.id}_start_${todayStr}_${st}`;
                if (!prescheduledNativeKeysRef.current.has(preKey)) {
                  scheduleNativeLocalNotification({
                    id: getDeterministicNotificationId(`habit_${habit.id}_start_${todayStr}`),
                    title: "🟢 Time to Start!",
                    body: `Time to start "${habit.name}"`,
                    extra: { habitId: habit.id, type: "start" },
                  }).catch(() => {});
                }
              }
            }
          }

          // End time alert → urgent alarm (triggers AlarmOverlay)
          if (habit.endAlarm && habit.endTime && isNotificationCategoryEnabled(prefs, "alarm")) {
            const et = (habit.endTime || "").slice(0, 5);
            if (et === currentTime) {
              const fk = `end_${habit.id}_${todayStr}`;
              if (!firedTodayRef.current.has(fk)) {
                firedTodayRef.current.add(fk);
                addNotificationRef.current({
                  type: "alarm",
                  title: "🔴 Time's Up!",
                  message: `Deadline reached for "${habit.name}" — complete it now!`,
                  icon: "alarm-clock",
                  priority: "urgent",
                  actionPayload: { section: "dashboard", habitId: habit.id },
                });
                toast.warning(`Time's up: ${habit.name}`, {
                  description: "Habit end time reached — complete it now!",
                  duration: 10000,
                });
                const preKey = `habit_${habit.id}_end_${todayStr}_${et}`;
                if (!prescheduledNativeKeysRef.current.has(preKey)) {
                  scheduleNativeLocalNotification({
                    id: getDeterministicNotificationId(`habit_${habit.id}_end_${todayStr}`),
                    title: "🔴 Time's Up!",
                    body: `Deadline reached for "${habit.name}" — complete it now!`,
                    extra: { habitId: habit.id, type: "end" },
                  }).catch(() => {});
                }
              }
            }
          }
        }
      } catch {
        // Guard interval against unexpected runtime errors
      }
    };

    initNativeNotifications();
    initNativeNotificationListeners((extra) => {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("pps_notification_tap", { detail: extra }));
      }
    });

    check();
    const interval = setInterval(check, 10_000);
    return () => {
      clearInterval(interval);
    };
  }, []);
}
