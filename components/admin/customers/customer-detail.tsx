"use client";

import * as React from "react";
import { Spinner } from "@/components/ui/spinner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { IconNote } from "@tabler/icons-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

import { useGetCustomerById } from "@/app/api/customers/use-get-by-id";
import {
  useGetCustomerOrders,
  type CustomerOrder,
} from "@/app/api/customers/use-get-customer-orders";
import { useGetCustomerTransactions } from "@/app/api/customers/use-get-customer-transactions";
import { fetchAllCustomerLedgerEntries } from "@/app/api/ledgers/use-get-customer-entries";
import { useUpdateCustomer } from "@/app/api/customers/use-update";
import { ApiError } from "@/app/api/api-callers/client";
import { useRecordPayment } from "@/app/api/customers/use-record-payment";
import { useBalanceAdjustment } from "@/app/api/customers/use-balance-adjustment";
import { useConfirmOrder } from "@/app/api/orders/use-confirm";
import { useCancelOrder } from "@/app/api/orders/use-cancel";
import { formatOrderIdentifier } from "@/lib/order-identifier";
import {
  buildLedgerFileName,
  buildLedgerPrintHtml,
  printHtmlDocument,
} from "@/lib/ledger-export";
import { formatLocation } from "@/lib/utils";
import {
  OrderStatusActionDialog,
  type OrderStatusActionTarget,
  type OrderStatusActionType,
} from "@/components/admin/orders/order-status-action-dialog";

import { CustomerProfileHeader } from "./customer-profile-header";
import { CustomerBalanceCards } from "./customer-balance-cards";
import { CustomerOrdersCard } from "./customer-orders-card";
import { CustomerTransactionsCard } from "./customer-transactions-card";
import { CustomerForm, type CustomerFormPayload } from "./customer-form";
import { PaymentForm, type PaymentFormOutput } from "./payment-form";
import {
  BalanceAdjustmentForm,
  type BalanceAdjustmentOutput,
} from "./balance-adjustment-form";

interface CustomerDetailProps {
  customerId: string;
}

