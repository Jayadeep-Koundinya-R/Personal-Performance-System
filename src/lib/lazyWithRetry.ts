import { lazy, ComponentType } from "react";

const RELOAD_GUARD_KEY = "pps_chunk_reload_at";
const RELOAD_COOLDOWN_MS = 15_000;

export function isChunkLoadError(error: unknown): boolean {
  const message =
    typeof error === "string"
      ? error
      : error instanceof Error
        ? `${error.name} ${error.message}`
        : "";
  const lower = message.toLowerCase();
  return (
    lower.includes("failed to fetch dynamically imported module") ||
    lower.includes("importing a module script failed") ||
    lower.includes("chunkloaderror") ||
    lower.includes("loading chunk") ||
    lower.includes("error loading dynamically imported module")
  );
}

/**
 * Triggers a single guarded page reload when a new deployment invalidates
 * older hashed asset chunks. Returns false if a reload already happened recently
 * so genuinely offline users do not enter a reload loop.
 */
export function attemptChunkRecoveryReload(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || "0");
    const now = Date.now();
    if (now - last < RELOAD_COOLDOWN_MS) {
      return false;
    }
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(now));
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}

export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    try {
      return await factory();
    } catch (error) {
      if (isChunkLoadError(error)) {
        try {
          return await factory();
        } catch (retryError) {
          if (attemptChunkRecoveryReload()) {
            return await new Promise<{ default: T }>(() => {});
          }
          throw retryError;
        }
      }
      throw error;
    }
  });
}
