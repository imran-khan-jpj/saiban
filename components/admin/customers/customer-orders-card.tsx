"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconDots,
  IconEye,
  IconShoppingCart,
  IconX,
} from "@tabler/icons-react";
import { StatusBadge } from "@/components/common/status-badge";
import { CompleteOrderButton } from "@/components/admin/orders/complete-order-button";
import { buildOrderDetailHref } from "@/lib/admin-navigation";
import { formatCurrency, formatDate } from "@/lib/utils";
import { formatOrderIdentifier } from "@/lib/order-identifier";
import type {
  CustomerOrder,
  GetCustomerOrdersResponse,
} from "@/app/api/customers/use-get-customer-orders";

interface CustomerOrdersCardProps {
  customerId: string;
  customerName?: string;
  orders: CustomerOrder[];
  ordersData: GetCustomerOrdersResponse | undefined;
  isLoading: boolean;
  isError: boolean;
  page: number;
  onPageChange: (next: number) => void;
  onConfirm: (order: CustomerOrder) => void;
  onCancel: (order: CustomerOrder) => void;
}

export function CustomerOrdersCard({
  customerId,
  customerName,
  orders,
  ordersData,
  isLoading,
  isError,
  page,
  onPageChange,
  onConfirm,
  onCancel,
}: CustomerOrdersCardProps) {
  const totalPages = ordersData?.pagination.pages ?? 1;

  return (
    <section className="flex flex-col rounded-xl border bg-card">
      <header className="flex items-baseline justify-between gap-4 border-b px-5 py-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Order history
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Recent orders placed by this customer
          </p>
        </div>
      </header>

      <div className="flex-1 px-5 py-3">
        {isLoading ? (
          <div className="flex h-32 items-center justify-center">
            <Spinner className="h-5 w-5" />
          </div>
        ) : isError ? (
          <p className="py-8 text-center text-sm text-destructive">
            Could not load orders
          </p>
        ) : orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <IconShoppingCart className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium text-foreground">
              No orders yet
            </p>
            <p className="text-xs text-muted-foreground">
              Orders this customer places will show up here.
            </p>
          </div>
        ) : (
          <ul className="divide-y">
            {orders.map((order) => {
              const isPending = order.status === "pending";
              const orderHref = buildOrderDetailHref(order._id, {
                from: "customer",
                customerId,
                customerName,
              });
              return (
                <li key={order._id} className="py-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={orderHref}
                        className="block truncate font-mono text-sm font-semibold text-foreground hover:underline underline-offset-4"
                      >
                        {formatOrderIdentifier(order)}
                      </Link>
                      <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                        {order.items.length} item{order.items.length === 1 ? "" : "s"} ·{" "}
                        {formatDate(order.createdAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap shrink-0 items-center gap-2 sm:gap-3">
                      <span className="text-sm font-semibold tabular-nums tracking-tight">
                        {formatCurrency(order.grandTotal)}
                      </span>
                      <StatusBadge status={order.status} />
                      {isPending && (
                        <div className="flex items-center gap-2">
                          <CompleteOrderButton
                            onClick={() => onConfirm(order)}
                          />
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-9 w-9 text-muted-foreground hover:text-foreground"
                                aria-label="Order actions"
                              >
                                <IconDots className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52">
                              <DropdownMenuItem asChild>
                                <Link href={orderHref}>
                                  <IconEye className="mr-2 h-4 w-4" />
                                  Open order
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <TooltipProvider delayDuration={200}>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <DropdownMenuItem
                                      aria-label="Mark as Completed"
                                      onClick={() => onConfirm(order)}
                                      className="text-emerald-700 focus:text-emerald-700 dark:text-emerald-400"
                                    >
                                      <IconCheck className="mr-2 h-4 w-4" />
                                      Mark as Completed
                                    </DropdownMenuItem>
                                  </TooltipTrigger>
                                  <TooltipContent side="left">
                                    Mark as Completed
                                  </TooltipContent>
                                </Tooltip>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <DropdownMenuItem
                                      aria-label="Cancel Order"
                                      onClick={() => onCancel(order)}
                                      className="text-destructive focus:text-destructive"
                                    >
                                      <IconX className="mr-2 h-4 w-4" />
                                      Cancel / Void Order
                                    </DropdownMenuItem>
                                  </TooltipTrigger>
                                  <TooltipContent side="left">
                                    Cancel Order
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {totalPages > 1 && (
        <footer className="flex items-center justify-between border-t px-5 py-3">
          <p className="text-xs text-muted-foreground tabular-nums">
            Page {page} of {totalPages}
          </p>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-foreground"
              onClick={() => onPageChange(Math.max(1, page - 1))}
              disabled={page === 1}
            >
              <IconChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-foreground"
              onClick={() => onPageChange(Math.min(totalPages, page + 1))}
              disabled={page === totalPages}
            >
              <IconChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </footer>
      )}
    </section>
  );
}
