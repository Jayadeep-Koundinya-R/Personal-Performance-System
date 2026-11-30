import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Play, Pause, CheckCircle2, Flame, Zap, BookOpen, Bot, ArrowRight, RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";

interface DemoChapter {
  id: string;
  timeRange: string;
  durationSec: number;
  title: string;
  subtitle: string;
  badge: string;
  visualType: "landing" | "demo" | "habit" | "xp" | "sprint" | "ai";
}

const CHAPTERS: DemoChapter[] = [
  {
    id: "landing",
    timeRange: "0:00",
    durationSec: 8,
    title: "1. Zero-Clutter Landing",
    subtitle: "Enter directly via 7-day Guest Demo or Free Signup — no credit card needed.",
    badge: "Start",
    visualType: "landing",
  },
  {
    id: "demo",
    timeRange: "0:08",
    durationSec: 10,
    title: "2. 1-Click Alex Demo",
    subtitle: "Alex persona opens immediately with 3 starter habits & a non-blocking 3-step tour.",
    badge: "Demo Persona",
    visualType: "demo",
  },
  {
    id: "habit",
    timeRange: "0:18",
    durationSec: 12,
    title: "3. Complete 1st Habit (<60s)",
    subtitle: "1-tap complete 'Drink water' with instant undo toast and dopamine sound feedback.",
    badge: "First Win",
    visualType: "habit",
  },
  {
    id: "xp",
    timeRange: "0:30",
    durationSec: 10,
    title: "4. XP & Streak Engine",
    subtitle: "Watch +10 XP level bar advance and your daily streak increment with freeze shields.",
    badge: "+10 XP",
    visualType: "xp",
  },
  {
    id: "sprint",
    timeRange: "0:40",
    durationSec: 10,
    title: "5. 25m Focus Sprint & Reflection",
    subtitle: "Launch a binaural focus timer and capture a quick 1-minute evening reflection.",
    badge: "Deep Work",
    visualType: "sprint",
  },
  {
    id: "ai",
    timeRange: "0:50",
    durationSec: 10,
    title: "6. Pro AI Sandbox Audit",
    subtitle: "Try Pro AI (7-day sandbox) after your first win for personalized bottleneck audits.",
    badge: "Pro AI",
    visualType: "ai",
  },
];

