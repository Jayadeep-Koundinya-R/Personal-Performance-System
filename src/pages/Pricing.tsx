import React, { useState, useMemo, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { REGIONAL_PRICING, CurrencyRegion } from "@/lib/plans";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/hooks/use-theme";
import { useSubscription, SubscriptionProvider } from "@/hooks/use-subscription";
import { ThreeDBackground } from "@/components/ui/ThreeDBackground";
import { CampusDemoModal } from "@/components/pricing/CampusDemoModal";
import { CheckoutModal } from "@/components/pricing/CheckoutModal";
import { ScrollProgressBar } from "@/components/ui/ScrollProgressBar";
import { ScrollToTop } from "@/components/ui/ScrollToTop";
import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";

import {
  Check,
  Minus,
  ChevronDown,
  Sparkles,
  Building2,
  Shield,
  CreditCard,
  Zap,
  Star,
  Award,
  Sun,
  Moon,
  Clock,
  Mail,
} from "lucide-react";
import { toast } from "sonner";

const SUPPORT_EMAIL = "upalakshyasupport@gmail.com";

/* ── V1 Core Feature Comparison Data ─────────────────── */
const FEATURES: {
  category: string;
  name: string;
  free: string | boolean;
  pro: string | boolean;
  campus: string | boolean;
}[] = [
  { category: "Habits & Focus", name: "Active Habits & Daily Stacks", free: "Up to 15", pro: "Unlimited", campus: "Unlimited" },
  { category: "Habits & Focus", name: "Focus Studio (Pomodoro + 432Hz)", free: true, pro: true, campus: true },
  { category: "Habits & Focus", name: "Streak Shields & Freezes", free: "1 / month", pro: "3 / month + Auto", campus: "10 / month + Auto" },
  { category: "Habits & Focus", name: "Adaptive Smart Rhythm Planner", free: "Core Flows", pro: "Full Auto-Rebalance", campus: "Full + Cohort Sync" },
  { category: "Analytics & AI", name: "Analytics & Heatmap History", free: "7-day", pro: "Full History", campus: "Full + Cohort Logs" },
  { category: "Analytics & AI", name: "AI Performance Coach", free: "Local Coach", pro: "Cloud + Memory", campus: "Cloud + Memory" },
  { category: "Analytics & AI", name: "Executive PDF, CSV & JSON Backups", free: true, pro: true, campus: "White-Label Exports" },
  { category: "Institutional Campus", name: "Bulk Student Onboarding & SSO", free: false, pro: false, campus: true },
  { category: "Institutional Campus", name: "Dedicated Campus Support SLA", free: false, pro: "Email (24h)", campus: "Dedicated Liaison" },
  { category: "Support & Security", name: "Local-First Storage & Encryption", free: "Supabase RLS", pro: "Supabase RLS", campus: "Dedicated Tenant" },
];

const FAQS = [
  { q: "How does Institutional Campus licensing work?", a: "Colleges and coaching institutes receive a flat semester license covering cohort onboarding, faculty oversight, and dedicated campus exports. Email upalakshyasupport@gmail.com to arrange a pilot." },
  { q: "Can a student start free and upgrade later?", a: "Yes! The Personal Free plan includes up to 15 habits, Focus Studio Pomodoro sprints, 432Hz soundscapes, and streak tracking with no time limit." },
  { q: "What payment methods are supported?", a: "We support direct UPI payments (Google Pay, PhonePe, Paytm, BHIM), QR code scan, and Bank Transfer. Once you request an upgrade via email (upalakshyasupport@gmail.com), we reply immediately with the official payment QR code / mobile number and activate your Pro plan upon screenshot verification." },
  { q: "Is there a money-back guarantee?", a: "Yes — 30-day no-questions-asked refund guarantee on all Pro subscriptions." },
  { q: "Can I use the AI Coach with local Ollama models?", a: "Yes! PPS Pro supports both cloud AI (Google Gemini / DeepSeek) and 100% private local Ollama LLM execution on your own machine." },
];

function PricingContent() {
  const { user, isLoggedIn } = useAuth();
  const hasActiveAccount = isLoggedIn && !user?.isGuest;
  const { isPro, startCheckout, loading } = useSubscription();
  const { theme, toggleTheme } = useTheme();
  const [interval, setInterval] = useState<"monthly" | "halfyearly" | "yearly">("yearly");
  const [region, setRegionState] = useState<CurrencyRegion>(() => {
    const saved = localStorage.getItem("pps_billing_region");
    return saved === "IN" || saved === "GLOBAL" ? saved : "IN";
  });

  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [isDemoModalOpen, setIsDemoModalOpen] = useState(false);
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
  const [isStudentDiscountOpen, setIsStudentDiscountOpen] = useState(false);

  const selectRegion = (r: CurrencyRegion) => {
    setRegionState(r);
    localStorage.setItem("pps_billing_region", r);
  };

  const requestStudentDiscount = () => {
    const subject = encodeURIComponent("Student Discount Request - PPS Student Pro ₹99/First Year");
    const body = encodeURIComponent(`Hi UpaLakshya Support Team,

I am a verified student and would like to request the Student Pro discount for Personal Performance System (PPS).

• Plan: Student Pro - First Year Special
• Amount: ₹99 (discounted from ₹1,499/year)
• User Account: ${user?.email || "Not logged in"}
• Institution: [Your College/University]
• Student ID: [Your Student ID Number]
• Course/Year: [Your Course & Year]

Please verify my student status and reply with the payment QR code / mobile number so I can complete payment and activate my Student Pro plan.

I will attach my student ID card / bonafide certificate as proof.

Thank you!`);
    const gmailWebUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${SUPPORT_EMAIL}&su=${subject}&body=${body}`;
    const mailtoUrl = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;
    navigator.clipboard.writeText(SUPPORT_EMAIL);
    window.open(gmailWebUrl, "_blank", "noopener,noreferrer");
    toast.success("Opening Gmail Composer...", {
      description: "Pre-filled with student discount request! Attach your student ID card.",
    });
  };

  const pricingConfig = REGIONAL_PRICING[region];
  const symbol = pricingConfig.currencySymbol;

  // Close demo modal on Escape key
  useEffect(() => {
    if (!isDemoModalOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsDemoModalOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isDemoModalOpen]);

  return (
    <div className="relative min-h-screen bg-background text-foreground overflow-x-hidden selection:bg-primary selection:text-white transition-colors duration-500">
      {/* Animated 3D Floating Background */}
      <ThreeDBackground />

      {/* Top Scroll Progress Bar */}
      <ScrollProgressBar />

      {/* Enterprise Campus Demo Modal */}
      <CampusDemoModal
        isOpen={isDemoModalOpen}
        onClose={() => setIsDemoModalOpen(false)}
        defaultStudents={150}
      />

      {/* Live / Sandbox Pro Checkout Modal (Razorpay INR ₹199 / Stripe USD $9) */}
      <CheckoutModal
        isOpen={isCheckoutModalOpen}
        onClose={() => setIsCheckoutModalOpen(false)}
        region={region}
        interval={interval}
      />

      {/* ── Top Navigation Bar ── */}
      <header className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-5 flex items-center justify-between border-b border-border/40 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <Link to="/" className="flex items-center gap-2 group">
            <BrandLogo size="md" variant="square" />
            <span className="text-xs font-mono font-normal text-muted-foreground ml-1">/ Pricing</span>
          </Link>
          <Link
            to="/"
            className="text-xs font-semibold text-muted-foreground hover:text-foreground px-2.5 py-1 rounded-lg hover:bg-surface transition-colors"
          >
            ← Home
          </Link>
        </div>

        <div className="flex items-center gap-3">
          {/* Region Switcher */}
          <Button
            variant="outline"
            onClick={() => selectRegion(region === "IN" ? "GLOBAL" : "IN")}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface/80 border border-border/80 text-xs font-bold hover:border-primary/40 transition-colors cursor-pointer h-auto"
          >
            <span>{pricingConfig.flag}</span>
            <span className="text-foreground">{pricingConfig.currencyCode}</span>
            <span className="text-[10px] text-muted-foreground">({region === "IN" ? "UPI/Cards" : "Stripe/USD"})</span>
          </Button>

          {/* Theme Toggle */}
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={toggleTheme}
            className="p-1.5 px-2.5 rounded-xl bg-surface/80 border border-border/80 text-foreground hover:border-primary/40 transition-colors cursor-pointer text-xs h-8 w-8"
            title="Toggle Light / Dark Mode"
            aria-label="Toggle Light or Dark Mode"
          >
            {theme === "dark" ? <Sun className="w-4 h-4" aria-hidden="true" /> : <Moon className="w-4 h-4" aria-hidden="true" />}
          </Button>

          <Link
            to={hasActiveAccount ? "/dashboard" : "/login?tab=signin"}
            className="px-4 py-1.5 rounded-xl bg-primary text-primary-foreground font-extrabold text-xs hover:bg-primary/90 transition-all shadow-sm"
          >
            {hasActiveAccount ? "Open Dashboard" : "Sign In"}
          </Link>
        </div>
      </header>

      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-20">
        {/* ── Hero Header ── */}
        <div className="text-center space-y-5 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/15 border border-primary/30 text-primary text-xs font-mono font-black uppercase tracking-wider shadow-sm">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Commercial-Grade Performance Architecture</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-black text-foreground tracking-tight leading-[1.1] font-mono">
            Invest in Momentum. <br />
            <span className="bg-gradient-to-r from-primary via-accent to-pps-orange bg-clip-text text-transparent">
              Built for Scale & Impact.
            </span>
          </h1>

          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl mx-auto">
            Start free forever as a solo performer, upgrade to Student Pro for full historical telemetry, or launch a campus pilot.
          </p>

          {/* Billing Interval Toggle */}
          <div className="pt-3 flex justify-center">
            <div
              role="group"
              aria-label="Billing interval selector"
              className="inline-flex items-center gap-1 p-1.5 rounded-2xl bg-card border border-border shadow-lg"
            >
              <Button
                variant="ghost"
                onClick={() => setInterval("monthly")}
                className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer h-auto ${
                  interval === "monthly"
                    ? "bg-primary text-primary-foreground shadow-sm hover:bg-primary hover:text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-surface/70"
                }`}
              >
                Monthly
              </Button>

              <Button
                variant="ghost"
                onClick={() => setInterval("halfyearly")}
                className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer h-auto ${
                  interval === "halfyearly"
                    ? "bg-primary text-primary-foreground shadow-sm hover:bg-primary hover:text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-surface/70"
                }`}
              >
                6 Months
              </Button>

              <Button
                variant="ghost"
                onClick={() => setInterval("yearly")}
                className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 h-auto ${
                  interval === "yearly"
                    ? "bg-primary text-primary-foreground shadow-sm hover:bg-primary hover:text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-surface/70"
                }`}
              >
                <span>Annual</span>
                <span className={`text-[10px] px-2 py-0.5 rounded-md font-black tracking-wide ${
                  interval === "yearly"
                    ? "bg-amber-400 text-black"
                    : "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                }`}>
                  {pricingConfig.savingsBadge}
                </span>
              </Button>
            </div>
          </div>
        </div>

        {/* ── 4 Main Plan Cards Grid (single row) ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 max-w-7xl mx-auto items-stretch">
          {/* Card 1: Personal Free */}
          <div className="p-5 sm:p-6 rounded-3xl bg-card/60 backdrop-blur-xl border border-border/80 flex flex-col justify-between space-y-4 shadow-xl hover:border-primary/40 hover:scale-[1.01] transition-all duration-300 group">
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-surface/90 border border-border flex items-center justify-center text-2xl shadow-sm group-hover:scale-110 transition-transform">
                <Sparkles className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h3 className="text-base font-black text-foreground font-mono">Free</h3>
                <p className="text-[11px] text-muted-foreground mt-0.5">Foundational habit & focus system</p>
              </div>
              <div className="font-mono text-2xl font-black text-foreground">
                {symbol}0 <span className="text-[11px] font-normal text-muted-foreground">/ forever</span>
              </div>
              <ul className="space-y-2 text-[11px] text-muted-foreground font-medium pt-2 border-t border-border/40">
                <li className="flex items-center gap-1.5 text-foreground"><Check className="w-3.5 h-3.5 text-primary flex-shrink-0" /> Up to 15 Habits</li>
                <li className="flex items-center gap-1.5 text-foreground"><Check className="w-3.5 h-3.5 text-primary flex-shrink-0" /> Pomodoro Focus Studio</li>
                <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-primary flex-shrink-0" /> 432Hz Soundscapes</li>
                <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-primary flex-shrink-0" /> Evening Reflections</li>
                <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-primary flex-shrink-0" /> 7-Day Analytics</li>
              </ul>
            </div>
            <Link
              to={hasActiveAccount ? "/dashboard" : "/login?tab=signup"}
              className="w-full py-2.5 rounded-xl bg-surface hover:bg-card border border-border text-foreground font-bold text-[11px] text-center transition-all block shadow-xs"
            >
              {hasActiveAccount ? "Go to Dashboard →" : "Start Free →"}
            </Link>
          </div>

          {/* Card 2: Pro (Recommended) */}
          <div className="p-5 sm:p-6 rounded-3xl dark:bg-gradient-to-b dark:from-[#161a33] dark:via-[#111528] dark:to-primary/20 bg-gradient-to-b from-indigo-50 via-white to-primary/15 border-2 border-primary ring-2 ring-primary/25 shadow-2xl shadow-primary/25 flex flex-col justify-between space-y-4 relative transition-all duration-300">
            <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-gradient-to-r from-primary to-accent text-white text-[9px] font-mono font-black uppercase px-3 py-1 rounded-full shadow-lg border border-white/20 tracking-wider inline-flex items-center gap-1 whitespace-nowrap">
              <Star className="w-2.5 h-2.5 fill-current" />
              <span>Recommended</span>
            </div>

            <div className="space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-primary/20 border border-primary/40 flex items-center justify-center text-primary shadow-md">
                <Zap className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h3 className="text-base font-black text-foreground font-mono">Pro</h3>
                <p className="text-[11px] text-muted-foreground mt-0.5">High-octane performance for achievers</p>
              </div>
              <div className="font-mono text-2xl font-black text-foreground">
                {symbol}{
                  interval === "monthly"
                    ? pricingConfig.proMonthly
                    : interval === "halfyearly"
                    ? Math.round(pricingConfig.proHalfYearly / 6)
                    : Math.round(pricingConfig.proYearly / 12)
                }
                <span className="text-[11px] font-normal text-muted-foreground"> / mo</span>
              </div>
              <ul className="space-y-2 text-[11px] text-foreground font-medium pt-2 border-t border-border/40">
                <li className="flex items-center gap-1.5 font-bold"><Check className="w-3.5 h-3.5 text-primary flex-shrink-0" /> Unlimited Habits & Alarms</li>
                <li className="flex items-center gap-1.5 font-bold"><Check className="w-3.5 h-3.5 text-primary flex-shrink-0" /> All 432Hz Soundscapes</li>
                <li className="flex items-center gap-1.5 font-bold"><Check className="w-3.5 h-3.5 text-primary flex-shrink-0" /> PDF/CSV/JSON Reports</li>
                <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-primary flex-shrink-0" /> AI Performance Coach</li>
                <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-primary flex-shrink-0" /> Full Analytics History</li>
              </ul>
            </div>

            <Button
              onClick={() => setIsCheckoutModalOpen(true)}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-primary via-secondary to-accent text-white font-black text-[11px] shadow-xl shadow-primary/30 hover:opacity-95 transition-all cursor-pointer h-auto hover:scale-[1.01]"
            >
              {isPro ? "Current Plan ✓" : `Upgrade to Pro →`}
            </Button>
          </div>

          {/* Card 3: Student Pro (₹99 First Year) */}
          <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-b from-emerald-50 via-white to-emerald-100 dark:from-emerald-950/40 dark:via-card dark:to-emerald-900/30 border-2 border-emerald-200 dark:border-emerald-500/30 ring-2 ring-emerald-100 dark:ring-emerald-900/50 shadow-2xl shadow-emerald/20 flex flex-col justify-between space-y-4 transition-all duration-300">
            <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-gradient-to-r from-emerald-400 to-emerald-600 text-white text-[9px] font-mono font-black uppercase px-3 py-1 rounded-full shadow-lg border border-white/30 tracking-wider inline-flex items-center gap-1 whitespace-nowrap">
              <Award className="w-2.5 h-2.5 fill-current" />
              <span>Student Deal</span>
            </div>

            <div className="space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/40 flex items-center justify-center text-emerald-500 shadow-md">
                <Star className="w-5 h-5 text-emerald-500" />
              </div>
              <div>
                <h3 className="text-base font-black text-foreground font-mono">Student Pro</h3>
                <p className="text-[11px] text-emerald-800 dark:text-emerald-300 mt-0.5">Verified students only</p>
              </div>
              <div className="font-mono text-2xl font-black text-emerald-700 dark:text-emerald-300">
                {symbol}{pricingConfig.studentFirstYear}
                <span className="text-[11px] font-normal text-emerald-700/80 dark:text-emerald-400/80"> / 1st year</span>
              </div>
              <div className="text-[10px] text-emerald-700 dark:text-emerald-300 font-bold text-center">
                <span className="line-through text-emerald-400 dark:text-emerald-500">{symbol}{pricingConfig.proYearly}</span> → <span className="text-emerald-600 dark:text-emerald-400">{symbol}{pricingConfig.studentFirstYear}</span>
              </div>
              <ul className="space-y-2 text-[11px] text-emerald-800 dark:text-emerald-200 font-medium pt-2 border-t border-emerald-200/50 dark:border-emerald-500/20">
                <li className="flex items-center gap-1.5 font-bold"><Check className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" /> All Pro features</li>
                <li className="flex items-center gap-1.5 font-bold"><Check className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" /> Unlimited habits & alarms</li>
                <li className="flex items-center gap-1.5 font-bold"><Check className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" /> AI Coach + reports</li>
                <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" /> Verify student ID via email</li>
              </ul>
            </div>

            <Button
              onClick={requestStudentDiscount}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-black text-[11px] shadow-xl shadow-emerald/30 hover:opacity-95 transition-all cursor-pointer h-auto hover:scale-[1.01]"
            >
              <Mail className="w-3.5 h-3.5 mr-1" />
              Get Student Deal →
            </Button>
            <p className="text-[9px] text-emerald-600 dark:text-emerald-400 font-mono text-center">
              Email student ID to {SUPPORT_EMAIL}
            </p>
          </div>

          {/* Card 4: Campus License (Contact Admin) */}
          <div className="p-5 sm:p-6 rounded-3xl bg-card/60 backdrop-blur-xl border border-secondary/30 flex flex-col justify-between space-y-4 shadow-xl hover:border-secondary/60 hover:scale-[1.01] transition-all duration-300 group">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-11 h-11 rounded-2xl bg-secondary/20 text-secondary border border-secondary/30 flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
                  <Building2 className="w-5 h-5 text-secondary" />
                </div>
                <span className="text-[9px] font-mono font-black text-pps-orange bg-pps-orange/10 px-2 py-0.5 rounded-full border border-pps-orange/30 uppercase flex items-center gap-1">
                  <Clock className="w-2.5 h-2.5" /> Planned
                </span>
              </div>
              <div>
                <h3 className="text-base font-black text-foreground font-mono">Campus</h3>
                <p className="text-[11px] text-muted-foreground mt-0.5">For colleges & schools</p>
              </div>
              <div className="font-mono text-xl font-black text-foreground">
                {symbol}{region === "IN" ? "2,000" : "49"}
                <span className="text-[11px] font-normal text-muted-foreground"> / student / sem</span>
              </div>
              <ul className="space-y-2 text-[11px] text-muted-foreground font-medium pt-2 border-t border-border/40">
                <li className="flex items-center gap-1.5 text-foreground font-bold"><Check className="w-3.5 h-3.5 text-secondary flex-shrink-0" /> Bulk Student Rosters</li>
                <li className="flex items-center gap-1.5 text-foreground font-bold"><Check className="w-3.5 h-3.5 text-secondary flex-shrink-0" /> Faculty Portals</li>
                <li className="flex items-center gap-1.5 text-foreground font-bold"><Check className="w-3.5 h-3.5 text-secondary flex-shrink-0" /> Attendance Audit Logs</li>
                <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-secondary flex-shrink-0" /> Campus Leaderboards</li>
                <li className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-secondary flex-shrink-0" /> Edu SSO / SAML</li>
              </ul>
            </div>

            <Button
              variant="outline"
              onClick={() => {
                const subject = encodeURIComponent("Campus License Inquiry - PPS");
                const body = encodeURIComponent(`Hi Admin,

I am interested in the Campus License for Personal Performance System (PPS).

• Institution: [Your College/School]
• Number of Students: [Count]
• Contact: ${user?.email || "Not logged in"}

Please share details about campus licensing, pricing, and onboarding.

Thank you!`);
                window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;
                toast.success("Opening Email to Admin...", {
                  description: "Tell us about your institution for campus licensing.",
                });
              }}
              className="w-full py-2.5 rounded-xl bg-secondary/15 text-secondary hover:bg-secondary/25 border border-secondary/30 font-extrabold text-[11px] text-center transition-all block shadow-xs cursor-pointer h-auto"
            >
              <Mail className="w-3.5 h-3.5 mr-1" />
              Contact Admin →
            </Button>
            <p className="text-[9px] text-muted-foreground font-mono text-center">
              Email: {SUPPORT_EMAIL}
            </p>
          </div>
        </div>

        {/* ── Feature Comparison Table ── */}
        <div className="space-y-6 pt-4 max-w-6xl mx-auto">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-black text-foreground font-mono">
              Feature Comparison Across Tiers
            </h2>
            <p className="text-xs text-muted-foreground">
              Clear side-by-side breakdown across Personal Free, Student Pro, and Campus Pilot.
            </p>
          </div>

          <div className="overflow-x-auto rounded-3xl border border-border/80 bg-card/80 backdrop-blur-xl shadow-2xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-surface/90 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="py-4 px-5 font-bold text-foreground w-[40%]">Capability</th>
                  <th className="py-4 px-5 text-center w-[20%]">Personal Free</th>
                  <th className="py-4 px-5 text-center text-primary font-bold bg-primary/8 w-[20%]">Student Pro</th>
                  <th className="py-4 px-5 text-center text-secondary font-bold w-[20%]">Campus License</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {FEATURES.map((f, i) => {
                  const showGroup = i === 0 || FEATURES[i - 1].category !== f.category;
                  const renderVal = (val: string | boolean, toneClass: string) => {
                    if (val === true) return <Check className={`w-4 h-4 mx-auto ${toneClass}`} />;
                    if (val === false) return <Minus className="w-4 h-4 mx-auto text-muted-foreground/40" />;
                    return val;
                  };
                  return (
                    <React.Fragment key={f.name}>
                      {showGroup && (
                        <tr className="bg-surface/60 border-y border-border/60">
                          <td colSpan={4} className="py-2 px-5 text-[10px] font-mono font-black uppercase tracking-wider text-primary">
                            {f.category}
                          </td>
                        </tr>
                      )}
                      <tr className={`hover:bg-surface/40 transition-colors ${i % 2 === 1 ? "bg-surface/20" : ""}`}>
                        <td className="py-3.5 px-5 font-semibold text-foreground">{f.name}</td>
                        <td className="py-3.5 px-5 text-center text-muted-foreground font-medium">
                          {renderVal(f.free, "text-muted-foreground")}
                        </td>
                        <td className="py-3.5 px-5 text-center font-bold text-primary bg-primary/5">
                          {renderVal(f.pro, "text-primary")}
                        </td>
                        <td className="py-3.5 px-5 text-center font-bold text-secondary">
                          {renderVal(f.campus, "text-secondary")}
                        </td>
                      </tr>
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── Enterprise Trust & Security Badges ── */}
        <div className="p-6 sm:p-8 rounded-3xl bg-surface/50 border border-border/80 backdrop-blur-xl grid grid-cols-2 sm:grid-cols-4 gap-6 text-center">
          <div className="space-y-1.5">
            <div className="w-10 h-10 rounded-2xl bg-card border border-border mx-auto flex items-center justify-center text-primary">
              <Shield className="w-5 h-5" />
            </div>
            <div className="text-xs font-bold text-foreground">256-Bit SSL Security</div>
            <div className="text-[10px] text-muted-foreground">Bank-grade data encryption</div>
          </div>

          <div className="space-y-1.5">
            <div className="w-10 h-10 rounded-2xl bg-card border border-border mx-auto flex items-center justify-center text-pps-green">
              <CreditCard className="w-5 h-5" />
            </div>
            <div className="text-xs font-bold text-foreground">Instant UPI & Cards</div>
            <div className="text-[10px] text-muted-foreground">GPay, PhonePe, Cards & Stripe</div>
          </div>

          <div className="space-y-1.5">
            <div className="w-10 h-10 rounded-2xl bg-card border border-border mx-auto flex items-center justify-center text-pps-orange">
              <Award className="w-5 h-5" />
            </div>
            <div className="text-xs font-bold text-foreground">30-Day Refund Guarantee</div>
            <div className="text-[10px] text-muted-foreground">100% Risk-free evaluation</div>
          </div>

          <div className="space-y-1.5">
            <div className="w-10 h-10 rounded-2xl bg-card border border-border mx-auto flex items-center justify-center text-secondary">
              <Zap className="w-5 h-5" />
            </div>
            <div className="text-xs font-bold text-foreground">99.9% Uptime SLA</div>
            <div className="text-[10px] text-muted-foreground">Global CDN & Offline PWA</div>
          </div>
        </div>

        {/* ── FAQ Accordion ── */}
        <div className="max-w-3xl mx-auto space-y-4 pt-6">
          <div className="text-center space-y-2 mb-8">
            <h2 className="text-2xl sm:text-3xl font-black text-foreground font-mono">
              Frequently Asked Questions
            </h2>
            <p className="text-xs text-muted-foreground">
              Everything you need to know about plans, billing, and institutional licensing.
            </p>
          </div>

          {FAQS.map((faq, i) => (
            <div key={i} className="border border-border/80 rounded-2xl bg-card/80 backdrop-blur-md overflow-hidden">
              <Button
                variant="ghost"
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                className="w-full p-4.5 sm:p-5 text-left text-xs font-bold text-foreground flex items-center justify-between cursor-pointer h-auto hover:bg-transparent"
              >
                <span>{faq.q}</span>
                <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform duration-200 ${openFaq === i ? "rotate-180" : ""}`} />
              </Button>
              {openFaq === i && (
                <div className="p-4.5 sm:p-5 pt-0 text-xs text-muted-foreground leading-relaxed border-t border-border/40 bg-surface/30">
                  {faq.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-border/40 py-8 text-center text-xs text-muted-foreground font-mono">
        © 2026 Personal Performance System • All Rights Reserved
      </footer>

      {/* Floating Scroll to Top */}
      <ScrollToTop />
    </div>
  );
}


export const PricingPage = () => {
  return (
    <SubscriptionProvider>
      <PricingContent />
    </SubscriptionProvider>
  );
};

export default PricingPage;
