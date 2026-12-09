"use client";

import { Spinner } from "@/components/ui/spinner";
import { KpiCard } from "@/components/admin/dashboard/kpi-card";
import {
  StatusBadge,
  resolveStatusBadgeVariant,
} from "@/components/common/status-badge";
import { formatCurrency, formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { Customer } from "@/app/api/customers/use-get-by-id";
import type { CustomerOrder } from "@/app/api/customers/use-get-customer-orders";

interface CustomerBalanceCardsProps {
  customer: Customer;
  orders: CustomerOrder[];
  totalOrders: number;
}

const BALANCE_LABEL: Record<string, string> = {
  settled: "Settled",
  we_owe_customer: "Advance",
  customer_owes: "Pending payment",
};

interface BalanceCardProps {
  amount: number;
  direction: string;
  isLoading?: boolean;
}

function BalanceCard({ amount, direction, isLoading }: BalanceCardProps) {
  const label = BALANCE_LABEL[direction] ?? "Settled";
  const isOwed = direction === "customer_owes";

  return (
    <div className="min-w-0 rounded-xl border bg-card px-5 py-5">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
        <p className="whitespace-nowrap text-sm font-medium text-muted-foreground">
          Current balance
        </p>
        <StatusBadge
          variant={resolveStatusBadgeVariant(direction)}
          size="sm"
          dot
          className="shrink-0 whitespace-nowrap"
        >
          {label}
        </StatusBadge>
      </div>
      {isLoading ? (
        <div className="mt-3 h-9 flex items-center">
          <Spinner className="h-4 w-4" />
        </div>
      ) : (
        <p
          className={cn(
            "mt-2 whitespace-nowrap text-[clamp(1.1rem,1.4vw,1.5rem)] font-semibold leading-tight tabular-nums tracking-tight",
            isOwed && "text-red-600 dark:text-red-500",
          )}
        >
          {formatCurrency(amount)}
        </p>
      )}
    </div>
  );
}

export function CustomerBalanceCards({
  customer,
  orders,
  totalOrders,
}: CustomerBalanceCardsProps) {
  const pendingCount = orders.filter((o) => o.status === "pending").length;
  const lastOrder = orders.length > 0 ? formatDate(orders[0].createdAt) : "No orders yet";

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <BalanceCard
        amount={customer.balance.absoluteAmount}
        direction={customer.balance.direction}
      />
      <KpiCard label="Total orders" value={totalOrders} hint="lifetime" />
      <KpiCard label="Last order" value={lastOrder} hint="most recent" />
      <KpiCard
        label="Pending orders"
        value={pendingCount}
        hint="awaiting confirmation"
        emphasis={pendingCount > 0 ? "warn" : "default"}
      />
    </div>
  );
}
