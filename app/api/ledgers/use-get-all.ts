import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getClient } from "../api-callers/client";
import { clampPageLimit } from "@/lib/table-utils";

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
  const safeLimit = clampPageLimit(limit);
  return useQuery<GetAllLedgerEntriesResponse>({
    queryKey: [
      "ledger-entries",
      page,
      safeLimit,
      customerId,
      startDate,
      endDate,
    ],
    enabled: options?.enabled ?? true,
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: safeLimit.toString(),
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

const CORPUS_PAGE_SIZE = 100;
const MAX_CORPUS_PAGES = 25;

async function fetchLedgerEntriesPage(
  page: number,
  limit: number,
  customerId?: string,
  startDate?: string,
  endDate?: string,
): Promise<GetAllLedgerEntriesResponse> {
  const safeLimit = clampPageLimit(limit);
  const params = new URLSearchParams({
    page: page.toString(),
    limit: safeLimit.toString(),
  });
  if (customerId) params.append("customerId", customerId);
  if (startDate) params.append("startDate", startDate);
  if (endDate) params.append("endDate", endDate);

  return getClient<GetAllLedgerEntriesResponse>({
    url: `/api/ledger/entries?${params.toString()}`,
  });
}

/**
 * Fetches all ledger entry pages in parallel (capped safely at
 * `MAX_CORPUS_PAGES` × 100) so client-side transaction-type filtering and
 * column sorting work accurately across the full dataset.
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
      const firstPage = await fetchLedgerEntriesPage(
        1,
        CORPUS_PAGE_SIZE,
        customerId,
        startDate,
        endDate,
      );
      const totalPages = Math.min(
        Math.max(1, firstPage.pagination?.pages ?? 1),
        MAX_CORPUS_PAGES,
      );

      if (totalPages === 1) {
        return firstPage;
      }

      const remainingPages = await Promise.all(
        Array.from({ length: totalPages - 1 }, (_, index) =>
          fetchLedgerEntriesPage(
            index + 2,
            CORPUS_PAGE_SIZE,
            customerId,
            startDate,
            endDate,
          ),
        ),
      );

      const seenIds = new Set<string>();
      const allEntries: LedgerEntry[] = [];
      for (const page of [firstPage, ...remainingPages]) {
        for (const entry of page.data ?? []) {
          if (!seenIds.has(entry._id)) {
            seenIds.add(entry._id);
            allEntries.push(entry);
          }
        }
      }

      return {
        data: allEntries,
        pagination: {
          page: 1,
          limit: allEntries.length,
          total: firstPage.pagination?.total ?? allEntries.length,
          pages: 1,
        },
      };
    },
    placeholderData: keepPreviousData,
  });
};
