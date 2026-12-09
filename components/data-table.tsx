"use client";

import * as React from "react";
import {
  IconChevronLeft,
  IconChevronRight,
  IconChevronsLeft,
  IconChevronsRight,
} from "@tabler/icons-react";
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type Column,
  type ColumnDef,
  type PaginationState,
  type SortingState,
  type Updater,
  type VisibilityState,
} from "@tanstack/react-table";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export function SortableHeader<TData, TValue>({
  column,
  label,
  align = "left",
  className,
}: {
  column: Column<TData, TValue>;
  label: string;
  align?: "left" | "center" | "right";
  className?: string;
}) {
  const sorted = column.getIsSorted();

  return (
    <button
      type="button"
      onClick={() => column.toggleSorting(sorted === "asc")}
      className={cn(
        "group inline-flex w-full cursor-pointer select-none items-center gap-1.5 font-medium transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded-sm",
        align === "right" && "justify-end",
        align === "center" && "justify-center",
        align === "left" && "justify-start",
        sorted ? "text-foreground" : "text-muted-foreground",
        className,
      )}
      aria-label={`Sort by ${label} ${sorted === "asc" ? "descending" : "ascending"}`}
    >
      <span>{label}</span>
      {sorted === "asc" ? (
        <span
          aria-hidden="true"
          className="inline-flex w-3 shrink-0 justify-center text-[10px] leading-none text-foreground"
        >
          ▲
        </span>
      ) : sorted === "desc" ? (
        <span
          aria-hidden="true"
          className="inline-flex w-3 shrink-0 justify-center text-[10px] leading-none text-foreground"
        >
          ▼
        </span>
      ) : (
        <span
          aria-hidden="true"
          className="inline-flex w-3 shrink-0 flex-col items-center justify-center text-[7px] leading-[7px] text-muted-foreground/50 transition-opacity opacity-50 group-hover:opacity-100"
        >
          <span>▲</span>
          <span>▼</span>
        </span>
      )}
    </button>
  );
}

// Helper function to create default columns with optional select
export function createDefaultColumns<TData extends { id: number | string }>(
  userColumns: ColumnDef<TData>[],
  enableRowSelection: boolean = true,
): ColumnDef<TData>[] {
  const selectColumn: ColumnDef<TData> = {
    id: "select",
    header: ({ table }) => (
      <div className="flex items-center justify-center">
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && "indeterminate")
          }
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all"
        />
      </div>
    ),
    cell: ({ row }) => (
      <div className="flex items-center justify-center">
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
        />
      </div>
    ),
    enableSorting: false,
    enableHiding: false,
  };

  return enableRowSelection ? [selectColumn, ...userColumns] : [...userColumns];
}

const SKELETON_WIDTH_STEPS = ["78%", "62%", "84%", "68%", "74%", "58%", "72%", "66%"];

