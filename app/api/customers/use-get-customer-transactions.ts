import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getClient } from "../api-callers/client";
import { clampPageLimit } from "@/lib/table-utils";

export interface CustomerTransaction {
  _id: string;
  customerId: string;
  entryType: "debit" | "credit";
  amount: number;
  sourceType: string;
  sourceId: string | { _id: string; invoiceNumber?: string };
  invoiceNumber?: string;
  orderInvoiceNumber?: string;
  order?: { _id?: string; invoiceNumber?: string };
  note: string;
  createdAt: string;
  updatedAt: string;
  __v: number;
}

export interface GetCustomerTransactionsResponse {
  data: CustomerTransaction[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export const useGetCustomerTransactions = (
  customerId: string,
  page: number = 1,
  limit: number = 10,
) => {
  const safeLimit = clampPageLimit(limit);
  return useQuery<GetCustomerTransactionsResponse>({
    queryKey: ["customer-transactions", customerId, page, safeLimit],
    queryFn: async () => {
      const response = await getClient<GetCustomerTransactionsResponse>({
        url: `/api/customers/${customerId}/transactions?page=${page}&limit=${safeLimit}`,
      });
      return response;
    },
    enabled: !!customerId,
    placeholderData: keepPreviousData,
  });
};
