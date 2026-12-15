import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getClient } from "../api-callers/client";
import { clampPageLimit } from "@/lib/table-utils";
import type { ApiCurrencyAmount } from "@/lib/utils";

export interface OrderCustomer {
  _id: string;
  firstName: string;
  lastName?: string;
  email?: string;
  phoneNumber?: string;
  streetAddress?: string;
  city?: string;
  state?: string;
}

export interface OrderProduct {
  _id: string;
  name: string;
  shortDescription?: string;
  descriptionUrdu?: string;
  formulation?: string;
  packType?: string;
  batchNo?: string;
  size?: number;
  unitPrice?: ApiCurrencyAmount;
  /** Cost / purchase price on the product (internal only). */
  purchasePrice?: ApiCurrencyAmount;
  lowStockThreshold?: number;
  quantityInStock?: number;
  createdAt?: string;
  updatedAt?: string;
  mfg?: string;
  expiry?: string;
  isDeleted?: boolean;
  deletedAt?: string | null;
  deletedBy?: string | null;
  __v?: number;
}

export interface OrderLineItem {
  productId: OrderProduct | string | null;
  productName?: string;
  productSize?: number | string;
  productPackType?: string;
  batchNo?: string;
  mfg?: string;
  expiry?: string;
  quantity: number;
  unitPrice: ApiCurrencyAmount;
  /** Cost per unit snapshotted at order time (internal only). */
  costPrice?: ApiCurrencyAmount;
  discountPercentage: number;
  lineTotal: ApiCurrencyAmount;
  /** Cost × quantity for this line (internal only). */
  lineCost?: ApiCurrencyAmount;
}

export interface OrderInvoiceBalanceSummary {
  previousBalance: {
    amount: ApiCurrencyAmount;
    sign: string;
    direction: "we_owe_customer" | "customer_owes_us";
    note: string;
  };
  currentOrderBill: {
    amount: ApiCurrencyAmount;
    sign: string;
    balanceImpact: ApiCurrencyAmount;
    note: string;
  };
  netPayable: {
    amount: ApiCurrencyAmount;
    sign: string;
    direction: "settled";
    note: string;
  };
  calculation: {
    previousBalance: ApiCurrencyAmount;
    orderImpact: ApiCurrencyAmount;
    netPayable: ApiCurrencyAmount;
    expression: string;
  };
  legend: {
    positive: string;
    negative: string;
    zero: string;
  };
  basis: "as_of_invoice_issue";
}

export interface Order {
  _id: string;
  customerId: OrderCustomer | string | null;
  items: OrderLineItem[];
  status: "pending" | "completed" | "cancelled";
  paymentMethod: string;
  discountTotal: ApiCurrencyAmount;
  gstTotal: ApiCurrencyAmount;
  note: string;
  subtotal: ApiCurrencyAmount;
  /** Total cost of goods for this order (internal only). */
  costTotal?: ApiCurrencyAmount;
  /** Gross profit for this order = subtotal − costTotal (internal only). */
  profitTotal?: ApiCurrencyAmount;
  grandTotal: ApiCurrencyAmount;
  createdAt: string;
  updatedAt: string;
  invoiceNumber: string;
  invoice_number?: string;
  __v: number;

  invoiceBalanceSummary?: OrderInvoiceBalanceSummary | null;
}

export interface GetAllOrdersResponse {
  data: Order[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

const SEARCH_PAGE_SIZE = 100;
const MAX_SEARCH_PAGES = 25;

async function fetchOrdersPage(
  page: number,
  limit: number,
  status?: string,
): Promise<GetAllOrdersResponse> {
  const safeLimit = clampPageLimit(limit);
  const params = new URLSearchParams({
    page: page.toString(),
    limit: safeLimit.toString(),
  });
  if (status) {
    params.append("status", status);
  }
  return getClient<GetAllOrdersResponse>({
    url: `/api/orders?${params.toString()}`,
  });
}

export const useGetAllOrders = (
  page: number = 1,
  limit: number = 10,
  search?: string,
  status?: string,
  customerId?: string,
  options?: { enabled?: boolean },
) => {
  const safeLimit = clampPageLimit(limit);
  return useQuery<GetAllOrdersResponse>({
    queryKey: ["orders", page, safeLimit, search, status, customerId],
    enabled: options?.enabled ?? true,
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: safeLimit.toString(),
      });
      if (search) {
        params.append("search", search);
      }
      if (status) {
        params.append("status", status);
      }
      if (customerId) {
        params.append("customerId", customerId);
      }
      const response = await getClient<GetAllOrdersResponse>({
        url: `/api/orders?${params.toString()}`,
      });
      return response;
    },
    placeholderData: keepPreviousData,
  });
};

/**
 * Fetches all order pages using a backend-safe page size (`limit=100`) so
 * client-side search on `/admin/orders` matches both `invoiceNumber` /
 * `invoice_number` and customer name without relying on `limit=500` (which
 * backends with `@Max(100)` reject) or backend search-field coverage.
 */
export const useGetAllOrdersForSearch = (
  status?: string,
  enabled: boolean = false,
) => {
  return useQuery<GetAllOrdersResponse>({
    queryKey: ["orders", "search-corpus", status ?? "all"],
    enabled,
    queryFn: async () => {
      const firstPage = await fetchOrdersPage(1, SEARCH_PAGE_SIZE, status);
      const totalPages = Math.min(
        Math.max(1, firstPage.pagination?.pages ?? 1),
        MAX_SEARCH_PAGES,
      );

      if (totalPages === 1) {
        return firstPage;
      }

      const remainingPages = await Promise.all(
        Array.from({ length: totalPages - 1 }, (_, index) =>
          fetchOrdersPage(index + 2, SEARCH_PAGE_SIZE, status),
        ),
      );

      const seenIds = new Set<string>();
      const merged: Order[] = [];
      for (const page of [firstPage, ...remainingPages]) {
        for (const order of page.data ?? []) {
          if (!seenIds.has(order._id)) {
            seenIds.add(order._id);
            merged.push(order);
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
