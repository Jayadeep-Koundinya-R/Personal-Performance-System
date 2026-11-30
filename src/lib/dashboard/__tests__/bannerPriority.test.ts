import { describe, expect, it } from "vitest";
import { resolveActiveTopBanner } from "../bannerPriority";

describe("resolveActiveTopBanner", () => {
  it("prioritizes active emergency triage above all other banners", () => {
    expect(
      resolveActiveTopBanner({
        triageActive: true,
        hasHighSignalNotificationBanner: true,
        hasActiveNotificationBanner: true,
        isGuest: true,
        trialBannerDismissed: false,
        hasLifecycleNudge: true,
      })
    ).toBe("triage");
  });

  it("prioritizes high-signal notification bar over guest trial banner and nudges", () => {
    expect(
      resolveActiveTopBanner({
        triageActive: false,
        hasHighSignalNotificationBanner: true,
        hasActiveNotificationBanner: true,
        isGuest: true,
        trialBannerDismissed: false,
        hasLifecycleNudge: true,
      })
    ).toBe("notification");
  });

  it("shows guest trial banner over routine non-urgent notifications", () => {
    expect(
      resolveActiveTopBanner({
        triageActive: false,
        hasHighSignalNotificationBanner: false,
        hasActiveNotificationBanner: true,
        isGuest: true,
        trialBannerDismissed: false,
        hasLifecycleNudge: true,
      })
    ).toBe("trial");
  });

  it("shows standard notification bar for registered users or after guest trial is dismissed", () => {
    expect(
      resolveActiveTopBanner({
        triageActive: false,
        hasHighSignalNotificationBanner: false,
        hasActiveNotificationBanner: true,
        isGuest: true,
        trialBannerDismissed: true,
        hasLifecycleNudge: true,
      })
    ).toBe("notification");

    expect(
      resolveActiveTopBanner({
        triageActive: false,
        hasHighSignalNotificationBanner: false,
        hasActiveNotificationBanner: true,
        isGuest: false,
        hasLifecycleNudge: true,
      })
    ).toBe("notification");
  });

  it("falls back to lifecycle nudge when no triage, notification, or trial banner is active", () => {
    expect(
      resolveActiveTopBanner({
        triageActive: false,
        hasHighSignalNotificationBanner: false,
        hasActiveNotificationBanner: false,
        isGuest: false,
        hasLifecycleNudge: true,
      })
    ).toBe("nudge");
  });

  it("returns none when no banners are eligible", () => {
    expect(
      resolveActiveTopBanner({
        triageActive: false,
        hasHighSignalNotificationBanner: false,
        hasActiveNotificationBanner: false,
        isGuest: false,
        hasLifecycleNudge: false,
      })
    ).toBe("none");
  });
});
