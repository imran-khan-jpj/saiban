"use client";

import * as React from "react";
import Link from "next/link";
import { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import {
  IconArrowDownRight,
  IconArrowRight,
  IconArrowUpRight,
  IconCash,
  IconDownload,
  IconMail,
  IconMapPin,
  IconPhone,
  IconPlus,
  IconPrinter,
  IconReceipt,
  IconScale,
  IconShoppingCart,
} from "@tabler/icons-react";
import { toast } from "sonner";
import dayjs from "dayjs";

import { DataTable } from "@/components/data-table";
import { AdminDetailBreadcrumb } from "@/components/admin/shared/detail-breadcrumb";
import {
  buildCustomerDetailHref,
  buildOrderDetailHref,
  resolveCustomerLedgerNav,
} from "@/lib/admin-navigation";
import { useGetCustomerById } from "@/app/api/customers/use-get-by-id";
import { ApiError } from "@/app/api/api-callers/client";
import { useRecordPayment } from "@/app/api/customers/use-record-payment";
import {
  fetchAllCustomerLedgerEntries,
  useGetCustomerLedgerEntries,
  type CustomerLedgerEntry,
} from "@/app/api/ledgers/use-get-customer-entries";
import { CustomerAvatar } from "@/components/admin/customers/customer-avatar";
import {
  PaymentForm,
  type PaymentFormOutput,
} from "@/components/admin/customers/payment-form";
import { useOrderInvoiceLookup } from "@/app/api/orders/use-order-invoice-lookup";
import {
  buildLedgerCsv,
  buildLedgerFileName,
  buildLedgerPrintHtml,
  printHtmlDocument,
  triggerCsvDownload,
} from "@/lib/ledger-export";
import {
  normalizeOrderNote,
  resolveLedgerOrderReference,
} from "@/lib/order-identifier";
import { formatCurrency, formatDate, formatLocation } from "@/lib/utils";
import { cn } from "@/lib/utils";
import {
  StatusBadge,
  resolveStatusBadgeVariant,
} from "@/components/common/status-badge";
import { resolveAdminTableState } from "@/lib/table-utils";

import { RecordsToolbar } from "./records-toolbar";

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

const BALANCE_LABEL: Record<string, string> = {
  settled: "Settled",
  we_owe_customer: "Advance",
  customer_owes: "Pending payment",
};

interface CustomerLedgerRecordsProps {
  customerId: string;
}

export function CustomerLedgerRecords({
  customerId,
}: CustomerLedgerRecordsProps) {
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
  }, [startDate, endDate]);

  const startDateParam = startDate
    ? dayjs(startDate).format("YYYY-MM-DD")
    : undefined;
  const endDateParam = endDate
    ? dayjs(endDate).format("YYYY-MM-DD")
    : undefined;

  const { data: customer, isLoading: isLoadingCustomer } =
    useGetCustomerById(customerId);

  const { data, isLoading, isFetching, isError, error } =
    useGetCustomerLedgerEntries(
      customerId,
      pagination.pageIndex + 1,
      pagination.pageSize,
      startDateParam,
      endDateParam,
    );

  const entries = React.useMemo(
    () =>
      (data?.data || []).map((e) => ({
        ...e,
        id: e._id,
      })),
    [data],
  );

  const invoiceByOrderId = useOrderInvoiceLookup(entries);

  const columns = React.useMemo<
    ColumnDef<CustomerLedgerEntry & { id: string }>[]
  >(
    () => [
      {
        accessorKey: "sourceType",
        header: "Source",
        size: 260,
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
                  <span className="capitalize">{label}</span>
                  {orderId && invoiceNumber && (
                    <Link
                      href={buildOrderDetailHref(orderId, {
                        from: "ledger",
                        customerId,
                        customerName: customer
                          ? `${customer.firstName} ${customer.lastName ?? ""}`.trim()
                          : undefined,
                      })}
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
        size: 120,
        cell: ({ row }) => (
          <div className="text-xs text-muted-foreground tabular-nums">
            {formatDate(row.original.createdAt)}
          </div>
        ),
      },
      {
        accessorKey: "entryType",
        header: "Type",
        size: 105,
        cell: ({ row }) => {
          const isDebit = row.original.entryType === "debit";
          return (
            <StatusBadge variant={isDebit ? "danger" : "success"}>
              {isDebit ? (
                <IconArrowUpRight className="h-3 w-3" />
              ) : (
                <IconArrowDownRight className="h-3 w-3" />
              )}
              {isDebit ? "Debit" : "Credit"}
            </StatusBadge>
          );
        },
      },
      {
        accessorKey: "amount",
        header: () => <div className="text-right">Amount</div>,
        size: 150,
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
    [invoiceByOrderId, customerId, customer],
  );

  const totalCount = data?.pagination.total ?? 0;
  const showingFrom =
    entries.length === 0 ? 0 : pagination.pageIndex * pagination.pageSize + 1;
  const showingTo = pagination.pageIndex * pagination.pageSize + entries.length;
  const tableState = resolveAdminTableState({
    isError,
    isLoading,
    isFetching,
    rowCount: entries.length,
  });

  const fullName = customer
    ? `${customer.firstName} ${customer.lastName ?? ""}`.trim()
    : "";
  const address = customer
    ? formatLocation({
        streetAddress: customer.streetAddress,
        city: customer.city,
        state: customer.state,
      })
    : "";

  const handleRecordPayment = (
    formData: PaymentFormOutput,
    callbacks?: { onSuccess?: () => void },
  ) => {
    recordPayment.mutate(
      {
        customerId,
        orderId: formData.orderId || undefined,
        amount: formData.amount,
        paymentMethod: formData.paymentMethod,
        note: formData.note,
        idempotencyKey: formData.idempotencyKey,
      },
      {
        onSuccess: () => {
          callbacks?.onSuccess?.();
          toast.success("Payment recorded");
          setIsPaymentDialogOpen(false);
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

  const handleExportCsv = async () => {
    try {
      setIsExporting(true);
      const allEntries = await fetchAllCustomerLedgerEntries(customerId, {
        startDate: startDateParam,
        endDate: endDateParam,
      });
      if (allEntries.length === 0) {
        toast.info("No ledger records to export");
        return;
      }
      const csv = buildLedgerCsv(allEntries, {
        fallbackCustomerName: fullName,
        invoiceByOrderId,
      });
      const csvFileName = buildLedgerFileName({
        customerName: fullName,
        startDate,
        endDate,
        extension: "csv",
      });
      triggerCsvDownload(csv, csvFileName);
      toast.success(
        `Exported ${allEntries.length} ledger ${allEntries.length === 1 ? "record" : "records"}`,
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
      const allEntries = await fetchAllCustomerLedgerEntries(customerId, {
        startDate: startDateParam,
        endDate: endDateParam,
      });
      if (allEntries.length === 0) {
        toast.info("No ledger records to print");
        return;
      }
      const printDocumentTitle = buildLedgerFileName({
        customerName: fullName,
        startDate,
        endDate,
      });
      const subtitleParts = [
        customer?.phoneNumber,
        customer?.email,
        address,
      ].filter(Boolean);
      const html = buildLedgerPrintHtml(allEntries, {
        title: fullName || "Customer Ledger Statement",
        documentTitle: printDocumentTitle,
        subtitle: subtitleParts.length > 0 ? subtitleParts.join(" · ") : undefined,
        fallbackCustomerName: fullName,
        startDate,
        endDate,
        invoiceByOrderId,
        currentBalance: customer?.balance,
        hideCustomerColumn: true,
      });
      printHtmlDocument(html, printDocumentTitle);
    } catch (err) {
      toast.error(
        `Failed to prepare printable ledger: ${err instanceof Error ? err.message : "Unknown error"}`,
      );
    } finally {
      setIsPrinting(false);
    }
  };

  if (isLoadingCustomer) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  const nav = resolveCustomerLedgerNav(fullName || "Customer ledger");

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-4 pb-10 pt-6 sm:px-6">
      <AdminDetailBreadcrumb
        backHref={nav.backHref}
        backLabel={nav.backLabel}
        breadcrumbs={nav.breadcrumbs}
      />

      {/* Customer header */}
      {customer && (
        <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4 min-w-0">
            <CustomerAvatar
              firstName={customer.firstName}
              lastName={customer.lastName}
              size="lg"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">
                Customer ledger
              </p>
              <h1
                className="mt-1 text-2xl font-semibold leading-tight tracking-tight text-foreground break-words"
                title={fullName}
              >
                {fullName}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
                {customer.phoneNumber && (
                  <a
                    href={`tel:${customer.phoneNumber}`}
                    className="inline-flex items-center gap-1.5 tabular-nums hover:text-foreground transition-colors"
                  >
                    <IconPhone className="h-3.5 w-3.5" />
                    {customer.phoneNumber}
                  </a>
                )}
                {customer.email && (
                  <a
                    href={`mailto:${customer.email}`}
                    className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
                  >
                    <IconMail className="h-3.5 w-3.5" />
                    {customer.email}
                  </a>
                )}
                {address && (
                  <span className="inline-flex items-center gap-1.5">
                    <IconMapPin className="h-3.5 w-3.5" />
                    {address}
                  </span>
                )}
              </div>
            </div>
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
            <Button asChild variant="outline" size="sm">
              <Link
                href={buildCustomerDetailHref(customer._id, {
                  from: "ledger",
                  ledgerCustomerId: customer._id,
                })}
              >
                View customer profile
                <IconArrowRight className="h-3.5 w-3.5 ml-1" />
              </Link>
            </Button>
            <Button size="sm" onClick={() => setIsPaymentDialogOpen(true)}>
              <IconPlus className="mr-1.5 h-4 w-4" />
              Record payment
            </Button>
          </div>
        </header>
      )}

      {/* Balance hero card */}
      {customer && customer.balance && (
        <BalanceHero
          amount={customer.balance.absoluteAmount}
          direction={customer.balance.direction}
        />
      )}

      <RecordsToolbar
        startDate={startDate}
        endDate={endDate}
        onStartDateChange={setStartDate}
        onEndDateChange={setEndDate}
      />

      {/* Records table */}
      <div className="flex flex-1 min-h-0 flex-col rounded-xl border bg-card">
        <div className="flex items-center justify-between border-b px-5 py-3">
          {tableState === "loading" ? (
            <Skeleton className="h-4 w-32" aria-label="Loading records" />
          ) : tableState === "error" ? (
            <p className="text-xs text-destructive">Unable to load records</p>
          ) : tableState === "empty" ? (
            <p className="text-xs text-muted-foreground tabular-nums">
              No records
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
                Error loading records: {error?.message || "Unknown error"}
              </p>
            </div>
          ) : tableState === "empty" ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <IconReceipt className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-foreground">
                No ledger records yet
              </p>
              <p className="text-xs text-muted-foreground">
                Orders, payments, and adjustments will appear here.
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
              isLoading={tableState === "loading"}
              isFetching={isFetching}
            />
          )}
        </div>
      </div>

      {/* Record payment dialog */}
      {customer && (
        <Dialog
          open={isPaymentDialogOpen}
          onOpenChange={setIsPaymentDialogOpen}
        >
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Record payment</DialogTitle>
              <DialogDescription>
                Record a payment received from {fullName}.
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
      )}
    </div>
  );
}

interface BalanceHeroProps {
  amount: number;
  direction: string;
}

function BalanceHero({ amount, direction }: BalanceHeroProps) {
  const label = BALANCE_LABEL[direction] ?? "Settled";
  const isOwed = direction === "customer_owes";

  return (
    <section className="rounded-xl border bg-card px-6 py-5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-medium text-muted-foreground">
          Current balance
        </p>
        <StatusBadge
          variant={resolveStatusBadgeVariant(direction)}
          size="sm"
          dot
        >
          {label}
        </StatusBadge>
      </div>
      <p
        className={cn(
          "mt-2 text-3xl font-semibold tabular-nums tracking-tight",
          isOwed && "text-red-600 dark:text-red-500",
        )}
      >
        {formatCurrency(amount)}
      </p>
    </section>
  );
}
