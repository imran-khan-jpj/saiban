"use client";

import { IconAlertTriangle, IconClock } from "@tabler/icons-react";
import { classifyExpiry } from "@/lib/expiry";
import { cn } from "@/lib/utils";

interface ExpiryBadgeProps {
  expiry?: string | null;
  /** Compact inline layout for dropdown options and combobox triggers. */
  compact?: boolean;
  /** When `compact` is true, also render valid (>90d) expiry dates as `Exp: <date>`. */
  showValidDate?: boolean;
  className?: string;
}

export function ExpiryBadge({
  expiry,
  compact = false,
  showValidDate = false,
  className,
}: ExpiryBadgeProps) {
  const { status, displayDate } = classifyExpiry(expiry);

  if (status === "none") {
    if (compact) return null;
    return <span className="text-xs text-muted-foreground">—</span>;
  }

  if (status === "expired") {
    return (
      <div
        className={cn(
          compact
            ? "inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
            : "flex flex-col items-start gap-0.5",
          className,
        )}
      >
        {compact ? (
          <>
            <IconAlertTriangle className="h-3 w-3 shrink-0" />
            <span className="whitespace-nowrap">
              Expired{displayDate ? ` · ${displayDate}` : ""}
            </span>
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              <IconAlertTriangle className="h-3 w-3 shrink-0" />
              Expired
            </span>
            {displayDate && (
              <span className="text-xs font-medium tabular-nums text-red-600 dark:text-red-400">
                {displayDate}
              </span>
            )}
          </>
        )}
      </div>
    );
  }

  if (status === "expiring_soon") {
    return (
      <div
        className={cn(
          compact
            ? "inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300"
            : "flex flex-col items-start gap-0.5",
          className,
        )}
      >
        {compact ? (
          <>
            <IconClock className="h-3 w-3 shrink-0" />
            <span className="whitespace-nowrap">
              Expiring soon{displayDate ? ` · ${displayDate}` : ""}
            </span>
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
              <IconClock className="h-3 w-3 shrink-0" />
              Expiring soon
            </span>
            {displayDate && (
              <span className="text-xs font-medium tabular-nums text-amber-700 dark:text-amber-400">
                {displayDate}
              </span>
            )}
          </>
        )}
      </div>
    );
  }

  // valid (> 90 days)
  if (compact) {
    if (!showValidDate || !displayDate) return null;
    return (
      <span
        className={cn(
          "whitespace-nowrap text-[11px] text-muted-foreground tabular-nums",
          className,
        )}
      >
        Exp: {displayDate}
      </span>
    );
  }
  return (
    <span
      className={cn("text-xs text-muted-foreground tabular-nums", className)}
    >
      {displayDate}
    </span>
  );
}
