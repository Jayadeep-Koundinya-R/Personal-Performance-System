import React from "react";
import { motion } from "framer-motion";
import { Bell, Volume2, Shield } from "lucide-react";
import {
  UserSettings,
  NotificationCategory,
  isNotificationCategoryEnabled,
} from "@/hooks/use-user-settings";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const NOTIFICATION_CATEGORY_OPTIONS: Array<{
  key: NotificationCategory;
  label: string;
  description: string;
}> = [
  {
    key: "reminder",
    label: "Scheduled Reminders",
    description: "Custom time-based reminders and snoozed follow-up alerts",
  },
  {
    key: "alarm",
    label: "Habit & Timer Alarms",
    description: "Start/end habit alarms and persistent full-screen overlays",
  },
  {
    key: "streak",
    label: "Streak Protection Alerts",
    description: "Auto-freeze shield saves and milestone streak warnings",
  },
  {
    key: "levelup",
    label: "Level-Up Celebrations",
    description: "XP rank promotions and tier milestone alerts",
  },
  {
    key: "achievement",
    label: "Achievement Badges",
    description: "Mastery badges and consistency trophy unlocks",
  },
  {
    key: "curfew",
    label: "Evening Curfew Nudges",
    description: "End-of-day completion prompts before bedtime",
  },
  {
    key: "circadian",
    label: "Circadian Briefings",
    description: "Morning habit readiness and rhythm summaries",
  },
];

interface AutomationTabProps {
  settings: UserSettings | null;
  updateSettings: (updates: Partial<UserSettings>) => Promise<any>;
  onTestAlarmTone: () => void;
}

export const AutomationTab: React.FC<AutomationTabProps> = ({
  settings,
  updateSettings,
  onTestAlarmTone,
}) => {
  return (
    <motion.div
      key="automation"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="space-y-5"
    >
      <div className="bg-card border border-border p-6 rounded-3xl shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-border/40 pb-3">
          <h3 className="text-sm font-extrabold uppercase font-mono tracking-wider text-foreground flex items-center gap-2">
            <Bell className="w-4 h-4 text-secondary" />
            <span>Circadian Alerts & Automated Shield Preferences</span>
          </h3>
            <Button
              onClick={onTestAlarmTone}
              className="text-xs bg-surface border border-border/80 text-foreground px-3 py-1.5 rounded-xl font-bold hover:bg-muted/40 transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Volume2 className="w-3.5 h-3.5 text-primary" />
              <span>Test Tone</span>
            </Button>
        </div>

        <div className="space-y-3">
          {/* Email Notifications */}
          <div className="flex items-center justify-between p-4 bg-surface/60 border border-border/80 rounded-2xl">
            <div>
              <div className="text-xs font-extrabold text-foreground">Email Notifications & Digest</div>
              <div className="text-[11px] text-muted-foreground font-medium mt-0.5">
                Receive circadian morning briefings and weekly executive report digests
              </div>
            </div>

            <button
              type="button"
              onClick={async () => {
                await updateSettings({
                  notificationPrefs: {
                    ...settings?.notificationPrefs,
                    email: !settings?.notificationPrefs?.email,
                    push: !!settings?.notificationPrefs?.push,
                  },
                });
                toast.success(settings?.notificationPrefs?.email ? "Email notifications disabled" : "Email notifications enabled");
              }}
              className={`w-11 h-6 rounded-full relative transition-colors cursor-pointer ${
                settings?.notificationPrefs?.email ? "bg-primary" : "bg-border"
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-all ${
                  settings?.notificationPrefs?.email ? "left-6" : "left-1"
                }`}
              />
            </button>
          </div>

          {/* In-App Bell */}
          <div className="flex items-center justify-between p-4 bg-surface/60 border border-border/80 rounded-2xl">
            <div>
              <div className="text-xs font-extrabold text-foreground">In-App Notification Bell</div>
              <div className="text-[11px] text-muted-foreground font-medium mt-0.5">
                Display real-time habit alarms and streak milestone achievements
              </div>
            </div>

            <button
              type="button"
              onClick={async () => {
                await updateSettings({
                  notificationPrefs: {
                    ...settings?.notificationPrefs,
                    email: !!settings?.notificationPrefs?.email,
                    push: !settings?.notificationPrefs?.push,
                  },
                });
                toast.success(settings?.notificationPrefs?.push ? "In-app notifications disabled" : "In-app notifications enabled");
              }}
              className={`w-11 h-6 rounded-full relative transition-colors cursor-pointer ${
                settings?.notificationPrefs?.push ? "bg-primary" : "bg-border"
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-all ${
                  settings?.notificationPrefs?.push ? "left-6" : "left-1"
                }`}
              />
            </button>
          </div>

          {/* Auto Streak Shield */}
          <div className="flex items-center justify-between p-4 bg-surface/60 border border-border/80 rounded-2xl">
            <div>
              <div className="text-xs font-extrabold text-foreground flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-pps-green" />
                <span>Automatic Streak Shield Freeze Protection</span>
              </div>
              <div className="text-[11px] text-muted-foreground font-medium mt-0.5">
                Automatically consume available freeze credits when a circadian habit window is missed to preserve streaks
              </div>
            </div>

            <button
              type="button"
              onClick={async () => {
                await updateSettings({
                  autoStreakFreeze: !settings?.autoStreakFreeze,
                });
                toast.success(settings?.autoStreakFreeze ? "Auto Streak Shield disabled" : "Auto Streak Shield enabled");
              }}
              className={`w-11 h-6 rounded-full relative transition-colors cursor-pointer ${
                settings?.autoStreakFreeze ? "bg-primary" : "bg-border"
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-all ${
                  settings?.autoStreakFreeze ? "left-6" : "left-1"
                }`}
              />
            </button>
          </div>
        </div>

        {/* Per-Category Notification Filters */}
        <div
          data-testid="notification-category-prefs"
          className="pt-3 border-t border-border/40 space-y-2.5"
        >
          <div>
            <div className="text-xs font-extrabold uppercase font-mono tracking-wider text-foreground">
              Alert Category Filters
            </div>
            <div className="text-[11px] text-muted-foreground font-medium">
              Choose which notification categories deliver toasts, inbox badges, and device alerts
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {NOTIFICATION_CATEGORY_OPTIONS.map((cat) => {
              const enabled = isNotificationCategoryEnabled(settings?.notificationPrefs, cat.key);
              return (
                <div
                  key={cat.key}
                  className="flex items-center justify-between gap-3 p-3.5 bg-surface/60 border border-border/80 rounded-2xl"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-foreground">{cat.label}</div>
                    <div className="text-[10.5px] text-muted-foreground font-medium mt-0.5 leading-snug">
                      {cat.description}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    aria-label={cat.label}
                    onClick={async () => {
                      const nextEnabled = !enabled;
                      await updateSettings({
                        notificationPrefs: {
                          ...settings?.notificationPrefs,
                          email: settings?.notificationPrefs?.email ?? true,
                          push: settings?.notificationPrefs?.push ?? false,
                          types: {
                            ...settings?.notificationPrefs?.types,
                            [cat.key]: nextEnabled,
                          },
                        },
                      });
                      toast.success(`${cat.label} ${nextEnabled ? "enabled" : "muted"}`);
                    }}
                    className={`w-10 h-5.5 shrink-0 rounded-full relative transition-colors cursor-pointer ${
                      enabled ? "bg-primary" : "bg-border"
                    }`}
                  >
                    <div
                      className={`w-3.5 h-3.5 rounded-full bg-white absolute top-1 transition-all ${
                        enabled ? "left-5.5" : "left-1"
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </motion.div>
  );
};
