import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Crown, CheckCircle2, Sparkles, X } from "lucide-react";
import { Link } from "react-router-dom";

interface ContextualUpgradeModalProps {
  isOpen: boolean;
  triggerReason?: "ai_tap" | "milestone";
  onActivateSandbox: () => void;
  onDismiss: () => void;
}

const PRO_BENEFITS = [
  "AI Performance Copilot (daily telemetry audits & bottleneck detection)",
  "Unlimited Habits, Focus Logs & Automatic Streak Freeze Shields",
  "Deep Circadian & Energy Insights + Executive PDF Exports",
  "Priority 1-on-1 beta support at upalakshyasupport@gmail.com",
];

export const ContextualUpgradeModal: React.FC<ContextualUpgradeModalProps> = ({
  isOpen,
  triggerReason = "milestone",
  onActivateSandbox,
  onDismiss,
}) => {
  React.useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen, onDismiss]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[2200] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        onClick={onDismiss}
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="contextual-upgrade-title"
          initial={{ scale: 0.94, y: 12, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          exit={{ scale: 0.94, y: 12, opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => e.stopPropagation()}
          className="bg-card border border-primary/35 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-5 relative overflow-hidden"
        >
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close upgrade modal"
            className="absolute top-4 right-4 p-1.5 rounded-xl text-muted-foreground hover:text-foreground hover:bg-surface transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-400 to-orange-500 text-black flex items-center justify-center shrink-0 shadow-md">
              <Crown className="w-6 h-6 fill-current" />
            </div>
            <div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                {triggerReason === "ai_tap" ? "Pro AI Copilot" : "Great Momentum!"}
              </span>
              <h3 id="contextual-upgrade-title" className="text-lg font-black text-foreground mt-1">
                {triggerReason === "ai_tap"
                  ? "Try Pro AI (7-Day Sandbox)"
                  : "Unlock Your Full System With Pro"}
              </h3>
            </div>
          </div>

          <p className="text-xs text-muted-foreground leading-relaxed">
            {triggerReason === "ai_tap"
              ? "Unlock our dual-engine AI Coach for personalized daily audits, fatigue detection, and instant bottleneck slicing—free for 7 days."
              : "You are building consistent habits. Step up to Student Pro for deep telemetry audits, unlimited habits, and Streak Freeze protection."}
          </p>

          <ul className="space-y-2.5 bg-surface/70 border border-border/70 rounded-2xl p-4 text-xs">
            {PRO_BENEFITS.map((benefit) => (
              <li key={benefit} className="flex items-start gap-2.5 text-foreground font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={onActivateSandbox}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-primary text-black font-black text-xs hover:opacity-95 transition-all cursor-pointer flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20"
            >
              <Sparkles className="w-4 h-4" />
              <span>Start 7-Day Free Pro Sandbox</span>
            </button>

            <div className="flex items-center justify-between gap-2 pt-1">
              <Link
                to="/pricing"
                onClick={onDismiss}
                className="flex-1 py-2.5 px-3 rounded-xl bg-surface border border-border text-xs font-bold text-center text-foreground hover:border-primary/40 transition-colors"
              >
                Compare Plans
              </Link>
              <button
                type="button"
                onClick={onDismiss}
                className="flex-1 py-2.5 px-3 rounded-xl bg-transparent hover:bg-surface text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              >
                Maybe later
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
