import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getClient } from "../api-callers/client";
import { clampPageLimit } from "@/lib/table-utils";

export interface Product {
  _id: string;
  name: string;
  shortDescription: string;
  descriptionUrdu: string;
  formulation: string;
  packType: string;
  size: number;
  unitPrice: number;
  /** Cost / purchase price paid to the supplier (internal only). */
  purchasePrice?: number;
  lowStockThreshold: number;
  quantityInStock: number;
  batchNo?: string;
  expiry?: string;
  mfg?: string;
  isDeleted?: boolean;
  deletedAt?: string | null;
  deletedBy?: string | null;
  createdAt: string;
  updatedAt: string;
  __v: number;
}

export interface GetAllProductsResponse {
  data: Product[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

const CORPUS_PAGE_SIZE = 100;
const MAX_CORPUS_PAGES = 20;

async function fetchProductsPage(
  page: number,
  limit: number,
  search?: string,
  stockStatus?: string,
): Promise<GetAllProductsResponse> {
  const safeLimit = clampPageLimit(limit);
  const params = new URLSearchParams({
    page: page.toString(),
    limit: safeLimit.toString(),
  });
  if (search) {
    params.append("search", search);
  }
  if (stockStatus) {
    params.append("stockStatus", stockStatus);
  }
  return getClient<GetAllProductsResponse>({
    url: `/api/products?${params.toString()}`,
  });
}

export const useGetAllProducts = (
  page: number = 1,
  limit: number = 10,
  search?: string,
  stockStatus?: string,
  options?: { enabled?: boolean },
) => {
  const safeLimit = clampPageLimit(limit);
  return useQuery<GetAllProductsResponse>({
    queryKey: ["products", page, safeLimit, search, stockStatus],
    enabled: options?.enabled ?? true,
    queryFn: () => fetchProductsPage(page, safeLimit, search, stockStatus),
    placeholderData: keepPreviousData,
  });
};

/**
 * Fetches all product pages using a backend-safe page size (`limit=100`) so
 * client-side expiry filtering on `/admin/products` and expired-SKU counting
 * on the Dashboard work without exceeding backend `@Max(100)` pagination limits.
 */
export const useGetAllProductsCorpus = (
  search?: string,
  stockStatus?: string,
  enabled: boolean = true,
) => {
  return useQuery<GetAllProductsResponse>({
    queryKey: [
      "products",
      "corpus",
      search ?? "",
      stockStatus ?? "all",
    ],
    enabled,
    queryFn: async () => {
      const firstPage = await fetchProductsPage(
        1,
        CORPUS_PAGE_SIZE,
        search,
        stockStatus,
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
          fetchProductsPage(
            index + 2,
            CORPUS_PAGE_SIZE,
            search,
            stockStatus,
          ),
        ),
      );

      const seenIds = new Set<string>();
      const merged: Product[] = [];
      for (const page of [firstPage, ...remainingPages]) {
        for (const product of page.data ?? []) {
          if (!seenIds.has(product._id)) {
            seenIds.add(product._id);
            merged.push(product);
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
  });
};
