import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, renderHook, act, screen, fireEvent } from "@testing-library/react";

const {
  mockScheduleNative,
  mockCancelNative,
  mockReqNativePerms,
  mockInitListeners,
} = vi.hoisted(() => ({
  mockScheduleNative: vi.fn((_params?: any) => Promise.resolve(true)),
  mockCancelNative: vi.fn((_id?: number) => Promise.resolve(true)),
  mockReqNativePerms: vi.fn(() => Promise.resolve(true)),
  mockInitListeners: vi.fn((_cb?: (extra: any) => void) => {}),
}));

vi.mock("@/lib/native-notifications", async () => {
  const actual = await vi.importActual<typeof import("@/lib/native-notifications")>(
    "@/lib/native-notifications"
  );
  return {
    ...actual,
    scheduleNativeLocalNotification: mockScheduleNative,
    cancelNativeNotification: mockCancelNative,
    requestNativeNotificationPermissions: mockReqNativePerms,
    initNativeNotificationListeners: mockInitListeners,
  };
});

vi.mock("@/lib/ambient-sound", () => ({
  ambientSound: {
    start: vi.fn(),
    stop: vi.fn(),
    setVolume: vi.fn(),
    playChime: vi.fn(),
  },
}));

vi.mock("@capacitor/haptics", () => ({
  Haptics: { impact: vi.fn(async () => {}) },
  ImpactStyle: { Medium: "MEDIUM" },
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  },
}));

const mockToggleCompletion = vi.fn(async () => {});
vi.mock("@/hooks/use-habits", () => ({
  useHabits: () => ({
    habits: [
      {
        id: "habit-1",
        name: "Deep Coding",
        completedDates: [],
        startTime: "09:00",
        endTime: "10:00",
        startAlarm: true,
        endAlarm: true,
        frequency: "Daily",
      },
      {
        id: "habit-2",
        name: "System Design",
        completedDates: [],
        startTime: "14:00",
        endTime: "15:00",
        startAlarm: false,
        endAlarm: false,
        frequency: "Daily",
      },
    ],
    toggleCompletion: mockToggleCompletion,
    getTodayStr: () => "2026-11-30",
    isHabitDueToday: () => true,
  }),
}));

import { shouldFireReminderOnDate, evaluateReminderSnooze, useReminderScheduler } from "../use-reminder-scheduler";
import { RemindersProvider, useReminders, type Reminder } from "../use-reminders";
import { FocusTimerProvider, useFocusTimer, getFocusTimerNotificationId } from "../use-focus-timer";
import {
  UserSettingsProvider,
  isNotificationCategoryEnabled,
  type NotificationPrefs,
} from "../use-user-settings";
import { NotificationProvider, useNotifications } from "../use-notifications";
import { AutomationTab } from "@/components/settings/AutomationTab";
import { NotificationDropdown } from "@/components/dashboard/NotificationDropdown";

