import { supabase } from "@/integrations/supabase/client";

export type OfflineMutationType =
  | "TOGGLE_HABIT"
  | "LOG_FOCUS_SPRINT"
  | "UPDATE_HABIT"
  | "CREATE_HABIT";

export interface OfflineMutation {
  id: string;
  type: OfflineMutationType;
  payload: Record<string, any>;
  createdAt: string;
  retryCount: number;
}

const STORAGE_KEY = "pps_offline_mutation_queue";
const MAX_RETRIES = 5;
let activeFlushPromise: Promise<{ processed: number; failed: number }> | null = null;

/**
 * Retrieve all pending mutations in the offline queue.
 */
export function getOfflineQueue(): OfflineMutation[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (err) {
    console.warn("Failed to parse offline mutation queue:", err);
    return [];
  }
}

/**
 * Save updated queue to localStorage.
 */
function saveOfflineQueue(queue: OfflineMutation[]): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
  } catch (err) {
    console.error("Failed to persist offline mutation queue:", err);
  }
}

/**
 * Buffer a mutation to be replayed once internet connectivity is restored.
 */
export function enqueueOfflineMutation(
  type: OfflineMutationType,
  payload: Record<string, any>
): OfflineMutation {
  const mutation: OfflineMutation = {
    id: `mut_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
    type,
    payload,
    createdAt: new Date().toISOString(),
    retryCount: 0,
  };

  const queue = getOfflineQueue();
  queue.push(mutation);
  saveOfflineQueue(queue);

  // Best-effort Service Worker Background Sync registration when supported
  if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
    navigator.serviceWorker.ready
      .then((reg: any) => {
        if (reg && "sync" in reg && reg.sync?.register) {
          return reg.sync.register("pps-offline-sync");
        }
      })
      .catch(() => {});
  }

  return mutation;
}

/**
 * Remove a specific mutation from the queue by ID.
 */
export function removeOfflineMutation(id: string): void {
  const queue = getOfflineQueue().filter((item) => item.id !== id);
  saveOfflineQueue(queue);
}

/**
 * Purge all items in the offline queue.
 */
export function clearOfflineQueue(): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
}

/**
 * Count how many mutations are waiting to be synced.
 */
export function getOfflineQueueCount(): number {
  return getOfflineQueue().length;
}

/**
 * Default replayer that applies mutations against Supabase.
 */
async function defaultReplayMutation(mutation: OfflineMutation): Promise<boolean> {
  try {
    switch (mutation.type) {
      case "TOGGLE_HABIT": {
        const { habitId, dateStr, completed, userId } = mutation.payload;
        if (!habitId || !dateStr || !userId) return true;

        if (completed) {
          const { error } = await supabase.from("habit_completions").upsert(
            {
              habit_id: habitId,
              completed_date: dateStr,
              user_id: userId,
            },
            { onConflict: "habit_id,completed_date" }
          );
          if (error && error.code !== "23505") return false;

          if (mutation.payload.streak !== undefined) {
            await supabase.from("habits").update({
              streak: mutation.payload.streak,
              last_completed_date: mutation.payload.lastCompletedDate || dateStr,
              due_date: mutation.payload.dueDate,
            }).eq("id", habitId).eq("user_id", userId);
          }
          return true;
        } else {
          const { error } = await supabase
            .from("habit_completions")
            .delete()
            .match({ habit_id: habitId, completed_date: dateStr, user_id: userId });
          if (error) return false;

          if (mutation.payload.streak !== undefined) {
            await supabase.from("habits").update({
              streak: mutation.payload.streak,
              last_completed_date: mutation.payload.lastCompletedDate,
              due_date: mutation.payload.dueDate,
            }).eq("id", habitId).eq("user_id", userId);
          }
          return true;
        }
      }

      case "CREATE_HABIT": {
        const { userId, payload, fallbackPayload } = mutation.payload;
        if (!userId || !payload) return true;

        let { error } = await supabase.from("habits").insert(payload);
        if (
          error &&
          fallbackPayload &&
          (error.message?.includes("column") ||
            error.message?.includes("schema cache") ||
            error.code === "PGRST204")
        ) {
          const fallbackRes = await supabase.from("habits").insert(fallbackPayload);
          error = fallbackRes.error;
        }
        return !error;
      }

      case "UPDATE_HABIT": {
        const { habitId, userId, updates } = mutation.payload;
        if (!habitId || !userId || !updates) return true;

        const { error } = await supabase
          .from("habits")
          .update(updates)
          .eq("id", habitId)
          .eq("user_id", userId);
        return !error;
      }

      case "LOG_FOCUS_SPRINT": {
        const { userId } = mutation.payload;
        if (!userId) return true;
        return true;
      }

      default:
        return true;
    }
  } catch (err) {
    console.error(`Offline sync replay error for ${mutation.type}:`, err);
    return false;
  }
}

/**
 * Flush all pending mutations in the queue (serialized via mutex to prevent duplicate replays).
 */
export async function flushOfflineQueue(
  customHandler?: (mutation: OfflineMutation) => Promise<boolean>
): Promise<{ processed: number; failed: number }> {
  // Guard against flushing when completely offline
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return { processed: 0, failed: 0 };
  }

  if (activeFlushPromise) {
    return activeFlushPromise;
  }

  activeFlushPromise = (async () => {
    const queue = getOfflineQueue();
    if (queue.length === 0) return { processed: 0, failed: 0 };

    const handler = customHandler || defaultReplayMutation;
    const remainingQueue: OfflineMutation[] = [];
    let processed = 0;
    let failed = 0;

    for (const mutation of queue) {
      try {
        const success = await handler(mutation);
        if (success) {
          processed++;
        } else {
          if (mutation.retryCount + 1 < MAX_RETRIES) {
            remainingQueue.push({
              ...mutation,
              retryCount: mutation.retryCount + 1,
            });
          }
          failed++;
        }
      } catch {
        if (mutation.retryCount + 1 < MAX_RETRIES) {
          remainingQueue.push({
            ...mutation,
            retryCount: mutation.retryCount + 1,
          });
        }
        failed++;
      }
    }

    // Preserve any new mutations queued while flushing was in progress
    const currentIds = new Set(queue.map((m) => m.id));
    const newlyAdded = getOfflineQueue().filter((m) => !currentIds.has(m.id));
    saveOfflineQueue([...remainingQueue, ...newlyAdded]);
    return { processed, failed };
  })().finally(() => {
    activeFlushPromise = null;
  });

  return activeFlushPromise;
}

/**
 * Register global 'online' and visibility listeners to auto-flush the mutation queue.
 */
export function initOfflineSyncListener(
  handler?: (mutation: OfflineMutation) => Promise<boolean>
): () => void {
  if (typeof window === "undefined") return () => {};

  const triggerFlush = () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    flushOfflineQueue(handler).then((result) => {
      if (result.processed > 0) {
        window.dispatchEvent(
          new CustomEvent("pps_offline_sync_completed", { detail: result })
        );
      }
    });
  };

  const handleVisibility = () => {
    if (typeof document !== "undefined" && document.visibilityState === "visible") {
      triggerFlush();
    }
  };

  window.addEventListener("online", triggerFlush);
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", handleVisibility);
  }
  return () => {
    window.removeEventListener("online", triggerFlush);
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", handleVisibility);
    }
  };
}
