"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ColumnDef, type SortingState } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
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
import { IconPlus } from "@tabler/icons-react";
import { toast } from "sonner";

import { DataTable, SortableHeader } from "@/components/data-table";
import { TruncatedTooltip } from "@/components/common/truncated-tooltip";
import {
  useGetAllProducts,
  useGetAllProductsCorpus,
  Product,
} from "@/app/api/products/use-get-all";
import { useGetProductById } from "@/app/api/products/use-get-by-id";
import { useCreateProduct } from "@/app/api/products/use-create";
import { useUpdateProduct } from "@/app/api/products/use-update";
import { ApiError } from "@/app/api/api-callers/client";
import { useDeleteProduct } from "@/app/api/products/use-delete";
import { useRestoreProduct } from "@/app/api/products/use-restore";
import { filterActiveProducts } from "@/lib/order-safe";
import { isAdminRole } from "@/lib/user";
import { useApp } from "@/providers/app-provider";
import {
  formatCurrency,
  formatDate,
  formatPercent,
  formatProductName,
  getMarginPercent,
  parseCurrency,
} from "@/lib/utils";
import {
  matchesExpiryFilter,
  normalizeExpiryFilter,
  parseExpiryDate,
  type ExpiryFilter,
} from "@/lib/expiry";
import {
  parseTimestamp,
  resolveAdminTableState,
  resolveTablePaginationCounts,
  sortRows,
} from "@/lib/table-utils";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

import { ProductStats } from "./product-stats";
import { ProductsToolbar } from "./products-toolbar";
import { StockIndicator } from "./stock-indicator";
import { ExpiryBadge } from "./expiry-badge";
import { ProductRowActions } from "./product-row-actions";
import { ProductForm, type ProductFormOutput } from "./product-form";
import { ProductDetailsDialog } from "./product-details-dialog";

