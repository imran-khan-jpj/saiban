"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ColumnDef, type SortingState } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { IconPlus } from "@tabler/icons-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { DataTable, SortableHeader } from "@/components/data-table";
import {
  useGetAllOrders,
  useGetAllOrdersForSearch,
  Order,
} from "@/app/api/orders/use-get-all";
import { useConfirmOrder } from "@/app/api/orders/use-confirm";
import { useCancelOrder } from "@/app/api/orders/use-cancel";
import { ApiError } from "@/app/api/api-callers/client";
import { useRecordPayment } from "@/app/api/customers/use-record-payment";
import { CustomerAvatar } from "@/components/admin/customers/customer-avatar";
import { buildCustomerDetailHref } from "@/lib/admin-navigation";
import {
  PaymentForm,
  type PaymentFormOutput,
} from "@/components/admin/customers/payment-form";
import { StatusBadge } from "@/components/common/status-badge";
import { formatCurrency, formatDate, parseCurrency } from "@/lib/utils";
import { getOrderItems, resolveOrderCustomer } from "@/lib/order-safe";
import {
  formatOrderIdentifier,
  matchesOrderSearch,
} from "@/lib/order-identifier";
import {
  isDateRangeActive,
  matchesOrderDateRange,
  parseTimestamp,
  resolveAdminTableState,
  resolveOrderDateRange,
  resolveTablePaginationCounts,
  sortRows,
  type OrderDatePreset,
} from "@/lib/table-utils";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

import { OrdersStats } from "./orders-stats";
import { OrdersToolbar } from "./orders-toolbar";
import { OrderRowActions } from "./order-row-actions";
import { CompleteOrderButton } from "./complete-order-button";
import {
  OrderStatusActionDialog,
  type OrderStatusActionTarget,
  type OrderStatusActionType,
} from "./order-status-action-dialog";

