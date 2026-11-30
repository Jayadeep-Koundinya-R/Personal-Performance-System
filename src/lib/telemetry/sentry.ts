import * as Sentry from "@sentry/react";

let sentryInitialized = false;

/**
 * Initialize Sentry error tracking when `VITE_SENTRY_DSN` is configured.
 * Safe no-op in local/test environments without a DSN.
 */
export function initSentry(): boolean {
  if (sentryInitialized) return true;

  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn || import.meta.env.MODE === "test") {
    return false;
  }

  try {
    Sentry.init({
      dsn,
      environment: import.meta.env.MODE,
      release: import.meta.env.VITE_APP_VERSION || "pps@1.0.0",
      tracesSampleRate: 0.1,
    });
    sentryInitialized = true;
    return true;
  } catch {
    return false;
  }
}

/**
 * Report a caught React boundary or runtime exception to Sentry if active.
 */
export function captureSentryException(
  error: unknown,
  context?: Record<string, unknown>
): void {
  if (!sentryInitialized) return;

  try {
    Sentry.withScope((scope) => {
      if (context) {
        Object.entries(context).forEach(([key, value]) => {
          if (value !== undefined) {
            scope.setExtra(key, value);
          }
        });
      }
      Sentry.captureException(error);
    });
  } catch {
    // Telemetry must never interrupt UI fallback rendering
  }
}
