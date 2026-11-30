export type PlanTier = "free" | "pro" | "teacher" | "institution";
export type CurrencyRegion = "IN" | "GLOBAL";

export const PLAN_LIMITS = {
  free: {
    maxHabits: 15,
    maxReminders: Infinity,
    maxGroups: 3,
    maxMembersPerGroup: 10,
    focusRoomDailyMinutes: 60,
    reflectionHistoryDays: 7,
    analyticsDays: 7,
    achievements: "core" as const,
    streakFreezesPerMonth: 3,
    pdfReports: "unlimited" as const,
    socialFeatures: false,
    customThemes: false,
    shareCardsWatermark: true,
    aiCoach: true,
    smartInsights: false,
    aiConversationLimit: 10,
  },
  pro: {
    maxHabits: Infinity,
    maxReminders: Infinity,
    maxGroups: Infinity,
    maxMembersPerGroup: 50,
    focusRoomDailyMinutes: Infinity,
    reflectionHistoryDays: Infinity,
    analyticsDays: Infinity,
    achievements: "all" as const,
    streakFreezesPerMonth: 3,
    pdfReports: "unlimited" as const,
    socialFeatures: true,
    customThemes: true,
    shareCardsWatermark: false,
    aiCoach: true,
    smartInsights: true,
    aiConversationLimit: Infinity,
  },
  teacher: {
    maxHabits: Infinity,
    maxReminders: Infinity,
    maxGroups: Infinity,
    maxMembersPerGroup: 100,
    focusRoomDailyMinutes: Infinity,
    reflectionHistoryDays: Infinity,
    analyticsDays: Infinity,
    achievements: "all" as const,
    streakFreezesPerMonth: 5,
    pdfReports: "unlimited" as const,
    socialFeatures: true,
    customThemes: true,
    shareCardsWatermark: false,
    aiCoach: true,
    smartInsights: true,
    aiConversationLimit: Infinity,
    commissionRate: 0.10, // 10% platform commission on paid classes
    attendanceReports: true,
    lectureHosting: true,
  },
  institution: {
    maxHabits: Infinity,
    maxReminders: Infinity,
    maxGroups: Infinity,
    maxMembersPerGroup: 500,
    focusRoomDailyMinutes: Infinity,
    reflectionHistoryDays: Infinity,
    analyticsDays: Infinity,
    achievements: "all" as const,
    streakFreezesPerMonth: 10,
    pdfReports: "unlimited" as const,
    socialFeatures: true,
    customThemes: true,
    shareCardsWatermark: false,
    aiCoach: true,
    smartInsights: true,
    aiConversationLimit: Infinity,
    bulkStudentRosters: true,
    campusLeaderboards: true,
    attendanceAuditLogs: true,
    customBranding: true,
  },
} as const;

export const REGIONAL_PRICING = {
  IN: {
    regionName: "India (PPP Discounted)",
    flag: "🇮🇳",
    currencySymbol: "₹",
    currencyCode: "INR",
    proMonthly: 149, // ₹149/month
    proHalfYearly: 749, // ₹749/6 months
    proYearly: 1499, // ₹1499/year
    studentFirstYear: 99, // ₹99/first year for verified students
    teacherCommission: "10% per class fee",
    institutionPerStudentSemester: 2000,
    proMonthlyUSD: 1.79,
    proHalfYearlyUSD: 8.99,
    proYearlyUSD: 17.99,
    studentFirstYearUSD: 1.19,
    savingsBadge: "Save 50%",
  },
  GLOBAL: {
    regionName: "International / Global",
    flag: "Global",
    currencySymbol: "$",
    currencyCode: "USD",
    proMonthly: 4.99,
    proHalfYearly: 24.99,
    proYearly: 39.99,
    studentFirstYear: 1.19,
    teacherCommission: "10% per class fee",
    institutionPerStudentSemester: 49,
    proMonthlyUSD: 4.99,
    proHalfYearlyUSD: 24.99,
    proYearlyUSD: 39.99,
    studentFirstYearUSD: 1.19,
    savingsBadge: "Save 50%",
  },
} as const;

// Legacy fallback
export const PRICING = {
  proMonthly: 9.99,
  proYearly: 99.99,
  currency: "USD",
} as const;

export const CORE_BADGE_IDS = new Set([
  "first_step",
  "streak_3",
  "streak_7",
  "streak_30",
  "streak_90",
  "personal_best",
  "completions_10",
  "completions_50",
  "perfect_day",
]);

export function detectUserRegion(): CurrencyRegion {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && (tz.includes("Kolkata") || tz.includes("Calcutta") || tz.includes("Asia/Colombo"))) {
      return "IN";
    }
    const lang = navigator.language || "";
    if (lang.includes("en-IN") || lang.includes("hi")) {
      return "IN";
    }
  } catch (e) {}
  return "GLOBAL";
}

export function getPlanLimits<T extends PlanTier = "free">(tier?: T): (typeof PLAN_LIMITS)[T] {
  const target = tier && PLAN_LIMITS[tier] ? tier : "free";
  return PLAN_LIMITS[target as T] as (typeof PLAN_LIMITS)[T];
}

export function isPro(tier: PlanTier) {
  return tier === "pro" || tier === "teacher" || tier === "institution";
}
