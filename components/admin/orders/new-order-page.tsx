"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { IconArrowLeft } from "@tabler/icons-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { OrderForm } from "@/components/orders/order-form";
import { ApiError } from "@/app/api/api-callers/client";
import {
  useCreateOrder,
  type CreateOrderVariables,
} from "@/app/api/orders/use-create";

export function NewOrderPage() {
  const router = useRouter();
  const createOrder = useCreateOrder();

  const handleCreateOrder = (
    payload: CreateOrderVariables,
    callbacks?: { onSuccess?: () => void },
  ) => {
    createOrder.mutate(payload, {
      onSuccess: (response) => {
        callbacks?.onSuccess?.();
        toast.success("Order created");
        const createdId = response?.data?._id;
        router.push(createdId ? `/admin/orders/${createdId}` : "/admin/orders");
      },
      onError: (err) => {
        if (err instanceof ApiError && (err.isConflict || err.isForbidden)) {
          toast.error(err.message);
          return;
        }
        toast.error(`Failed to create order: ${err.message}`);
      },
    });
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="shrink-0 border-b bg-background px-4 py-3 sm:px-6">
        <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" asChild className="-ml-2 h-8">
              <Link href="/admin/orders">
                <IconArrowLeft className="mr-1.5 h-4 w-4" />
                Orders
              </Link>
            </Button>
            <div className="h-4 w-px bg-border" />
            <div>
              <h2 className="text-base font-semibold leading-tight">
                Create new order
              </h2>
              <p className="text-xs text-muted-foreground">
                Select a customer and enter line items.
              </p>
            </div>
          </div>
          <p className="hidden text-xs text-muted-foreground md:block">
            <kbd className="rounded border bg-muted px-1.5 py-0.5 text-[10px]">
              Cmd/Ctrl + Enter
            </kbd>{" "}
            to submit
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-hidden">
        <OrderForm
          onSubmit={handleCreateOrder}
          onCancel={() => router.push("/admin/orders")}
          isSubmitting={createOrder.isPending}
        />
      </div>
    </div>
  );
}
