import React, { useState, useCallback, useMemo, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/use-auth";
import { flushOfflineQueue } from "@/lib/sync/offlineQueue";
import {
  Search,
  Zap,
  Settings,
  LayoutDashboard,
  BarChart3,
  Calendar,
  Target,
  RefreshCw,
  LogOut,
  HelpCircle,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

interface CommandItem {
  id: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  keywords: string[];
  action: () => void;
  section: "navigation" | "actions" | "focus" | "system";
}

const COMMAND_SECTIONS: Record<string, { label: string; color: string }> = {
  navigation: { label: "Navigate", color: "text-primary" },
  actions: { label: "Actions", color: "text-pps-green" },
  focus: { label: "Focus Timer", color: "text-pps-orange" },
  system: { label: "System", color: "text-muted-foreground" },
};

export function CommandPalette({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items: CommandItem[] = useMemo(() => [
    {
      id: "nav-dashboard",
      title: "Dashboard",
      subtitle: "View your daily performance overview",
      icon: <LayoutDashboard className="w-4 h-4" />,
      keywords: ["dashboard", "home", "overview", "main"],
      action: () => navigate("/dashboard"),
      section: "navigation",
    },
    {
      id: "nav-habits",
      title: "Habit Architect",
      subtitle: "Manage and edit your habit stack",
      icon: <Target className="w-4 h-4" />,
      keywords: ["habits", "architect", "stack", "checklist"],
      action: () => navigate("/dashboard?section=habits"),
      section: "navigation",
    },
    {
      id: "nav-focus-studio",
      title: "Focus Studio",
      subtitle: "Open Pomodoro timer & daily tracker",
      icon: <Zap className="w-4 h-4" />,
      keywords: ["focus", "studio", "tracker", "pomodoro", "timer"],
      action: () => navigate("/dashboard?section=tracker"),
      section: "navigation",
    },
    {
      id: "nav-analytics",
      title: "Analytics",
      subtitle: "Review streaks, completion rate, and trends",
      icon: <BarChart3 className="w-4 h-4" />,
      keywords: ["analytics", "stats", "trends", "reports"],
      action: () => navigate("/dashboard?section=analytics"),
      section: "navigation",
    },
    {
      id: "nav-calendar",
      title: "Calendar",
      subtitle: "View your habit heatmap and schedule",
      icon: <Calendar className="w-4 h-4" />,
      keywords: ["calendar", "schedule", "heatmap", "dates"],
      action: () => navigate("/dashboard?section=calendar"),
      section: "navigation",
    },
    {
      id: "nav-settings",
      title: "Settings",
      subtitle: "Configure app preferences and security",
      icon: <Settings className="w-4 h-4" />,
      keywords: ["settings", "preferences", "config", "security"],
      action: () => navigate("/settings"),
      section: "navigation",
    },
    {
      id: "focus-start",
      title: "Start Focus Sprint",
      subtitle: "Begin a 25-minute Pomodoro session",
      icon: <Zap className="w-4 h-4" />,
      keywords: ["focus", "pomodoro", "timer", "deep work"],
      action: () => {
        navigate("/dashboard?section=tracker");
        window.dispatchEvent(
          new CustomEvent("pps_start_focus_timer", {
            detail: { durationMins: 25, durationMinutes: 25, taskName: "25m Focus Sprint" },
          })
        );
        toast.success("25m Focus Sprint started");
      },
      section: "focus",
    },
    {
      id: "actions-add-habit",
      title: "Add Habit",
      subtitle: "Jump to the quick habit creator",
      icon: <Zap className="w-4 h-4" />,
      keywords: ["add", "habit", "create", "new"],
      action: () => {
        navigate("/dashboard");
        setTimeout(() => {
          const el = document.getElementById("quick-add-habit-card");
          if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "center" });
            el.querySelector("input")?.focus();
          }
        }, 120);
      },
      section: "actions",
    },
    {
      id: "actions-refresh",
      title: "Sync Pending Data",
      subtitle: "Flush queued changes to cloud",
      icon: <RefreshCw className="w-4 h-4" />,
      keywords: ["refresh", "sync", "reload", "update"],
      action: () => {
        flushOfflineQueue().then((res) => {
          toast.success(res.processed > 0 ? `Synced ${res.processed} queued change(s)` : "Cloud sync up to date");
        });
      },
      section: "system",
    },
    {
      id: "system-logout",
      title: "Sign Out",
      subtitle: "Sign out and clear local session",
      icon: <LogOut className="w-4 h-4" />,
      keywords: ["logout", "sign out", "exit", "account"],
      action: () => {
        logout();
      },
      section: "system",
    },
    {
      id: "system-help",
      title: "Help & Shortcuts",
      subtitle: "View keyboard shortcuts and support",
      icon: <HelpCircle className="w-4 h-4" />,
      keywords: ["help", "shortcuts", "support", "guide"],
      action: () => {
        toast.info("Press ? anywhere on the dashboard for keyboard shortcuts");
      },
      section: "system",
    },
  ], [navigate, logout]);

  const filteredItems = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return items;
    return items.filter((i) =>
      i.title.toLowerCase().includes(q) ||
      i.subtitle.toLowerCase().includes(q) ||
      i.keywords.some((k) => k.includes(q))
    );
  }, [query, items]);

  useEffect(() => {
    inputRef.current?.focus();
    setSelectedIndex(0);
  }, [isOpen]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(prev + 1, filteredItems.length - 1));
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        const selected = filteredItems[selectedIndex];
        if (selected) {
          selected.action();
          onClose();
        }
        return;
      }
    },
    [isOpen, onClose, filteredItems, selectedIndex]
  );

  useEffect(() => {
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown, isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
    >
      <div
        className="w-full max-w-md bg-card border border-border rounded-2xl shadow-2xl p-0 overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-muted/50 border-b border-border/50 px-4 py-3 flex items-center gap-2">
          <Search className="w-4 h-4 text-muted-foreground" />
          <Input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search or type a command…"
            className="flex-1 bg-transparent border-none text-xs font-mono focus:ring-0 py-1.5 placeholder:text-muted-foreground/50"
          />
          {query && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setQuery("")}
              className="h-7 w-7 p-0"
              aria-label="Clear search"
            >
              <RefreshCw className="w-3 h-3" />
            </Button>
          )}
        </div>

        <div className="max-h-[400px] overflow-y-auto">
          {filteredItems.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-xs text-muted-foreground font-mono">No commands found</p>
            </div>
          ) : (
            <>
              {["navigation", "actions", "focus", "system"].map((section) => {
                const sectionItems = filteredItems.filter((i) => i.section === section);
                if (sectionItems.length === 0) return null;
                const cfg = COMMAND_SECTIONS[section];
                return (
                  <div key={section} className="px-3 py-2 border-b border-border/50">
                    <h3 className={`text-[9px] font-mono font-bold uppercase tracking-wider ${cfg.color} mb-2`}>
                      {cfg.label}
                    </h3>
                    {sectionItems.map((item) => {
                      const globalIdx = filteredItems.indexOf(item);
                      const isActive = globalIdx === selectedIndex;
                      return (
                        <button
                          key={item.id}
                          onClick={() => {
                            item.action();
                            onClose();
                          }}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 text-left rounded-xl transition-all cursor-pointer ${
                            isActive
                              ? "bg-primary text-primary-foreground shadow-sm"
                              : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                          }`}
                        >
                          <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0">
                            {item.icon}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className={`text-xs font-bold truncate ${isActive ? "text-primary-foreground" : "text-foreground"}`}>
                              {item.title}
                            </div>
                            <div className={`text-[10px] truncate ${isActive ? "text-primary-foreground/85" : "text-muted-foreground"}`}>
                              {item.subtitle}
                            </div>
                          </div>
                          {isActive && <ChevronRight className="w-3 h-3 text-primary-foreground" />}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </>
          )}
        </div>

        <div className="bg-surface/50 border-t border-border/50 px-4 py-2 flex items-center gap-2">
          <kbd className="text-[9px] font-mono text-muted-foreground bg-muted/30 px-1.5 py-0.5 rounded border border-border">
            {navigator.platform.includes("Mac") ? "⌘K" : "Ctrl+K"}
          </kbd>
          <span className="text-[10px] text-muted-foreground font-mono">Open Command Palette</span>
          <span className="text-[9px] text-muted-foreground font-mono">•</span>
          <kbd className="text-[9px] font-mono text-muted-foreground bg-muted/30 px-1.5 py-0.5 rounded border border-border">Esc</kbd>
          <span className="text-[10px] text-muted-foreground font-mono">Close</span>
        </div>
      </div>
    </div>
  );
}
