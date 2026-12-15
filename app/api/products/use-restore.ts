import { useMutation, useQueryClient } from "@tanstack/react-query";
import { patchClient } from "../api-callers/client";
import type { Product } from "./use-get-all";

export interface RestoreProductResponse {
  product: Product;
  message: string;
}

export const useRestoreProduct = () => {
  const queryClient = useQueryClient();

  return useMutation<RestoreProductResponse, Error, string>({
    mutationFn: async (productId: string) => {
      const response = await patchClient<RestoreProductResponse>({
        url: `/api/products/${productId}/restore`,
      });
      return response;
    },
    onSuccess: (_data, productId) => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["product", productId] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["order"] });
    },
  });
};
