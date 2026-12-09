"use client";

import * as React from "react";
import { useQueries } from "@tanstack/react-query";
import { getClient } from "../api-callers/client";
import type { Customer as CustomerListItem } from "./use-get-all";
import type { Customer as CustomerDetail } from "./use-get-by-id";
import {
  normalizeCustomerBalance,
  type CustomerBalanceSnapshot,
} from "@/lib/payment-balance";
import { parseCurrency, roundCurrency } from "@/lib/utils";

function extractInlineBalance(
  customer: CustomerListItem,
): CustomerBalanceSnapshot | null {
  if (customer.balance) {
    return normalizeCustomerBalance(customer.balance);
  }
  if (customer.outstandingBalance !== undefined && customer.outstandingBalance !== null) {
    const signed = parseCurrency(customer.outstandingBalance);
    if (Math.abs(signed) < 0.005) {
      return { direction: "settled", absoluteAmount: 0, signedOwed: 0 };
    }
    return signed > 0
      ? {
          direction: "customer_owes",
          absoluteAmount: roundCurrency(signed),
          signedOwed: roundCurrency(signed),
        }
      : {
          direction: "we_owe_customer",
          absoluteAmount: roundCurrency(Math.abs(signed)),
          signedOwed: roundCurrency(signed),
        };
  }
  return null;
}

/**
 * Resolves customer balances for a list of customers.
 * Uses inline `balance` / `outstandingBalance` when provided by the list API
 * (zero extra requests), and falls back to fetching `/api/customers/:id` via
 * the shared `["customer", id]` query cache when missing.
 */
export function useCustomerBalancesLookup(
  customers: readonly CustomerListItem[],
): {
  balancesById: Map<string, CustomerBalanceSnapshot>;
  loadingIds: Set<string>;
} {
  const missingIds = React.useMemo(() => {
    const ids: string[] = [];
    const seen = new Set<string>();
    for (const c of customers) {
      if (seen.has(c._id)) continue;
      seen.add(c._id);
      if (!extractInlineBalance(c)) {
        ids.push(c._id);
      }
    }
    return ids;
  }, [customers]);

  const queries = useQueries({
    queries: missingIds.map((customerId) => ({
      queryKey: ["customer", customerId] as const,
      queryFn: () =>
        getClient<CustomerDetail>({
          url: `/api/customers/${customerId}`,
        }),
      staleTime: 60 * 1000,
      retry: false,
    })),
  });

  const resolvedEntries: Array<readonly [string, CustomerBalanceSnapshot]> = [];
  const loadingList: string[] = [];

  queries.forEach((query, index) => {
    const id = missingIds[index];
    if (query.data?.balance) {
      resolvedEntries.push([id, normalizeCustomerBalance(query.data.balance)]);
    } else if (query.isPending || query.isFetching) {
      loadingList.push(id);
    }
  });

  const resolvedSignature = resolvedEntries
    .map(([id, snap]) => `${id}:${snap.signedOwed}`)
    .join("|");
  const loadingSignature = loadingList.join("|");

  return React.useMemo(() => {
    const balancesById = new Map<string, CustomerBalanceSnapshot>();
    for (const c of customers) {
      const inline = extractInlineBalance(c);
      if (inline) {
        balancesById.set(c._id, inline);
      }
    }
    for (const [id, snap] of resolvedEntries) {
      balancesById.set(id, snap);
    }
    const loadingIds = new Set<string>(loadingList);
    return { balancesById, loadingIds };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customers, resolvedSignature, loadingSignature]);
}
