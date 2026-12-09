"use client";

import Link from "next/link";
import { Spinner } from "@/components/ui/spinner";
import { TruncatedTooltip } from "@/components/common/truncated-tooltip";
import { useGetAllCustomers } from "@/app/api/customers/use-get-all";
import { ADMIN_ROUTES } from "@/lib/admin-routes";
import { buildCustomerDetailHref } from "@/lib/admin-navigation";
import { formatDate } from "@/lib/utils";

export function RecentCustomersCard() {
  const { data, isLoading } = useGetAllCustomers(1, 5, undefined, "recent");
  const customers = data?.data ?? [];

  return (
    <section className="rounded-xl border bg-card">
      <header className="flex items-baseline justify-between border-b px-5 py-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Recent customers
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Newest accounts in the system
          </p>
        </div>
        <Link
          href={ADMIN_ROUTES.customers}
          className="text-xs font-medium text-foreground/70 hover:text-foreground"
        >
          View all
        </Link>
      </header>
      <div className="px-5 py-2">
        {isLoading ? (
          <div className="flex h-32 items-center justify-center">
            <Spinner className="h-5 w-5" />
          </div>
        ) : customers.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No customers yet
          </p>
        ) : (
          <ul className="divide-y">
            {customers.map((customer) => {
              const customerName =
                `${customer.firstName} ${customer.lastName ?? ""}`.trim();
              return (
              <li key={customer._id} className="py-3">
                <TruncatedTooltip content={customerName}>
                  <Link
                    href={buildCustomerDetailHref(customer._id, {
                      from: "dashboard",
                    })}
                    className="flex items-center justify-between gap-3 group rounded-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    <div className="min-w-0 flex-1">
                      <p
                        className="truncate text-sm font-semibold text-foreground group-hover:underline"
                        title={customerName}
                      >
                        {customerName}
                      </p>
                      {customer.email && (
                        <p
                          className="mt-0.5 truncate text-xs text-muted-foreground"
                          title={customer.email}
                        >
                          {customer.email}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
                      {formatDate(customer.createdAt)}
                    </span>
                  </Link>
                </TruncatedTooltip>
              </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
