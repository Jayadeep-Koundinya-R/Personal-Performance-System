/**
 * ╔══════════════════════════════════════════════════════════════════╗
 * ║  ⚠️  CRITICAL AUTH UI — DO NOT MODIFY WITHOUT TESTING  ⚠️     ║
 * ╠══════════════════════════════════════════════════════════════════╣
 * ║  This file handles user authentication UI for the entire app.   ║
 * ║  Breaking changes here will lock users out or corrupt data.      ║
 * ║                                                                ║
 * ║  Before modifying:                                              ║
 * ║  1. Read docs/AUTH_README.md for the full auth flow             ║
 * ║  2. Run: npx vitest run src/hooks/__tests__/use-auth.test.ts  ║
 * ║  3. Test all 4 login modes: Sign In, Sign Up, Demo, Google     ║
 * ║  4. Test offline behavior (disconnect internet)                  ║
 * ║  5. Test demo trial expiry flow                                  ║
 * ║  6. Test mobile viewport (390px)                                 ║
 * ║  7. Run: npm test && npm run build && npm run lint             ║
 * ║                                                                ║
 * ║  Auth bugs are P0 priority. When in doubt, ask before editing. ║
 * ╚══════════════════════════════════════════════════════════════════╝
 */

/*
  Masterwork Split-Screen Auth & Workspace Login Studio
  
  Features:
  - Dynamic 3D Ambient Background Layer (Theme-adaptive: Light Aurora & Dark Cosmic)
  - Top Navigation with Theme Switcher & Back-to-Home button
  - Left Panel: Live showcase of PPS powerhouse features (Focus Rooms, AI Coach, Alarms, Whiteboard)
  - Right Panel: Glassmorphic Auth Card with Sign In / Sign Up / Forgot Password / 7-Day Demo
  - Quick 1-Click Demo Profiles (Alex Pro, Sarah Mentor, Free Student) for instant testing
  - Google OAuth & Supabase authentication
  - Password strength analyzer & show/hide toggle
  - High-Contrast Theme Tokens (text-foreground, text-muted-foreground, bg-card, bg-surface)
*/

import React, { useState, useEffect, useMemo } from "react";
import { useAuth, TRIAL_DURATION_DAYS } from "@/hooks/use-auth";
import { useTheme } from "@/hooks/use-theme";
import { Navigate, Link, useSearchParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ThreeDBackground } from "@/components/ui/ThreeDBackground";
import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";
import {
  Eye,
  EyeOff,
  ArrowLeft,
  Zap,
  Sparkles,
  Shield,
  Video,
  CheckCircle2,
  Lock,
  Users,
  Compass,
  ArrowRight,
  Bot,
  Clock,
  Flame,
  Star,
  Sun,
  Moon,
  AlertCircle,
  CheckCircle,
  Target
} from "lucide-react";
import { toast } from "sonner";

/* ── Password Strength Analyzer ──────────────────────── */
function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: "", color: "" };
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;

  if (score <= 1) return { score: 20, label: "Weak", color: "bg-red-500" };
  if (score === 2) return { score: 40, label: "Fair", color: "bg-orange-500" };
  if (score === 3) return { score: 60, label: "Good", color: "bg-yellow-500" };
  if (score === 4) return { score: 80, label: "Strong", color: "bg-pps-green" };
  return { score: 100, label: "Excellent", color: "bg-pps-green" };
}

/* ── Email Validation ────────────────────────────────── */
function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/* ── Powerhouse Modules Showcase ─────────────────────── */
const BRAND_FEATURES = [
  { icon: Target, title: "Focus Studio & Pomodoro", desc: "Distraction-free 25m/45m sprints with floating timer & 432Hz acoustics", badge: "Core" },
  { icon: Bot, title: "Local-First AI Coach", desc: "Private rule-based coaching audits & optional local Ollama execution", badge: "Private" },
  { icon: Clock, title: "Circadian Alarms", desc: "Align habits with biological peak energy windows & smart scheduling", badge: "Smart" },
  { icon: Flame, title: "Auto-Streak Shields", desc: "Unbroken consistency chains with automated freeze credit protection", badge: "Shield" },
];

const LoginPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialTab = (searchParams.get("tab") === "signup" ? "signup" : searchParams.get("tab") === "demo" ? "demo" : "signin") as "signin" | "signup" | "forgot" | "demo";
  const [tab, setTab] = useState<"signin" | "signup" | "forgot" | "demo">(initialTab);

  const { theme, toggleTheme } = useTheme();
  const { user, login, signup, loginAsGuest, logout, resetPassword, isLoggedIn, loading, loginWithGoogle } = useAuth();

  const [message, setMessage] = useState<{ text: string; type: "error" | "success" } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const [signinEmail, setSigninEmail] = useState("");
  const [signinPassword, setSigninPassword] = useState("");
  const [signinEmailTouched, setSigninEmailTouched] = useState(false);
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupConfirm, setSignupConfirm] = useState("");
  const [signupEmailTouched, setSignupEmailTouched] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [guestName, setGuestName] = useState(() => localStorage.getItem("pps_guest_name") || "");
  const [sessionDuration, setSessionDuration] = useState(() => {
    const stored = localStorage.getItem("pps_session_duration");
    return stored ? parseInt(stored) : 7;
  });

  const [showSigninPw, setShowSigninPw] = useState(false);
  const [showSignupPw, setShowSignupPw] = useState(false);
  const [showSignupConfirm, setShowSignupConfirm] = useState(false);
  const [showCustomGuestName, setShowCustomGuestName] = useState(false);

  useEffect(() => {
    const t = searchParams.get("tab");
    if (t === "signup") setTab("signup");
    else if (t === "signin") setTab("signin");
    else if (t === "demo") setTab("demo");

    // Handle demo expiry redirect
    const expired = searchParams.get("expired");
    if (expired === "true") {
      setTab("signup");
      setMessage({
        text: "Your demo has expired. Create an account to keep your progress and continue building habits.",
        type: "success",
      });
      return;
    }

    const errDesc = searchParams.get("error_description") || searchParams.get("error");
    if (errDesc) {
      const decoded = decodeURIComponent(errDesc.replace(/\+/g, " "));
      setMessage({
        text: decoded.includes("provider") || decoded.includes("not enabled")
          ? "Google Authentication is not enabled in your Supabase project. Please use standard email login."
          : `Authentication Error: ${decoded}`,
        type: "error",
      });
      return;
    }

    if (window.location.hash) {
      const hashParams = new URLSearchParams(window.location.hash.substring(1));
      const hashErr = hashParams.get("error_description") || hashParams.get("error");
      if (hashErr) {
        const decoded = decodeURIComponent(hashErr.replace(/\+/g, " "));
        setMessage({
          text: decoded.includes("provider") || decoded.includes("not enabled")
            ? "Google Authentication is not enabled in your Supabase project. Please use standard email login."
            : `Authentication Error: ${decoded}`,
          type: "error",
        });
      }
    }
  }, [searchParams]);

  const pwStrength = useMemo(() => getPasswordStrength(signupPassword), [signupPassword]);

  // Check guest trial expiry
  const isGuestTrialExpired = (() => {
    const createdAt = localStorage.getItem("pps_guest_created_at");
    if (!createdAt) return false;
    const elapsed = Date.now() - new Date(createdAt).getTime();
    return elapsed >= TRIAL_DURATION_DAYS * 24 * 60 * 60 * 1000;
  })();

  // Only auto-redirect to /dashboard if user has a REAL registered account (not temporary demo mode).
  // A user in demo mode who visits /login MUST be able to enter their credentials to sign in or register!
  if (!loading && isLoggedIn && !user?.isGuest) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSignIn = async (overrideEmail?: string, overridePw?: string) => {
    setSubmitting(true);
    setMessage(null);
    const emailToUse = (overrideEmail || signinEmail).trim().toLowerCase();
    const pwToUse = overridePw || signinPassword;

    if (!emailToUse || !pwToUse) {
      setMessage({ text: "Please enter your email and password.", type: "error" });
      setSubmitting(false);
      return;
    }

    if (!isValidEmail(emailToUse)) {
      setMessage({ text: "Please enter a valid email address.", type: "error" });
      setSubmitting(false);
      return;
    }

    const error = await login(emailToUse, pwToUse, sessionDuration);
    if (error) {
      setMessage({ text: error, type: "error" });
      // Offer retry for network errors
      const isNetwork = error.toLowerCase().includes("unable to connect") || error.toLowerCase().includes("internet");
      if (isNetwork && retryCount < 3) {
        setRetryCount((prev) => prev + 1);
      }
    } else {
      setRetryCount(0);
    }
    setSubmitting(false);
  };

  const handleSignUp = async () => {
    setSubmitting(true);
    setMessage(null);
    const result = await signup(signupEmail.trim().toLowerCase(), signupPassword, signupConfirm);
    if (result === "SUCCESS_CONFIRMATION_REQUIRED") {
      setMessage({ text: "Account created! Please check your email inbox to confirm your account before logging in.", type: "success" });
    } else if (result) {
      setMessage({ text: result, type: "error" });
    } else {
      setMessage({ text: "Account created! Redirecting to dashboard…", type: "success" });
    }
    setSubmitting(false);
  };

  const handleForgotPassword = async () => {
    setSubmitting(true);
    setMessage(null);
    const error = await resetPassword(forgotEmail.trim().toLowerCase());
    if (error) {
      setMessage({ text: error, type: "error" });
    } else {
      setMessage({ text: "If an account exists with that email, you'll receive a password reset link shortly.", type: "success" });
    }
    setSubmitting(false);
  };

  const handleGuestSubmit = () => {
    if (!guestName.trim()) {
      setMessage({ text: "Please enter a display name to begin your demo session.", type: "error" });
      return;
    }
    setMessage(null);

    // If previous demo trial expired, fully reset guest markers for a clean start
    if (isGuestTrialExpired) {
      localStorage.removeItem("pps_guest_created_at");
      localStorage.removeItem("pps_guest");
      localStorage.removeItem("pps_guest_onboarded");
      localStorage.removeItem("pps_onboarding_completed");
      try {
        if (typeof document !== "undefined") {
          document.cookie = "pps_gt=; max-age=0; path=/";
        }
      } catch {}
    }

    loginAsGuest(guestName.trim());

    // Set onboarded keys
    localStorage.setItem("pps_guest_onboarded", "true");
    localStorage.setItem("pps_onboarding_completed", "true");
    toast.success(`Welcome to PPS, ${guestName.trim()}! ${TRIAL_DURATION_DAYS}-Day Demo Active.`);
    navigate("/dashboard");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      if (tab === "signin") handleSignIn();
      else if (tab === "signup") handleSignUp();
      else if (tab === "demo") handleGuestSubmit();
      else handleForgotPassword();
    }
  };

  const inputCls = "w-full bg-surface border border-border/80 px-4 py-3 rounded-2xl text-foreground text-xs font-bold outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 focus-visible:ring-offset-1 placeholder:text-muted-foreground/50 placeholder:font-normal transition-all shadow-xs";
  const labelCls = "text-[11px] font-extrabold uppercase font-mono tracking-wider text-muted-foreground";

  return (
    <div className="min-h-screen flex flex-col bg-background relative selection:bg-primary selection:text-white transition-colors duration-500 overflow-x-hidden">
      {/* 🌌 Dynamic 3D Ambient Background Layer */}
      <ThreeDBackground />

      {/* ═══════════ TOP GLOBAL NAV BAR ═══════════ */}
      <nav className="w-full border-b border-border/50 bg-card/85 backdrop-blur-md px-6 py-3.5 flex items-center justify-between z-30 sticky top-0 shadow-xs">
        <Link
          to="/"
          className="flex items-center gap-2 text-xs font-extrabold text-muted-foreground hover:text-foreground bg-surface/80 hover:bg-surface border border-border/80 px-3.5 py-1.5 rounded-2xl transition-all group shadow-xs"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
          <span>Back to Home</span>
        </Link>

        <div className="flex items-center gap-3">
          <Link to="/" className="flex items-center group">
            <BrandLogo size="md" variant="square" badge="v1.0 OS" />
          </Link>
        </div>

        <div className="flex items-center gap-2">
          {/* Theme Switcher */}
          <Button
            variant="outline"
            onClick={toggleTheme}
            className="bg-surface border border-border/80 rounded-2xl px-3 py-1.5 text-xs font-bold cursor-pointer hover:bg-primary/10 transition-colors flex items-center gap-1.5 text-foreground shadow-xs h-auto"
            title="Toggle theme"
            aria-label={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span className="text-[11px] hidden sm:inline">{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
          </Button>

          <Link
            to="/pricing"
            className="text-xs bg-primary/15 text-primary border border-primary/30 px-3 py-1.5 rounded-2xl font-extrabold hover:bg-primary hover:text-primary-foreground transition-all shadow-xs"
          >
            Plans
          </Link>
        </div>
      </nav>

      <div className="flex-1 flex flex-col lg:flex-row relative z-10">
        {/* ═══════════ LEFT PANEL (Dynamic Brand Showcase) ═══════════ */}
        <div className="hidden lg:flex lg:w-[50%] p-10 xl:p-14 flex-col justify-between border-r border-border/40 bg-card/40 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="space-y-6 max-w-xl"
          >
            <div className="inline-flex items-center gap-2 text-xs font-mono font-extrabold text-primary bg-primary/15 border border-primary/30 px-3.5 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5 text-pps-yellow" />
              <span>Next-Gen Habit & Performance Architecture</span>
            </div>

            <h1 className="text-3xl xl:text-4xl font-black leading-tight text-foreground font-mono tracking-tight">
              Transform Daily Execution.
              <br />
              <span className="bg-gradient-to-r from-primary via-indigo-400 to-secondary bg-clip-text text-transparent">
                Unlock Peak Performance.
              </span>
            </h1>

            <p className="text-muted-foreground text-xs font-medium leading-relaxed">
              The single-player performance OS combining circadian alarms, Pomodoro focus studio, 432Hz soundscapes, and habit streak protection.
            </p>

            {/* Feature Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
              {BRAND_FEATURES.map((f, i) => (
                <motion.div
                  key={f.title}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 + i * 0.08, type: "spring", stiffness: 260, damping: 20 }}
                  className="p-4 rounded-3xl bg-card border border-border/80 hover:border-primary/40 transition-all shadow-xs space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary"><f.icon className="w-4 h-4" /></div>
                    <span className="text-[9.5px] font-mono font-bold bg-primary/15 text-primary border border-primary/30 px-2 py-0.5 rounded-full">
                      {f.badge}
                    </span>
                  </div>
                  <div>
                    <h4 className="text-xs font-extrabold text-foreground">{f.title}</h4>
                    <p className="text-[11px] text-muted-foreground font-medium mt-0.5 leading-relaxed">{f.desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Social Proof & Metrics */}
            <div className="p-4 rounded-3xl bg-surface/60 border border-border/80 flex items-center justify-around text-center shadow-xs">
              <div>
                <div className="text-lg font-black font-mono text-primary">5,000+</div>
                <div className="text-[10.5px] font-extrabold text-muted-foreground">Active Routines</div>
              </div>
              <div className="h-7 w-px bg-border/80" />
              <div>
                <div className="text-lg font-black font-mono text-pps-green">99.9%</div>
                <div className="text-[10.5px] font-extrabold text-muted-foreground">Offline Sync Ready</div>
              </div>
              <div className="h-7 w-px bg-border/80" />
              <div>
                <div className="text-lg font-black font-mono text-pps-yellow flex items-center justify-center gap-1">
                  <span>4.9</span>
                  <Star className="w-4 h-4 fill-current" />
                </div>
                <div className="text-[10.5px] font-extrabold text-muted-foreground">Beta Rating</div>
              </div>
            </div>
          </motion.div>

          <div className="text-[11px] text-muted-foreground font-mono font-medium pt-6 flex items-center justify-between">
            <span>© 2026 UpaLakshya Labs</span>
            <span>Enterprise Security • 256-Bit SSL</span>
          </div>
        </div>

        {/* ═══════════ RIGHT PANEL (Interactive Auth Studio Card) ═══════════ */}
        <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="w-full max-w-[460px]"
          >
            <div className="bg-card/90 backdrop-blur-xl border border-border rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5 relative overflow-hidden">
              {/* Header */}
              <div>
                <h2 className="text-xl font-black text-foreground font-mono tracking-tight flex items-center gap-2">
                  <span>
                    {tab === "forgot"
                      ? "Reset Password"
                      : tab === "signup"
                      ? "Create Your Account"
                      : tab === "demo"
                      ? `Instant ${TRIAL_DURATION_DAYS}-Day Demo Trial`
                      : "Welcome Back"}
                  </span>
                </h2>
                <p className="text-xs text-muted-foreground font-medium mt-1">
                  {tab === "forgot"
                    ? "Enter your email to receive a recovery link"
                    : tab === "signup"
                    ? "Join thousands building high-performance atomic habits"
                    : tab === "demo"
                    ? "Zero registration & no credit card required"
                    : "Sign in to access your habits, focus studio, and streaks"}
                </p>
              </div>

              {/* ── Active Demo Session Notice Banner ── */}
              {user?.isGuest && (
                <div className="p-3.5 rounded-2xl bg-primary/10 border border-primary/30 flex items-center justify-between gap-3 text-xs shadow-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Sparkles className="w-4 h-4 text-primary shrink-0" />
                    <span className="text-foreground text-[11px] leading-snug">
                      Browsing in <strong>{TRIAL_DURATION_DAYS}-Day Demo Mode</strong>. Sign in or register below to save and sync your habits to the cloud!
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="link"
                    onClick={() => {
                      logout();
                      toast.info("Demo session ended. Please sign in or register.");
                    }}
                    className="text-[11px] font-bold text-muted-foreground hover:text-foreground underline cursor-pointer shrink-0 h-auto p-0"
                  >
                    Exit Demo
                  </Button>
                </div>
              )}

              {/* ── 3-WAY TAB SELECTOR PILLS ── */}
              {tab !== "forgot" && (
                <div className="flex bg-surface/80 border border-border/80 rounded-2xl p-1 shadow-xs">
                  <Button
                    variant="ghost"
                    onClick={() => { setTab("signin"); setMessage(null); }}
                    className={`flex-1 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-all h-auto ${
                      tab === "signin" ? "bg-primary text-primary-foreground shadow-xs hover:bg-primary" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Sign In
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => { setTab("signup"); setMessage(null); }}
                    className={`flex-1 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-all h-auto ${
                      tab === "signup" ? "bg-primary text-primary-foreground shadow-xs hover:bg-primary" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Sign Up
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => { setTab("demo"); setMessage(null); }}
                    className={`flex-1 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-all flex items-center justify-center gap-1 h-auto ${
                      tab === "demo" ? "bg-pps-green text-white shadow-xs hover:bg-pps-green" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Zap className="w-3 h-3 text-pps-yellow" />
                    <span>Demo</span>
                  </Button>
                </div>
              )}

              {/* Feedback Error / Success Alert Box */}
              {message && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  role={message.type === "error" ? "alert" : "status"}
                  aria-live="polite"
                  className={`text-xs p-3.5 rounded-2xl border font-bold flex items-start gap-2.5 shadow-xs ${
                    message.type === "error"
                      ? "bg-destructive/15 text-destructive border-destructive/30"
                      : "bg-pps-green/15 text-pps-green border-pps-green/30"
                  }`}
                >
                  <span className="text-sm flex-shrink-0 mt-0.5" aria-hidden="true">{message.type === "error" ? <AlertCircle className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}</span>
                  <span className="leading-relaxed">{message.text}</span>
                </motion.div>
              )}

              {/* ── FORM 1: SIGN IN ── */}
              <AnimatePresence mode="wait">
                {tab === "signin" && (
                  <motion.div
                    key="signin"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-4"
                  >
                    <div className="space-y-1">
                      <label htmlFor="signin-email" className={labelCls}>Email Address</label>
                      <input
                        id="signin-email"
                        type="email"
                        placeholder="you@email.com"
                        value={signinEmail}
                        onChange={(e) => setSigninEmail(e.target.value)}
                        onBlur={() => setSigninEmailTouched(true)}
                        onKeyDown={(e) => { if (e.key === "Enter") handleSignIn(); }}
                        required
                        autoComplete="email"
                        aria-invalid={signinEmailTouched && !isValidEmail(signinEmail)}
                        aria-describedby={signinEmailTouched && signinEmail && !isValidEmail(signinEmail) ? "signin-email-error" : undefined}
                        className={inputCls}
                      />
                      {signinEmailTouched && signinEmail && !isValidEmail(signinEmail) && (
                        <span id="signin-email-error" role="alert" className="text-[10px] text-destructive font-bold mt-1 block">Please enter a valid email address.</span>
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between items-center">
                        <label htmlFor="signin-password" className={labelCls}>Password</label>
                        <Button
                          type="button"
                          variant="link"
                          onClick={() => { setTab("forgot"); setMessage(null); }}
                          className="text-[11.5px] text-primary hover:underline cursor-pointer font-bold p-0 h-auto"
                        >
                          Forgot?
                        </Button>
                      </div>
                      <div className="relative">
                        <input
                          id="signin-password"
                          type={showSigninPw ? "text" : "password"}
                          placeholder="••••••••"
                          value={signinPassword}
                          onChange={(e) => setSigninPassword(e.target.value)}
                          onKeyDown={(e) => { if (e.key === "Enter") handleSignIn(); }}
                          required
                          autoComplete="current-password"
                          aria-invalid={signinPassword.length > 0 && signinPassword.length < 6}
                          className={`${inputCls} pr-10`}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={showSigninPw ? "Hide password" : "Show password"}
                          aria-pressed={showSigninPw}
                          onClick={() => setShowSigninPw(!showSigninPw)}
                          className="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer h-8 w-8"
                        >
                          {showSigninPw ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="remember-duration" className={labelCls}>Remember Me For</label>
                      <select
                        id="remember-duration"
                        value={sessionDuration}
                        onChange={(e) => {
                          const val = parseInt(e.target.value);
                          setSessionDuration(val);
                          try { localStorage.setItem("pps_session_duration", String(val)); } catch {}
                        }}
                        className={inputCls}
                      >
                        <option value={1}>1 day</option>
                        <option value={7}>7 days (Default)</option>
                        <option value={30}>30 days</option>
                      </select>
                    </div>

                    <Button
                      onClick={() => handleSignIn()}
                      disabled={submitting}
                      aria-busy={submitting}
                      className="w-full bg-primary text-primary-foreground font-black py-3 rounded-2xl hover:bg-primary/90 transition-all cursor-pointer shadow-md text-xs disabled:opacity-50 h-auto"
                    >
                      {submitting ? "Signing in..." : "Sign In to Workspace"}
                    </Button>
                    {message?.type === "error" && retryCount > 0 && retryCount <= 3 && message.text.includes("Unable to connect") && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => handleSignIn()}
                        disabled={submitting}
                        className="w-full py-2 rounded-2xl text-xs font-bold cursor-pointer h-auto"
                      >
                        Retry ({retryCount}/3)
                      </Button>
                    )}
                  </motion.div>
                )}

                {/* ── FORM 2: SIGN UP ── */}
                {tab === "signup" && (
                  <motion.div
                    key="signup"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-3.5"
                  >
                    <div className="space-y-1">
                      <label htmlFor="signup-email" className={labelCls}>Email Address</label>
                      <input
                        id="signup-email"
                        type="email"
                        placeholder="you@email.com"
                        value={signupEmail}
                        onChange={(e) => setSignupEmail(e.target.value)}
                        onBlur={() => setSignupEmailTouched(true)}
                        onKeyDown={(e) => { if (e.key === "Enter") handleSignUp(); }}
                        required
                        autoComplete="email"
                        aria-invalid={signupEmailTouched && !isValidEmail(signupEmail)}
                        aria-describedby={signupEmailTouched && signupEmail && !isValidEmail(signupEmail) ? "signup-email-error" : undefined}
                        className={inputCls}
                      />
                      {signupEmailTouched && signupEmail && !isValidEmail(signupEmail) && (
                        <span id="signup-email-error" role="alert" className="text-[10px] text-destructive font-bold mt-1 block">Please enter a valid email address.</span>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="signup-password" className={labelCls}>Password</label>
                      <div className="relative">
                        <input
                          id="signup-password"
                          type={showSignupPw ? "text" : "password"}
                          placeholder="Min 8 chars, 1 uppercase, 1 number"
                          value={signupPassword}
                          onChange={(e) => setSignupPassword(e.target.value)}
                          onKeyDown={(e) => { if (e.key === "Enter") handleSignUp(); }}
                          required
                          autoComplete="new-password"
                          aria-invalid={Boolean(signupPassword) && pwStrength.score < 50}
                          className={`${inputCls} pr-10`}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={showSignupPw ? "Hide password" : "Show password"}
                          aria-pressed={showSignupPw}
                          onClick={() => setShowSignupPw(!showSignupPw)}
                          className="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer h-8 w-8"
                        >
                          {showSignupPw ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                        </Button>
                      </div>
                      {signupPassword && (
                        <div className="mt-1 space-y-1">
                          <div className="w-full h-1.5 bg-surface rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${pwStrength.color}`}
                              style={{ width: `${pwStrength.score}%` }}
                            />
                          </div>
                          <div className="text-[10px] text-muted-foreground font-mono font-bold">Strength: {pwStrength.label}</div>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="signup-confirm" className={labelCls}>Confirm Password</label>
                      <div className="relative">
                        <input
                          id="signup-confirm"
                          type={showSignupConfirm ? "text" : "password"}
                          placeholder="Repeat password"
                          value={signupConfirm}
                          onChange={(e) => setSignupConfirm(e.target.value)}
                          onKeyDown={(e) => { if (e.key === "Enter") handleSignUp(); }}
                          required
                          autoComplete="new-password"
                          aria-invalid={Boolean(signupConfirm) && signupPassword !== signupConfirm}
                          aria-describedby={signupConfirm && signupPassword !== signupConfirm ? "signup-confirm-error" : undefined}
                          className={`${inputCls} pr-10`}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={showSignupConfirm ? "Hide confirm password" : "Show confirm password"}
                          aria-pressed={showSignupConfirm}
                          onClick={() => setShowSignupConfirm(!showSignupConfirm)}
                          className="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer h-8 w-8"
                        >
                          {showSignupConfirm ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                        </Button>
                      </div>
                      {signupConfirm && signupPassword !== signupConfirm && (
                        <span id="signup-confirm-error" role="alert" className="text-[10px] text-destructive font-bold mt-1 block">Passwords do not match.</span>
                      )}
                    </div>

                    <Button
                      onClick={handleSignUp}
                      disabled={submitting}
                      aria-busy={submitting}
                      className="w-full bg-primary text-primary-foreground font-black py-3 rounded-2xl hover:bg-primary/90 transition-all cursor-pointer shadow-md text-xs disabled:opacity-50 h-auto"
                    >
                      {submitting ? "Creating Workspace..." : (
                        <span className="flex items-center justify-center gap-1.5">
                          Create Account (Free {TRIAL_DURATION_DAYS} Days) <Sparkles className="w-4 h-4" />
                        </span>
                      )}
                    </Button>
                  </motion.div>
                )}

                {/* ── FORM 3: INSTANT GUEST DEMO ── */}
                {tab === "demo" && (
                  <motion.div
                    key="demo"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-4"
                  >
                    <div className="p-3.5 bg-pps-green/10 border border-pps-green/30 rounded-2xl flex items-center gap-3">
                      <Zap className="w-6 h-6 text-pps-yellow flex-shrink-0" />
                      <div>
                        <div className="text-xs font-black text-pps-green">Zero-Friction {TRIAL_DURATION_DAYS}-Day Access</div>
                        <div className="text-[11px] text-muted-foreground font-medium mt-0.5">
                          Instant access to sample habits, focus studio, soundscapes, and analytics.
                        </div>
                      </div>
                    </div>

                    {/* Quick Demo Profiles — Aligned 3-Column Persona Hierarchy */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider text-muted-foreground">
                        <span>Quick Start — Pick a Persona</span>
                        <span className="text-[9.5px] font-normal normal-case">1-click instant launch</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2.5">
                        {[
                          {
                            id: "Alex",
                            role: "Deep Focus",
                            icon: Flame,
                            cls: "bg-primary/10 border-primary/35 hover:bg-primary/20 hover:border-primary/60 text-primary",
                          },
                          {
                            id: "Sarah",
                            role: "Daily Planner",
                            icon: Shield,
                            cls: "bg-amber-500/10 border-amber-500/35 hover:bg-amber-500/20 hover:border-amber-500/60 text-amber-500",
                          },
                          {
                            id: "Explorer",
                            role: "Starter Stack",
                            icon: Compass,
                            cls: "bg-emerald-500/10 border-emerald-500/35 hover:bg-emerald-500/20 hover:border-emerald-500/60 text-emerald-500",
                          },
                        ].map((persona) => {
                          const Icon = persona.icon;
                          return (
                            <button
                              key={persona.id}
                              type="button"
                              onClick={() => {
                                localStorage.removeItem("pps_guest_created_at");
                                localStorage.removeItem("pps_guest");
                                localStorage.removeItem("pps_guest_onboarded");
                                localStorage.removeItem("pps_onboarding_completed");
                                localStorage.removeItem("habits_guest");
                                localStorage.removeItem("pps_tooltip_tour_done");
                                localStorage.setItem("pps_demo_persona", persona.id);
                                try { document.cookie = "pps_gt=; max-age=0; path=/"; } catch {}
                                setGuestName(persona.id);
                                loginAsGuest(persona.id);
                                toast.success(`Welcome to PPS, ${persona.id}! ${TRIAL_DURATION_DAYS}-Day Demo Active.`);
                                navigate("/dashboard");
                              }}
                              className={`p-3 rounded-2xl border transition-all cursor-pointer flex flex-col items-center justify-center text-center gap-1 min-h-[84px] shadow-2xs ${persona.cls}`}
                            >
                              <Icon className="w-4 h-4 mb-0.5" />
                              <div className="text-xs font-black text-foreground leading-tight">{persona.id}</div>
                              <div className="text-[10px] text-muted-foreground font-mono leading-tight">{persona.role}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Custom Name Entry (Aligned Label + Field + CTA Grid) */}
                    <div className="pt-2 border-t border-border/40">
                      <button
                        type="button"
                        onClick={() => setShowCustomGuestName((v) => !v)}
                        aria-expanded={showCustomGuestName}
                        className="w-full text-center text-xs font-bold text-muted-foreground hover:text-foreground py-1.5 cursor-pointer flex items-center justify-center gap-1"
                      >
                        <span>{showCustomGuestName ? "Hide custom name" : "Use your own name"}</span>
                      </button>

                      {showCustomGuestName && (
                        <div className="space-y-3 pt-2.5">
                          <div className="grid grid-cols-1 gap-1.5 text-left">
                            <label htmlFor="guest-display-name" className={labelCls}>Your Display Name</label>
                            <input
                              id="guest-display-name"
                              type="text"
                              placeholder="Enter your name (e.g. Alex)"
                              value={guestName}
                              onChange={(e) => {
                                setGuestName(e.target.value);
                                if (message?.type === "error") setMessage(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" && guestName.trim() && !submitting) handleGuestSubmit();
                              }}
                              className={inputCls}
                              autoFocus
                            />
                          </div>

                          <Button
                            onClick={handleGuestSubmit}
                            disabled={!guestName.trim() || submitting}
                            className="w-full bg-pps-green text-white font-black py-3 rounded-2xl hover:opacity-90 transition-all cursor-pointer shadow-md text-xs disabled:opacity-50 h-auto"
                          >
                            Enter {TRIAL_DURATION_DAYS}-Day Demo Dashboard →
                          </Button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}

                {/* ── FORM 4: FORGOT PASSWORD ── */}
                {tab === "forgot" && (
                  <motion.div
                    key="forgot"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-4"
                  >
                    <div className="space-y-1">
                      <label htmlFor="forgot-email" className={labelCls}>Account Email Address</label>
                      <input
                        id="forgot-email"
                        type="email"
                        placeholder="you@email.com"
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter" && !submitting) handleForgotPassword(); }}
                        required
                        autoComplete="email"
                        className={inputCls}
                      />
                    </div>

                    <Button
                      onClick={handleForgotPassword}
                      disabled={submitting}
                      aria-busy={submitting}
                      className="w-full bg-primary text-primary-foreground font-black py-3 rounded-2xl hover:bg-primary/90 transition-all cursor-pointer shadow-md text-xs disabled:opacity-50 h-auto"
                    >
                      {submitting ? "Sending Recovery Link..." : "Send Password Reset Link"}
                    </Button>

                    <Button
                      variant="ghost"
                      onClick={() => { setTab("signin"); setMessage(null); }}
                      className="w-full text-center text-xs font-bold text-muted-foreground hover:text-foreground cursor-pointer py-1 h-auto"
                    >
                      ← Back to Sign In
                    </Button>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ── Google OAuth & Divider ── */}
              {tab !== "forgot" && (
                <div className="space-y-4 pt-2 border-t border-border/40">
                  <div className="relative text-center text-muted-foreground text-[11px] font-mono uppercase font-bold">
                    <div className="absolute top-1/2 left-0 w-[40%] h-px bg-border/60" />
                    <div className="absolute top-1/2 right-0 w-[40%] h-px bg-border/60" />
                    <span>OR</span>
                  </div>

                  <Button
                    variant="outline"
                    disabled={submitting}
                    onClick={async () => {
                      setSubmitting(true);
                      setMessage(null);
                      const err = await loginWithGoogle();
                      if (err) {
                        setMessage({ text: err, type: "error" });
                        setSubmitting(false);
                      }
                    }}
                    className="w-full py-2.5 rounded-2xl border border-border/80 bg-surface/80 text-foreground text-xs font-extrabold cursor-pointer hover:border-primary/50 hover:bg-surface transition-all flex items-center justify-center gap-2.5 shadow-xs disabled:opacity-50 h-auto"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                    <span>{submitting ? "Redirecting..." : "Continue with Google"}</span>
                  </Button>
                </div>
              )}

              {/* Footer Links */}
              <div className="text-center text-[11px] text-muted-foreground font-mono space-x-2 pt-2 border-t border-border/40">
                <Link to="/pricing" className="text-primary hover:underline font-bold">Plans & Pricing</Link>
                <span>•</span>
                <Link to="/privacy" className="hover:underline">Privacy</Link>
                <span>•</span>
                <Link to="/terms" className="hover:underline">Terms</Link>
                <span>•</span>
                <a href="mailto:upalakshyasupport@gmail.com" className="hover:underline text-secondary font-bold">Campus Sales</a>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
