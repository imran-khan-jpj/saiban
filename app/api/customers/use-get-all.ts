import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getClient } from "../api-callers/client";
import { clampPageLimit } from "@/lib/table-utils";
import type { CurrencyAmount } from "@/lib/utils";

export interface CustomerBalanceSummary {
  netBalance?: CurrencyAmount;
  direction?: string;
  absoluteAmount?: CurrencyAmount;
}

export interface Customer {
  _id: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  email: string;
  streetAddress: string;
  city: string;
  state: string;
  /** Free-text note / context saved directly on the customer. */
  note?: string;
  /** Optional balance summary when returned inline by the list endpoint. */
  balance?: CustomerBalanceSummary | null;
  /** Optional numeric outstanding balance field if provided by the backend. */
  outstandingBalance?: CurrencyAmount;
  createdAt: string;
  updatedAt: string;
}

export interface GetAllCustomersResponse {
  data: Customer[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

/** `name` — alphabetical (default API behavior); `recent` — newest customers first (`createdAt` desc). */
export type CustomersListSort = "name" | "recent";

const CORPUS_PAGE_SIZE = 100;
const MAX_CORPUS_PAGES = 25;

async function fetchCustomersPage(
  page: number,
  limit: number,
  search?: string,
  sort?: CustomersListSort,
): Promise<GetAllCustomersResponse> {
  const safeLimit = clampPageLimit(limit);
  const searchParam = search ? `&search=${encodeURIComponent(search)}` : "";
  const sortParam =
    sort === "recent" || sort === "name" ? `&sort=${sort}` : "";
  return getClient<GetAllCustomersResponse>({
    url: `/api/customers?page=${page}&limit=${safeLimit}${searchParam}${sortParam}`,
  });
}

export const useGetAllCustomers = (
  page: number = 1,
  limit: number = 10,
  search?: string,
  sort?: CustomersListSort,
  options?: { enabled?: boolean },
) => {
  const safeLimit = clampPageLimit(limit);
  return useQuery<GetAllCustomersResponse>({
    queryKey: ["customers", page, safeLimit, search, sort],
    enabled: options?.enabled ?? true,
    queryFn: () => fetchCustomersPage(page, safeLimit, search, sort),
    placeholderData: keepPreviousData,
  });
};

/**
 * Fetches all customer pages using a backend-safe page size (`limit=100`) so
 * client-side search (name, city, phone) and column sorting work across pages.
 */
export const useGetAllCustomersCorpus = (
  sort?: CustomersListSort,
  enabled: boolean = false,
) => {
  return useQuery<GetAllCustomersResponse>({
    queryKey: ["customers", "corpus", sort ?? "name"],
    enabled,
    queryFn: async () => {
      const firstPage = await fetchCustomersPage(
        1,
        CORPUS_PAGE_SIZE,
        undefined,
        sort,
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
          fetchCustomersPage(index + 2, CORPUS_PAGE_SIZE, undefined, sort),
        ),
      );

      const seenIds = new Set<string>();
      const merged: Customer[] = [];
      for (const page of [firstPage, ...remainingPages]) {
        for (const customer of page.data ?? []) {
          if (!seenIds.has(customer._id)) {
            seenIds.add(customer._id);
            merged.push(customer);
          }
        }
      }

      return {
        data: merged,
        pagination: {
          page: 1,
          limit: merged.length,
          total: firstPage.pagination?.total ?? merged.length,
          pages: 1,
        },
      };
    },
    placeholderData: keepPreviousData,
  });
};
