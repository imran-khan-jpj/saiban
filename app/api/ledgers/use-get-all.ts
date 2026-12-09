import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getClient } from "../api-callers/client";

export interface LedgerEntry {
  _id: string;
  customerId:
    | {
        _id: string;
        firstName: string;
        lastName: string;
        email: string;
      }
    | string;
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

export interface GetAllLedgerEntriesResponse {
  data: LedgerEntry[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export async function fetchAllLedgerEntries(filters: {
  customerId?: string;
  startDate?: string;
  endDate?: string;
}): Promise<LedgerEntry[]> {
  const pageSize = 100;
  const allEntries: LedgerEntry[] = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages) {
    const params = new URLSearchParams({
      page: page.toString(),
      limit: pageSize.toString(),
    });
    if (filters.customerId) params.append("customerId", filters.customerId);
    if (filters.startDate) params.append("startDate", filters.startDate);
    if (filters.endDate) params.append("endDate", filters.endDate);

    const response = await getClient<GetAllLedgerEntriesResponse>({
      url: `/api/ledger/entries?${params.toString()}`,
    });

    allEntries.push(...(response.data || []));
    totalPages = Math.max(1, response.pagination?.pages ?? 1);
    page += 1;
  }

  return allEntries;
}

export const useGetAllLedgerEntries = (
  page: number = 1,
  limit: number = 10,
  customerId?: string,
  startDate?: string,
  endDate?: string,
  options?: { enabled?: boolean },
) => {
  return useQuery<GetAllLedgerEntriesResponse>({
    queryKey: ["ledger-entries", page, limit, customerId, startDate, endDate],
    enabled: options?.enabled ?? true,
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
      });

      if (customerId) params.append("customerId", customerId);
      if (startDate) params.append("startDate", startDate);
      if (endDate) params.append("endDate", endDate);

      const response = await getClient<GetAllLedgerEntriesResponse>({
        url: `/api/ledger/entries?${params.toString()}`,
      });
      return response;
    },
    placeholderData: keepPreviousData,
  });
};

const MAX_CORPUS_PAGES = 10;

/**
 * Fetches all ledger entry pages (capped safely at `MAX_CORPUS_PAGES` × 100)
 * so client-side transaction-type filtering and column sorting work across pages.
 */
export const useGetAllLedgerEntriesCorpus = (
  customerId?: string,
  startDate?: string,
  endDate?: string,
  enabled: boolean = false,
) => {
  return useQuery<GetAllLedgerEntriesResponse>({
    queryKey: [
      "ledger-entries",
      "corpus",
      customerId ?? "",
      startDate ?? "",
      endDate ?? "",
    ],
    enabled,
    queryFn: async () => {
      const pageSize = 100;
      const allEntries: LedgerEntry[] = [];
      const seenIds = new Set<string>();
      let page = 1;
      let totalPages = 1;
      let total = 0;

      while (page <= totalPages && page <= MAX_CORPUS_PAGES) {
        const params = new URLSearchParams({
          page: page.toString(),
          limit: pageSize.toString(),
        });
        if (customerId) params.append("customerId", customerId);
        if (startDate) params.append("startDate", startDate);
        if (endDate) params.append("endDate", endDate);

        const response = await getClient<GetAllLedgerEntriesResponse>({
          url: `/api/ledger/entries?${params.toString()}`,
        });

        for (const entry of response.data ?? []) {
          if (!seenIds.has(entry._id)) {
            seenIds.add(entry._id);
            allEntries.push(entry);
          }
        }
        total = response.pagination?.total ?? allEntries.length;
        totalPages = Math.max(1, response.pagination?.pages ?? 1);
        page += 1;
      }

      return {
        data: allEntries,
        pagination: {
          page: 1,
          limit: allEntries.length,
          total,
          pages: 1,
        },
      };
    },
    placeholderData: keepPreviousData,
  });
};
