import { useEffect, useState } from "react";
import { Download, Smartphone, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { isNativeMobile } from "@/lib/native-notifications";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_STORAGE_KEY = "pps_pwa_install_dismissed";

function isStandaloneMode(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.("(display-mode: standalone)")?.matches === true ||
    nav.standalone === true
  );
}

function PwaInstallBannerInner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DISMISS_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (dismissed || isStandaloneMode()) return;

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setDismissed(true);
      try {
        localStorage.setItem(DISMISS_STORAGE_KEY, "true");
      } catch {}
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, [dismissed]);

  if (dismissed || !deferredPrompt || isStandaloneMode()) {
    return null;
  }

  const handleInstall = async () => {
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
        setDismissed(true);
        try {
          localStorage.setItem(DISMISS_STORAGE_KEY, "true");
        } catch {}
      }
    } catch {
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    setDeferredPrompt(null);
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, "true");
    } catch {}
  };

  return (
    <AnimatePresence>
      <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-5 left-4 right-4 md:left-5 md:right-auto md:max-w-sm z-[99990]">
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.96 }}
          role="region"
          aria-label="Install PPS application"
          className="bg-card/95 border border-primary/40 text-foreground p-3.5 rounded-2xl shadow-2xl backdrop-blur-md flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center flex-shrink-0">
              <Smartphone className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-foreground truncate">Install PPS App</div>
              <div className="text-[11px] text-muted-foreground leading-snug">
                Fast offline access and reminders from your home screen.
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={handleInstall}
              className="bg-primary text-primary-foreground font-bold px-3.5 py-2.5 min-h-[44px] rounded-xl text-xs hover:opacity-90 transition-opacity flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Install</span>
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss install app prompt"
              title="Dismiss install prompt"
              className="text-muted-foreground hover:text-foreground min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-surface cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

export default function PwaInstallBanner() {
  if (typeof window !== "undefined" && isNativeMobile()) return null;
  return <PwaInstallBannerInner />;
}
