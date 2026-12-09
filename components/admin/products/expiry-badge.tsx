"use client";

import { IconAlertTriangle, IconClock } from "@tabler/icons-react";
import { StatusBadge } from "@/components/common/status-badge";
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
    if (compact) {
      return (
        <StatusBadge variant="danger" size="sm" className={className}>
          <IconAlertTriangle className="h-3 w-3 shrink-0" />
          <span className="whitespace-nowrap">
            Expired{displayDate ? ` · ${displayDate}` : ""}
          </span>
        </StatusBadge>
      );
    }
    return (
      <div className={cn("flex flex-col items-start gap-0.5", className)}>
        <StatusBadge variant="danger" size="sm">
          <IconAlertTriangle className="h-3 w-3 shrink-0" />
          Expired
        </StatusBadge>
        {displayDate && (
          <span className="text-xs font-medium tabular-nums text-red-600 dark:text-red-400">
            {displayDate}
          </span>
        )}
      </div>
    );
  }

  if (status === "expiring_soon") {
    if (compact) {
      return (
        <StatusBadge variant="warning" size="sm" className={className}>
          <IconClock className="h-3 w-3 shrink-0" />
          <span className="whitespace-nowrap">
            Expiring soon{displayDate ? ` · ${displayDate}` : ""}
          </span>
        </StatusBadge>
      );
    }
    return (
      <div className={cn("flex flex-col items-start gap-0.5", className)}>
        <StatusBadge variant="warning" size="sm">
          <IconClock className="h-3 w-3 shrink-0" />
          Expiring soon
        </StatusBadge>
        {displayDate && (
          <span className="text-xs font-medium tabular-nums text-amber-700 dark:text-amber-400">
            {displayDate}
          </span>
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
