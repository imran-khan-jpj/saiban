import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

export type StatusBadgeVariant =
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "neutral";

export type StatusBadgeSize = "sm" | "md";

export const STATUS_BADGE_VARIANT_STYLES: Record<StatusBadgeVariant, string> = {
  success:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300",
  warning:
    "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300",
  danger:
    "border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300",
  info: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-300",
  neutral:
    "border-border bg-muted/60 text-muted-foreground dark:border-border dark:bg-muted/40 dark:text-muted-foreground",
};

export const STATUS_BADGE_DOT_STYLES: Record<StatusBadgeVariant, string> = {
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-red-500",
  info: "bg-blue-500",
  neutral: "bg-muted-foreground/70",
};

const SIZE_STYLES: Record<StatusBadgeSize, string> = {
  sm: "px-2 py-0.5 text-[11px] gap-1",
  md: "px-2.5 py-0.5 text-xs gap-1.5",
};

const STATUS_TO_VARIANT: Record<string, StatusBadgeVariant> = {
  completed: "success",
  credit: "success",
  we_owe_customer: "success",
  in_stock: "success",
  pending: "warning",
  low_stock: "warning",
  expiring_soon: "warning",
  warn: "warning",
  cancelled: "danger",
  debit: "danger",
  customer_owes: "danger",
  out_of_stock: "danger",
  expired: "danger",
  danger: "danger",
  info: "info",
  settled: "neutral",
};

export function resolveStatusBadgeVariant(
  status?: string | null,
): StatusBadgeVariant {
  if (!status) return "neutral";
  return STATUS_TO_VARIANT[status.toLowerCase()] ?? "neutral";
}

export function statusBadgeClassName(
  variant: StatusBadgeVariant = "neutral",
  size: StatusBadgeSize = "md",
  className?: string,
): string {
  return cn(
    "inline-flex items-center rounded-full border font-medium leading-tight whitespace-nowrap transition-colors",
    SIZE_STYLES[size],
    STATUS_BADGE_VARIANT_STYLES[variant],
    className,
  );
}

export interface StatusBadgeProps
  extends React.HTMLAttributes<HTMLSpanElement> {
  /** Semantic visual tone. If omitted and `status` is provided, resolved automatically. */
  variant?: StatusBadgeVariant;
  /** Optional domain status string (e.g. "pending", "completed", "cancelled", "debit", "credit"). */
  status?: string;
  /** Pill size. Defaults to "md". */
  size?: StatusBadgeSize;
  /** Render a small leading status dot. */
  dot?: boolean;
  /** Render as child element (e.g. Next.js Link) with unified status pill styling. */
  asChild?: boolean;
}

export function StatusBadge({
  variant,
  status,
  size = "md",
  dot = false,
  asChild = false,
  className,
  children,
  ...props
}: StatusBadgeProps) {
  const resolvedVariant = variant ?? resolveStatusBadgeVariant(status);
  const classes = statusBadgeClassName(
    resolvedVariant,
    size,
    cn(!children && status && "capitalize", className),
  );

  if (asChild) {
    return (
      <Slot className={classes} {...props}>
        {children}
      </Slot>
    );
  }

  return (
    <span className={classes} {...props}>
      {dot && (
        <span
          className={cn(
            "h-1.5 w-1.5 shrink-0 rounded-full",
            STATUS_BADGE_DOT_STYLES[resolvedVariant],
          )}
          aria-hidden="true"
        />
      )}
      {children ?? status}
    </span>
  );
}
