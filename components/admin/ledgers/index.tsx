"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Spinner } from "@/components/ui/spinner";
import {
  IconArrowDownRight,
  IconArrowUpRight,
  IconCash,
  IconDownload,
  IconPlus,
  IconPrinter,
  IconReceipt,
  IconScale,
  IconShoppingCart,
} from "@tabler/icons-react";
import { toast } from "sonner";

import { DataTable } from "@/components/data-table";
import {
  fetchAllLedgerEntries,
  useGetAllLedgerEntries,
  type LedgerEntry,
} from "@/app/api/ledgers/use-get-all";
import { useRecordPayment } from "@/app/api/customers/use-record-payment";
import { CustomerAvatar } from "@/components/admin/customers/customer-avatar";
import {
  PaymentForm,
  type PaymentFormOutput,
} from "@/components/admin/customers/payment-form";
import { useOrderInvoiceLookup } from "@/app/api/orders/use-order-invoice-lookup";
import {
  buildLedgerCsv,
  buildLedgerPrintHtml,
  printHtmlDocument,
  triggerCsvDownload,
} from "@/lib/ledger-export";
import {
  normalizeOrderNote,
  resolveLedgerOrderReference,
} from "@/lib/order-identifier";
import { formatCurrency, formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";
import dayjs from "dayjs";

import { LedgersToolbar } from "./ledgers-toolbar";

const SOURCE_LABELS: Record<string, string> = {
  order: "Order",
  payment: "Payment",
  adjustment: "Balance adjustment",
  refund: "Refund",
};

const SOURCE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  order: IconShoppingCart,
  payment: IconCash,
  adjustment: IconScale,
  refund: IconReceipt,
};

