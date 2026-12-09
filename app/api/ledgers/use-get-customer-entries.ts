"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getClient } from "../api-callers/client";
import { clampPageLimit } from "@/lib/table-utils";

export interface CustomerLedgerEntry {
  _id: string;
  customerId: string;
  entryType: "debit" | "credit";
  amount: number;
  sourceType: string;
  sourceId: string | { _id: string; invoiceNumber?: string };
  invoiceNumber?: string;
  orderInvoiceNumber?: string;
  order?: { _id?: string; invoiceNumber?: string };
  balance: number;
  note: string;
  createdAt: string;
  updatedAt: string;
  __v: number;
}

interface GetCustomerLedgerEntriesResponse {
  data: CustomerLedgerEntry[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export async function fetchAllCustomerLedgerEntries(
  customerId: string,
  filters: {
    startDate?: string;
    endDate?: string;
  } = {},
): Promise<CustomerLedgerEntry[]> {
  const pageSize = 100;
  const allEntries: CustomerLedgerEntry[] = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages) {
    const params = new URLSearchParams({
      page: page.toString(),
      limit: pageSize.toString(),
    });
    if (filters.startDate) params.append("startDate", filters.startDate);
    if (filters.endDate) params.append("endDate", filters.endDate);

    const response = await getClient<GetCustomerLedgerEntriesResponse>({
      url: `/api/ledger/customer/${customerId}/entries?${params.toString()}`,
    });

    allEntries.push(...(response.data || []));
    totalPages = Math.max(1, response.pagination?.pages ?? 1);
    page += 1;
  }

  return allEntries;
}

export function useGetCustomerLedgerEntries(
  customerId: string,
  page: number = 1,
  limit: number = 10,
  startDate?: string,
  endDate?: string,
) {
  const safeLimit = clampPageLimit(limit);
  return useQuery<GetCustomerLedgerEntriesResponse>({
    queryKey: [
      "customer-ledger-entries",
      customerId,
      page,
      safeLimit,
      startDate,
      endDate,
    ],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: safeLimit.toString(),
      });

      if (startDate) params.append("startDate", startDate);
      if (endDate) params.append("endDate", endDate);

      const response = await getClient<GetCustomerLedgerEntriesResponse>({
        url: `/api/ledger/customer/${customerId}/entries?${params.toString()}`,
      });
      return response;
    },
    enabled: !!customerId,
    placeholderData: keepPreviousData,
  });
}
