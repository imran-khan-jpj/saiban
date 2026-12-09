import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getClient } from "../api-callers/client";
import { clampPageLimit } from "@/lib/table-utils";

export interface OrderItem {
  productId: {
    _id: string;
    name: string;
    shortDescription: string;
    descriptionUrdu: string;
    formulation: string;
    packType: string;
    size: number;
    unitPrice: number;
    lowStockThreshold: number;
    quantityInStock: number;
    purchasePrice?: number;
    createdAt: string;
    updatedAt: string;
    __v: number;
  };
  quantity: number;
  unitPrice: number;
  costPrice?: number;
  discountPercentage: number;
  lineTotal: number;
  lineCost?: number;
}

export interface CustomerOrder {
  _id: string;
  invoiceNumber?: string;
  customerId: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  status: string;
  paymentMethod: string;
  items: OrderItem[];
  discountTotal: number;
  gstTotal: number;
  note: string;
  subtotal: number;
  costTotal?: number;
  profitTotal?: number;
  grandTotal: number;
  createdAt: string;
  updatedAt: string;
  __v: number;
}

export interface GetCustomerOrdersResponse {
  data: CustomerOrder[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export const useGetCustomerOrders = (
  customerId: string,
  page: number = 1,
  limit: number = 10,
) => {
  const safeLimit = clampPageLimit(limit);
  return useQuery<GetCustomerOrdersResponse>({
    queryKey: ["customer-orders", customerId, page, safeLimit],
    queryFn: async () => {
      const response = await getClient<GetCustomerOrdersResponse>({
        url: `/api/customers/${customerId}/orders?page=${page}&limit=${safeLimit}`,
      });
      return response;
    },
    enabled: !!customerId,
    placeholderData: keepPreviousData,
  });
};
