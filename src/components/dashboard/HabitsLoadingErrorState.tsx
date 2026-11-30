import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

interface HabitsSkeletonGridProps {
  count?: number;
  columnsClassName?: string;
}

export function HabitsSkeletonGrid({
  count = 3,
  columnsClassName = "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
}: HabitsSkeletonGridProps) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading habits"
      className={`grid ${columnsClassName} gap-4`}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="p-5 rounded-3xl bg-card border border-border/80 space-y-3"
        >
          <div className="flex items-center gap-3">
            <Skeleton className="w-10 h-10 rounded-xl flex-shrink-0" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
          <Skeleton className="h-2.5 w-full rounded-full" />
        </div>
      ))}
    </div>
  );
}

interface HabitsErrorRetryCardProps {
  error: string | null;
  onRetry: () => void | Promise<void>;
}

export function HabitsErrorRetryCard({ error, onRetry }: HabitsErrorRetryCardProps) {
  return (
    <div
      role="alert"
      className="p-6 sm:p-8 rounded-3xl bg-card border border-destructive/30 text-center space-y-4 shadow-sm"
    >
      <div className="w-12 h-12 rounded-2xl bg-destructive/15 border border-destructive/30 text-destructive flex items-center justify-center mx-auto">
        <AlertCircle className="w-6 h-6" aria-hidden="true" />
      </div>
      <div className="space-y-1 max-w-md mx-auto">
        <h3 className="text-base font-extrabold text-foreground">
          Unable to Sync Your Habits
        </h3>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {error || "We hit a network error while loading your cloud habits. Your local progress stays safe."}
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        onClick={() => void onRetry()}
        className="rounded-xl text-xs font-bold gap-2 cursor-pointer"
      >
        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Retry Cloud Sync</span>
      </Button>
    </div>
  );
}
