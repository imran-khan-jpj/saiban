"use client";

import { IconInfoCircle } from "@tabler/icons-react";
import { Spinner } from "@/components/ui/spinner";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useDashboardMetrics } from "@/app/api/dashboard/use-dashboard-metrics";
import { formatCurrency, parseCurrency } from "@/lib/utils";

export function PaymentSplit() {
  const { data, isLoading } = useDashboardMetrics();

  const received = parseCurrency(data?.metrics.receivedPayments);
  const pending = parseCurrency(data?.metrics.pendingPayments);
  const total = received + pending;
  const pctReceived = total > 0 ? Math.round((received / total) * 100) : 0;
  const pctPending = total > 0 ? 100 - pctReceived : 0;

  return (
    <section className="rounded-xl border bg-card">
      <header className="border-b px-5 py-4">
        <div className="flex items-center gap-1.5">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Payments
          </h2>
          <TooltipProvider delayDuration={150}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label="How Payments compares to Total revenue"
                  className="inline-flex items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <IconInfoCircle className="h-4 w-4" aria-hidden="true" />
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-xs leading-relaxed">
                Received and Pending reflect customer ledger totals—including
                opening balances, balance adjustments, and historical
                receivables—so their sum can differ from order-only Total
                revenue.
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Customer ledger totals (includes opening balances &amp; adjustments)
        </p>
      </header>
      <div className="space-y-5 px-5 py-5">
        {isLoading ? (
          <div className="flex h-[180px] items-center justify-center">
            <Spinner className="h-5 w-5" />
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-medium text-muted-foreground">
                  Received
                </span>
                <span className="text-lg font-semibold tabular-nums tracking-tight">
                  {formatCurrency(received)}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-emerald-500/80 transition-[width]"
                  style={{ width: `${pctReceived}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground tabular-nums">
                {pctReceived}% of total
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-medium text-muted-foreground">
                  Pending
                </span>
                <span className="text-lg font-semibold tabular-nums tracking-tight">
                  {formatCurrency(pending)}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-orange-500/80 transition-[width]"
                  style={{ width: `${pctPending}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground tabular-nums">
                {pctPending}% of total
              </p>
            </div>

            <div className="rounded-lg bg-muted/40 px-4 py-3">
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-medium text-muted-foreground">
                  Collection rate
                </span>
                <span className="text-2xl font-semibold tabular-nums tracking-tight">
                  {pctReceived}%
                </span>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
