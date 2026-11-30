import { describe, it, expect, vi, beforeEach } from "vitest";

const {
  mockSchedule,
  mockCancel,
  mockCreateChannel,
  mockCheckPermissions,
  mockRequestPermissions,
  mockAddListener,
  mockIsNativePlatform,
} = vi.hoisted(() => ({
  mockSchedule: vi.fn(),
  mockCancel: vi.fn(),
  mockCreateChannel: vi.fn(),
  mockCheckPermissions: vi.fn(),
  mockRequestPermissions: vi.fn(),
  mockAddListener: vi.fn(),
  mockIsNativePlatform: vi.fn(() => true),
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: mockIsNativePlatform,
    getPlatform: () => (mockIsNativePlatform() ? "android" : "web"),
  },
}));

vi.mock("@capacitor/local-notifications", () => ({
  LocalNotifications: {
    schedule: mockSchedule,
    cancel: mockCancel,
    createChannel: mockCreateChannel,
    checkPermissions: mockCheckPermissions,
    requestPermissions: mockRequestPermissions,
    addListener: mockAddListener,
  },
}));

import {
  getDeterministicNotificationId,
  scheduleNativeLocalNotification,
  initNativeNotificationListeners,
} from "../native-notifications";

describe("Native Notifications Perfection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsNativePlatform.mockReturnValue(true);
    mockCheckPermissions.mockResolvedValue({ display: "granted" });
    mockRequestPermissions.mockResolvedValue({ display: "granted" });
    mockSchedule.mockResolvedValue({});
    mockCancel.mockResolvedValue({});
    mockCreateChannel.mockResolvedValue({});
    mockAddListener.mockResolvedValue({ remove: vi.fn() });
  });

  it("generates stable, collision-resistant deterministic IDs inside Android int range", () => {
    const idA1 = getDeterministicNotificationId("reminder_abc_2026-11-30");
    const idA2 = getDeterministicNotificationId("reminder_abc_2026-11-30");
    const idB = getDeterministicNotificationId("reminder_def_2026-11-30");
    const habitStart = getDeterministicNotificationId("habit_h1_start_2026-11-30");
    const habitEnd = getDeterministicNotificationId("habit_h1_end_2026-11-30");

    expect(idA1).toBe(idA2);
    expect(idA1).toBeGreaterThanOrEqual(10_000);
    expect(idA1).toBeLessThanOrEqual(2_147_483_000);
    expect(new Set([idA1, idB, habitStart, habitEnd]).size).toBe(4);
  });

  it("omits nonexistent beep.wav sound by default and validates ISO scheduleAt", async () => {
    const futureIso = new Date(Date.now() + 60 * 60_000).toISOString();
    const ok = await scheduleNativeLocalNotification({
      idKey: "test_key_1",
      title: "Morning Meditation",
      body: "10 minutes focus",
      scheduleAt: futureIso,
      extra: { habitId: "h-1", type: "alarm" },
    });

    expect(ok).toBe(true);
    expect(mockSchedule).toHaveBeenCalledTimes(1);
    const scheduled = mockSchedule.mock.calls[0][0].notifications[0];
    expect(scheduled.id).toBe(getDeterministicNotificationId("test_key_1"));
    expect(scheduled.channelId).toBe("pps-reminders");
    expect(scheduled.sound).toBeUndefined();
    expect(scheduled.schedule).toEqual({
      at: new Date(futureIso),
      allowWhileIdle: true,
    });
  });

  it("retries without allowWhileIdle if Android exact-alarm permission rejects initial schedule", async () => {
    mockSchedule
      .mockRejectedValueOnce(new Error("Exact alarm permission denied"))
      .mockResolvedValueOnce({});

    const onFallback = vi.fn();
    const ok = await scheduleNativeLocalNotification({
      idKey: "retry_key",
      title: "Hydrate",
      body: "Drink water",
      scheduleAt: new Date(Date.now() + 120_000),
      onFallback,
    });

    expect(ok).toBe(true);
    expect(mockSchedule).toHaveBeenCalledTimes(2);
    expect(mockSchedule.mock.calls[0][0].notifications[0].schedule.allowWhileIdle).toBe(true);
    expect(mockSchedule.mock.calls[1][0].notifications[0].schedule.allowWhileIdle).toBeUndefined();
    expect(onFallback).not.toHaveBeenCalled();
  });

  it("invokes onFallback when notification permissions are denied or native scheduling fails completely", async () => {
    mockCheckPermissions.mockResolvedValue({ display: "denied" });
    mockRequestPermissions.mockResolvedValue({ display: "denied" });
    const onFallback = vi.fn();

    const ok = await scheduleNativeLocalNotification({
      idKey: "denied_key",
      title: "Reminder",
      body: "Take break",
      onFallback,
    });

    expect(ok).toBe(false);
    expect(mockSchedule).not.toHaveBeenCalled();
    expect(onFallback).toHaveBeenCalledTimes(1);
  });

  it("attaches native tap listener once across remounts and swaps active callback cleanly", async () => {
    const firstCb = vi.fn();
    const secondCb = vi.fn();

    initNativeNotificationListeners(firstCb);
    initNativeNotificationListeners(secondCb);

    await Promise.resolve();
    expect(mockAddListener).toHaveBeenCalledTimes(1);
    expect(mockAddListener.mock.calls[0][0]).toBe("localNotificationActionPerformed");

    const registeredHandler = mockAddListener.mock.calls[0][1];
    registeredHandler({ notification: { extra: { habitId: "habit-99" } } });

    expect(firstCb).not.toHaveBeenCalled();
    expect(secondCb).toHaveBeenCalledWith({ habitId: "habit-99" });
  });
});
