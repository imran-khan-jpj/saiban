"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  IconCash,
  IconCalendar,
  IconNote,
  IconPrinter,
  IconReceipt,
} from "@tabler/icons-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

import { useGetOrderById } from "@/app/api/orders/use-get-by-id";
import { ApiError } from "@/app/api/api-callers/client";
import { useRecordPayment } from "@/app/api/customers/use-record-payment";
import { GeneratePDF } from "@/components/orders/generate-pdf";
import { InvoicePrintPreviewDialog } from "@/components/orders/invoice-print-preview-dialog";
import { StatusBadge } from "@/components/common/status-badge";
import { AdminDetailBreadcrumb } from "@/components/admin/shared/detail-breadcrumb";
import { resolveOrderDetailNav } from "@/lib/admin-navigation";
import { formatDate } from "@/lib/utils";
import { formatOrderIdentifier } from "@/lib/order-identifier";
import {
  loadInvoiceWarrantyNote,
  saveInvoiceWarrantyNote,
} from "@/lib/invoice-warranty-storage";
import { DEFAULT_INVOICE_WARRANTY_NOTE } from "@/components/orders/constants";
import {
  PaymentForm,
  type PaymentFormOutput,
} from "@/components/admin/customers/payment-form";

import {
  InvoiceWarrantyCard,
  type WarrantySaveStatus,
} from "./invoice-warranty-card";
import { OrderCustomerCard } from "./order-customer-card";
import { OrderItemsTable } from "./order-items-table";
import { OrderSummaryCard } from "./order-summary-card";

interface OrderDetailProps {
  orderId: string;
}

export function OrderDetail({ orderId }: OrderDetailProps) {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = React.useState(false);
  const [isPrintPreviewOpen, setIsPrintPreviewOpen] = React.useState(false);

  const [savedNote, setSavedNote] = React.useState(
    DEFAULT_INVOICE_WARRANTY_NOTE,
  );
  const [draftNote, setDraftNote] = React.useState(
    DEFAULT_INVOICE_WARRANTY_NOTE,
  );
  const [savedAt, setSavedAt] = React.useState<string | null>(null);
  const [saveStatus, setSaveStatus] =
    React.useState<WarrantySaveStatus>("idle");
  const [saveError, setSaveError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const loaded = loadInvoiceWarrantyNote(orderId);
    setSavedNote(loaded.note);
    setDraftNote(loaded.note);
    setSavedAt(loaded.savedAt);
    setSaveStatus(loaded.isCustom ? "saved" : "idle");
    setSaveError(null);
  }, [orderId]);

  const isWarrantyDirty = draftNote !== savedNote;

  const handleDraftNoteChange = (value: string) => {
    setDraftNote(value);
    if (saveError) {
      setSaveError(null);
    }
    if (saveStatus === "error" || saveStatus === "saved") {
      setSaveStatus("idle");
    }
  };

  const handleSaveWarrantyNote = () => {
    setSaveStatus("saving");
    setSaveError(null);

    const result = saveInvoiceWarrantyNote(orderId, draftNote);
    if (result.ok) {
      setSavedNote(draftNote);
      setSavedAt(result.savedAt);
      setSaveStatus("saved");
      toast.success("Invoice warranty note saved");
    } else {
      setSaveStatus("error");
      setSaveError(result.error);
      toast.error(result.error);
    }
  };

  const handleResetWarrantyDefault = () => {
    handleDraftNoteChange(DEFAULT_INVOICE_WARRANTY_NOTE);
  };

  const { data: order, isLoading, isError } = useGetOrderById(orderId);
  const recordPayment = useRecordPayment();

  const handleRecordPayment = (
    data: PaymentFormOutput,
    callbacks?: { onSuccess?: () => void },
  ) => {
    if (!order) return;
    recordPayment.mutate(
      {
        customerId: order.customerId._id,
        orderId,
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
          queryClient.invalidateQueries({ queryKey: ["order", orderId] });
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

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <p className="text-sm text-destructive">
          Failed to load order details.
        </p>
      </div>
    );
  }

  const orderNumber = formatOrderIdentifier(order);
  const nav = resolveOrderDetailNav(searchParams, `Order ${orderNumber}`);

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 pb-10 pt-6 sm:px-6">
      <AdminDetailBreadcrumb
        backHref={nav.backHref}
        backLabel={nav.backLabel}
        breadcrumbs={nav.breadcrumbs}
      />

      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4 min-w-0">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <IconReceipt className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground font-mono">
                Order {orderNumber}
              </h1>
              <StatusBadge status={order.status} />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <IconCalendar className="h-3.5 w-3.5" />
                Created {formatDate(order.createdAt)}
              </span>
              {order.paymentMethod && (
                <span className="capitalize">
                  {order.paymentMethod.replace("_", " ")}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsPrintPreviewOpen(true)}
          >
            <IconPrinter className="mr-1.5 h-4 w-4" />
            Print Preview
          </Button>
          <GeneratePDF order={order} customNote={savedNote} buttonOnly />
          <Button onClick={() => setIsPaymentDialogOpen(true)}>
            <IconCash className="h-4 w-4 mr-1.5" />
            Record payment
          </Button>
        </div>
      </header>

      {order.note && order.note.trim().length > 0 ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <OrderCustomerCard
            customer={order.customerId}
            orderId={orderId}
            orderLabel={orderNumber}
          />
          <section className="rounded-xl border bg-card">
            <header className="flex items-center gap-2 border-b px-5 py-3">
              <IconNote className="h-4 w-4 text-muted-foreground" />
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                Order note
              </h2>
            </header>
            <div className="px-5 py-3">
              <div className="rounded-lg border-l-2 border-foreground/20 bg-muted/40 px-4 py-3">
                <p className="text-sm leading-relaxed text-foreground whitespace-pre-wrap break-words">
                  {order.note}
                </p>
              </div>
            </div>
          </section>
        </div>
      ) : (
        <OrderCustomerCard
          customer={order.customerId}
          orderId={orderId}
          orderLabel={orderNumber}
        />
      )}

      <OrderItemsTable items={order.items} />

      <div className="grid gap-4 lg:grid-cols-2">
        <OrderSummaryCard order={order} />

        {/* Notes & warranty */}
        <InvoiceWarrantyCard
          draftNote={draftNote}
          isDirty={isWarrantyDirty}
          saveStatus={saveStatus}
          savedAt={savedAt}
          saveError={saveError}
          onDraftChange={handleDraftNoteChange}
          onSave={handleSaveWarrantyNote}
          onResetDefault={handleResetWarrantyDefault}
        />
      </div>

      {/* Invoice print preview dialog & dedicated print portal */}
      <InvoicePrintPreviewDialog
        order={order}
        orderNumber={orderNumber}
        customNote={savedNote}
        open={isPrintPreviewOpen}
        onOpenChange={setIsPrintPreviewOpen}
        hasUnsavedWarrantyNote={isWarrantyDirty}
      />

      {/* Record payment dialog */}
      <Dialog open={isPaymentDialogOpen} onOpenChange={setIsPaymentDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Record payment</DialogTitle>
            <DialogDescription>
              Record a payment received for order {orderNumber}.
            </DialogDescription>
          </DialogHeader>
          <PaymentForm
            customerId={order.customerId._id}
            onSubmit={handleRecordPayment}
            onCancel={() => setIsPaymentDialogOpen(false)}
            isSubmitting={recordPayment.isPending}
            defaultOrderId={orderId}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
