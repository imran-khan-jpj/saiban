"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ColumnDef, type SortingState } from "@tanstack/react-table";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { IconPlus, IconPhone, IconMapPin } from "@tabler/icons-react";
import { toast } from "sonner";

import { DataTable, SortableHeader } from "@/components/data-table";
import {
  useGetAllCustomers,
  useGetAllCustomersCorpus,
  Customer,
  type CustomersListSort,
} from "@/app/api/customers/use-get-all";
import { useCustomerBalancesLookup } from "@/app/api/customers/use-customer-balances-lookup";
import { useCreateCustomer } from "@/app/api/customers/use-create";
import { useUpdateCustomer } from "@/app/api/customers/use-update";
import { ApiError } from "@/app/api/api-callers/client";
import { useDeleteCustomer } from "@/app/api/customers/use-delete";
import { isAdminRole } from "@/lib/user";
import { useApp } from "@/providers/app-provider";
import { formatCurrency, formatDate, formatLocation } from "@/lib/utils";
import { mapCustomerToBusinessFields } from "@/lib/customer-utils";
import {
  matchesCustomerSearch,
  parseTimestamp,
  resolveAdminTableState,
  resolveTablePaginationCounts,
  sortRows,
} from "@/lib/table-utils";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

import { CustomersToolbar } from "./customers-toolbar";
import { CustomerAvatar } from "./customer-avatar";
import { CustomerRowActions } from "./customer-row-actions";
import { CustomerForm, type CustomerFormPayload } from "./customer-form";

const CUSTOMERS_LIST_SORT_KEY = "customers-list-sort";

function readStoredCustomersSort(): CustomersListSort | null {
  try {
    const stored = window.sessionStorage.getItem(CUSTOMERS_LIST_SORT_KEY);
    if (stored === "recent" || stored === "name") return stored;
  } catch {
    // sessionStorage may be unavailable (private mode, quota); ignore.
  }
  return null;
}

function storeCustomersSort(sort: CustomersListSort) {
  try {
    window.sessionStorage.setItem(CUSTOMERS_LIST_SORT_KEY, sort);
  } catch {
    // sessionStorage may be unavailable (private mode, quota); ignore.
  }
}

