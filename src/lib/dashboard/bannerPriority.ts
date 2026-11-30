export type TopBannerKind = "triage" | "notification" | "trial" | "nudge" | "none";

export interface BannerPriorityInput {
  triageActive: boolean;
  hasActiveNotificationBanner: boolean;
  hasHighSignalNotificationBanner?: boolean;
  isGuest: boolean;
  trialBannerDismissed?: boolean;
  hasLifecycleNudge: boolean;
}

/**
 * Resolves the highest-priority dashboard top banner so only one banner
 * occupies the header stack at a time:
 * Emergency Triage > High-Signal Alert > Guest Trial Banner > Standard Alert > Lifecycle Nudge.
 */
export function resolveActiveTopBanner(input: BannerPriorityInput): TopBannerKind {
  if (input.triageActive) return "triage";
  if (input.hasHighSignalNotificationBanner) return "notification";
  if (input.isGuest && !input.trialBannerDismissed) return "trial";
  if (input.hasActiveNotificationBanner) return "notification";
  if (input.hasLifecycleNudge) return "nudge";
  return "none";
}
