"use client";

import * as React from "react";
import { useQueries } from "@tanstack/react-query";
import { getClient } from "../api-callers/client";
import type { Order } from "./use-get-all";
import {
  extractInlineInvoiceNumber,
  getLedgerOrderId,
  type LedgerOrderReferenceSource,
} from "@/lib/order-identifier";

/**
 * Given a list of ledger/transaction entries (and an optional pre-populated map
 * of known orderId -> invoiceNumber), fetches missing order invoice numbers in
 * parallel via the shared `["order", orderId]` query cache.
 *
 * If the backend already populates `invoiceNumber` on the ledger entry or in
 * `note`, no extra network requests are made.
 */
export function useOrderInvoiceLookup(
  entries: readonly LedgerOrderReferenceSource[],
  knownInvoices?: ReadonlyMap<string, string>,
): Map<string, string> {
  const missingOrderIds = React.useMemo(() => {
    const ids = new Set<string>();
    for (const entry of entries) {
      if (extractInlineInvoiceNumber(entry)) continue;
      const orderId = getLedgerOrderId(entry);
      if (!orderId) continue;
      if (knownInvoices?.get(orderId)) continue;
      ids.add(orderId);
    }
    return Array.from(ids);
  }, [entries, knownInvoices]);

  const queries = useQueries({
    queries: missingOrderIds.map((orderId) => ({
      queryKey: ["order", orderId] as const,
      queryFn: async () =>
        getClient<Order>({
          url: `/api/orders/${orderId}`,
        }),
      staleTime: 5 * 60 * 1000,
      retry: false,
    })),
  });

  // Build a stable map combining knownInvoices and fetched orders
  const resolvedPairs = queries
    .map((q, index) => {
      const invoice = q.data?.invoiceNumber?.trim();
      return invoice ? ([missingOrderIds[index], invoice] as const) : null;
    })
    .filter((pair): pair is readonly [string, string] => pair !== null);

  const signature = resolvedPairs.map(([id, inv]) => `${id}:${inv}`).join("|");

  return React.useMemo(() => {
    const map = new Map<string, string>();
    if (knownInvoices) {
      for (const [id, inv] of knownInvoices.entries()) {
        if (inv.trim()) map.set(id, inv.trim());
      }
    }
    for (const [id, inv] of resolvedPairs) {
      map.set(id, inv);
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [knownInvoices, signature]);
}
