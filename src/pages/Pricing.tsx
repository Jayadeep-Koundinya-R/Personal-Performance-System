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
} from "lucide-react";
import { toast } from "sonner";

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
  const [interval, setInterval] = useState<"monthly" | "yearly">("yearly");
  const [region, setRegionState] = useState<CurrencyRegion>(() => {
    const saved = localStorage.getItem("pps_billing_region");
    return saved === "IN" || saved === "GLOBAL" ? saved : "IN";
  });

  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [isDemoModalOpen, setIsDemoModalOpen] = useState(false);
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);

  const selectRegion = (r: CurrencyRegion) => {
    setRegionState(r);
    localStorage.setItem("pps_billing_region", r);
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
                Monthly Billing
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
                <span>Annual Billing</span>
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

        {/* ── 3 Main Plan Cards Grid ── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mx-auto items-stretch">
          {/* Card 1: Personal Free */}
          <div className="p-6 sm:p-7 rounded-3xl bg-card/60 backdrop-blur-xl border border-border/80 flex flex-col justify-between space-y-6 shadow-xl hover:border-primary/40 hover:scale-[1.01] transition-all duration-300 group">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-surface/90 border border-border flex items-center justify-center text-2xl shadow-sm group-hover:scale-110 transition-transform">
                <Sparkles className="w-6 h-6 text-primary" />
              </div>
              <div>
                <h3 className="text-lg font-black text-foreground font-mono">Personal Free</h3>
                <p className="text-xs text-muted-foreground mt-0.5">Foundational solo habit & focus system</p>
              </div>
              <div className="font-mono text-3xl font-black text-foreground">
                {symbol}0 <span className="text-xs font-normal text-muted-foreground">/ forever</span>
              </div>
              <ul className="space-y-2.5 text-xs text-muted-foreground font-medium pt-3 border-t border-border/40">
                <li className="flex items-center gap-2 text-foreground"><Check className="w-4 h-4 text-primary flex-shrink-0" /> Up to 15 Active Habits</li>
                <li className="flex items-center gap-2 text-foreground"><Check className="w-4 h-4 text-primary flex-shrink-0" /> Pomodoro Focus Studio & Zen Mode</li>
                <li className="flex items-center gap-2 text-foreground"><Check className="w-4 h-4 text-primary flex-shrink-0" /> 2 Procedural 432Hz Soundscapes</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-primary flex-shrink-0" /> Guided Evening Reflections</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-primary flex-shrink-0" /> 1 Streak Shield / month</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-primary flex-shrink-0" /> 7-Day Analytics & Reports</li>
              </ul>
            </div>

            <Link
              to={hasActiveAccount ? "/dashboard" : "/login?tab=signup"}
              className="w-full py-3 rounded-2xl bg-surface hover:bg-card border border-border text-foreground font-bold text-xs text-center transition-all block shadow-xs"
            >
              {hasActiveAccount ? "Go to Dashboard →" : "Start Free Today"}
            </Link>
          </div>

          {/* Card 2: Student Pro (Recommended Tier) */}
          <div className="p-6 sm:p-8 rounded-3xl dark:bg-gradient-to-b dark:from-[#161a33] dark:via-[#111528] dark:to-primary/20 bg-gradient-to-b from-indigo-50 via-white to-primary/15 border-2 border-primary ring-2 ring-primary/25 shadow-2xl shadow-primary/25 flex flex-col justify-between space-y-6 relative md:-translate-y-1 transition-all duration-300">
            <div className="absolute -top-3.5 left-1/2 transform -translate-x-1/2 bg-gradient-to-r from-primary to-accent text-white text-[10px] font-mono font-black uppercase px-4 py-1 rounded-full shadow-lg border border-white/20 tracking-wider inline-flex items-center gap-1 whitespace-nowrap">
              <Star className="w-3 h-3 fill-current" />
              <span>Recommended</span>
            </div>

            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-primary/20 border border-primary/40 flex items-center justify-center text-primary shadow-md">
                <Zap className="w-6 h-6 text-primary" />
              </div>
              <div>
                <h3 className="text-lg font-black text-foreground font-mono">Student Pro</h3>
                <p className="text-xs text-muted-foreground mt-0.5">High-octane performance for achievers</p>
              </div>
              <div className="font-mono text-3xl font-black text-foreground">
                {symbol}{interval === "monthly" ? pricingConfig.proMonthly : Math.round(pricingConfig.proYearly / 12)}
                <span className="text-xs font-normal text-muted-foreground"> / month</span>
              </div>
              <ul className="space-y-2.5 text-xs text-foreground font-medium pt-3 border-t border-border/40">
                <li className="flex items-center gap-2 font-bold"><Check className="w-4 h-4 text-primary flex-shrink-0" /> Unlimited Habits & Circadian Alarms</li>
                <li className="flex items-center gap-2 font-bold"><Check className="w-4 h-4 text-primary flex-shrink-0" /> All 4 Procedural 432Hz Soundscapes</li>
                <li className="flex items-center gap-2 font-bold"><Check className="w-4 h-4 text-primary flex-shrink-0" /> Executive PDF, CSV & JSON Reports</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-primary flex-shrink-0" /> Unlimited Local AI Performance Coach</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-primary flex-shrink-0" /> 3 Streak Freezes + Auto-Shield</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-primary flex-shrink-0" /> Full Historical Velocity Analytics</li>
              </ul>
            </div>

            <Button
              onClick={() => setIsCheckoutModalOpen(true)}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-primary via-secondary to-accent text-white font-black text-xs shadow-xl shadow-primary/30 hover:opacity-95 transition-all cursor-pointer h-auto hover:scale-[1.01]"
            >
              {isPro ? "Current Plan Active (Pro)" : `Upgrade to Pro (${interval === "yearly" ? "Annual" : "Monthly"}) →`}
            </Button>
          </div>

          {/* Card 4: Campus & Institutional */}
          <div className="p-6 sm:p-7 rounded-3xl bg-card/60 backdrop-blur-xl border border-secondary/30 flex flex-col justify-between space-y-6 shadow-xl hover:border-secondary/60 hover:scale-[1.01] transition-all duration-300 group">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl bg-secondary/20 text-secondary border border-secondary/30 flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
                  <Building2 className="w-6 h-6 text-secondary" />
                </div>
                <span className="text-[10px] font-mono font-black text-pps-orange bg-pps-orange/10 px-2.5 py-1 rounded-full border border-pps-orange/30 uppercase flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Planned
                </span>
              </div>
              <div>
                <h3 className="text-lg font-black text-foreground font-mono">Campus License</h3>
                <p className="text-xs text-muted-foreground mt-0.5">For colleges, academies & schools (Inquiry & Pilots)</p>
              </div>
              <div className="font-mono text-2xl font-black text-foreground">
                {symbol}{region === "IN" ? "2,000" : "49"}
                <span className="text-xs font-normal text-muted-foreground"> / student / sem</span>
              </div>
              <ul className="space-y-2.5 text-xs text-muted-foreground font-medium pt-3 border-t border-border/40">
                <li className="flex items-center gap-2 text-foreground font-bold"><Check className="w-4 h-4 text-secondary flex-shrink-0" /> Bulk 1-Click CSV Student Rosters</li>
                <li className="flex items-center gap-2 text-foreground font-bold"><Check className="w-4 h-4 text-secondary flex-shrink-0" /> Multi-Faculty Teaching Portals</li>
                <li className="flex items-center gap-2 text-foreground font-bold"><Check className="w-4 h-4 text-secondary flex-shrink-0" /> Department Attendance Audit Logs</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-secondary flex-shrink-0" /> Campus-Wide Leaderboards</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-secondary flex-shrink-0" /> Google & Edu SSO / SAML</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-secondary flex-shrink-0" /> Dedicated Account Manager</li>
              </ul>
            </div>

            <Button
              variant="outline"
              onClick={() => setIsDemoModalOpen(true)}
              className="w-full py-3 rounded-2xl bg-secondary/15 text-secondary hover:bg-secondary/25 border border-secondary/30 font-extrabold text-xs text-center transition-all block shadow-xs cursor-pointer h-auto"
            >
              Request Institutional PO & Demo ↓
            </Button>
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