export function Orders() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [datePreset, setDatePreset] = React.useState<OrderDatePreset>("all");
  const [customStartDate, setCustomStartDate] = React.useState<
    Date | undefined
  >();
  const [customEndDate, setCustomEndDate] = React.useState<Date | undefined>();
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [pagination, setPagination] = React.useState({
    pageIndex: 0,
    pageSize: 10,
  });

  const debouncedSearch = useDebouncedValue(searchInput, 400);

  React.useEffect(() => {
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
  }, [
    debouncedSearch,
    statusFilter,
    datePreset,
    customStartDate,
    customEndDate,
    sorting,
  ]);

  const [statusActionTarget, setStatusActionTarget] =
    React.useState<OrderStatusActionTarget | null>(null);
  const [paymentTarget, setPaymentTarget] = React.useState<{
    orderId: string;
    customerId: string;
  } | null>(null);

  const normalizedSearch = debouncedSearch.trim();
  const isClientSearchFiltered = normalizedSearch.length > 0;
  const resolvedDateRange = React.useMemo(
    () => resolveOrderDateRange(datePreset, customStartDate, customEndDate),
    [datePreset, customStartDate, customEndDate],
  );
  const isDateFiltered = isDateRangeActive(resolvedDateRange);
  const useClientCorpus =
    isClientSearchFiltered || isDateFiltered || sorting.length > 0;

  const paginatedQuery = useGetAllOrders(
    pagination.pageIndex + 1,
    pagination.pageSize,
    undefined,
    statusFilter || undefined,
    undefined,
    { enabled: !useClientCorpus },
  );

  const searchQuery = useGetAllOrdersForSearch(
    statusFilter || undefined,
    useClientCorpus,
  );

  const isCorpusReady = useClientCorpus && Boolean(searchQuery.data);
  const data = isCorpusReady ? searchQuery.data : paginatedQuery.data;
  const isFetching = useClientCorpus
    ? searchQuery.isFetching || searchQuery.isLoading
    : paginatedQuery.isFetching;
  const isError = useClientCorpus
    ? searchQuery.isError && !data
    : paginatedQuery.isError;
  const error = useClientCorpus ? searchQuery.error : paginatedQuery.error;

  const confirmOrder = useConfirmOrder();
  const cancelOrder = useCancelOrder();
  const recordPayment = useRecordPayment();

  const allMappedOrders = React.useMemo(
    () =>
      (data?.data || []).map((o) => ({
        ...o,
        id: o._id,
      })),
    [data],
  );

  const filteredOrders = React.useMemo(() => {
    if (!isCorpusReady) return allMappedOrders;
    let result = allMappedOrders;
    if (isClientSearchFiltered) {
      result = result.filter((order) =>
        matchesOrderSearch(order, normalizedSearch),
      );
    }
    if (isDateFiltered) {
      result = result.filter((order) =>
        matchesOrderDateRange(order.createdAt, resolvedDateRange),
      );
    }
    if (sorting.length > 0) {
      result = sortRows(result, sorting, (order, columnId) => {
        switch (columnId) {
          case "items":
            return getOrderItems(order).length;
          case "grandTotal":
            return parseCurrency(order.grandTotal);
          case "createdAt":
            return parseTimestamp(order.createdAt);
          default:
            return null;
        }
      });
    }
    return result;
  }, [
    allMappedOrders,
    isCorpusReady,
    isClientSearchFiltered,
    normalizedSearch,
    isDateFiltered,
    resolvedDateRange,
    sorting,
  ]);

  const effectivePageIndex = React.useMemo(() => {
    if (!isCorpusReady) return pagination.pageIndex;
    const maxPageIndex = Math.max(
      0,
      Math.ceil(filteredOrders.length / pagination.pageSize) - 1,
    );
    return Math.min(pagination.pageIndex, maxPageIndex);
  }, [
    filteredOrders.length,
    isCorpusReady,
    pagination.pageIndex,
    pagination.pageSize,
  ]);

  const orders = React.useMemo(() => {
    if (!isCorpusReady) return filteredOrders;
    const start = effectivePageIndex * pagination.pageSize;
    return filteredOrders.slice(start, start + pagination.pageSize);
  }, [
    effectivePageIndex,
    filteredOrders,
    isCorpusReady,
    pagination.pageSize,
  ]);

  const isLoading = useClientCorpus
    ? (searchQuery.isLoading || searchQuery.isFetching) &&
      filteredOrders.length === 0
    : paginatedQuery.isLoading;

  const handleView = React.useCallback(
    (orderId: string) => {
      router.push(`/admin/orders/${orderId}`);
    },
    [router],
  );

  const openStatusAction = React.useCallback(
    (order: Order, action: OrderStatusActionType) => {
      const customer = resolveOrderCustomer(order.customerId);
      setStatusActionTarget({
        orderId: order._id,
        invoiceLabel: formatOrderIdentifier(order),
        customerName: customer.isMissing
          ? "Unknown customer"
          : customer.fullName,
        totalAmount: order.grandTotal,
        action,
      });
    },
    [],
  );

  const handleConfirm = React.useCallback(
    (order: Order) => {
      openStatusAction(order, "complete");
    },
    [openStatusAction],
  );

  const handleCancel = React.useCallback(
    (order: Order) => {
      openStatusAction(order, "cancel");
    },
    [openStatusAction],
  );

  const handleRecordPaymentClick = React.useCallback(
    (orderId: string, customerId: string | null) => {
      if (!customerId) {
        toast.error("Cannot record payment: customer record is unavailable.");
        return;
      }
      setPaymentTarget({ orderId, customerId });
    },
    [],
  );

  const columns = React.useMemo<ColumnDef<Order & { id: string }>[]>(
    () => [
      {
        accessorKey: "invoiceNumber",
        header: "Invoice #",
        size: 140,
        enableSorting: false,
        cell: ({ row }) => {
          const invoiceLabel = formatOrderIdentifier(row.original);
          return (
            <Link
              href={`/admin/orders/${row.original._id}`}
              onClick={(e) => e.stopPropagation()}
              title={invoiceLabel}
              className="inline-block truncate font-mono text-sm font-semibold text-foreground hover:underline underline-offset-4"
            >
              {invoiceLabel}
            </Link>
          );
        },
      },
      {
        accessorKey: "customerId",
        header: "Customer",
        size: 192,
        enableSorting: false,
        cell: ({ row }) => {
          const c = resolveOrderCustomer(row.original.customerId);
          const canLink = !c.isMissing && Boolean(c.id);
          return (
            <div className="flex items-center gap-3 min-w-0 overflow-hidden">
              <CustomerAvatar
                firstName={c.firstName}
                lastName={c.lastName}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                {canLink && c.id ? (
                  <TooltipProvider delayDuration={150}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Link
                          href={buildCustomerDetailHref(c.id, {
                            from: "orders",
                          })}
                          onClick={(e) => e.stopPropagation()}
                          title={c.fullName}
                          className="block w-full text-left truncate text-sm font-semibold text-foreground hover:underline underline-offset-4"
                        >
                          {c.fullName}
                        </Link>
                      </TooltipTrigger>
                      <TooltipContent className="max-w-[320px]">
                        {c.fullName}
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                ) : (
                  <span className="block w-full truncate text-sm font-medium text-muted-foreground italic">
                    {c.fullName}
                  </span>
                )}
                {c.email && (
                  <p
                    className="mt-0.5 truncate text-xs text-muted-foreground"
                    title={c.email}
                  >
                    {c.email}
                  </p>
                )}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "items",
        header: ({ column }) => (
          <SortableHeader column={column} label="Items" align="center" />
        ),
        size: 70,
        cell: ({ row }) => (
          <div className="text-center text-sm tabular-nums text-muted-foreground">
            {getOrderItems(row.original).length}
          </div>
        ),
      },
      {
        accessorKey: "grandTotal",
        header: ({ column }) => (
          <SortableHeader
            column={column}
            label="Total"
            align="right"
            className="pr-3"
          />
        ),
        size: 118,
        cell: ({ row }) => (
          <div className="text-right pr-3 text-sm font-semibold tabular-nums tracking-tight">
            {formatCurrency(row.original.grandTotal)}
          </div>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        size: 186,
        enableSorting: false,
        cell: ({ row }) => {
          const isPending = row.original.status === "pending";
          return (
            <div className="flex items-center gap-2">
              <StatusBadge status={row.original.status} />
              {isPending && (
                <CompleteOrderButton
                  onClick={() => handleConfirm(row.original)}
                />
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "createdAt",
        header: ({ column }) => <SortableHeader column={column} label="Date" />,
        size: 112,
        cell: ({ row }) => (
          <div className="whitespace-nowrap pr-2 text-xs text-muted-foreground tabular-nums">
            {formatDate(row.original.createdAt)}
          </div>
        ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        size: 68,
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex justify-end">
            <OrderRowActions
              status={row.original.status}
              onView={() => handleView(row.original._id)}
              onRecordPayment={() =>
                handleRecordPaymentClick(
                  row.original._id,
                  resolveOrderCustomer(row.original.customerId).id,
                )
              }
              onConfirm={() => handleConfirm(row.original)}
              onCancel={() => handleCancel(row.original)}
            />
          </div>
        ),
      },
    ],
    [handleView, handleConfirm, handleCancel, handleRecordPaymentClick],
  );

  const handleConfirmStatusAction = () => {
    if (!statusActionTarget) return;
    if (statusActionTarget.action === "complete") {
      confirmOrder.mutate(statusActionTarget.orderId, {
        onSuccess: () => {
          toast.success("Order marked as completed");
          setStatusActionTarget(null);
        },
        onError: (err) => {
          toast.error(`Failed to complete order: ${err.message}`);
          setStatusActionTarget(null);
        },
      });
      return;
    }

    cancelOrder.mutate(statusActionTarget.orderId, {
      onSuccess: () => {
        toast.success("Order cancelled");
        setStatusActionTarget(null);
      },
      onError: (err) => {
        toast.error(`Failed to cancel order: ${err.message}`);
        setStatusActionTarget(null);
      },
    });
  };

  const handleRecordPayment = (
    data: PaymentFormOutput,
    callbacks?: { onSuccess?: () => void },
  ) => {
    if (!paymentTarget) return;
    recordPayment.mutate(
      {
        customerId: paymentTarget.customerId,
        orderId: paymentTarget.orderId,
        amount: data.amount,
        paymentMethod: data.paymentMethod,
        note: data.note,
        idempotencyKey: data.idempotencyKey,
      },
      {
        onSuccess: () => {
          callbacks?.onSuccess?.();
          toast.success("Payment recorded");
          setPaymentTarget(null);
          queryClient.invalidateQueries({ queryKey: ["orders"] });
        },
        onError: (err) => {
          if (err instanceof ApiError && (err.isConflict || err.isForbidden)) {
            toast.error(err.message);
            return;
          }
          toast.error(`Failed to record payment: ${err.message}`);
        },
      },
    );
  };

  const { totalCount, pageCount } = resolveTablePaginationCounts({
    useClientCorpus,
    isCorpusReady,
    isClientFiltered: isClientSearchFiltered || isDateFiltered,
    filteredLength: filteredOrders.length,
    corpusTotal: searchQuery.data?.pagination.total,
    paginatedTotal: paginatedQuery.data?.pagination.total,
    paginatedPages: paginatedQuery.data?.pagination.pages,
    pageSize: pagination.pageSize,
  });
  const showingFrom =
    orders.length === 0 ? 0 : effectivePageIndex * pagination.pageSize + 1;
  const showingTo = effectivePageIndex * pagination.pageSize + orders.length;
  const tableState = resolveAdminTableState({
    isError,
    isLoading,
    isFetching,
    rowCount: orders.length,
  });

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-4 pb-10 pt-6 sm:px-6">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-muted-foreground">Operations</p>
          <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-foreground">
            Orders
          </h1>
          {tableState === "loading" ? (
            <Skeleton className="mt-2 h-4 w-52" />
          ) : tableState === "error" ? (
            <p className="mt-1.5 text-sm text-muted-foreground">
              Track and manage orders placed across all customers.
            </p>
          ) : (
            <p className="mt-1.5 text-sm text-muted-foreground tabular-nums">
              {totalCount} {totalCount === 1 ? "order" : "orders"} placed across
              all customers.
            </p>
          )}
        </div>
        <Button asChild>
          <Link href="/admin/orders/new">
            <IconPlus className="mr-2 h-4 w-4" />
            Create order
          </Link>
        </Button>
      </header>

      <OrdersStats />

      <OrdersToolbar
        searchInput={searchInput}
        onSearchChange={setSearchInput}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        datePreset={datePreset}
        onDatePresetChange={setDatePreset}
        customStartDate={customStartDate}
        customEndDate={customEndDate}
        onCustomStartDateChange={setCustomStartDate}
        onCustomEndDateChange={setCustomEndDate}
      />

      {/* Table card */}
      <div className="flex flex-1 min-h-0 flex-col rounded-xl border bg-card">
        <div className="flex items-center justify-between border-b px-5 py-3">
          {tableState === "loading" ? (
            <Skeleton className="h-4 w-32" aria-label="Loading orders" />
          ) : tableState === "error" ? (
            <p className="text-xs text-destructive">Unable to load orders</p>
          ) : tableState === "empty" ? (
            <p className="text-xs text-muted-foreground tabular-nums">
              No orders
            </p>
          ) : (
            <p className="text-xs text-muted-foreground tabular-nums">
              Showing {showingFrom}–{showingTo} of {totalCount}
            </p>
          )}
        </div>

        <div className="flex-1 min-h-0">
          {tableState === "error" ? (
            <div className="flex h-64 items-center justify-center px-5">
              <p className="text-sm text-destructive">
                Error loading orders: {error?.message || "Unknown error"}
              </p>
            </div>
          ) : tableState === "empty" ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
              <p className="text-sm font-medium text-foreground">
                No orders match your filters
              </p>
              <p className="text-xs text-muted-foreground">
                Try clearing the search or status filter.
              </p>
            </div>
          ) : (
            <DataTable
              data={orders}
              columns={columns}
              enableRowSelection={false}
              manualPagination={true}
              pageCount={pageCount}
              pagination={pagination}
              onPaginationChange={setPagination}
              sorting={sorting}
              onSortingChange={setSorting}
              manualSorting={true}
              isLoading={tableState === "loading"}
              isFetching={isFetching}
              onRowClick={(order) => handleView(order._id)}
            />
          )}
        </div>
      </div>

      {/* Complete / Cancel order confirmation */}
      <OrderStatusActionDialog
        target={statusActionTarget}
        onOpenChange={(open) => !open && setStatusActionTarget(null)}
        onConfirm={handleConfirmStatusAction}
        isPending={confirmOrder.isPending || cancelOrder.isPending}
      />

      {/* Record payment */}
      <Dialog
        open={!!paymentTarget}
        onOpenChange={(open) => !open && setPaymentTarget(null)}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Record payment</DialogTitle>
            <DialogDescription>
              Record a payment received for this order.
            </DialogDescription>
          </DialogHeader>
          <PaymentForm
            customerId={paymentTarget?.customerId}
            onSubmit={handleRecordPayment}
            onCancel={() => setPaymentTarget(null)}
            isSubmitting={recordPayment.isPending}
            defaultOrderId={paymentTarget?.orderId}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
