import React, { useCallback } from "react";
import { Flame, CheckCircle2, Zap } from "lucide-react";

interface MomentumRingProps {
  label: string;
  value: number;
  target: number;
  icon: React.ReactNode;
  color: string;
  onClick?: () => void;
}

const RING_STYLES: Record<string, { stroke: string; activeCard: string; textAccent: string }> = {
  primary: {
    stroke: "hsl(var(--primary))",
    activeCard: "bg-primary/10 border-primary/40 shadow-sm",
    textAccent: "text-primary",
  },
  "pps-green": {
    stroke: "hsl(var(--green))",
    activeCard: "bg-emerald-500/10 border-emerald-500/40 shadow-sm",
    textAccent: "text-emerald-400",
  },
  "pps-orange": {
    stroke: "hsl(var(--orange))",
    activeCard: "bg-amber-500/10 border-amber-500/40 shadow-sm",
    textAccent: "text-amber-400",
  },
};

function MomentumRing({ label, value, target, icon, color, onClick }: MomentumRingProps) {
  const pct = target > 0 ? Math.min(100, Math.round((value / target) * 100)) : 0;
  const strokeDashOffset = 100 - pct;
  const palette = RING_STYLES[color] || RING_STYLES.primary;

  const handleClick = useCallback(() => {
    onClick?.();
  }, [onClick]);

  const isComplete = pct >= 100;

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`flex flex-col items-center gap-2 p-3 rounded-2xl transition-all hover:scale-[1.02] cursor-pointer border ${
        isComplete
          ? palette.activeCard
          : "bg-surface border-border/60 hover:border-primary/40"
      }`}
    >
      <div className="relative w-16 h-16">
        <svg
          className="w-16 h-16 transform -rotate-90"
          viewBox="0 0 36 36"
        >
          <circle
            cx="18"
            cy="18"
            r="15.9155"
            fill="none"
            stroke="hsl(var(--border))"
            strokeWidth="3"
            className="opacity-30"
          />
          <circle
            cx="18"
            cy="18"
            r="15.9155"
            fill="none"
            stroke={palette.stroke}
            strokeWidth="3"
            strokeDasharray="100"
            strokeDashoffset={strokeDashOffset}
            strokeLinecap="round"
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-[10px] font-black font-mono">{pct}%</div>
        </div>
      </div>
      <div className={`flex items-center gap-1.5 text-xs font-bold text-foreground`}>
        <span className={palette.textAccent}>{icon}</span>
        <span>{label}</span>
      </div>
      <div className="text-[10px] text-muted-foreground font-mono">
        {value} / {target}
      </div>
      {isComplete && (
        <div className="w-5 h-5 rounded-full bg-pps-green flex items-center justify-center text-[9px] text-white font-bold shadow-lg">
          <CheckCircle2 className="w-3 h-3" />
        </div>
      )}
    </button>
  );
}

interface MomentumRingsProps {
  todayFocusMinutes: number;
  focusTargetMinutes: number;
  completedHabits: number;
  totalHabits: number;
  focusSessions: number;
  focusTargetSessions: number;
}

export function MomentumRings({
  todayFocusMinutes,
  focusTargetMinutes,
  completedHabits,
  totalHabits,
  focusSessions,
  focusTargetSessions,
}: MomentumRingsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <MomentumRing
        label="Deep Work"
        value={todayFocusMinutes}
        target={focusTargetMinutes}
        icon={<Zap className="w-4 h-4" />}
        color="primary"
      />
      <MomentumRing
        label="Habits"
        value={completedHabits}
        target={totalHabits}
        icon={<CheckCircle2 className="w-4 h-4" />}
        color="pps-green"
      />
      <MomentumRing
        label="Focus Sessions"
        value={focusSessions}
        target={focusTargetSessions}
        icon={<Flame className="w-4 h-4" />}
        color="pps-orange"
      />
    </div>
  );
}
