import React, { useState, useEffect, useCallback } from "react";
import { Cloud, WifiOff, RefreshCw, CheckCircle2 } from "lucide-react";
import {
  getOfflineQueueCount,
  flushOfflineQueue,
} from "@/lib/sync/offlineQueue";
import { toast } from "sonner";

export function SyncBadge() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [pendingCount, setPendingCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSynced, setLastSynced] = useState<Date | null>(null);

  const refreshCount = useCallback(() => {
    setPendingCount(getOfflineQueueCount());
  }, []);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const handleSyncCompleted = (e: CustomEvent) => {
      setLastSynced(new Date());
      setIsSyncing(false);
      refreshCount();
    };

    window.addEventListener("pps_offline_sync_completed", handleSyncCompleted as EventListener);

    // Initial count
    refreshCount();

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener(
        "pps_offline_sync_completed",
        handleSyncCompleted as EventListener
      );
    };
  }, [refreshCount]);

  const handleManualSync = async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setIsOnline(false);
      toast.info("You are offline. Changes stay saved locally and will sync when back online.");
      return;
    }
    setIsSyncing(true);
    try {
      const result = await flushOfflineQueue();
      setLastSynced(new Date());
      refreshCount();
      if (result.processed > 0) {
        window.dispatchEvent(new CustomEvent("pps_offline_sync_completed", { detail: result }));
        toast.success(`Synced ${result.processed} pending change${result.processed === 1 ? "" : "s"}.`);
      } else if (result.failed > 0) {
        toast.warning(`${result.failed} change(s) still waiting to sync.`);
      } else {
        toast.info("Everything is already up to date.");
      }
    } catch {
      toast.error("Sync failed. Will retry automatically.");
    } finally {
      refreshCount();
      setIsSyncing(false);
    }
  };

  const tooltipText = isOnline
    ? pendingCount > 0
      ? `${pendingCount} change(s) waiting to sync`
      : `All synced${lastSynced ? ` · ${lastSynced.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}`
    : "Offline — changes saved locally";

  return (
    <button
      onClick={handleManualSync}
      className="flex items-center gap-1.5 px-2 py-1 rounded-lg border transition-all duration-200 hover:scale-[1.02] cursor-pointer"
      aria-label={tooltipText}
      title={tooltipText}
    >
      <div className="flex items-center gap-1">
        {!isOnline ? (
          <WifiOff className="w-3 h-3 text-pps-red animate-pulse" />
        ) : pendingCount > 0 ? (
          <Cloud className="w-3 h-3 text-amber-500 animate-pulse" />
        ) : (
          <CheckCircle2 className="w-3 h-3 text-pps-green" />
        )}
        {isSyncing && (
          <RefreshCw className="w-3 h-3 text-primary animate-spin" />
        )}
      </div>
      {pendingCount > 0 ? (
        <span className="text-[10px] font-bold text-amber-500 font-mono">
          {pendingCount}
        </span>
      ) : (
        <span className={`text-[10px] font-bold font-mono ${isOnline ? "text-pps-green" : "text-pps-red"}`}>
          {isOnline ? "Online" : "Offline"}
        </span>
      )}
    </button>
  );
}