export function DataTable<TData extends { id: number | string }>({
  data: initialData,
  columns: userColumns,
  enableRowSelection = true,
  pinRightColumn = true,
  pageCount,
  onPaginationChange,
  pagination: externalPagination,
  manualPagination = false,
  sorting: externalSorting,
  onSortingChange,
  manualSorting = false,
  isLoading = false,
  skeletonRowCount = 7,
  isFetching = false,
  onRowClick,
}: {
  data: TData[];
  columns: ColumnDef<TData>[];
  enableRowSelection?: boolean;
  /** Pin the rightmost column (e.g. Actions or Amount) when horizontally scrolling. */
  pinRightColumn?: boolean;
  pageCount?: number;
  onPaginationChange?: (pagination: {
    pageIndex: number;
    pageSize: number;
  }) => void;
  pagination?: { pageIndex: number; pageSize: number };
  manualPagination?: boolean;
  sorting?: SortingState;
  onSortingChange?: (sorting: SortingState) => void;
  manualSorting?: boolean;
  /** When true, renders table skeleton rows matching column widths instead of rows or empty text. */
  isLoading?: boolean;
  /** Number of skeleton rows rendered while loading (defaults to 7). */
  skeletonRowCount?: number;
  /** When true, pagination buttons are disabled and a small spinner is
   * shown next to the page indicator so users know data is being refreshed. */
  isFetching?: boolean;
  /** Optional click handler for table rows (ignores clicks on nested interactive controls). */
  onRowClick?: (row: TData) => void;
}) {
  const [rowSelection, setRowSelection] = React.useState({});
  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>({});
  const [internalPagination, setInternalPagination] = React.useState({
    pageIndex: 0,
    pageSize: 10,
  });
  const [internalSorting, setInternalSorting] = React.useState<SortingState>(
    [],
  );

  // Use external pagination if provided, otherwise use internal
  const pagination = externalPagination || internalPagination;
  const sorting = externalSorting ?? internalSorting;

  const handlePaginationChange = React.useCallback(
    (updaterOrValue: Updater<PaginationState>) => {
      const newPagination =
        typeof updaterOrValue === "function"
          ? updaterOrValue(pagination)
          : updaterOrValue;

      if (onPaginationChange) {
        onPaginationChange(newPagination);
      } else {
        setInternalPagination(newPagination);
      }
    },
    [pagination, onPaginationChange],
  );

  const handleSortingChange = React.useCallback(
    (updaterOrValue: Updater<SortingState>) => {
      const newSorting =
        typeof updaterOrValue === "function"
          ? updaterOrValue(sorting)
          : updaterOrValue;

      if (onSortingChange) {
        onSortingChange(newSorting);
      } else {
        setInternalSorting(newSorting);
      }
    },
    [sorting, onSortingChange],
  );

  const columns = React.useMemo(
    () => createDefaultColumns(userColumns, enableRowSelection),
    [userColumns, enableRowSelection],
  );

  const table = useReactTable({
    data: initialData,
    columns,
    pageCount: pageCount,
    state: {
      columnVisibility,
      rowSelection,
      pagination,
      sorting,
    },
    manualPagination: manualPagination,
    manualSorting: manualSorting,
    getRowId: (row) => row.id.toString(),
    enableRowSelection: true,
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: handlePaginationChange,
    onSortingChange: handleSortingChange,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const scrollContainerRef = React.useRef<HTMLDivElement>(null);
  const [canScrollRight, setCanScrollRight] = React.useState(false);

  const updateScrollState = React.useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setCanScrollRight(el.scrollWidth - el.clientWidth - el.scrollLeft > 1);
  }, []);

  React.useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    updateScrollState();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateScrollState);
    observer.observe(el);
    return () => observer.disconnect();
  }, [updateScrollState, columns, initialData.length]);

  const totalSize = table.getTotalSize();
  const rows = table.getRowModel().rows;
  const showSkeleton = isLoading || (isFetching && rows.length === 0);
  const visibleColumns = table.getVisibleLeafColumns();

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex-1 overflow-hidden flex flex-col min-h-0">
        {/* Single scroll container wrapping one <table> so thead and tbody scroll in lockstep */}
        <div
          ref={scrollContainerRef}
          onScroll={updateScrollState}
          className="relative flex-1 min-h-0 w-full overflow-x-auto"
        >
          <table
            className="w-full table-fixed caption-bottom border-separate border-spacing-0 text-sm"
            style={{ minWidth: `${totalSize}px` }}
            aria-busy={showSkeleton || undefined}
          >
            <TableHeader className="[&_tr]:border-0">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow
                  key={headerGroup.id}
                  className="border-0 hover:bg-transparent"
                >
                  {headerGroup.headers.map((header, idx) => {
                    const isPinnedRight =
                      pinRightColumn &&
                      idx === headerGroup.headers.length - 1;
                    const sorted = header.column.getIsSorted();
                    const ariaSort = header.column.getCanSort()
                      ? sorted === "asc"
                        ? "ascending"
                        : sorted === "desc"
                          ? "descending"
                          : "none"
                      : undefined;
                    return (
                      <TableHead
                        key={header.id}
                        colSpan={header.colSpan}
                        aria-sort={ariaSort}
                        style={{ width: header.getSize() }}
                        className={cn(
                          "sticky top-0 z-10 border-b bg-muted whitespace-nowrap",
                          isPinnedRight && "right-0 z-20",
                          isPinnedRight &&
                            canScrollRight &&
                            "shadow-[-8px_0_12px_-6px_rgba(0,0,0,0.14)] dark:shadow-[-8px_0_12px_-6px_rgba(0,0,0,0.45)]",
                        )}
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                              header.column.columnDef.header,
                              header.getContext(),
                            )}
                      </TableHead>
                    );
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody className="[&_tr:last-child_td]:border-b-0">
              {showSkeleton ? (
                Array.from({ length: skeletonRowCount }).map((_, rowIdx) => (
                  <TableRow
                    key={`skeleton-row-${rowIdx}`}
                    data-testid="data-table-skeleton-row"
                    className="border-0 hover:bg-transparent"
                  >
                    {visibleColumns.map((column, colIdx) => {
                      const isPinnedRight =
                        pinRightColumn && colIdx === visibleColumns.length - 1;
                      const widthStep =
                        SKELETON_WIDTH_STEPS[
                          (rowIdx + colIdx) % SKELETON_WIDTH_STEPS.length
                        ];
                      return (
                        <TableCell
                          key={`skeleton-cell-${rowIdx}-${column.id}`}
                          style={{ width: column.getSize() }}
                          className={cn(
                            "border-b py-3.5",
                            isPinnedRight && "sticky right-0 z-10 bg-card",
                            isPinnedRight &&
                              canScrollRight &&
                              "shadow-[-8px_0_12px_-6px_rgba(0,0,0,0.14)] dark:shadow-[-8px_0_12px_-6px_rgba(0,0,0,0.45)]",
                          )}
                        >
                          {column.id === "select" ? (
                            <Skeleton className="mx-auto h-4 w-4 rounded" />
                          ) : column.id === "actions" ? (
                            <Skeleton className="ml-auto h-7 w-7 rounded-md" />
                          ) : (
                            <Skeleton
                              className="h-4 max-w-full"
                              style={{ width: widthStep }}
                            />
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))
              ) : rows.length ? (
                rows.map((row) => {
                  const visibleCells = row.getVisibleCells();
                  return (
                    <TableRow
                      key={row.id}
                      data-state={row.getIsSelected() && "selected"}
                      className={cn(
                        "group border-0",
                        onRowClick && "cursor-pointer",
                      )}
                      onClick={
                        onRowClick
                          ? (e) => {
                              const target = e.target as HTMLElement | null;
                              if (
                                target?.closest(
                                  'a, button, input, select, textarea, [role="button"], [role="menuitem"], [data-row-click-ignore]',
                                )
                              ) {
                                return;
                              }
                              if (window.getSelection()?.toString()) {
                                return;
                              }
                              onRowClick(row.original);
                            }
                          : undefined
                      }
                    >
                      {visibleCells.map((cell, idx) => {
                        const isPinnedRight =
                          pinRightColumn && idx === visibleCells.length - 1;
                        return (
                          <TableCell
                            key={cell.id}
                            style={{ width: cell.column.getSize() }}
                            className={cn(
                              "border-b",
                              isPinnedRight &&
                                "sticky right-0 z-10 bg-card transition-colors group-hover:bg-muted group-data-[state=selected]:bg-muted",
                              isPinnedRight &&
                                canScrollRight &&
                                "shadow-[-8px_0_12px_-6px_rgba(0,0,0,0.14)] dark:shadow-[-8px_0_12px_-6px_rgba(0,0,0,0.45)]",
                            )}
                          >
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext(),
                            )}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  );
                })
              ) : (
                <TableRow className="border-0">
                  <TableCell
                    colSpan={columns.length}
                    className="h-24 text-center"
                  >
                    No results.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </table>
        </div>
        <div className="border-t bg-background rounded-b-xl flex items-center justify-end px-4 py-2">
          <div className="flex w-full items-center gap-8 lg:w-fit">
            <div className="hidden items-center gap-2 lg:flex">
              <Label
                htmlFor="rows-per-page"
                className="text-xs text-muted-foreground"
              >
                Rows per page
              </Label>
              <Select
                value={`${table.getState().pagination.pageSize}`}
                onValueChange={(value) => {
                  table.setPageSize(Number(value));
                }}
                disabled={showSkeleton}
              >
                <SelectTrigger
                  className="h-7 w-16 text-xs px-2 shadow-none"
                  id="rows-per-page"
                >
                  <SelectValue
                    placeholder={table.getState().pagination.pageSize}
                  />
                </SelectTrigger>
                <SelectContent side="top">
                  {[10, 25, 50, 100].map((pageSize) => (
                    <SelectItem key={pageSize} value={`${pageSize}`}>
                      {pageSize}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex w-fit items-center justify-center gap-1.5 text-sm font-medium tabular-nums text-muted-foreground">
              {showSkeleton ? (
                <Skeleton className="h-4 w-20" />
              ) : (
                <>
                  {isFetching && <Spinner className="h-3 w-3" />}
                  <span>
                    Page {table.getState().pagination.pageIndex + 1} of{" "}
                    {table.getPageCount()}
                  </span>
                </>
              )}
            </div>
            <div className="ml-auto flex items-center gap-1 lg:ml-0">
              <Button
                variant="ghost"
                size="icon"
                className="hidden h-7 w-7 text-muted-foreground hover:text-foreground lg:flex"
                onClick={() => table.setPageIndex(0)}
                disabled={showSkeleton || !table.getCanPreviousPage() || isFetching}
              >
                <span className="sr-only">Go to first page</span>
                <IconChevronsLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                onClick={() => table.previousPage()}
                disabled={showSkeleton || !table.getCanPreviousPage() || isFetching}
              >
                <span className="sr-only">Go to previous page</span>
                <IconChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                onClick={() => table.nextPage()}
                disabled={showSkeleton || !table.getCanNextPage() || isFetching}
              >
                <span className="sr-only">Go to next page</span>
                <IconChevronRight className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="hidden h-7 w-7 text-muted-foreground hover:text-foreground lg:flex"
                onClick={() => table.setPageIndex(table.getPageCount() - 1)}
                disabled={showSkeleton || !table.getCanNextPage() || isFetching}
              >
                <span className="sr-only">Go to last page</span>
                <IconChevronsRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
