import { useMutation, useQueryClient } from "@tanstack/react-query";
import { postClient } from "../api-callers/client";

export interface CreateOrderPayload {
  customerId: string;
  items: Array<{
    productId: string;
    quantity: number;
    discountPercentage: number;
  }>;
  note: string;
}

export interface CreateOrderVariables extends CreateOrderPayload {
  idempotencyKey?: string;
}

export interface CreateOrderResponse {
  data: {
    _id: string;
    customer: string;
    items: Array<{
      product: string;
      quantity: number;
      price: number;
    }>;
    totalAmount: number;
    status: string;
    createdAt: string;
    updatedAt: string;
    __v: number;
  };
  message: string;
}

export const useCreateOrder = () => {
  const queryClient = useQueryClient();

  return useMutation<CreateOrderResponse, Error, CreateOrderVariables>({
    mutationFn: async (payload: CreateOrderVariables) => {
      const { idempotencyKey, ...body } = payload;
      const response = await postClient<CreateOrderResponse>({
        url: "/api/orders",
        body,
        fetchOptions: idempotencyKey
          ? { headers: { "Idempotency-Key": idempotencyKey } }
          : undefined,
      });
      return response;
    },
    onSuccess: (_, variables) => {
      // Invalidate orders queries to refetch the list
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      // Invalidate products queries to update quantities after order creation
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-metrics"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-revenue-trend"] });

      queryClient.invalidateQueries({
        queryKey: ["customer-orders", variables.customerId],
      });
    },
  });
};
