"use client";

import Link from "next/link";
import { Spinner } from "@/components/ui/spinner";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface KpiCardProps {
  label: string;
  value: string | number;
  tooltip?: string;
  hint?: string;
  href?: string;
  isLoading?: boolean;
  emphasis?: "default" | "warn" | "danger";
}

const EMPHASIS: Record<NonNullable<KpiCardProps["emphasis"]>, string> = {
  default: "text-foreground",
  warn: "text-orange-600 dark:text-orange-500",
  danger: "text-red-600 dark:text-red-500",
};

export function KpiCard({
  label,
  value,
  tooltip,
  hint,
  href,
  isLoading,
  emphasis = "default",
}: KpiCardProps) {
  const valueNode = (
    <p
      className={cn(
        "mt-2 w-fit max-w-full whitespace-nowrap text-[clamp(1.1rem,1.45vw,1.5rem)] font-semibold leading-tight tabular-nums tracking-tight",
        EMPHASIS[emphasis],
      )}
    >
      {typeof value === "number" ? value.toLocaleString() : value}
    </p>
  );

  const body = (
    <div
      className={cn(
        "min-w-0 rounded-xl border bg-card p-4 transition-colors",
        href && "hover:border-foreground/20 hover:bg-accent/30 cursor-pointer",
      )}
    >
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      {isLoading ? (
        <div className="mt-2 flex h-8 items-center">
          <Spinner className="h-4 w-4" />
        </div>
      ) : tooltip ? (
        <TooltipProvider delayDuration={200}>
          <Tooltip>
            <TooltipTrigger asChild>{valueNode}</TooltipTrigger>
            <TooltipContent className="tabular-nums">{tooltip}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ) : (
        valueNode
      )}
      {hint && (
        <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );

  return href ? (
    <Link href={href} className="block min-w-0">
      {body}
    </Link>
  ) : (
    body
  );
}