export function Ledgers() {
  const router = useRouter();
  const [customerId, setCustomerId] = React.useState("");
  const [startDate, setStartDate] = React.useState<Date | undefined>();
  const [endDate, setEndDate] = React.useState<Date | undefined>();
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = React.useState(false);
  const [isExporting, setIsExporting] = React.useState(false);
  const [isPrinting, setIsPrinting] = React.useState(false);
  const [pagination, setPagination] = React.useState({
    pageIndex: 0,
    pageSize: 10,
  });

  const recordPayment = useRecordPayment();

  React.useEffect(() => {
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
  }, [customerId, startDate, endDate]);

  const startDateParam = startDate
    ? dayjs(startDate).format("YYYY-MM-DD")
    : undefined;
  const endDateParam = endDate
    ? dayjs(endDate).format("YYYY-MM-DD")
    : undefined;

  const { data, isLoading, isFetching, isError, error } = useGetAllLedgerEntries(
    pagination.pageIndex + 1,
    pagination.pageSize,
    customerId || undefined,
    startDateParam,
    endDateParam,
  );

  const handleRecordPayment = (formData: PaymentFormOutput) => {
    if (!formData.customerId) return;
    recordPayment.mutate(
      {
        customerId: formData.customerId,
        orderId: formData.orderId || undefined,
        amount: formData.amount,
        paymentMethod: formData.paymentMethod,
        paymentDate: formData.paymentDate,
        note: formData.note,
      },
      {
        onSuccess: () => {
          toast.success("Payment recorded");
          setIsPaymentDialogOpen(false);
        },
        onError: (err) => {
          toast.error(`Failed to record payment: ${err.message}`);
        },
      },
    );
  };

  const handleExportCsv = async () => {
    try {
      setIsExporting(true);
      const allEntries = await fetchAllLedgerEntries({
        customerId: customerId || undefined,
        startDate: startDateParam,
        endDate: endDateParam,
      });
      if (allEntries.length === 0) {
        toast.info("No ledger entries to export");
        return;
      }
      const csv = buildLedgerCsv(allEntries, { invoiceByOrderId });
      const dateStamp = dayjs().format("YYYY-MM-DD");
      triggerCsvDownload(csv, `ledger-${dateStamp}.csv`);
      toast.success(
        `Exported ${allEntries.length} ledger ${allEntries.length === 1 ? "entry" : "entries"}`,
      );
    } catch (err) {
      toast.error(
        `Failed to export ledger: ${err instanceof Error ? err.message : "Unknown error"}`,
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrintLedger = async () => {
    try {
      setIsPrinting(true);
      const allEntries = await fetchAllLedgerEntries({
        customerId: customerId || undefined,
        startDate: startDateParam,
        endDate: endDateParam,
      });
      if (allEntries.length === 0) {
        toast.info("No ledger entries to print");
        return;
      }
      const html = buildLedgerPrintHtml(allEntries, {
        title: "Ledger Statement",
        startDate,
        endDate,
        invoiceByOrderId,
      });
      printHtmlDocument(html);
    } catch (err) {
      toast.error(
        `Failed to prepare printable ledger: ${err instanceof Error ? err.message : "Unknown error"}`,
      );
    } finally {
      setIsPrinting(false);
    }
  };

  const entries = React.useMemo(
    () =>
      (data?.data || []).map((e) => ({
        ...e,
        id: e._id,
      })),
    [data],
  );

  const invoiceByOrderId = useOrderInvoiceLookup(entries);

  const columns = React.useMemo<ColumnDef<LedgerEntry & { id: string }>[]>(
    () => [
      {
        accessorKey: "customerId",
        header: "Customer",
        size: 260,
        cell: ({ row }) => {
          const c = row.original.customerId;
          if (typeof c === "string") {
            return (
              <span className="font-mono text-xs text-muted-foreground">
                #{c.slice(-8)}
              </span>
            );
          }
          const fullName = `${c.firstName} ${c.lastName ?? ""}`.trim();
          return (
            <div className="flex items-center gap-3 min-w-0 overflow-hidden">
              <CustomerAvatar
                firstName={c.firstName}
                lastName={c.lastName}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <TooltipProvider delayDuration={300}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        onClick={() =>
                          router.push(`/admin/ledgers/${c._id}`)
                        }
                        className="block w-full text-left truncate text-sm font-semibold text-foreground hover:underline underline-offset-4"
                      >
                        {fullName}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent className="max-w-[320px]">
                      {fullName}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
                {c.email && (
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {c.email}
                  </p>
                )}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "sourceType",
        header: "Source",
        size: 240,
        cell: ({ row }) => {
          const Icon = SOURCE_ICONS[row.original.sourceType] ?? IconReceipt;
          const label =
            SOURCE_LABELS[row.original.sourceType] ?? row.original.sourceType;
          const { orderId, invoiceNumber } = resolveLedgerOrderReference(
            row.original,
            invoiceByOrderId,
          );
          const note = normalizeOrderNote(
            row.original.note,
            orderId,
            invoiceNumber,
          );
          return (
            <div className="flex items-start gap-2 text-sm min-w-0">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Icon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="truncate capitalize">{label}</span>
                  {orderId && invoiceNumber && (
                    <Link
                      href={`/admin/orders/${orderId}`}
                      className="truncate font-mono text-xs font-medium text-foreground/80 hover:text-foreground hover:underline underline-offset-4"
                    >
                      {invoiceNumber}
                    </Link>
                  )}
                </div>
                {note.length > 0 && (
                  <div
                    className="truncate text-xs text-muted-foreground"
                    title={note}
                  >
                    {note}
                  </div>
                )}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "createdAt",
        header: "Date",
        size: 110,
        cell: ({ row }) => (
          <div className="text-xs text-muted-foreground tabular-nums">
            {formatDate(row.original.createdAt)}
          </div>
        ),
      },
      {
        accessorKey: "entryType",
        header: "Type",
        size: 100,
        cell: ({ row }) => {
          const isDebit = row.original.entryType === "debit";
          return (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
                isDebit
                  ? "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300"
                  : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
              )}
            >
              {isDebit ? (
                <IconArrowUpRight className="h-3 w-3" />
              ) : (
                <IconArrowDownRight className="h-3 w-3" />
              )}
              {isDebit ? "Debit" : "Credit"}
            </span>
          );
        },
      },
      {
        accessorKey: "amount",
        header: () => <div className="text-right">Amount</div>,
        size: 145,
        cell: ({ row }) => {
          const isDebit = row.original.entryType === "debit";
          return (
            <div
              className={cn(
                "text-right text-sm font-semibold tabular-nums tracking-tight",
                isDebit
                  ? "text-red-700 dark:text-red-400"
                  : "text-emerald-700 dark:text-emerald-400",
              )}
            >
              {isDebit ? "−" : "+"}
              {formatCurrency(row.original.amount)}
            </div>
          );
        },
      },
    ],
    [router, invoiceByOrderId],
  );

  const totalCount = data?.pagination.total ?? 0;
  const showingFrom =
    entries.length === 0 ? 0 : pagination.pageIndex * pagination.pageSize + 1;
  const showingTo = pagination.pageIndex * pagination.pageSize + entries.length;

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-4 pb-10 pt-6 sm:px-6">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <p className="text-xs font-medium text-muted-foreground">Finance</p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Ledger
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every credit and debit recorded across all customer accounts.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={isExporting || isLoading || totalCount === 0}
          >
            {isExporting ? (
              <Spinner className="mr-1.5 h-4 w-4" />
            ) : (
              <IconDownload className="mr-1.5 h-4 w-4" />
            )}
            {isExporting ? "Exporting…" : "Export CSV"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrintLedger}
            disabled={isPrinting || isLoading || totalCount === 0}
          >
            {isPrinting ? (
              <Spinner className="mr-1.5 h-4 w-4" />
            ) : (
              <IconPrinter className="mr-1.5 h-4 w-4" />
            )}
            {isPrinting ? "Preparing…" : "Print Ledger"}
          </Button>
          <Button size="sm" onClick={() => setIsPaymentDialogOpen(true)}>
            <IconPlus className="mr-1.5 h-4 w-4" />
            Record payment
          </Button>
        </div>
      </header>

      <LedgersToolbar
        customerId={customerId}
        onCustomerIdChange={setCustomerId}
        startDate={startDate}
        endDate={endDate}
        onStartDateChange={setStartDate}
        onEndDateChange={setEndDate}
      />

      {/* Table card */}
      <div className="flex flex-1 min-h-0 flex-col rounded-xl border bg-card">
        <div className="flex items-center justify-between border-b px-5 py-3">
          <p className="text-xs text-muted-foreground tabular-nums">
            {totalCount === 0
              ? "No entries"
              : `Showing ${showingFrom}–${showingTo} of ${totalCount}`}
          </p>
        </div>

        <div className="flex-1 min-h-0">
          {isError ? (
            <div className="flex h-64 items-center justify-center px-5">
              <p className="text-sm text-destructive">
                Error loading entries: {error?.message || "Unknown error"}
              </p>
            </div>
          ) : isLoading ? (
            <div className="flex h-64 items-center justify-center">
              <Spinner className="h-6 w-6" />
            </div>
          ) : entries.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <IconReceipt className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-foreground">
                No ledger entries match your filters
              </p>
              <p className="text-xs text-muted-foreground">
                Try clearing the customer or date filters.
              </p>
            </div>
          ) : (
            <DataTable
              data={entries}
              columns={columns}
              enableRowSelection={false}
              manualPagination={true}
              pageCount={data?.pagination.pages}
              pagination={pagination}
              onPaginationChange={setPagination}
              isFetching={isFetching}
            />
          )}
        </div>
      </div>

      {/* Record payment dialog */}
      <Dialog open={isPaymentDialogOpen} onOpenChange={setIsPaymentDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Record payment</DialogTitle>
            <DialogDescription>
              Select a customer and record a payment received.
            </DialogDescription>
          </DialogHeader>
          <PaymentForm
            key={isPaymentDialogOpen ? `open-${customerId}` : "closed"}
            showCustomerSelector
            defaultCustomerId={customerId}
            onSubmit={handleRecordPayment}
            onCancel={() => setIsPaymentDialogOpen(false)}
            isSubmitting={recordPayment.isPending}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
