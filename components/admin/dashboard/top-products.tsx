"use client";

import * as React from "react";
import { Spinner } from "@/components/ui/spinner";
import { TruncatedTooltip } from "@/components/common/truncated-tooltip";
import { useDashboardTopProducts } from "@/app/api/dashboard/use-dashboard-top-products";
import { prepareTopProducts } from "@/lib/top-products";
import {
  formatCurrency,
  formatPercent,
  formatProductName,
} from "@/lib/utils";

export function TopProducts() {
  const profitQuery = useDashboardTopProducts("profit", 5);

  const profitRows = profitQuery.data?.data;
  const profitPrepared = React.useMemo(
    () => prepareTopProducts(profitRows ?? []),
    [profitRows],
  );

  const needsRevenueFallback =
    !profitQuery.isLoading &&
    !profitQuery.isError &&
    profitPrepared.rows.length > 0 &&
    !profitPrepared.hasCostData;

  const revenueQuery = useDashboardTopProducts("revenue", 5, {
    enabled: needsRevenueFallback,
  });

  const revenueRows = revenueQuery.data?.data;
  const prepared = React.useMemo(() => {
    if (needsRevenueFallback && revenueRows) {
      return prepareTopProducts(revenueRows);
    }
    return profitPrepared;
  }, [needsRevenueFallback, revenueRows, profitPrepared]);

  const isLoading =
    profitQuery.isLoading || (needsRevenueFallback && revenueQuery.isLoading);
  const isError = profitQuery.isError;
  const rows = prepared.rows;
  const isRevenueFallback = rows.length > 0 && !prepared.hasCostData;

  return (
    <section className="rounded-xl border bg-card">
      <header className="border-b px-5 py-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            {isRevenueFallback
              ? "Top Selling Products"
              : "Most profitable products"}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {isRevenueFallback
              ? "Top performers sorted by revenue (cost data unavailable)"
              : "Top performers sorted by gross profit"}
          </p>
        </div>
      </header>

      {isLoading ? (
        <div className="flex h-[180px] items-center justify-center">
          <Spinner className="h-5 w-5" />
        </div>
      ) : isError ? (
        <div className="flex h-[180px] items-center justify-center px-5 text-sm text-destructive">
          Could not load product profitability
        </div>
      ) : rows.length === 0 ? (
        <div className="flex h-[180px] flex-col items-center justify-center gap-1 px-5 text-center">
          <p className="text-sm font-medium text-foreground">
            No completed sales yet
          </p>
          <p className="text-xs text-muted-foreground">
            Top products by profit will appear once orders are completed.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted/40">
              <tr className="text-xs font-medium text-muted-foreground">
                <th className="px-5 py-2.5 text-left font-medium">Product</th>
                <th className="px-5 py-2.5 text-right font-medium">Sold</th>
                <th className="px-5 py-2.5 text-right font-medium">Revenue</th>
                {!isRevenueFallback && (
                  <>
                    <th className="px-5 py-2.5 text-right font-medium">
                      Profit
                    </th>
                    <th className="px-5 py-2.5 text-right font-medium">
                      Margin
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((row) => {
                const productName = formatProductName(row.name);
                return (
                <tr key={row.productId} className="text-sm text-foreground">
                  <td className="max-w-[260px] px-5 py-3">
                    <TruncatedTooltip content={productName}>
                      <p
                        tabIndex={0}
                        className="truncate font-medium text-foreground rounded-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        title={productName}
                      >
                        {productName}
                      </p>
                    </TruncatedTooltip>
                  </td>
                  <td className="px-5 py-3 text-right whitespace-nowrap tabular-nums text-muted-foreground">
                    {row.unitsSold.toLocaleString()}
                  </td>
                  <td className="px-5 py-3 text-right whitespace-nowrap tabular-nums">
                    {formatCurrency(row.revenue)}
                  </td>
                  {!isRevenueFallback && (
                    <>
                      <td className="px-5 py-3 text-right tabular-nums">
                        {row.profit != null ? (
                          <span
                            className={
                              row.profit < 0
                                ? "font-medium text-red-600 dark:text-red-500"
                                : "font-medium text-emerald-600 dark:text-emerald-500"
                            }
                          >
                            {formatCurrency(row.profit)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums text-muted-foreground">
                        {row.margin != null ? formatPercent(row.margin) : "—"}
                      </td>
                    </>
                  )}
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
