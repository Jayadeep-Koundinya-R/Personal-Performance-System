import React, { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bot,
  Sparkles,
  Zap,
  Crown,
  ChevronDown,
  Send,
  TrendingUp,
  AlertTriangle,
  Clock,
  Copy,
  Check,
  MessageSquare,
} from "lucide-react";
import { useSubscription } from "@/hooks/use-subscription";
import { useAuth } from "@/hooks/use-auth";
import { feedbackSounds } from "@/lib/audio/clickFeedback";
import { toast } from "sonner";
import { dispatchCoachMessage } from "@/lib/ai/aiChatService";
import { getTodayStr } from "@/lib/dashboard/recommendations";

interface Props {
  habits: any[];
  todayFocusMinutes: number;
  targetFocusMinutes: number;
  completionRate: number;
  maxStreak: number;
  primaryTrack?: string | null;
  onStartSprint?: (taskName: string, durationMinutes: number) => void;
  onNavigate?: (section: string) => void;
  onOpenUpgradeModal?: (reason: "ai_tap" | "milestone") => void;
}

function getAuditGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning, here's your audit";
  if (h < 17) return "Good afternoon, here's your audit";
  return "Good evening, here's your audit";
}

export const ProAiPerformanceAgentBox: React.FC<Props> = ({
  habits,
  todayFocusMinutes,
  targetFocusMinutes,
  completionRate,
  maxStreak,
  primaryTrack = "placements",
  onStartSprint,
  onOpenUpgradeModal,
}) => {
  const { isPro: subIsPro, refresh: refreshSub } = useSubscription();
  const { user } = useAuth();

  // Tester-only override (strictly DEV-only)
  const [localProOverride, setLocalProOverride] = useState<boolean>(() => {
    try {
      return Boolean(import.meta.env.DEV && localStorage.getItem("pps_dev_preview_tier") === "pro");
    } catch {
      return false;
    }
  });

  const isPro = subIsPro || localProOverride;

  // Value-first gating: for Free/Demo users, hide AI upgrade chip until user completes >= 1 habit
  const hasCompletedFirstHabit = useMemo(
    () => habits.some((h) => Array.isArray(h.completedDates) && h.completedDates.length > 0),
    [habits]
  );

  // Collapsible card state for Pro (collapsed details drawer by default with Ask CTA + summary always clear)
  const [isCardExpanded, setIsCardExpanded] = useState<boolean>(() => {
    try {
      return localStorage.getItem("pps_ai_card_expanded") === "true";
    } catch {
      return false;
    }
  });

  const [activeTab, setActiveTab] = useState<"analysis" | "chat">("analysis");
  const [messages, setMessages] = useState<Array<{ sender: "user" | "ai"; text: string; time: string }>>([
    {
      sender: "ai",
      text: `Hello! I am your Pro Cognitive Performance Copilot for your ${primaryTrack.replace("_", " ")} track. Ask me anything about today's habits or focus blocks.`,
      time: "Just now",
    },
  ]);
  const [inputQuery, setInputQuery] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const chatBottomRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isCardExpanded && activeTab === "chat") {
      chatBottomRef.current?.scrollIntoView?.({ behavior: "smooth" });
    }
  }, [messages, activeTab, isCardExpanded]);

  const handleToggleDevPreview = () => {
    if (!import.meta.env.DEV) return;
    feedbackSounds.playClick();
    const next = !localProOverride;
    setLocalProOverride(next);
    try {
      localStorage.setItem("pps_dev_preview_tier", next ? "pro" : "free");
      window.dispatchEvent(new Event("pps_plan_change"));
    } catch {}
    toast.info(next ? "Preview: Pro (tester)" : "Preview: Free (tester)");
    refreshSub();
  };

  const handleTrySandbox = () => {
    feedbackSounds.playClick();
    if (onOpenUpgradeModal) {
      onOpenUpgradeModal("ai_tap");
      return;
    }
    const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    try {
      localStorage.setItem("pps_pro_sandbox_until", expires);
      window.dispatchEvent(new Event("pps_plan_change"));
    } catch {}
    toast.success("7-Day Pro AI Sandbox unlocked!");
    refreshSub();
  };

  const todayStr = getTodayStr();
  const doneTodayCount = useMemo(
    () => habits.filter((h) => (h.completedDates || []).includes(todayStr)).length,
    [habits, todayStr]
  );
  const uncompleted = useMemo(
    () => habits.filter((h) => !(h.completedDates || []).includes(todayStr)),
    [habits, todayStr]
  );
  const highPriority = useMemo(
    () => uncompleted.filter((h) => h.priority === "High" || h.priority === "Critical"),
    [uncompleted]
  );

  const velocityScore = useMemo(() => {
    const habitScore = completionRate * 0.45;
    const focusRatio = targetFocusMinutes > 0 ? Math.min(100, (todayFocusMinutes / targetFocusMinutes) * 100) : 0;
    const focusScore = focusRatio * 0.35;
    const streakBonus = Math.min(20, maxStreak * 2);
    return Math.round(habitScore + focusScore + streakBonus);
  }, [completionRate, todayFocusMinutes, targetFocusMinutes, maxStreak]);

  const bottleneckHabit = useMemo(() => {
    if (highPriority.length > 0) return highPriority[0];
    if (uncompleted.length > 0) return uncompleted[0];
    return null;
  }, [highPriority, uncompleted]);

  const energyStatus = useMemo(() => {
    const h = new Date().getHours();
    if (h >= 5 && h < 11) return { label: "Morning Peak Alertness", color: "text-emerald-400", desc: "High cognitive bandwidth window." };
    if (h >= 11 && h < 14) return { label: "Sustained Focus", color: "text-cyan-400", desc: "Optimal for analytical problem solving." };
    if (h >= 14 && h < 17) return { label: "Afternoon Dip", color: "text-amber-400", desc: "Prefer 15m sprints over heavy blocks." };
    if (h >= 17 && h < 22) return { label: "Second Wind", color: "text-purple-400", desc: "Ideal for review and evening reflection." };
    return { label: "Wind-Down Window", color: "text-rose-400", desc: "Prepare for restorative sleep." };
  }, []);

  const handleSendQuery = useCallback(async (queryText?: string) => {
    const q = (queryText || inputQuery).trim();
    if (!q || isThinking) return;

    feedbackSounds.playClick();
    setMessages((prev) => [...prev, { sender: "user" as const, text: q, time: "Now" }]);
    setInputQuery("");
    setIsThinking(true);

    try {
      const todayKey = getTodayStr();
      const completedNames = habits
        .filter((h) => (h.completedDates || []).includes(todayKey))
        .map((h) => h.name);
      const pendingNames = habits
        .filter((h) => !(h.completedDates || []).includes(todayKey))
        .map((h) => h.name);
      const totalCompletions = habits.reduce(
        (sum, h) => sum + ((h.completedDates || []).length),
        0
      );
      const topStreakHabits = [...habits]
        .sort((a, b) => (b.streak || 0) - (a.streak || 0))
        .slice(0, 3)
        .map((h) => ({ name: h.name, streak: h.streak || 0 }));

      const response = await dispatchCoachMessage({
        message: q,
        userId: user?.id,
        isPro: true,
        habits,
        habitContext: {
          totalHabits: habits.length,
          dueToday: habits.length,
          completedToday: completedNames.length,
          pendingToday: pendingNames.length,
          completionRate,
          maxStreak,
          pendingNames,
          completedNames,
          totalCompletions,
          topStreakHabits,
          recentMoods: [],
          displayName: user?.email ? user.email.split("@")[0] : "Achiever",
        },
      });

      setMessages((prev) => [...prev, { sender: "ai", text: response.text, time: "Now" }]);
    } catch {
      let fallbackReply = `Telemetry snapshot (${doneTodayCount}/${habits.length} done, ${todayFocusMinutes}m deep work): `;
      if (q.toLowerCase().includes("audit") || q.toLowerCase().includes("momentum")) {
        fallbackReply += `Velocity Score is ${velocityScore}/100 (${energyStatus.label}). Recommended: run a 25m sprint on "${bottleneckHabit?.name || "your primary target"}".`;
      } else {
        fallbackReply += `Start with "${bottleneckHabit?.name || "one key habit"}" for 15 minutes to break inertia.`;
      }
      setMessages((prev) => [...prev, { sender: "ai", text: fallbackReply, time: "Now" }]);
    } finally {
      setIsThinking(false);
    }
  }, [inputQuery, isThinking, user?.id, user?.email, habits, todayFocusMinutes, completionRate, maxStreak, bottleneckHabit, velocityScore, energyStatus, doneTodayCount]);

  useEffect(() => {
    const handleOpenAi = (e: Event) => {
      const detail = (e as CustomEvent).detail || {};
      if (!isPro) {
        if (onOpenUpgradeModal) onOpenUpgradeModal("ai_tap");
        return;
      }
      setIsCardExpanded(true);
      setActiveTab("chat");
      if (detail.prompt) handleSendQuery(detail.prompt);
    };
    window.addEventListener("pps_open_ai_copilot", handleOpenAi);
    return () => window.removeEventListener("pps_open_ai_copilot", handleOpenAi);
  }, [handleSendQuery, isPro, onOpenUpgradeModal]);

  const handleAskClick = () => {
    feedbackSounds.playClick();
    setIsCardExpanded(true);
    setActiveTab("chat");
    try {
      localStorage.setItem("pps_ai_card_expanded", "true");
    } catch {}
    setTimeout(() => chatInputRef.current?.focus(), 100);
  };

  const toggleExpand = () => {
    feedbackSounds.playClick();
    const next = !isCardExpanded;
    setIsCardExpanded(next);
    try {
      localStorage.setItem("pps_ai_card_expanded", String(next));
    } catch {}
  };

  const handleCopy = (idx: number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(idx);
    toast.success("Copied to clipboard!");
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  // Value-first gating: hide locked upgrade chip before user completes >= 1 habit (unless DEV toggle active)
  if (!isPro && !hasCompletedFirstHabit && !import.meta.env.DEV) {
    return null;
  }

  // If Free/Demo AND no completion yet, in DEV show only the tiny tester chip (zero upgrade pressure)
  if (!isPro && !hasCompletedFirstHabit) {
    return (
      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleToggleDevPreview}
          title="Tester only — hidden in production"
          className="text-[10px] font-mono px-2.5 py-1 rounded-xl bg-surface hover:bg-muted border border-border/80 text-muted-foreground hover:text-foreground transition-all cursor-pointer"
        >
          Preview: Free / Pro (tester)
        </button>
      </div>
    );
  }

  return (
    <div
      id="pro-ai-copilot-box"
      className="relative rounded-2xl overflow-hidden border border-border/80 bg-card/85 backdrop-blur-xl shadow-sm transition-all"
    >
      {/* Compact Header Row */}
      <div className="px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-xs sm:text-sm font-black font-mono tracking-tight text-foreground truncate">
                {isPro ? getAuditGreeting() : "AI Performance Coach"}
              </h3>
              {isPro && (
                <span className="text-[9.5px] bg-gradient-to-r from-amber-400 to-orange-500 text-black font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider inline-flex items-center gap-1">
                  <Crown className="w-2.5 h-2.5 fill-current" /> PRO
                </span>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground font-mono truncate mt-0.5">
              {isPro
                ? `${doneTodayCount}/${habits.length} habits done · ${todayFocusMinutes}m deep work · ${maxStreak}d streak · Velocity ${velocityScore}/100`
                : "Telemetry coaching & daily focus audit ready when you are."}
            </p>
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {import.meta.env.DEV && (
            <button
              type="button"
              onClick={handleToggleDevPreview}
              title="Tester only — hidden in production"
              className="text-[10px] font-mono px-2.5 py-1 rounded-xl bg-surface hover:bg-muted border border-border/80 text-muted-foreground hover:text-foreground transition-all cursor-pointer"
            >
              {isPro ? "Preview: Pro" : "Preview: Free"}
            </button>
          )}

          {!isPro ? (
            <button
              type="button"
              onClick={handleTrySandbox}
              className="px-3 py-1.5 rounded-xl bg-primary/15 hover:bg-primary/25 text-primary border border-primary/30 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Try Pro AI (7-day sandbox)</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleAskClick}
                className="px-3 py-1.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Ask</span>
              </button>
              <button
                type="button"
                onClick={toggleExpand}
                aria-label={isCardExpanded ? "Collapse AI audit details" : "Expand AI audit details"}
                className="p-1.5 rounded-xl bg-surface border border-border/80 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                title={isCardExpanded ? "Collapse" : "Expand audit details"}
              >
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isCardExpanded ? "rotate-180" : ""}`} />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Expandable Pro Panel */}
      <AnimatePresence>
        {isPro && isCardExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="border-t border-border/60 overflow-hidden"
          >
            {/* Sub-Tab Strip */}
            <div className="px-4 py-2 bg-surface/40 border-b border-border/50 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab("analysis")}
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                  activeTab === "analysis"
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Live Audit
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("chat")}
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-all flex items-center gap-1.5 ${
                  activeTab === "chat"
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <span>Quick Chat</span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              </button>
            </div>

            {activeTab === "analysis" ? (
              <div className="p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-2xl bg-surface/70 border border-border/80 space-y-1">
                    <div className="flex items-center justify-between text-muted-foreground text-[10px] font-mono uppercase font-bold">
                      <span>Discipline Velocity</span>
                      <TrendingUp className="w-3.5 h-3.5 text-primary" />
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-black font-mono text-foreground">{velocityScore}</span>
                      <span className="text-xs text-muted-foreground font-mono">/ 100</span>
                    </div>
                    <div className="text-[11px] text-primary font-bold">
                      {velocityScore >= 80 ? "Peak Flow Execution" : velocityScore >= 50 ? "Steady Momentum" : "Warmup Phase"}
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-surface/70 border border-border/80 space-y-1">
                    <div className="flex items-center justify-between text-muted-foreground text-[10px] font-mono uppercase font-bold">
                      <span>Energy Window</span>
                      <Clock className="w-3.5 h-3.5 text-cyan-400" />
                    </div>
                    <div className={`text-sm font-black font-mono ${energyStatus.color}`}>{energyStatus.label}</div>
                    <div className="text-[11px] text-muted-foreground leading-tight">{energyStatus.desc}</div>
                  </div>

                  <div className="p-3 rounded-2xl bg-surface/70 border border-border/80 space-y-1">
                    <div className="flex items-center justify-between text-muted-foreground text-[10px] font-mono uppercase font-bold">
                      <span>Next Target</span>
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                    </div>
                    <div className="text-xs sm:text-sm font-black text-foreground truncate">
                      {bottleneckHabit ? bottleneckHabit.name : "All Targets Cleared"}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {bottleneckHabit ? "Highest priority pending" : "Great job today"}
                    </div>
                  </div>
                </div>

                {bottleneckHabit && onStartSprint && (
                  <div className="p-3.5 rounded-2xl bg-primary/10 border border-primary/25 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <p className="text-xs text-foreground/90 font-medium">
                      Recommended: launch a 25m focus sprint on <strong>"{bottleneckHabit.name}"</strong> while in {energyStatus.label}.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        feedbackSounds.playSprintLaunch();
                        onStartSprint(bottleneckHabit.name, bottleneckHabit.focus_duration_minutes || 25);
                        toast.success(`Sprint launched for "${bottleneckHabit.name}"!`);
                      }}
                      className="px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold text-xs hover:bg-primary/90 transition-all cursor-pointer shrink-0 flex items-center gap-1.5"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>Start 25m Sprint</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 flex flex-col h-[300px]">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none flex-shrink-0">
                  {[
                    "Audit my momentum today",
                    "How do I beat my bottleneck?",
                    "Plan my next 60 minutes",
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleSendQuery(prompt)}
                      className="px-2.5 py-1 rounded-xl bg-surface hover:bg-primary/10 border border-border/80 text-[11px] font-mono text-muted-foreground hover:text-primary whitespace-nowrap transition-all cursor-pointer shrink-0"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>

                <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 my-2">
                  {messages.map((m, idx) => (
                    <div key={idx} className={`flex gap-2 ${m.sender === "user" ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`p-2.5 rounded-2xl max-w-[85%] text-xs leading-relaxed relative group ${
                          m.sender === "user"
                            ? "bg-primary text-primary-foreground font-medium"
                            : "bg-surface border border-border/80 text-foreground"
                        }`}
                      >
                        <p>{m.text}</p>
                        {m.sender === "ai" && (
                          <button
                            type="button"
                            onClick={() => handleCopy(idx, m.text)}
                            className="mt-1 opacity-70 hover:opacity-100 text-[10px] text-muted-foreground inline-flex items-center gap-1"
                          >
                            {copiedIndex === idx ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {isThinking && (
                    <div className="text-xs text-primary font-mono animate-pulse p-1">
                      Analyzing your habit telemetry...
                    </div>
                  )}
                  <div ref={chatBottomRef} />
                </div>

                <div className="pt-2 border-t border-border/70 flex items-center gap-2 flex-shrink-0">
                  <input
                    ref={chatInputRef}
                    type="text"
                    value={inputQuery}
                    onChange={(e) => setInputQuery(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSendQuery()}
                    placeholder="Ask your Pro AI Coach..."
                    className="flex-1 bg-surface border border-border/80 rounded-xl px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
                  />
                  <button
                    type="button"
                    onClick={() => handleSendQuery()}
                    disabled={isThinking || !inputQuery.trim()}
                    className="p-2 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 cursor-pointer"
                    title="Send"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