export function Customers() {
  const router = useRouter();
  const [searchInput, setSearchInput] = React.useState("");
  const [sort, setSort] = React.useState<CustomersListSort>("name");
  const [sorting, setSorting] = React.useState<SortingState>([]);

  React.useEffect(() => {
    const stored = readStoredCustomersSort();
    if (stored) setSort(stored);
  }, []);

  const handleSortChange = React.useCallback((value: CustomersListSort) => {
    setSort(value);
    setSorting([]);
    storeCustomersSort(value);
  }, []);
  const [pagination, setPagination] = React.useState({
    pageIndex: 0,
    pageSize: 10,
  });

  const debouncedSearch = useDebouncedValue(searchInput, 400);

  React.useEffect(() => {
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
  }, [debouncedSearch, sort, sorting]);

  const [isFormDialogOpen, setIsFormDialogOpen] = React.useState(false);
  const [editingCustomer, setEditingCustomer] = React.useState<Customer | null>(
    null,
  );
  const [deletingCustomerId, setDeletingCustomerId] = React.useState<
    string | null
  >(null);
  const [newCustomerFormKey, setNewCustomerFormKey] = React.useState(0);

  const normalizedSearch = debouncedSearch.trim();
  const isClientSearchFiltered = normalizedSearch.length > 0;
  const isSortingByBalance = sorting[0]?.id === "outstandingBalance";
  const useClientCorpus = isClientSearchFiltered || sorting.length > 0;

  const paginatedQuery = useGetAllCustomers(
    pagination.pageIndex + 1,
    pagination.pageSize,
    undefined,
    sort,
    { enabled: !useClientCorpus },
  );
  const corpusQuery = useGetAllCustomersCorpus(sort, useClientCorpus);

  const isCorpusReady = useClientCorpus && Boolean(corpusQuery.data);
  const data = isCorpusReady ? corpusQuery.data : paginatedQuery.data;
  const isFetching = useClientCorpus
    ? corpusQuery.isFetching || corpusQuery.isLoading
    : paginatedQuery.isFetching;
  const isError = useClientCorpus
    ? corpusQuery.isError && !data
    : paginatedQuery.isError;
  const error = useClientCorpus ? corpusQuery.error : paginatedQuery.error;
  const isLoading = useClientCorpus
    ? corpusQuery.isLoading && !data
    : paginatedQuery.isLoading;

  const { user } = useApp();
  const canDelete = isAdminRole(user?.role);

  const createCustomer = useCreateCustomer();
  const updateCustomer = useUpdateCustomer();
  const deleteCustomer = useDeleteCustomer();

  const allMappedCustomers = React.useMemo(
    () =>
      (data?.data || []).map((c) => ({
        ...c,
        id: c._id,
      })),
    [data],
  );

  const searchFilteredCustomers = React.useMemo(() => {
    if (!isCorpusReady || !isClientSearchFiltered) return allMappedCustomers;
    return allMappedCustomers.filter((customer) =>
      matchesCustomerSearch(customer, normalizedSearch),
    );
  }, [allMappedCustomers, isCorpusReady, isClientSearchFiltered, normalizedSearch]);

  // Only look up balances for the full filtered corpus when sorting by balance
  // and the corpus is ready; otherwise look up balances only for the visible page.
  const balanceLookupTargets = React.useMemo(() => {
    if (!isCorpusReady) return searchFilteredCustomers;
    if (isSortingByBalance) return searchFilteredCustomers;
    const start = pagination.pageIndex * pagination.pageSize;
    return searchFilteredCustomers.slice(start, start + pagination.pageSize);
  }, [
    isSortingByBalance,
    searchFilteredCustomers,
    isCorpusReady,
    pagination.pageIndex,
    pagination.pageSize,
  ]);

  const { balancesById, loadingIds: loadingBalanceIds } =
    useCustomerBalancesLookup(balanceLookupTargets);

  const sortedCustomers = React.useMemo(() => {
    if (!isCorpusReady || sorting.length === 0) return searchFilteredCustomers;
    return sortRows(searchFilteredCustomers, sorting, (customer, columnId) => {
      switch (columnId) {
        case "outstandingBalance": {
          const snap = balancesById.get(customer._id);
          return snap ? snap.signedOwed : null;
        }
        case "createdAt":
          return parseTimestamp(customer.createdAt);
        default:
          return null;
      }
    });
  }, [isCorpusReady, searchFilteredCustomers, sorting, balancesById]);

  const effectivePageIndex = React.useMemo(() => {
    if (!isCorpusReady) return pagination.pageIndex;
    const maxPageIndex = Math.max(
      0,
      Math.ceil(sortedCustomers.length / pagination.pageSize) - 1,
    );
    return Math.min(pagination.pageIndex, maxPageIndex);
  }, [
    sortedCustomers.length,
    isCorpusReady,
    pagination.pageIndex,
    pagination.pageSize,
  ]);

  const customers = React.useMemo(() => {
    if (!isCorpusReady) return sortedCustomers;
    const start = effectivePageIndex * pagination.pageSize;
    return sortedCustomers.slice(start, start + pagination.pageSize);
  }, [
    sortedCustomers,
    isCorpusReady,
    effectivePageIndex,
    pagination.pageSize,
  ]);

  const handleView = React.useCallback(
    (customerId: string) => {
      router.push(`/admin/customers/${customerId}`);
    },
    [router],
  );

  const handleEdit = React.useCallback(
    (customer: Customer & { id: string }) => {
      setEditingCustomer(customer);
      setIsFormDialogOpen(true);
    },
    [],
  );

  const handleDelete = React.useCallback(
    (id: string) => {
      if (!canDelete) return;
      setDeletingCustomerId(id);
    },
    [canDelete],
  );

  const columns = React.useMemo<ColumnDef<Customer & { id: string }>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Customer",
        size: 240,
        enableSorting: false,
        cell: ({ row }) => {
          const c = row.original;
          const mapped = mapCustomerToBusinessFields(c);
          const displayName = mapped.businessName || c.firstName;
          const subtitle = [mapped.contactPerson, c.email]
            .filter(Boolean)
            .join(" · ");
          return (
            <div className="flex items-center gap-3 min-w-0 overflow-hidden">
              <CustomerAvatar
                firstName={c.firstName}
                lastName={c.lastName}
                city={c.city}
              />
              <div className="min-w-0 flex-1">
                <TooltipProvider delayDuration={150}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        onClick={() => handleView(c._id)}
                        title={displayName}
                        className="block w-full text-left truncate text-sm font-semibold text-foreground hover:underline underline-offset-4"
                      >
                        {displayName}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent className="max-w-[320px]">
                      {displayName}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
                {subtitle && (
                  <p
                    className="mt-0.5 truncate text-xs text-muted-foreground"
                    title={subtitle}
                  >
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "phoneNumber",
        header: "Phone",
        size: 145,
        enableSorting: false,
        cell: ({ row }) => {
          const phone = row.original.phoneNumber;
          if (!phone) {
            return <span className="text-xs text-muted-foreground">—</span>;
          }
          return (
            <a
              href={`tel:${phone}`}
              className="inline-flex items-center gap-1.5 text-sm tabular-nums text-foreground hover:underline underline-offset-4"
              onClick={(e) => e.stopPropagation()}
            >
              <IconPhone className="h-3 w-3 text-muted-foreground" />
              {phone}
            </a>
          );
        },
      },
      {
        accessorKey: "address",
        header: "Address",
        size: 220,
        enableSorting: false,
        cell: ({ row }) => {
          const c = row.original;
          const mapped = mapCustomerToBusinessFields(c);
          const address = formatLocation({
            streetAddress: c.streetAddress,
            city: mapped.city || c.city,
            state: c.state,
          });
          if (!address) {
            return <span className="text-xs text-muted-foreground">—</span>;
          }
          return (
            <TooltipProvider delayDuration={200}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <IconMapPin className="h-3 w-3 shrink-0 text-muted-foreground" />
                    <span
                      className="truncate text-sm text-muted-foreground"
                      title={address}
                    >
                      {address}
                    </span>
                  </div>
                </TooltipTrigger>
                <TooltipContent className="max-w-[300px]">
                  {address}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          );
        },
      },
      {
        id: "outstandingBalance",
        header: ({ column }) => (
          <SortableHeader
            column={column}
            label="Outstanding Balance"
            align="right"
          />
        ),
        size: 170,
        cell: ({ row }) => {
          const id = row.original._id;
          const balance = balancesById.get(id);
          if (!balance && loadingBalanceIds.has(id)) {
            return (
              <div className="flex justify-end">
                <Spinner className="h-3.5 w-3.5 text-muted-foreground" />
              </div>
            );
          }
          if (!balance) {
            return (
              <div className="text-right text-xs text-muted-foreground">—</div>
            );
          }
          if (balance.signedOwed > 0) {
            return (
              <div className="text-right">
                <span className="text-sm font-semibold tabular-nums tracking-tight text-red-600 dark:text-red-400">
                  {formatCurrency(balance.signedOwed)}
                </span>
              </div>
            );
          }
          if (balance.signedOwed < 0) {
            return (
              <div className="text-right">
                <p className="text-sm font-medium tabular-nums tracking-tight text-emerald-600 dark:text-emerald-400">
                  −{formatCurrency(balance.absoluteAmount)}
                </p>
                <p className="text-[11px] text-muted-foreground">Advance</p>
              </div>
            );
          }
          return (
            <div className="text-right text-sm tabular-nums text-muted-foreground">
              {formatCurrency(0)}
            </div>
          );
        },
      },
      {
        accessorKey: "createdAt",
        header: ({ column }) => (
          <SortableHeader column={column} label="Added" />
        ),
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
            <CustomerRowActions
              onView={() => handleView(row.original._id)}
              onEdit={() => handleEdit(row.original)}
              onDelete={
                canDelete ? () => handleDelete(row.original._id) : undefined
              }
            />
          </div>
        ),
      },
    ],
    [canDelete, handleView, handleEdit, handleDelete, balancesById, loadingBalanceIds],
  );

  const handleAddCustomer = (payload: CustomerFormPayload) => {
    createCustomer.mutate(payload, {
      onSuccess: () => {
        toast.success("Customer created");
        setIsFormDialogOpen(false);
      },
      onError: (err) => {
        toast.error(`Failed to create customer: ${err.message}`);
      },
    });
  };

  const handleUpdateCustomer = (payload: CustomerFormPayload) => {
    if (!editingCustomer) return;
    updateCustomer.mutate(
      { customerId: editingCustomer._id, data: payload },
      {
        onSuccess: () => {
          toast.success("Customer updated");
          setIsFormDialogOpen(false);
          setEditingCustomer(null);
        },
        onError: (err) => {
          toast.error(`Failed to update customer: ${err.message}`);
        },
      },
    );
  };

  const handleConfirmDelete = () => {
    if (!canDelete || !deletingCustomerId) return;
    deleteCustomer.mutate(deletingCustomerId, {
      onSuccess: () => {
        toast.success("Customer deleted");
        setDeletingCustomerId(null);
      },
      onError: (err) => {
        if (err instanceof ApiError && err.isForbidden) {
          toast.error(err.message);
        } else {
          toast.error(`Failed to delete customer: ${err.message}`);
        }
        setDeletingCustomerId(null);
      },
    });
  };

  const { totalCount, pageCount } = resolveTablePaginationCounts({
    useClientCorpus,
    isCorpusReady,
    isClientFiltered: isClientSearchFiltered,
    filteredLength: sortedCustomers.length,
    corpusTotal: corpusQuery.data?.pagination.total,
    paginatedTotal: paginatedQuery.data?.pagination.total,
    paginatedPages: paginatedQuery.data?.pagination.pages,
    pageSize: pagination.pageSize,
  });
  const showingFrom =
    customers.length === 0 ? 0 : effectivePageIndex * pagination.pageSize + 1;
  const showingTo = effectivePageIndex * pagination.pageSize + customers.length;
  const tableState = resolveAdminTableState({
    isError,
    isLoading,
    isFetching,
    rowCount: customers.length,
  });

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-4 pb-10 pt-6 sm:px-6">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-muted-foreground">Directory</p>
          <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-foreground">
            Customers
          </h1>
          {tableState === "loading" ? (
            <Skeleton className="mt-2 h-4 w-48" />
          ) : tableState === "error" ? (
            <p className="mt-1.5 text-sm text-muted-foreground">
              Manage your customer address book.
            </p>
          ) : (
            <p className="mt-1.5 text-sm text-muted-foreground tabular-nums">
              {totalCount}{" "}
              {totalCount === 1 ? "customer" : "customers"} in your address book.
            </p>
          )}
        </div>
        <Dialog
          open={isFormDialogOpen}
          onOpenChange={(open) => {
            setIsFormDialogOpen(open);
            if (!open) setEditingCustomer(null);
          }}
        >
          <DialogTrigger asChild>
            <Button
              onClick={() => {
                setEditingCustomer(null);
                setNewCustomerFormKey((key) => key + 1);
              }}
            >
              <IconPlus className="mr-2 h-4 w-4" />
              Add customer
            </Button>
          </DialogTrigger>
          <DialogContent
            className="max-w-2xl"
            onOpenAutoFocus={(event) => {
              if (editingCustomer) {
                event.preventDefault();
                (event.currentTarget as HTMLElement | null)?.focus();
              }
            }}
          >
            <DialogHeader>
              <DialogTitle>
                {editingCustomer ? "Edit customer" : "Add new customer"}
              </DialogTitle>
              <DialogDescription>
                {editingCustomer
                  ? "Update the customer's information below."
                  : "Fill in the details to add a new customer."}
              </DialogDescription>
            </DialogHeader>
            <CustomerForm
              key={editingCustomer?._id ?? `new-${newCustomerFormKey}`}
              customer={editingCustomer}
              onSubmit={
                editingCustomer ? handleUpdateCustomer : handleAddCustomer
              }
              onCancel={() => {
                setIsFormDialogOpen(false);
                setEditingCustomer(null);
              }}
              isSubmitting={
                createCustomer.isPending || updateCustomer.isPending
              }
            />
          </DialogContent>
        </Dialog>
      </header>

      <CustomersToolbar
        searchInput={searchInput}
        onSearchChange={setSearchInput}
        sort={sort}
        onSortChange={handleSortChange}
      />

      {/* Table card */}
      <div className="flex flex-1 min-h-0 flex-col rounded-xl border bg-card">
        <div className="flex items-center justify-between border-b px-5 py-3">
          {tableState === "loading" ? (
            <Skeleton className="h-4 w-32" aria-label="Loading customers" />
          ) : tableState === "error" ? (
            <p className="text-xs text-destructive">Unable to load customers</p>
          ) : tableState === "empty" ? (
            <p className="text-xs text-muted-foreground tabular-nums">
              No customers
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
                Error loading customers: {error?.message || "Unknown error"}
              </p>
            </div>
          ) : tableState === "empty" ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
              <p className="text-sm font-medium text-foreground">
                No customers match your search
              </p>
              <p className="text-xs text-muted-foreground">
                Try clearing the search or adjusting filters.
              </p>
            </div>
          ) : (
            <DataTable
              data={customers}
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

      {/* Delete confirm */}
      <AlertDialog
        open={!!deletingCustomerId}
        onOpenChange={(open) => !open && setDeletingCustomerId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this customer?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. The customer and their related data
              will be removed from the system.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="bg-destructive text-white hover:bg-destructive/70"
            >
              {deleteCustomer.isPending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
