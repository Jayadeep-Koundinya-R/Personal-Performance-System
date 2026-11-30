import { Capacitor } from "@capacitor/core";
import { LocalNotifications, PermissionStatus } from "@capacitor/local-notifications";

/**
 * Native Local Notifications Helper.
 * Bridges Capacitor Local Notifications plugin for iOS/Android
 * while gracefully falling back to browser behavior on web.
 */

const RESERVED_ID_FLOOR = 10_000;
const MAX_NOTIFICATION_ID = 2_147_483_000;

let listenerAttached = false;
let activeTapHandler: ((extra: any) => void) | undefined;

export const isNativeMobile = (): boolean => {
  return Capacitor.isNativePlatform();
};

/**
 * Generates a deterministic, collision-free positive 32-bit integer ID
 * for Android/iOS local notifications from an arbitrary string key
 * (e.g., habitId + type + date or timer session UUID).
 */
export function getDeterministicNotificationId(key: string): number {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const unsigned = hash >>> 0;
  return RESERVED_ID_FLOOR + (unsigned % (MAX_NOTIFICATION_ID - RESERVED_ID_FLOOR));
}

function parseScheduleDate(input?: Date | string): Date | undefined {
  if (!input) return undefined;
  const parsed = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(parsed.getTime())) {
    console.warn("Invalid scheduleAt date passed to native notification:", input);
    return undefined;
  }
  return parsed;
}

export async function initNativeNotifications(): Promise<boolean> {
  if (!isNativeMobile()) return false;

  try {
    // 1. Create Android Notification Channel for heads-up alerts and system default sound
    await LocalNotifications.createChannel({
      id: "pps-reminders",
      name: "Habit & Focus Reminders",
      description: "Notifications for habit reminders and focus timer alerts",
      importance: 5, // High importance (heads-up banner + sound + vibration)
      visibility: 1,
      vibration: true,
      lights: true,
      lightColor: "#6366F1",
    });

    // 2. Check and request runtime notification permissions
    const check: PermissionStatus = await LocalNotifications.checkPermissions();
    if (check.display === "granted") return true;

    const req: PermissionStatus = await LocalNotifications.requestPermissions();
    return req.display === "granted";
  } catch (err) {
    console.warn("Failed to initialize native notifications:", err);
    return false;
  }
}

export async function requestNativeNotificationPermissions(): Promise<boolean> {
  return initNativeNotifications();
}

export async function scheduleNativeLocalNotification(params: {
  id?: number;
  idKey?: string;
  title: string;
  body: string;
  scheduleAt?: Date | string;
  allowWhileIdle?: boolean;
  sound?: string;
  extra?: Record<string, any>;
  onFallback?: () => void;
}): Promise<boolean> {
  const notifId =
    typeof params.id === "number" && Number.isFinite(params.id) && params.id > 0
      ? Math.floor(params.id)
      : getDeterministicNotificationId(params.idKey || `${params.title}:${params.body}`);

  if (!isNativeMobile()) {
    return false;
  }

  const scheduleDate = parseScheduleDate(params.scheduleAt);
  const baseNotification = {
    id: notifId,
    title: params.title,
    body: params.body,
    channelId: "pps-reminders",
    smallIcon: "ic_launcher",
    iconColor: "#6366F1",
    ...(params.sound ? { sound: params.sound } : {}),
    extra: params.extra || {},
    actionTypeId: "OPEN_APP",
  };

  try {
    const hasPermission = await requestNativeNotificationPermissions();
    if (!hasPermission) {
      params.onFallback?.();
      return false;
    }

    const scheduleObj = scheduleDate
      ? { at: scheduleDate, allowWhileIdle: params.allowWhileIdle ?? true }
      : undefined;

    try {
      await LocalNotifications.schedule({
        notifications: [{ ...baseNotification, schedule: scheduleObj }],
      });
      return true;
    } catch (primaryErr) {
      // Retry once cleanly without allowWhileIdle in case exact-alarm permission is restricted on Android 12+
      if (scheduleDate) {
        await LocalNotifications.schedule({
          notifications: [{ ...baseNotification, schedule: { at: scheduleDate } }],
        });
        return true;
      }
      throw primaryErr;
    }
  } catch (err) {
    console.error("Error scheduling native local notification:", err);
    params.onFallback?.();
    return false;
  }
}

export async function cancelNativeNotification(id: number): Promise<boolean> {
  if (!isNativeMobile()) return false;

  try {
    await LocalNotifications.cancel({ notifications: [{ id }] });
    return true;
  } catch (err) {
    console.error("Error cancelling native local notification:", err);
    return false;
  }
}

export function initNativeNotificationListeners(onNotificationTap?: (extra: any) => void) {
  activeTapHandler = onNotificationTap;
  if (!isNativeMobile() || listenerAttached) return;

  try {
    listenerAttached = true;
    LocalNotifications.addListener("localNotificationActionPerformed", (notificationAction) => {
      const extraData = notificationAction.notification.extra;
      if (activeTapHandler && extraData) {
        activeTapHandler(extraData);
      }
    });
  } catch (err) {
    listenerAttached = false;
    console.warn("Could not attach native notification listener:", err);
  }
}

/**
 * Fires immediately when the app is first opened after installation
 */
export async function sendWelcomeNotification(): Promise<boolean> {
  return scheduleNativeLocalNotification({
    id: 1001,
    title: "Welcome to PPS!",
    body: "Your Personal Performance System is active. Tap to explore your dashboard and start your streak!",
    extra: { type: "welcome" },
  });
}

/**
 * Fires immediately after logging in with Gmail / Supabase / Email
 */
export async function sendLoginNotification(userEmail?: string | null): Promise<boolean> {
  const displayEmail = userEmail ? ` (${userEmail})` : "";
  return scheduleNativeLocalNotification({
    id: 1002,
    title: "Welcome Back to PPS!",
    body: `Successfully signed in${displayEmail}. Your habits and cloud stats are synchronized.`,
    extra: { type: "login", email: userEmail },
  });
}

/**
 * Fires immediately when starting a 7-Day Free Trial / Guest mode
 */
export async function sendFreeTrialNotification(guestName?: string | null): Promise<boolean> {
  const nameStr = guestName ? `${guestName}! ` : "";
  return scheduleNativeLocalNotification({
    id: 1003,
    title: "7-Day Free Trial Activated!",
    body: `Welcome ${nameStr}Your Pro performance features & AI coach are unlocked. Let's crush today's goals!`,
    extra: { type: "free_trial", guestName },
  });
}