describe("Notification, Reminder, Habit & Focus Timer Perfection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  describe("Repeat patterns and snooze evaluation", () => {
    const baseReminder: Reminder = {
      id: "rem-1",
      label: "Review Notes",
      time: "10:00",
      repeat: "Daily",
      enabled: true,
      habitId: null,
      channel: "in_app",
      deliveryType: "alarm",
      snoozedUntil: null,
      lastTriggeredAt: null,
      createdAt: "2026-11-30T09:00:00.000Z", // Monday (UTC/local check uses local getDay/getDate)
    };

    it("evaluates Weekly reminders only on matching weekday and Monthly with Feb clamp", () => {
      const createdMonday = new Date(2026, 10, 30, 9, 0, 0); // Mon Nov 30 2026
      const weekly: Reminder = {
        ...baseReminder,
        repeat: "Weekly",
        createdAt: createdMonday.toISOString(),
      };
      expect(shouldFireReminderOnDate(weekly, new Date(2026, 11, 7, 10, 0))).toBe(true); // Next Monday Dec 7
      expect(shouldFireReminderOnDate(weekly, new Date(2026, 11, 8, 10, 0))).toBe(false); // Tuesday Dec 8

      const createdJan31 = new Date(2026, 0, 31, 9, 0, 0); // Jan 31
      const monthly: Reminder = {
        ...baseReminder,
        repeat: "Monthly",
        createdAt: createdJan31.toISOString(),
      };
      expect(shouldFireReminderOnDate(monthly, new Date(2026, 1, 28, 10, 0))).toBe(true); // Clamped to Feb 28
      expect(shouldFireReminderOnDate(monthly, new Date(2026, 1, 27, 10, 0))).toBe(false);
    });

    it("evaluates One-time reminders only until lastTriggeredAt is recorded", () => {
      const oneTime: Reminder = {
        ...baseReminder,
        repeat: "One-time",
        lastTriggeredAt: null,
      };
      expect(shouldFireReminderOnDate(oneTime, new Date(2026, 10, 30, 10, 0))).toBe(true);

      const triggered: Reminder = {
        ...oneTime,
        lastTriggeredAt: "2026-11-30T10:00:05.000Z",
      };
      expect(shouldFireReminderOnDate(triggered, new Date(2026, 10, 30, 10, 0))).toBe(false);
    });

    it("suppresses alarms during active snooze and triggers once inside expiry catch-up window", () => {
      const now = 1_800_000_000_000;
      const futureSnooze: Reminder = {
        ...baseReminder,
        snoozedUntil: new Date(now + 120_000).toISOString(),
      };
      expect(evaluateReminderSnooze(futureSnooze, now)).toEqual({ snoozed: true, snoozeDueNow: false });

      const dueSnooze: Reminder = {
        ...baseReminder,
        snoozedUntil: new Date(now - 30_000).toISOString(),
      };
      expect(evaluateReminderSnooze(dueSnooze, now)).toEqual({ snoozed: false, snoozeDueNow: true });

      const staleSnooze: Reminder = {
        ...baseReminder,
        snoozedUntil: new Date(now - 10 * 60_000).toISOString(),
      };
      expect(evaluateReminderSnooze(staleSnooze, now)).toEqual({ snoozed: false, snoozeDueNow: false });
    });
  });

  describe("Persistent reminder snooze & trigger bookkeeping", () => {
    it("persists snoozedUntil in localStorage and clears it when markReminderTriggered runs", async () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <RemindersProvider userId="guest_local" userEmail="guest" isGuest={true}>
          {children}
        </RemindersProvider>
      );

      const { result } = renderHook(() => useReminders(), { wrapper });

      await act(async () => {
        await result.current.addReminder("Morning Stretch", "08:00", "Daily", "habit-1", "in_app", "alarm");
      });

      const createdId = result.current.reminders[0].id;
      await act(async () => {
        const err = await result.current.snoozeReminder(createdId, 15);
        expect(err).toBeNull();
      });

      expect(result.current.reminders[0].snoozedUntil).toBeTruthy();
      expect(mockCancelNative).toHaveBeenCalledTimes(1);
      expect(mockScheduleNative).toHaveBeenCalledTimes(1);

      const persisted = JSON.parse(localStorage.getItem("reminders_guest_local") || "[]");
      expect(persisted[0].snoozedUntil).toBeTruthy();

      await act(async () => {
        await result.current.markReminderTriggered(createdId, "2026-11-30T08:15:00.000Z");
      });

      expect(result.current.reminders[0].snoozedUntil).toBeNull();
      expect(result.current.reminders[0].lastTriggeredAt).toBe("2026-11-30T08:15:00.000Z");
    });
  });

  describe("Dynamic Focus Timer notification IDs", () => {
    it("generates distinct deterministic IDs per habit and avoids legacy ID 9001", () => {
      const id1 = getFocusTimerNotificationId("habit-1", "seed-a");
      const id2 = getFocusTimerNotificationId("habit-2", "seed-a");
      const id3 = getFocusTimerNotificationId("habit-1", "seed-b");
      expect(id1).not.toBe(9001);
      expect(id2).not.toBe(9001);
      expect(new Set([id1, id2, id3]).size).toBe(3);
    });

    it("schedules unique native IDs on startHabitFocus & handleFlowExtend and cancels on pause", async () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <FocusTimerProvider userId="guest_local" userEmail="guest" isGuest={true}>
          {children}
        </FocusTimerProvider>
      );

      const { result } = renderHook(() => useFocusTimer(), { wrapper });

      await act(async () => {
        result.current.startHabitFocus({ id: "habit-1", name: "Deep Coding" }, 25);
      });
      const firstId = mockScheduleNative.mock.calls[0][0].id;
      expect(firstId).not.toBe(9001);

      await act(async () => {
        result.current.startHabitFocus({ id: "habit-2", name: "System Design" }, 30);
      });
      expect(mockCancelNative).toHaveBeenCalledWith(firstId);
      const secondId = mockScheduleNative.mock.calls[1][0].id;
      expect(secondId).not.toBe(firstId);

      await act(async () => {
        result.current.handleFlowExtend(10);
      });
      expect(mockCancelNative).toHaveBeenCalledWith(secondId);
      const thirdId = mockScheduleNative.mock.calls[2][0].id;
      expect(thirdId).not.toBe(secondId);

      await act(async () => {
        result.current.pauseTimer();
      });
      expect(mockCancelNative).toHaveBeenCalledWith(thirdId);
    });
  });

  describe("Per-category notification filtering and AutomationTab UI", () => {
    it("respects category preferences in isNotificationCategoryEnabled and NotificationProvider", async () => {
      const prefs: NotificationPrefs = {
        email: true,
        push: true,
        types: { curfew: false, alarm: true },
      };
      expect(isNotificationCategoryEnabled(prefs, "curfew")).toBe(false);
      expect(isNotificationCategoryEnabled(prefs, "alarm")).toBe(true);
      expect(isNotificationCategoryEnabled(prefs, "streak")).toBe(true);

      localStorage.setItem(
        "pps_settings_guest",
        JSON.stringify({
          theme: "system",
          onboardingCompleted: true,
          notificationPrefs: {
            email: true,
            push: true,
            types: { curfew: false, reminder: true },
          },
          ritualLastDone: null,
          identityClass: null,
          defaultReminderSettings: { repeat: "Daily", channel: "in_app", deliveryType: "alarm" },
          autoStreakFreeze: true,
        })
      );

      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <UserSettingsProvider userId="guest_local" isGuest={true}>
          <NotificationProvider userId="guest_local" userEmail="guest" isGuest={true}>
            {children}
          </NotificationProvider>
        </UserSettingsProvider>
      );

      const { result } = renderHook(() => useNotifications(), { wrapper });

      await act(async () => {
        result.current.addNotification({
          type: "curfew",
          title: "Curfew",
          message: "Muted notification",
          icon: "moon",
        });
        result.current.addNotification({
          type: "reminder",
          title: "Allowed",
          message: "Active reminder",
          icon: "bell",
        });
      });

      expect(result.current.notifications.some((n) => n.type === "curfew")).toBe(false);
      expect(result.current.notifications.some((n) => n.type === "reminder")).toBe(true);
    });

    it("renders all 7 category switches in AutomationTab and merges toggled types cleanly", async () => {
      const updateSettings = vi.fn(async () => {});
      render(
        <AutomationTab
          settings={{
            theme: "dark",
            onboardingCompleted: true,
            notificationPrefs: {
              email: true,
              push: true,
              types: { reminder: true, alarm: true, streak: true },
            },
            ritualLastDone: null,
            identityClass: null,
            defaultReminderSettings: { repeat: "Daily", channel: "in_app", deliveryType: "alarm" },
            autoStreakFreeze: false,
          }}
          updateSettings={updateSettings}
          onTestAlarmTone={vi.fn()}
        />
      );

      expect(screen.getByTestId("notification-category-prefs")).toBeInTheDocument();
      const alarmSwitch = screen.getByRole("switch", { name: "Habit & Timer Alarms" });
      expect(alarmSwitch).toHaveAttribute("aria-checked", "true");

      await act(async () => {
        fireEvent.click(alarmSwitch);
      });

      expect(updateSettings).toHaveBeenCalledWith({
        notificationPrefs: expect.objectContaining({
          email: true,
          push: true,
          types: expect.objectContaining({
            reminder: true,
            streak: true,
            alarm: false,
          }),
        }),
      });
    });
  });

  describe("Scheduler channel semantics, tap routing, and NotificationDropdown callback", () => {
    it("skips email-only reminders, triggers push fallback when native fails, and dispatches pps_notification_tap", async () => {
      vi.useFakeTimers();
      try {
        vi.setSystemTime(new Date(2026, 10, 30, 11, 15, 0));

        localStorage.setItem(
          "reminders_guest_local",
          JSON.stringify([
            {
              id: "r-email",
              label: "Daily Email Digest",
              time: "11:15",
              repeat: "Daily",
              enabled: true,
              habitId: null,
              channel: "email",
              deliveryType: "alarm",
              snoozedUntil: null,
              lastTriggeredAt: null,
              createdAt: "2026-11-01T00:00:00.000Z",
            },
            {
              id: "r-push",
              label: "Push Hydrate Alert",
              time: "11:15",
              repeat: "Daily",
              enabled: true,
              habitId: null,
              channel: "push",
              deliveryType: "alarm",
              snoozedUntil: null,
              lastTriggeredAt: null,
              createdAt: "2026-11-01T00:00:00.000Z",
            },
          ])
        );

        mockScheduleNative.mockImplementation(async (params: any) => {
          params?.onFallback?.();
          return false;
        });

        const tapEvents: any[] = [];
        const onTap = (e: Event) => tapEvents.push((e as CustomEvent).detail);
        window.addEventListener("pps_notification_tap", onTap);

        const wrapper = ({ children }: { children: React.ReactNode }) => (
          <UserSettingsProvider userId="guest_local" isGuest={true}>
            <RemindersProvider userId="guest_local" userEmail="guest" isGuest={true}>
              <NotificationProvider userId="guest_local" userEmail="guest" isGuest={true}>
                {children}
              </NotificationProvider>
            </RemindersProvider>
          </UserSettingsProvider>
        );

        const { result } = renderHook(
          () => {
            useReminderScheduler();
            return useNotifications();
          },
          { wrapper }
        );

        await act(async () => {
          await vi.advanceTimersByTimeAsync(10_500);
          await Promise.resolve();
          await Promise.resolve();
        });

        // Email-only reminder is NOT fired in-app; push reminder falls back to in-app alarm
        const messages = result.current.notifications.map((n) => n.message).join(" | ");
        expect(messages).not.toContain("Daily Email Digest");
        expect(messages).toContain("Push Hydrate Alert");

        // Native tap callback dispatches pps_notification_tap custom event
        expect(mockInitListeners).toHaveBeenCalledTimes(1);
        const registeredTapCb = mockInitListeners.mock.calls[0][0];
        registeredTapCb({ type: "alarm", habitId: "habit-1", reminderId: "r-push" });
        expect(tapEvents).toEqual([{ type: "alarm", habitId: "habit-1", reminderId: "r-push" }]);

        window.removeEventListener("pps_notification_tap", onTap);
      } finally {
        vi.useRealTimers();
      }
    });

    it("invokes both onMarkRead and onSelectNotification when a NotificationDropdown item is clicked", () => {
      const onMarkRead = vi.fn();
      const onSelectNotification = vi.fn();
      const notif = {
        id: "n-1",
        type: "alarm",
        title: "Alarm!",
        message: 'Time to begin "Deep Coding"',
        time: "10:00 AM",
        read: false,
        actionPayload: { habitId: "habit-1", reminderId: "r-1" },
      };

      render(
        <NotificationDropdown
          notifications={[notif]}
          unreadCount={1}
          notifFilter="all"
          onFilterChange={vi.fn()}
          onMarkAllRead={vi.fn()}
          onClearAll={vi.fn()}
          onMarkRead={onMarkRead}
          onDismiss={vi.fn()}
          onNavigateReminders={vi.fn()}
          onSelectNotification={onSelectNotification}
        />
      );

      fireEvent.click(screen.getByText("Alarm!"));
      expect(onMarkRead).toHaveBeenCalledWith("n-1");
      expect(onSelectNotification).toHaveBeenCalledWith(notif);
    });
  });
});
