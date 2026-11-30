import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, Sparkles, Flame, ArrowRight, X, Zap } from "lucide-react";

interface GuidedTooltipTourProps {
  completedTodayCount: number;
  xp: number;
  maxStreak: number;
  visible: boolean;
  onFinish: () => void;
}

export const GuidedTooltipTour: React.FC<GuidedTooltipTourProps> = ({
  completedTodayCount,
  xp,
  maxStreak,
  visible,
  onFinish,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Automatically advance from Step 1 (Complete a habit) to Step 2 (See XP) upon first completion
  useEffect(() => {
    if (visible && step === 1 && completedTodayCount >= 1) {
      const t = setTimeout(() => {
        setStep(2);
      }, 450);
      return () => clearTimeout(t);
    }
  }, [visible, step, completedTodayCount]);

  if (!visible) return null;

  const stepsContent = {
    1: {
      badge: "Step 1 of 3 • Complete a Habit",
      title: "Tap your first habit checkbox",
      description:
        "Check off any habit below to trigger your first daily win in under 60 seconds.",
      icon: CheckCircle2,
      iconColor: "text-emerald-400 bg-emerald-500/15 border-emerald-500/30",
      metric: `${completedTodayCount} done today`,
      cta: completedTodayCount >= 1 ? "Next: See XP →" : "Skip to XP →",
    },
    2: {
      badge: "Step 2 of 3 • See XP Earned",
      title: "Earn +10 XP on every win",
      description:
        "Each completed habit rewards XP that levels up your profile and builds momentum.",
      icon: Zap,
      iconColor: "text-amber-400 bg-amber-500/15 border-amber-500/30",
      metric: `${xp} Total XP`,
      cta: "Next: Streak Protection →",
    },
    3: {
      badge: "Step 3 of 3 • Protect Your Streak",
      title: "Keep your daily chain unbroken",
      description:
        "Log at least 1 habit per day to grow your streak and unlock Streak Freeze shields.",
      icon: Flame,
      iconColor: "text-orange-400 bg-orange-500/15 border-orange-500/30",
      metric: `${maxStreak}d Max Streak`,
      cta: "Got it, let's focus!",
    },
  };

  const current = stepsContent[step];
  const Icon = current.icon;

  const handleNext = () => {
    if (step === 1) setStep(2);
    else if (step === 2) setStep(3);
    else onFinish();
  };

  return (
    <AnimatePresence>
      <motion.div
        role="region"
        aria-label="3-Step Quick Start Tour"
        initial={{ opacity: 0, y: 16, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.96 }}
        transition={{ duration: 0.2 }}
        className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-[950] w-[calc(100%-2rem)] max-w-sm bg-card/95 backdrop-blur-xl border border-primary/40 rounded-2xl p-4 shadow-2xl ring-1 ring-primary/20"
      >
        {/* Top Row: Step indicator + Skip */}
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-primary" />
            <span className="text-[10px] font-mono font-black uppercase tracking-wider text-primary">
              {current.badge}
            </span>
          </div>
          <button
            type="button"
            onClick={onFinish}
            className="text-[11px] font-mono text-muted-foreground hover:text-foreground px-1.5 py-0.5 rounded-lg hover:bg-surface transition-colors cursor-pointer flex items-center gap-1"
            aria-label="Skip guided tour"
          >
            <span>Skip</span>
            <X className="w-3 h-3" />
          </button>
        </div>

        {/* Content */}
        <div className="flex items-start gap-3">
          <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${current.iconColor}`}>
            <Icon className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-extrabold text-foreground">{current.title}</h4>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-surface border border-border/80 text-foreground shrink-0">
                {current.metric}
              </span>
            </div>
            <p className="text-[11.5px] text-muted-foreground leading-relaxed">
              {current.description}
            </p>
          </div>
        </div>

        {/* Progress Dots & Action Button */}
        <div className="flex items-center justify-between pt-3 mt-3 border-t border-border/50">
          <div className="flex items-center gap-1.5">
            {([1, 2, 3] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStep(s)}
                aria-label={`Tour step ${s}`}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  s === step ? "w-5 bg-primary" : s < step ? "w-2 bg-emerald-400" : "w-2 bg-border"
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={handleNext}
            className="px-3.5 py-1.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 transition-all cursor-pointer flex items-center gap-1 shadow-xs"
          >
            <span>{current.cta}</span>
            {step < 3 && <ArrowRight className="w-3 h-3" />}
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
