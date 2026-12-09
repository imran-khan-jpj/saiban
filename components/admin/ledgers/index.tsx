"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ColumnDef, type SortingState } from "@tanstack/react-table";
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
import { Skeleton } from "@/components/ui/skeleton";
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

import { DataTable, SortableHeader } from "@/components/data-table";
import {
  fetchAllLedgerEntries,
  useGetAllLedgerEntries,
  useGetAllLedgerEntriesCorpus,
  type LedgerEntry,
} from "@/app/api/ledgers/use-get-all";
import { useRecordPayment } from "@/app/api/customers/use-record-payment";
import { CustomerAvatar } from "@/components/admin/customers/customer-avatar";
import {
  buildCustomerLedgerHref,
  buildOrderDetailHref,
} from "@/lib/admin-navigation";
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
import { formatCurrency, formatDate, parseCurrency } from "@/lib/utils";
import { cn } from "@/lib/utils";
import {
  matchesLedgerTransactionType,
  parseTimestamp,
  resolveAdminTableState,
  sortRows,
  type LedgerTransactionTypeFilter,
} from "@/lib/table-utils";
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
  const [transactionType, setTransactionType] =
    React.useState<LedgerTransactionTypeFilter>("all");
  const [startDate, setStartDate] = React.useState<Date | undefined>();
  const [endDate, setEndDate] = React.useState<Date | undefined>();
  const [sorting, setSorting] = React.useState<SortingState>([]);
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
  }, [customerId, transactionType, startDate, endDate, sorting]);

  const startDateParam = startDate
    ? dayjs(startDate).format("YYYY-MM-DD")
    : undefined;
  const endDateParam = endDate
    ? dayjs(endDate).format("YYYY-MM-DD")
    : undefined;

  const isTypeFiltered = transactionType !== "all";
  const useClientCorpus = isTypeFiltered || sorting.length > 0;

  const paginatedQuery = useGetAllLedgerEntries(
    pagination.pageIndex + 1,
    pagination.pageSize,
    customerId || undefined,
    startDateParam,
    endDateParam,
    { enabled: !useClientCorpus },
  );
  const corpusQuery = useGetAllLedgerEntriesCorpus(
    customerId || undefined,
    startDateParam,
    endDateParam,
    useClientCorpus,
  );

  const data = useClientCorpus
    ? (corpusQuery.data ?? paginatedQuery.data)
    : paginatedQuery.data;
  const isFetching = useClientCorpus
    ? corpusQuery.isFetching
    : paginatedQuery.isFetching;
  const isError = useClientCorpus
    ? corpusQuery.isError && !data
    : paginatedQuery.isError;
  const error = useClientCorpus ? corpusQuery.error : paginatedQuery.error;
  const isLoading = useClientCorpus
    ? corpusQuery.isLoading && !data
    : paginatedQuery.isLoading;

  const applyFilterAndSort = React.useCallback(
    <T extends LedgerEntry>(list: readonly T[]): T[] => {
      const filtered = isTypeFiltered
        ? list.filter((entry) =>
            matchesLedgerTransactionType(entry, transactionType),
          )
        : [...list];

      if (sorting.length === 0) return filtered;

      return sortRows(filtered, sorting, (entry, columnId) => {
        switch (columnId) {
          case "createdAt":
            return parseTimestamp(entry.createdAt);
          case "amount":
            return parseCurrency(entry.amount);
          default:
            return null;
        }
      });
    },
    [isTypeFiltered, transactionType, sorting],
  );

  const handleRecordPayment = (formData: PaymentFormOutput) => {
    if (!formData.customerId) return;
    recordPayment.mutate(
      {
        customerId: formData.customerId,
        orderId: formData.orderId || undefined,
        amount: formData.amount,
        paymentMethod: formData.paymentMethod,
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
      const rawEntries = await fetchAllLedgerEntries({
        customerId: customerId || undefined,
        startDate: startDateParam,
        endDate: endDateParam,
      });
      const allEntries = applyFilterAndSort(rawEntries);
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
      const rawEntries = await fetchAllLedgerEntries({
        customerId: customerId || undefined,
        startDate: startDateParam,
        endDate: endDateParam,
      });
      const allEntries = applyFilterAndSort(rawEntries);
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

  const allMappedEntries = React.useMemo(
    () =>
      (data?.data || []).map((e) => ({
        ...e,
        id: e._id,
      })),
    [data],
  );

  const filteredEntries = React.useMemo(
    () => applyFilterAndSort(allMappedEntries),
    [allMappedEntries, applyFilterAndSort],
  );

  const effectivePageIndex = React.useMemo(() => {
    if (!useClientCorpus) return pagination.pageIndex;
    const maxPageIndex = Math.max(
      0,
      Math.ceil(filteredEntries.length / pagination.pageSize) - 1,
    );
    return Math.min(pagination.pageIndex, maxPageIndex);
  }, [
    filteredEntries.length,
    useClientCorpus,
    pagination.pageIndex,
    pagination.pageSize,
  ]);

  const entries = React.useMemo(() => {
    if (!useClientCorpus) return filteredEntries;
    const start = effectivePageIndex * pagination.pageSize;
    return filteredEntries.slice(start, start + pagination.pageSize);
  }, [
    filteredEntries,
    useClientCorpus,
    effectivePageIndex,
    pagination.pageSize,
  ]);

  const invoiceByOrderId = useOrderInvoiceLookup(entries);

  const columns = React.useMemo<ColumnDef<LedgerEntry & { id: string }>[]>(
    () => [
      {
        accessorKey: "customerId",
        header: "Customer",
        size: 260,
        enableSorting: false,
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
                          router.push(buildCustomerLedgerHref(c._id))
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
        enableSorting: false,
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
                      href={buildOrderDetailHref(orderId, { from: "ledger" })}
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
        header: ({ column }) => <SortableHeader column={column} label="Date" />,
        size: 115,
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
        enableSorting: false,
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
        header: ({ column }) => (
          <SortableHeader column={column} label="Amount" align="right" />
        ),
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

  const totalCount = useClientCorpus
    ? filteredEntries.length
    : (data?.pagination.total ?? 0);
  const pageCount = useClientCorpus
    ? Math.max(1, Math.ceil(filteredEntries.length / pagination.pageSize))
    : data?.pagination.pages;
  const showingFrom =
    entries.length === 0 ? 0 : effectivePageIndex * pagination.pageSize + 1;
  const showingTo = effectivePageIndex * pagination.pageSize + entries.length;
  const tableState = resolveAdminTableState({
    isError,
    isLoading,
    isFetching,
    rowCount: entries.length,
  });

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-4 pb-10 pt-6 sm:px-6">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-muted-foreground">Finance</p>
          <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-foreground">
            Ledger
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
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
        transactionType={transactionType}
        onTransactionTypeChange={setTransactionType}
        startDate={startDate}
        endDate={endDate}
        onStartDateChange={setStartDate}
        onEndDateChange={setEndDate}
      />

      {/* Table card */}
      <div className="flex flex-1 min-h-0 flex-col rounded-xl border bg-card">
        <div className="flex items-center justify-between border-b px-5 py-3">
          {tableState === "loading" ? (
            <Skeleton className="h-4 w-32" aria-label="Loading entries" />
          ) : tableState === "error" ? (
            <p className="text-xs text-destructive">Unable to load entries</p>
          ) : tableState === "empty" ? (
            <p className="text-xs text-muted-foreground tabular-nums">
              No entries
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
                Error loading entries: {error?.message || "Unknown error"}
              </p>
            </div>
          ) : tableState === "empty" ? (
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
              pageCount={pageCount}
              pagination={pagination}
              onPaginationChange={setPagination}
              sorting={sorting}
              onSortingChange={setSorting}
              manualSorting={true}
              isLoading={tableState === "loading"}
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