export function CustomerDetail({ customerId }: CustomerDetailProps) {
  const queryClient = useQueryClient();
  const [orderPage, setOrderPage] = React.useState(1);
  const [transactionPage, setTransactionPage] = React.useState(1);
  const [isEditDialogOpen, setIsEditDialogOpen] = React.useState(false);
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = React.useState(false);
  const [isBalanceAdjustmentDialogOpen, setIsBalanceAdjustmentDialogOpen] =
    React.useState(false);
  const [isPrintingLedger, setIsPrintingLedger] = React.useState(false);
  const [statusActionTarget, setStatusActionTarget] =
    React.useState<OrderStatusActionTarget | null>(null);
  const ordersPerPage = 10;
  const transactionsPerPage = 10;

  const {
    data: customer,
    isLoading: isLoadingCustomer,
    isError: isCustomerError,
  } = useGetCustomerById(customerId);

  const {
    data: ordersData,
    isLoading: isLoadingOrders,
    isError: isOrdersError,
  } = useGetCustomerOrders(customerId, orderPage, ordersPerPage);

  const {
    data: transactionsData,
    isLoading: isLoadingTransactions,
    isError: isTransactionsError,
  } = useGetCustomerTransactions(
    customerId,
    transactionPage,
    transactionsPerPage,
  );

  const confirmOrder = useConfirmOrder();
  const cancelOrder = useCancelOrder();
  const updateCustomer = useUpdateCustomer();
  const recordPayment = useRecordPayment();
  const balanceAdjustment = useBalanceAdjustment();

  const orders = React.useMemo(() => ordersData?.data || [], [ordersData]);
  const transactions = transactionsData?.data || [];

  const knownInvoices = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const order of orders) {
      const inv = order.invoiceNumber?.trim();
      if (inv) map.set(order._id, inv);
    }
    return map;
  }, [orders]);

  const openStatusAction = React.useCallback(
    (order: CustomerOrder, action: OrderStatusActionType) => {
      const customerName = customer
        ? `${customer.firstName} ${customer.lastName ?? ""}`.trim()
        : "";
      setStatusActionTarget({
        orderId: order._id,
        invoiceLabel: formatOrderIdentifier(order),
        customerName: customerName || "Unknown customer",
        totalAmount: order.grandTotal,
        action,
      });
    },
    [customer],
  );

  const handleConfirmStatusAction = () => {
    if (!statusActionTarget) return;
    if (statusActionTarget.action === "complete") {
      confirmOrder.mutate(statusActionTarget.orderId, {
        onSuccess: () => {
          toast.success("Order marked as completed");
          setStatusActionTarget(null);
          queryClient.invalidateQueries({
            queryKey: ["customer-orders", customerId],
          });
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
        queryClient.invalidateQueries({
          queryKey: ["customer-orders", customerId],
        });
      },
      onError: (err) => {
        toast.error(`Failed to cancel order: ${err.message}`);
        setStatusActionTarget(null);
      },
    });
  };

  const handleUpdateCustomer = (data: CustomerFormPayload) => {
    updateCustomer.mutate(
      { customerId, data },
      {
        onSuccess: () => {
          toast.success("Customer updated");
          setIsEditDialogOpen(false);
          queryClient.invalidateQueries({ queryKey: ["customer", customerId] });
        },
        onError: (err) => {
          toast.error(`Failed to update: ${err.message}`);
        },
      },
    );
  };

  const handleRecordPayment = (
    data: PaymentFormOutput,
    callbacks?: { onSuccess?: () => void },
  ) => {
    recordPayment.mutate(
      {
        customerId,
        orderId: data.orderId || undefined,
        amount: data.amount,
        paymentMethod: data.paymentMethod,
        note: data.note,
        idempotencyKey: data.idempotencyKey,
      },
      {
        onSuccess: () => {
          callbacks?.onSuccess?.();
          toast.success("Payment recorded");
          setIsPaymentDialogOpen(false);
          queryClient.invalidateQueries({
            queryKey: ["customer", customerId],
          });
          queryClient.invalidateQueries({
            queryKey: ["customer-transactions", customerId],
          });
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

  const handleBalanceAdjustment = (
    data: BalanceAdjustmentOutput,
    callbacks?: { onSuccess?: () => void },
  ) => {
    const { idempotencyKey, ...payload } = data;
    balanceAdjustment.mutate(
      { customerId, payload, idempotencyKey },
      {
        onSuccess: () => {
          callbacks?.onSuccess?.();
          toast.success("Balance adjusted");
          setIsBalanceAdjustmentDialogOpen(false);
        },
        onError: (err) => {
          if (err instanceof ApiError && (err.isConflict || err.isForbidden)) {
            toast.error(err.message);
            return;
          }
          toast.error(`Failed to adjust balance: ${err.message}`);
        },
      },
    );
  };

  const handlePrintLedger = async () => {
    if (!customer) return;
    try {
      setIsPrintingLedger(true);
      const allEntries = await fetchAllCustomerLedgerEntries(customerId);
      if (allEntries.length === 0) {
        toast.info("No ledger records to print");
        return;
      }
      const fullName = `${customer.firstName} ${customer.lastName ?? ""}`.trim();
      const address = formatLocation({
        streetAddress: customer.streetAddress,
        city: customer.city,
        state: customer.state,
      });
      const printDocumentTitle = buildLedgerFileName({
        customerName: fullName,
      });
      const subtitleParts = [
        customer.phoneNumber,
        customer.email,
        address,
      ].filter(Boolean);
      const html = buildLedgerPrintHtml(allEntries, {
        title: fullName || "Customer Ledger Statement",
        documentTitle: printDocumentTitle,
        subtitle: subtitleParts.length > 0 ? subtitleParts.join(" · ") : undefined,
        fallbackCustomerName: fullName,
        invoiceByOrderId: knownInvoices,
        currentBalance: customer.balance,
        hideCustomerColumn: true,
      });
      printHtmlDocument(html, printDocumentTitle);
    } catch (err) {
      toast.error(
        `Failed to prepare printable ledger: ${err instanceof Error ? err.message : "Unknown error"}`,
      );
    } finally {
      setIsPrintingLedger(false);
    }
  };

  if (isLoadingCustomer) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  if (isCustomerError || !customer) {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <p className="text-sm text-destructive">
          Failed to load customer details.
        </p>
      </div>
    );
  }

  const customerDisplayName =
    `${customer.firstName} ${customer.lastName ?? ""}`.trim();

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-4 pb-10 pt-6 sm:px-6">
      <CustomerProfileHeader
        firstName={customer.firstName}
        lastName={customer.lastName}
        email={customer.email}
        phoneNumber={customer.phoneNumber}
        streetAddress={customer.streetAddress}
        city={customer.city}
        state={customer.state}
        onEdit={() => setIsEditDialogOpen(true)}
        onAdjustBalance={() => setIsBalanceAdjustmentDialogOpen(true)}
        onRecordPayment={() => setIsPaymentDialogOpen(true)}
        onPrintLedger={handlePrintLedger}
        isPrintingLedger={isPrintingLedger}
        canPrintLedger={
          !isLoadingTransactions && (transactionsData?.pagination.total ?? 0) > 0
        }
      />

      <CustomerBalanceCards
        customer={customer}
        orders={orders}
        totalOrders={ordersData?.pagination.total || 0}
      />

      {customer.note && customer.note.trim().length > 0 && (
        <section className="rounded-xl border bg-card">
          <header className="flex items-center gap-2 border-b px-5 py-3">
            <IconNote className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Note
            </h2>
          </header>
          <div className="px-5 py-4">
            <p className="text-sm leading-relaxed text-foreground whitespace-pre-wrap break-words">
              {customer.note}
            </p>
          </div>
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <CustomerOrdersCard
          customerId={customerId}
          customerName={customerDisplayName}
          orders={orders}
          ordersData={ordersData}
          isLoading={isLoadingOrders}
          isError={isOrdersError}
          page={orderPage}
          onPageChange={setOrderPage}
          onConfirm={(order) => openStatusAction(order, "complete")}
          onCancel={(order) => openStatusAction(order, "cancel")}
        />

        <CustomerTransactionsCard
          customerId={customerId}
          customerName={customerDisplayName}
          transactions={transactions}
          transactionsData={transactionsData}
          isLoading={isLoadingTransactions}
          isError={isTransactionsError}
          page={transactionPage}
          onPageChange={setTransactionPage}
          knownInvoices={knownInvoices}
        />
      </div>

      {/* Edit Customer */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent
          className="max-w-2xl"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement | null)?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>Edit customer</DialogTitle>
            <DialogDescription>
              Update the customer&apos;s information below.
            </DialogDescription>
          </DialogHeader>
          <CustomerForm
            customer={customer}
            onSubmit={handleUpdateCustomer}
            onCancel={() => setIsEditDialogOpen(false)}
            isSubmitting={updateCustomer.isPending}
          />
        </DialogContent>
      </Dialog>

      {/* Record Payment */}
      <Dialog open={isPaymentDialogOpen} onOpenChange={setIsPaymentDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Record payment</DialogTitle>
            <DialogDescription>
              Record a payment received from {customer.firstName}{" "}
              {customer.lastName ?? ""}.
            </DialogDescription>
          </DialogHeader>
          <PaymentForm
            customerId={customerId}
            currentBalance={customer.balance}
            onSubmit={handleRecordPayment}
            onCancel={() => setIsPaymentDialogOpen(false)}
            isSubmitting={recordPayment.isPending}
          />
        </DialogContent>
      </Dialog>

      {/* Balance Adjustment */}
      <Dialog
        open={isBalanceAdjustmentDialogOpen}
        onOpenChange={setIsBalanceAdjustmentDialogOpen}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Adjust balance</DialogTitle>
            <DialogDescription>
              Manually correct {customer.firstName} {customer.lastName ?? ""}
              &apos;s balance.
            </DialogDescription>
          </DialogHeader>
          <BalanceAdjustmentForm
            onSubmit={handleBalanceAdjustment}
            onCancel={() => setIsBalanceAdjustmentDialogOpen(false)}
            isSubmitting={balanceAdjustment.isPending}
          />
        </DialogContent>
      </Dialog>

      {/* Complete / Cancel order confirmation */}
      <OrderStatusActionDialog
        target={statusActionTarget}
        onOpenChange={(open) => !open && setStatusActionTarget(null)}
        onConfirm={handleConfirmStatusAction}
        isPending={confirmOrder.isPending || cancelOrder.isPending}
      />
    </div>
  );
}
