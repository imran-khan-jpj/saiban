import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteClient } from "../api-callers/client";

export interface DeleteProductResponse {
  message: string;
  id: string;
  isDeleted: boolean;
  deletedAt: string | null;
  deletedBy: string | null;
}

export const useDeleteProduct = () => {
  const queryClient = useQueryClient();

  return useMutation<DeleteProductResponse, Error, string>({
    mutationFn: async (productId: string) => {
      const response = await deleteClient<DeleteProductResponse>({
        url: `/api/products/${productId}`,
      });
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["order"] });
    },
  });
};