export const HeroDemoWalkthrough: React.FC = () => {
  const customVideoUrl = import.meta.env.VITE_DEMO_VIDEO_URL as string | undefined;
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [elapsedInChapter, setElapsedInChapter] = useState(0);

  const chapter = CHAPTERS[activeIndex];

  useEffect(() => {
    if (customVideoUrl || !isPlaying) return;
    const timer = setInterval(() => {
      setElapsedInChapter((prev) => {
        if (prev + 0.5 >= chapter.durationSec) {
          setActiveIndex((idx) => (idx + 1) % CHAPTERS.length);
          return 0;
        }
        return prev + 0.5;
      });
    }, 500);
    return () => clearInterval(timer);
  }, [isPlaying, activeIndex, chapter.durationSec, customVideoUrl]);

  if (customVideoUrl) {
    return (
      <div id="demo-video" className="max-w-4xl mx-auto mt-10 rounded-3xl overflow-hidden border border-primary/30 bg-card/90 shadow-2xl">
        <video
          src={customVideoUrl}
          controls
          autoPlay
          muted
          loop
          playsInline
          className="w-full aspect-video object-cover"
          aria-label="PPS 60-Second Walkthrough Video"
        />
      </div>
    );
  }

  const totalSec = CHAPTERS.reduce((sum, c) => sum + c.durationSec, 0);
  const elapsedBefore = CHAPTERS.slice(0, activeIndex).reduce((sum, c) => sum + c.durationSec, 0);
  const progressPct = Math.min(100, ((elapsedBefore + elapsedInChapter) / totalSec) * 100);

  return (
    <div
      id="demo-video"
      className="max-w-4xl mx-auto mt-10 rounded-3xl overflow-hidden border border-primary/35 bg-card/90 backdrop-blur-xl shadow-2xl text-left"
    >
      {/* Video Window Chrome */}
      <div className="px-4 py-2.5 bg-surface/90 border-b border-border/70 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
          </div>
          <span className="text-xs font-mono font-bold text-muted-foreground ml-2">
            PPS 60s Beta Walkthrough — Interactive Preview
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            aria-label={isPlaying ? "Pause demo walkthrough" : "Play demo walkthrough"}
            className="px-2.5 py-1 rounded-lg bg-primary/15 text-primary border border-primary/30 text-xs font-mono font-bold flex items-center gap-1 cursor-pointer hover:bg-primary/25 transition-colors"
          >
            {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{isPlaying ? "Pause" : "Play"}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveIndex(0);
              setElapsedInChapter(0);
              setIsPlaying(true);
            }}
            aria-label="Restart walkthrough"
            className="p-1.5 rounded-lg bg-surface border border-border/80 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Animated Stage */}
      <div className="p-5 sm:p-7 bg-gradient-to-br from-background/95 via-card to-primary/5 min-h-[230px] flex flex-col justify-between gap-5">
        <AnimatePresence mode="wait">
          <motion.div
            key={chapter.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center"
          >
            {/* Left Copy */}
            <div className="md:col-span-5 space-y-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30">
                <span>{chapter.timeRange}</span>
                <span>•</span>
                <span>{chapter.badge}</span>
              </span>
              <h3 className="text-lg sm:text-xl font-black text-foreground font-mono">
                {chapter.title}
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {chapter.subtitle}
              </p>
              <Link
                to="/login?tab=demo"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline pt-1"
              >
                <span>Try this live in Demo mode</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Right Visual Frame */}
            <div className="md:col-span-7 p-4 rounded-2xl bg-surface/90 border border-border/80 shadow-inner space-y-2.5">
              {chapter.visualType === "landing" && (
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-foreground">PPS Beta v1.0</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-mono text-xs font-bold">Ready in &lt;60s</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <div className="p-2.5 rounded-xl bg-primary/15 border border-primary/30 text-center font-bold">Demo (7d)</div>
                    <div className="p-2.5 rounded-xl bg-card border border-border/70 text-center text-muted-foreground">Free Account</div>
                    <div className="p-2.5 rounded-xl bg-card border border-border/70 text-center text-muted-foreground">Student Pro</div>
                  </div>
                </div>
              )}

              {chapter.visualType === "demo" && (
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between text-xs font-mono text-primary font-bold">
                    <span>Demo Persona: Alex</span>
                    <span>Demo ends in 7 days</span>
                  </div>
                  {["Drink water", "Read 20 min", "Focus sprint 25m"].map((h) => (
                    <div key={h} className="p-2 rounded-xl bg-card border border-border/60 flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded border border-primary/60" />
                      <span className="font-semibold text-foreground">{h}</span>
                    </div>
                  ))}
                </div>
              )}

              {chapter.visualType === "habit" && (
                <div className="space-y-2.5 text-xs">
                  <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-between">
                    <span className="flex items-center gap-2 font-bold text-emerald-300">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span className="line-through">Drink water</span>
                    </span>
                    <span className="text-xs font-mono font-bold text-emerald-400">+10 XP · Undo</span>
                  </div>
                  <div className="text-xs text-muted-foreground font-mono">
                    Tooltip Tour Step 1 Complete → Automatically advancing to XP!
                  </div>
                </div>
              )}

              {chapter.visualType === "xp" && (
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-black text-amber-400">
                      <Flame className="w-4 h-4" /> 4d Streak Active
                    </span>
                    <span className="font-mono font-bold text-primary">Lvl 1 • 10 / 100 XP</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-card border border-border overflow-hidden">
                    <div className="h-full w-1/3 bg-gradient-to-r from-primary to-emerald-400 rounded-full" />
                  </div>
                  <div className="text-xs text-muted-foreground">2 Auto-Freeze Shields protecting your streak</div>
                </div>
              )}

              {chapter.visualType === "sprint" && (
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-card border border-primary/30 space-y-1">
                    <div className="flex items-center gap-1 font-mono font-bold text-primary text-xs">
                      <Zap className="w-3 h-3" /> FOCUS STUDIO
                    </div>
                    <div className="text-xl font-black font-mono text-foreground">24:59</div>
                    <div className="text-xs text-muted-foreground">Focus sprint 25m</div>
                  </div>
                  <div className="p-3 rounded-xl bg-card border border-border/80 space-y-1">
                    <div className="flex items-center gap-1 font-mono font-bold text-emerald-400 text-xs">
                      <BookOpen className="w-3 h-3" /> REFLECTION
                    </div>
                    <div className="text-xs text-foreground font-semibold">"Deep work flow locked in."</div>
                    <div className="text-xs text-muted-foreground">Energy 8/10 • #win</div>
                  </div>
                </div>
              )}

              {chapter.visualType === "ai" && (
                <div className="p-3 rounded-xl bg-card border border-primary/30 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-mono font-bold text-foreground">
                      <Bot className="w-4 h-4 text-primary" /> Pro AI Coach
                    </span>
                    <span className="text-xs font-mono bg-amber-400/20 text-amber-300 px-2 py-0.5 rounded-full font-bold">
                      7-Day Sandbox
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-snug">
                    "Good morning, here's your audit: 1/3 habits done · 25m focus · Suggested next target: Read 20 min."
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Timeline & Chapter Scrubber */}
        <div className="space-y-2 pt-2">
          <div className="h-1.5 w-full bg-surface rounded-full overflow-hidden border border-border/60">
            <div
              className="h-full bg-gradient-to-r from-primary via-cyan-400 to-amber-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            {CHAPTERS.map((c, idx) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setActiveIndex(idx);
                  setElapsedInChapter(0);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold whitespace-nowrap transition-all cursor-pointer border ${
                  idx === activeIndex
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-surface/70 border-border/60 text-muted-foreground hover:text-foreground"
                }`}
              >
                {c.timeRange} {c.badge}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
