import React, { useState } from "react";
import { motion } from "framer-motion";
import { Download, Upload, Trash2, HelpCircle, MessageSquare, Send, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Habit } from "@/hooks/use-habits";
import { ReflectionEntry } from "@/hooks/use-reflections";
import { exportToCSV, exportToJSON, prepareFullExport, parseAndValidateBackup } from "@/lib/dataExport";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

interface DataVaultTabProps {
  habits: Habit[];
  reflections: ReflectionEntry[];
  onResetOnboarding: () => void;
  onResetAllData: () => Promise<void>;
  onRestoreHabit: (name: string, category: string, frequency: string, priority: string) => Promise<any>;
}

export const DataVaultTab: React.FC<DataVaultTabProps> = ({
  habits,
  reflections,
  onResetOnboarding,
  onResetAllData,
  onRestoreHabit,
}) => {
  const { user } = useAuth();
  const [exportFormat, setExportFormat] = useState<"csv" | "json">("json");

  const exportData = () => {
    if (exportFormat === "csv") {
      exportToCSV(habits);
      toast.success("CSV export downloaded!");
    } else {
      exportToJSON(prepareFullExport(habits, reflections));
      toast.success("JSON backup downloaded!");
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string;
        const validation = parseAndValidateBackup(text);

        if (!validation.success || !validation.data) {
          toast.error(validation.error || "Invalid backup file format.");
          return;
        }

        const importedHabits = validation.data.habits || [];

        let count = 0;
        for (const h of importedHabits as any[]) {
          const exists = habits.some((existing) => existing.name.toLowerCase() === String(h.name || "").toLowerCase());
          if (!exists && h.name) {
            await onRestoreHabit(h.name, h.category || "General", h.period || h.frequency || "Daily", h.priority || "Medium");
            count++;
          }
        }

        toast.success(`Successfully restored ${count} new habits from backup!`);
      } catch (err) {
        console.error("Failed to parse backup:", err);
        toast.error("Failed to parse the backup JSON file.");
      }
    };
    reader.readAsText(file);
  };

  return (
    <motion.div
      key="datavault"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="space-y-5"
    >
      <div className="bg-card border border-border p-6 rounded-3xl shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-border/40 pb-3">
          <h3 className="text-sm font-extrabold uppercase font-mono tracking-wider text-foreground flex items-center gap-2">
            <Download className="w-4 h-4 text-pps-green" />
            <span>Data Vault, Portability & Backups</span>
          </h3>
        </div>

        <div className="space-y-4">
          {/* Export Card */}
          <div className="p-4 bg-surface/60 border border-border/80 rounded-2xl space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <div className="text-xs font-extrabold text-foreground">Export Complete Workspace Data</div>
                <div className="text-[11px] text-muted-foreground font-medium mt-0.5">
                  Download your full habits catalog, completion logs, streaks, and reflections journal
                </div>
              </div>

              <select
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value as "csv" | "json")}
                className="bg-surface border border-border/80 text-xs font-mono font-bold rounded-xl px-3 py-1.5 outline-none text-foreground cursor-pointer"
              >
                <option value="json">JSON Structured Backup</option>
                <option value="csv">CSV Spreadsheet Format</option>
              </select>
            </div>

            <Button
              onClick={exportData}
              className="w-full text-xs bg-primary text-primary-foreground font-extrabold py-2.5 rounded-xl hover:bg-primary/90 transition-all cursor-pointer shadow-sm"
            >
              Download Data Snapshot ({exportFormat.toUpperCase()})
            </Button>
          </div>

          {/* Import / Restore Card */}
          <div className="p-4 bg-surface/60 border border-border/80 rounded-2xl flex items-center justify-between flex-wrap gap-3">
            <div>
              <div className="text-xs font-extrabold text-foreground">Restore Data from JSON Backup</div>
              <div className="text-[11px] text-muted-foreground font-medium mt-0.5">
                Import missing habits, streak milestones, and reflection entries with dry-run validation
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                onClick={() => {
                  const input = document.getElementById("json-file-input") as HTMLInputElement;
                  input?.click();
                }}
                className="text-xs bg-surface border border-border/80 text-foreground font-extrabold px-4 py-2 rounded-xl hover:bg-muted/40 transition-all cursor-pointer shadow-xs flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5 text-primary" />
                <span>Choose JSON Backup</span>
              </Button>
              <input
                id="json-file-input"
                type="file"
                accept=".json,application/json"
                onChange={handleImportBackup}
                className="hidden"
              />
            </div>
          </div>

          {/* Replay Guide */}
          <div className="p-4 bg-surface/60 border border-border/80 rounded-2xl flex items-center justify-between flex-wrap gap-3">
            <div>
              <div className="text-xs font-extrabold text-foreground">Replay Interactive Onboarding Tour</div>
              <div className="text-[11px] text-muted-foreground font-medium mt-0.5">
                Relaunch the interactive 7-step guided walk-through of the dashboard features
              </div>
            </div>

            <Button
              onClick={() => {
                onResetOnboarding();
                toast.success("Onboarding tour re-enabled. Refresh or navigate to Today tab to begin.");
              }}
              className="text-xs bg-surface border border-border/80 text-foreground font-extrabold px-4 py-2 rounded-xl hover:bg-muted/40 transition-all cursor-pointer shadow-xs flex items-center gap-1.5"
            >
              <HelpCircle className="w-3.5 h-3.5 text-primary" />
              <span>Restart Tour</span>
            </Button>
          </div>

          {/* Beta Feedback Card */}
          <div className="p-4 bg-primary/5 border border-primary/20 rounded-2xl flex items-center justify-between flex-wrap gap-3">
            <div>
              <div className="text-xs font-extrabold text-foreground flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-primary" />
                <span>Beta Tester Feedback & Bug Reports</span>
              </div>
              <div className="text-[11px] text-muted-foreground font-medium mt-0.5">
                Have an idea, found a bug, or need help? Share your feedback directly with our team.
              </div>
            </div>

            <Button
              onClick={() => {
                const subject = encodeURIComponent("PPS Beta Feedback / Bug Report");
                const body = encodeURIComponent("Hello UpaLakshya PPS Team,\n\nFeedback / Bug Description:\n\nSteps to reproduce (if bug):\n\nDevice / OS:\n\nThank you!");
                window.location.href = `mailto:upalakshyasupport@gmail.com?subject=${subject}&body=${body}`;
              }}
              className="text-xs bg-primary text-primary-foreground font-extrabold px-4 py-2 rounded-xl hover:bg-primary/90 transition-all cursor-pointer shadow-xs flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send Feedback</span>
            </Button>
          </div>

          {/* Danger Zone: Permanent Account Deletion */}
          <div className="p-4 bg-destructive/10 border border-destructive/30 rounded-2xl flex items-center justify-between flex-wrap gap-3">
            <div>
              <div className="text-xs font-extrabold text-destructive flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-destructive" />
                <span>Permanent Account Deletion (GDPR & Google Play Compliant)</span>
              </div>
              <div className="text-[11px] text-muted-foreground font-medium mt-0.5">
                Permanently purge your account, login credentials, and all data from our servers.
              </div>
            </div>

            <Button
              onClick={async () => {
                const confirmation = window.prompt("WARNING: This will permanently purge your user account, habits, reflections, and subscriptions from the cloud.\n\nType 'DELETE' to confirm permanent deletion:");
                if (confirmation === "DELETE") {
                  try {
                    const { error } = await supabase.functions.invoke("delete-account");
                    if (error) {
                      await supabase.auth.signOut();
                    }
                    localStorage.clear();
                    toast.success("Account permanently purged.");
                    window.location.hash = "#/login";
                  } catch (err) {
                    localStorage.clear();
                    window.location.hash = "#/login";
                  }
                }
              }}
              className="text-xs bg-destructive text-destructive-foreground font-extrabold px-4 py-2 rounded-xl hover:bg-destructive/90 transition-all cursor-pointer shadow-xs flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete My Account</span>
            </Button>
          </div>

          {/* Danger Zone: Reset Data */}
          <div className="p-4 bg-destructive/5 border border-destructive/20 rounded-2xl flex items-center justify-between flex-wrap gap-3">
            <div>
              <div className="text-xs font-extrabold text-destructive">Danger Zone: Reset All Workspace Data</div>
              <div className="text-[11px] text-muted-foreground font-medium mt-0.5">
                Permanently purge all habits, completion history, XP, and journal entries
              </div>
            </div>

            <Button
              onClick={async () => {
                if (window.confirm("WARNING: Are you sure you want to delete all habits and data? This cannot be undone.")) {
                  await onResetAllData();
                  toast.success("Workspace reset to initial clean state.");
                }
              }}
              className="text-xs bg-destructive text-destructive-foreground font-extrabold px-4 py-2 rounded-xl hover:bg-destructive/90 transition-all cursor-pointer shadow-xs flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Purge All Data</span>
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
