"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { postClient } from "../api-callers/client";

export interface RecordPaymentData {
  customerId: string;
  orderId?: string;
  amount: number;
  paymentMethod: string;
  note: string;
  idempotencyKey?: string;
}

interface PaymentResponse {
  customerId: string;
  orderId: string | null;
  amount: number;
  paymentMethod: string;
  note: string;
  _id: string;
  createdAt: string;
  updatedAt: string;
  __v: number;
}

export function useRecordPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: RecordPaymentData) => {
      const { idempotencyKey, ...body } = data;
      const response = await postClient<PaymentResponse>({
        url: "/api/payment",
        body,
        fetchOptions: idempotencyKey
          ? { headers: { "Idempotency-Key": idempotencyKey } }
          : undefined,
      });
      return response;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["ledger-entries"],
      });
      queryClient.invalidateQueries({
        queryKey: ["customer", variables.customerId],
      });
      queryClient.invalidateQueries({
        queryKey: ["customer-transactions", variables.customerId],
      });
      queryClient.invalidateQueries({
        queryKey: ["customer-ledger-entries", variables.customerId],
      });
      queryClient.invalidateQueries({
        queryKey: ["customers"],
      });
    },
  });
}
