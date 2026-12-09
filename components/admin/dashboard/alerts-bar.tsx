"use client";

import Link from "next/link";
import { IconAlertTriangle, IconArrowRight } from "@tabler/icons-react";
import {
  StatusBadge,
  type StatusBadgeVariant,
} from "@/components/common/status-badge";

interface AlertItem {
  label: string;
  count: number;
  href: string;
  tone: "danger" | "warn" | "info";
}

interface AlertsBarProps {
  alerts: AlertItem[];
}

const TONE_TO_VARIANT: Record<AlertItem["tone"], StatusBadgeVariant> = {
  danger: "danger",
  warn: "warning",
  info: "info",
};

export function AlertsBar({ alerts }: AlertsBarProps) {
  const visible = alerts.filter((a) => a.count > 0);
  if (visible.length === 0) return null;

  return (
    <div className="flex items-center gap-3 rounded-xl border bg-card p-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
        <IconAlertTriangle className="h-4 w-4" />
      </div>
      <p className="hidden text-sm font-semibold text-foreground sm:block">
        Needs your attention
      </p>
      <div className="flex flex-1 flex-wrap items-center gap-2">
        {visible.map((a) => (
          <StatusBadge
            key={a.label}
            variant={TONE_TO_VARIANT[a.tone]}
            asChild
            className="group px-3 py-1"
          >
            <Link href={a.href}>
              <span className="font-semibold tabular-nums">{a.count}</span>
              <span>{a.label}</span>
              <IconArrowRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
            </Link>
          </StatusBadge>
        ))}
      </div>
    </div>
  );
}