export function Products() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlExpiryFilter = normalizeExpiryFilter(searchParams.get("expiry"));

  const [searchInput, setSearchInput] = React.useState("");
  const [stockStatus, setStockStatus] = React.useState("");
  const [expiryFilter, setExpiryFilter] =
    React.useState<ExpiryFilter>(urlExpiryFilter);
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [pagination, setPagination] = React.useState({
    pageIndex: 0,
    pageSize: 10,
  });

  React.useEffect(() => {
    setExpiryFilter(urlExpiryFilter);
  }, [urlExpiryFilter]);

  const handleExpiryFilterChange = React.useCallback(
    (next: ExpiryFilter) => {
      setExpiryFilter(next);
      const params = new URLSearchParams(searchParams.toString());
      if (next === "all") {
        params.delete("expiry");
      } else {
        params.set("expiry", next);
      }
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    },
    [pathname, router, searchParams],
  );

  const debouncedSearch = useDebouncedValue(searchInput, 400);

  React.useEffect(() => {
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
  }, [debouncedSearch, stockStatus, expiryFilter, sorting]);

  const [isFormDialogOpen, setIsFormDialogOpen] = React.useState(false);
  const [editingProduct, setEditingProduct] = React.useState<Product | null>(
    null,
  );
  const [viewingProductId, setViewingProductId] = React.useState<string | null>(
    null,
  );
  const [deletingProductId, setDeletingProductId] = React.useState<
    string | null
  >(null);

  const isClientExpiryFiltered = expiryFilter !== "all";
  const useClientCorpus = isClientExpiryFiltered || sorting.length > 0;
  const paginatedQuery = useGetAllProducts(
    pagination.pageIndex + 1,
    pagination.pageSize,
    debouncedSearch || undefined,
    stockStatus || undefined,
    { enabled: !useClientCorpus },
  );
  const corpusQuery = useGetAllProductsCorpus(
    debouncedSearch || undefined,
    stockStatus || undefined,
    useClientCorpus,
  );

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

  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const deleteProduct = useDeleteProduct();
  const restoreProduct = useRestoreProduct();

  const {
    data: viewingProductData,
    isLoading: isLoadingProduct,
    isError: isProductError,
  } = useGetProductById(viewingProductId);

  const allMappedProducts = React.useMemo(
    () =>
      filterActiveProducts(data?.data).map((product) => ({
        ...product,
        id: product._id,
      })),
    [data],
  );

  const filteredProducts = React.useMemo(() => {
    if (!isCorpusReady) return allMappedProducts;

    const base = isClientExpiryFiltered
      ? allMappedProducts.filter((product) =>
          matchesExpiryFilter(product.expiry, expiryFilter),
        )
      : allMappedProducts;

    if (sorting.length === 0) return base;

    return sortRows(base, sorting, (product, columnId) => {
      switch (columnId) {
        case "quantityInStock":
          return product.quantityInStock;
        case "purchasePrice": {
          const cost = parseCurrency(product.purchasePrice);
          return cost > 0 ? cost : null;
        }
        case "unitPrice":
          return parseCurrency(product.unitPrice);
        case "expiry":
          return parseExpiryDate(product.expiry)?.getTime() ?? null;
        case "createdAt":
          return parseTimestamp(product.createdAt);
        default:
          return null;
      }
    });
  }, [
    allMappedProducts,
    expiryFilter,
    isClientExpiryFiltered,
    isCorpusReady,
    sorting,
  ]);

  const products = React.useMemo(() => {
    if (!isCorpusReady) return filteredProducts;
    const start = pagination.pageIndex * pagination.pageSize;
    return filteredProducts.slice(start, start + pagination.pageSize);
  }, [
    filteredProducts,
    isCorpusReady,
    pagination.pageIndex,
    pagination.pageSize,
  ]);

  const handleEdit = React.useCallback((product: Product & { id: string }) => {
    setEditingProduct(product);
    setIsFormDialogOpen(true);
  }, []);

  const handleView = React.useCallback((productId: string) => {
    setViewingProductId(productId);
  }, []);

  const handleDelete = React.useCallback(
    (id: string) => {
      if (!canDelete) return;
      setDeletingProductId(id);
    },
    [canDelete],
  );

  const handleRestore = React.useCallback(
    (id: string) => {
      if (!canDelete) return;
      restoreProduct.mutate(id, {
        onSuccess: (res) => {
          toast.success(res.message || "Product restored");
        },
        onError: (err) => {
          toast.error(`Failed to restore product: ${err.message}`);
        },
      });
    },
    [canDelete, restoreProduct],
  );

  const columns = React.useMemo<ColumnDef<Product & { id: string }>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Product",
        size: 188,
        enableSorting: false,
        cell: ({ row }) => {
          const productName = formatProductName(row.original.name);
          const subtitle = `${row.original.size} ${row.original.packType}${
            row.original.batchNo ? ` · Batch ${row.original.batchNo}` : ""
          }`;
          return (
            <div className="min-w-0">
              <TruncatedTooltip content={productName}>
                <p
                  tabIndex={0}
                  className="truncate text-sm font-semibold text-foreground rounded-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  title={productName}
                >
                  {productName}
                </p>
              </TruncatedTooltip>
              <p
                className="mt-0.5 truncate text-xs text-muted-foreground tabular-nums"
                title={subtitle}
              >
                {subtitle}
              </p>
            </div>
          );
        },
      },
      {
        accessorKey: "formulation",
        header: "Formulation",
        size: 94,
        enableSorting: false,
        cell: ({ row }) => (
          <Badge
            variant="outline"
            className="capitalize font-normal text-xs"
          >
            {row.original.formulation}
          </Badge>
        ),
      },
      {
        accessorKey: "quantityInStock",
        header: ({ column }) => (
          <SortableHeader column={column} label="Stock" />
        ),
        size: 124,
        cell: ({ row }) => (
          <StockIndicator
            quantity={row.original.quantityInStock}
            threshold={row.original.lowStockThreshold}
          />
        ),
      },
      {
        accessorKey: "purchasePrice",
        header: ({ column }) => (
          <SortableHeader column={column} label="Cost" align="right" />
        ),
        size: 86,
        cell: ({ row }) => {
          const cost = parseCurrency(row.original.purchasePrice);
          return (
            <div className="text-right text-sm tabular-nums text-muted-foreground">
              {cost > 0 ? formatCurrency(cost) : "—"}
            </div>
          );
        },
      },
      {
        accessorKey: "unitPrice",
        header: ({ column }) => (
          <SortableHeader column={column} label="Sale price" align="right" />
        ),
        size: 108,
        cell: ({ row }) => {
          const cost = parseCurrency(row.original.purchasePrice);
          const margin =
            cost > 0
              ? getMarginPercent(row.original.unitPrice, cost)
              : null;
          return (
            <div className="text-right">
              <p className="text-sm font-semibold tabular-nums tracking-tight">
                {formatCurrency(row.original.unitPrice)}
              </p>
              {margin != null && (
                <p
                  className={`mt-0.5 text-xs tabular-nums ${
                    margin < 0
                      ? "text-red-600 dark:text-red-500"
                      : "text-muted-foreground"
                  }`}
                >
                  {formatPercent(margin)} margin
                </p>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "expiry",
        header: ({ column }) => (
          <SortableHeader column={column} label="Expiry" />
        ),
        size: 122,
        cell: ({ row }) => <ExpiryBadge expiry={row.original.expiry} />,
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
            <ProductRowActions
              isDeleted={row.original.isDeleted}
              onView={() => handleView(row.original._id)}
              onEdit={() => handleEdit(row.original)}
              onDelete={
                canDelete ? () => handleDelete(row.original._id) : undefined
              }
              onRestore={
                canDelete ? () => handleRestore(row.original._id) : undefined
              }
            />
          </div>
        ),
      },
    ],
    [canDelete, handleView, handleEdit, handleDelete, handleRestore],
  );

  const handleAddProduct = (payload: ProductFormOutput) => {
    createProduct.mutate(payload, {
      onSuccess: () => {
        toast.success("Product created");
        setIsFormDialogOpen(false);
      },
      onError: (err) => {
        if (err instanceof ApiError && err.isConflict) {
          toast.error(
            "A product with this name already exists (it may be archived and can be restored).",
          );
          return;
        }
        toast.error(`Failed to create product: ${err.message}`);
      },
    });
  };

  const handleUpdateProduct = (payload: ProductFormOutput) => {
    if (!editingProduct) return;
    updateProduct.mutate(
      { productId: editingProduct._id, data: payload },
      {
        onSuccess: () => {
          toast.success("Product updated");
          setIsFormDialogOpen(false);
          setEditingProduct(null);
        },
        onError: (err) => {
          toast.error(`Failed to update product: ${err.message}`);
        },
      },
    );
  };

  const handleConfirmDelete = () => {
    if (!canDelete || !deletingProductId) return;
    deleteProduct.mutate(deletingProductId, {
      onSuccess: (res) => {
        const archivedId = res.id ?? deletingProductId;
        toast.success("Product archived", {
          description:
            "Hidden from active inventory and new orders. Historical invoices remain intact.",
          action: canDelete
            ? {
                label: "Restore",
                onClick: () => handleRestore(archivedId),
              }
            : undefined,
        });
        setDeletingProductId(null);
      },
      onError: (err) => {
        if (err instanceof ApiError && err.isForbidden) {
          toast.error(err.message);
        } else {
          toast.error(`Failed to delete product: ${err.message}`);
        }
        setDeletingProductId(null);
      },
    });
  };

  const { totalCount, pageCount } = resolveTablePaginationCounts({
    useClientCorpus,
    isCorpusReady,
    isClientFiltered: isClientExpiryFiltered,
    filteredLength: filteredProducts.length,
    corpusTotal: corpusQuery.data?.pagination.total,
    paginatedTotal: paginatedQuery.data?.pagination.total,
    paginatedPages: paginatedQuery.data?.pagination.pages,
    pageSize: pagination.pageSize,
  });
  const showingFrom =
    products.length === 0 ? 0 : pagination.pageIndex * pagination.pageSize + 1;
  const showingTo = pagination.pageIndex * pagination.pageSize + products.length;
  const tableState = resolveAdminTableState({
    isError,
    isLoading,
    isFetching,
    rowCount: products.length,
  });

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-4 pb-10 pt-6 sm:px-6">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-muted-foreground">Stock</p>
          <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-foreground">
            Inventory
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Manage stock levels, pricing, and product details.
          </p>
        </div>
        <Dialog
          open={isFormDialogOpen}
          onOpenChange={(open) => {
            setIsFormDialogOpen(open);
            if (!open) setEditingProduct(null);
          }}
        >
          <DialogTrigger asChild>
            <Button onClick={() => setEditingProduct(null)}>
              <IconPlus className="mr-2 h-4 w-4" />
              Add product
            </Button>
          </DialogTrigger>
          <DialogContent
            className="max-w-2xl"
            onOpenAutoFocus={(event) => {
              if (editingProduct) {
                event.preventDefault();
                (event.currentTarget as HTMLElement | null)?.focus();
              }
            }}
          >
            <DialogHeader>
              <DialogTitle>
                {editingProduct ? "Edit product" : "Add new product"}
              </DialogTitle>
              <DialogDescription>
                {editingProduct
                  ? "Update product information below."
                  : "Fill in the details to add a new product."}
              </DialogDescription>
            </DialogHeader>
            <ProductForm
              product={editingProduct}
              onSubmit={
                editingProduct ? handleUpdateProduct : handleAddProduct
              }
              onCancel={() => {
                setIsFormDialogOpen(false);
                setEditingProduct(null);
              }}
              isSubmitting={
                createProduct.isPending || updateProduct.isPending
              }
            />
          </DialogContent>
        </Dialog>
      </header>

      <ProductStats />

      {/* Toolbar */}
      <ProductsToolbar
        searchInput={searchInput}
        onSearchChange={setSearchInput}
        stockStatus={stockStatus}
        onStockStatusChange={setStockStatus}
        expiryFilter={expiryFilter}
        onExpiryFilterChange={handleExpiryFilterChange}
      />

      {/* Table card */}
      <div className="flex flex-1 min-h-0 flex-col rounded-xl border bg-card">
        <div className="flex items-center justify-between border-b px-5 py-3">
          {tableState === "loading" ? (
            <Skeleton className="h-4 w-32" aria-label="Loading products" />
          ) : tableState === "error" ? (
            <p className="text-xs text-destructive">Unable to load products</p>
          ) : tableState === "empty" ? (
            <p className="text-xs text-muted-foreground tabular-nums">
              No products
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
                Error loading products: {error?.message || "Unknown error"}
              </p>
            </div>
          ) : tableState === "empty" ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
              <p className="text-sm font-medium text-foreground">
                No products match your filters
              </p>
              <p className="text-xs text-muted-foreground">
                Try clearing the search or stock filter.
              </p>
            </div>
          ) : (
            <DataTable
              data={products}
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

      <ProductDetailsDialog
        open={!!viewingProductId}
        onOpenChange={(open) => !open && setViewingProductId(null)}
        product={viewingProductData}
        isLoading={isLoadingProduct}
        isError={isProductError}
        onEdit={() => {
          if (!viewingProductData) return;
          setViewingProductId(null);
          setEditingProduct(viewingProductData);
          setIsFormDialogOpen(true);
        }}
        onRestore={
          canDelete && viewingProductData?.isDeleted
            ? () => {
                handleRestore(viewingProductData._id);
                setViewingProductId(null);
              }
            : undefined
        }
        isRestoring={restoreProduct.isPending}
      />

      {/* Delete confirm */}
      <AlertDialog
        open={!!deletingProductId}
        onOpenChange={(open) => !open && setDeletingProductId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive this product?</AlertDialogTitle>
            <AlertDialogDescription>
              This hides the product from active inventory and new orders.
              Existing invoices and historical order records will keep its
              details, and an admin can restore it later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="bg-destructive text-white hover:bg-destructive/70"
            >
              {deleteProduct.isPending ? "Archiving…" : "Archive"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
