import type { TopProductRow } from "@/app/api/dashboard/use-dashboard-top-products";
import { getMarginPercent, getProfit, parseCurrency } from "@/lib/utils";

export type TopProductsDisplayMode = "profit" | "revenue";

export interface NormalizedTopProductRow {
  productId: string;
  name: string;
  unitsSold: number;
  revenue: number;
  /** Non-null only when snapshotted cost data exists (> 0). */
  cost: number | null;
  /** Gross profit (revenue - cost), null when cost data is unavailable. */
  profit: number | null;
  /** Gross margin percentage (0–100), null when cost data is unavailable. */
  margin: number | null;
}

export interface PreparedTopProducts {
  mode: TopProductsDisplayMode;
  hasCostData: boolean;
  rows: NormalizedTopProductRow[];
}

function normalizeRow(row: TopProductRow): NormalizedTopProductRow {
  const revenue = parseCurrency(row.revenue);
  const rawCost = row.cost != null ? parseCurrency(row.cost) : 0;
  const hasRowCost = rawCost > 0;
  const cost = hasRowCost ? rawCost : null;

  const profit = hasRowCost
    ? row.profit != null
      ? parseCurrency(row.profit)
      : getProfit(revenue, rawCost)
    : null;

  const margin =
    hasRowCost && profit != null
      ? revenue > 0
        ? row.margin != null
          ? parseCurrency(row.margin)
          : getMarginPercent(revenue, rawCost)
        : 0
      : null;

  return {
    productId: row.productId,
    name: row.name,
    unitsSold: row.unitsSold,
    revenue,
    cost,
    profit,
    margin,
  };
}

/**
 * Normalizes top-product rows and enforces strict descending sort order:
 * - When cost data is available, sorts strictly descending by gross profit
 *   (rows missing cost sort after costed rows by revenue descending).
 * - When cost data is unavailable across all rows, falls back to "revenue"
 *   mode and sorts strictly descending by revenue.
 */
export function prepareTopProducts(
  rows: TopProductRow[],
): PreparedTopProducts {
  const normalized = rows.map(normalizeRow);
  const hasCostData = normalized.some((row) => row.cost != null);
  const mode: TopProductsDisplayMode = hasCostData ? "profit" : "revenue";

  const sorted = [...normalized].sort((a, b) => {
    if (mode === "profit") {
      const aHasProfit = a.profit != null;
      const bHasProfit = b.profit != null;
      if (aHasProfit !== bHasProfit) {
        return aHasProfit ? -1 : 1;
      }
      if (a.profit != null && b.profit != null && b.profit !== a.profit) {
        return b.profit - a.profit;
      }
    }
    if (b.revenue !== a.revenue) {
      return b.revenue - a.revenue;
    }
    return b.unitsSold - a.unitsSold;
  });

  return { mode, hasCostData, rows: sorted };
}
