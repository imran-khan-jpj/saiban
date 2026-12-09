import dayjs from "dayjs";
import type { SortingState } from "@tanstack/react-table";
import { parseCurrency, type CurrencyAmount } from "@/lib/utils";

export type SortValue = number | string | null | undefined;

/**
 * Compare two nullable sort values. Nullish/NaN values always sort last
 * regardless of direction so missing data (e.g. uncosted products, missing
 * expiry dates) never crowds the top of sorted tables.
 */
export function compareSortValues(
  a: SortValue,
  b: SortValue,
  desc: boolean,
): number {
  const aMissing = a == null || (typeof a === "number" && !Number.isFinite(a));
  const bMissing = b == null || (typeof b === "number" && !Number.isFinite(b));

  if (aMissing && bMissing) return 0;
  if (aMissing) return 1;
  if (bMissing) return -1;

  let cmp = 0;
  if (typeof a === "number" && typeof b === "number") {
    cmp = a - b;
  } else {
    cmp = String(a).localeCompare(String(b), undefined, {
      numeric: true,
      sensitivity: "base",
    });
  }

  return desc ? -cmp : cmp;
}

/**
 * Pure, stable sort for table rows based on TanStack Table's `SortingState`.
 */
export function sortRows<T>(
  rows: readonly T[],
  sorting: SortingState,
  getSortValue: (row: T, columnId: string) => SortValue,
): T[] {
  if (sorting.length === 0) return [...rows];

  const primary = sorting[0];
  return rows
    .map((item, index) => ({
      item,
      index,
      value: getSortValue(item, primary.id),
    }))
    .sort((a, b) => {
      const cmp = compareSortValues(a.value, b.value, primary.desc);
      return cmp !== 0 ? cmp : a.index - b.index;
    })
    .map((entry) => entry.item);
}

/**
 * Parse an ISO or dayjs-compatible timestamp into epoch milliseconds, or null.
 */
export function parseTimestamp(value?: string | Date | null): number | null {
  if (!value) return null;
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.valueOf() : null;
}

// ---------------------------------------------------------------------------
// Orders date-range filtering
// ---------------------------------------------------------------------------

export type OrderDatePreset =
  | "all"
  | "today"
  | "last_7_days"
  | "this_month"
  | "custom";

export interface ResolvedDateRange {
  startMs: number | null;
  endMs: number | null;
}

/**
 * Resolve an orders date-range preset (or custom start/end dates) into
 * inclusive epoch-millisecond boundaries.
 */
export function resolveOrderDateRange(
  preset: OrderDatePreset,
  customStart?: Date,
  customEnd?: Date,
  referenceDate: Date = new Date(),
): ResolvedDateRange {
  const ref = dayjs(referenceDate);

  switch (preset) {
    case "today":
      return {
        startMs: ref.startOf("day").valueOf(),
        endMs: ref.endOf("day").valueOf(),
      };
    case "last_7_days":
      return {
        startMs: ref.subtract(6, "day").startOf("day").valueOf(),
        endMs: ref.endOf("day").valueOf(),
      };
    case "this_month":
      return {
        startMs: ref.startOf("month").valueOf(),
        endMs: ref.endOf("month").valueOf(),
      };
    case "custom":
      return {
        startMs: customStart ? dayjs(customStart).startOf("day").valueOf() : null,
        endMs: customEnd ? dayjs(customEnd).endOf("day").valueOf() : null,
      };
    case "all":
    default:
      return { startMs: null, endMs: null };
  }
}

export function isDateRangeActive(range: ResolvedDateRange): boolean {
  return range.startMs !== null || range.endMs !== null;
}

export function matchesOrderDateRange(
  createdAt: string | Date | null | undefined,
  range: ResolvedDateRange,
): boolean {
  if (!isDateRangeActive(range)) return true;
  const ts = parseTimestamp(createdAt);
  if (ts === null) return false;
  if (range.startMs !== null && ts < range.startMs) return false;
  if (range.endMs !== null && ts > range.endMs) return false;
  return true;
}

// ---------------------------------------------------------------------------
// Customers search (clinic name, city, phone number)
// ---------------------------------------------------------------------------

export interface SearchableCustomer {
  firstName?: string | null;
  lastName?: string | null;
  city?: string | null;
  phoneNumber?: string | null;
}

/**
 * Match a customer against a search query by clinic/customer name, city,
 * or phone number (including digits-only phone normalization).
 */
export function matchesCustomerSearch(
  customer: SearchableCustomer,
  rawQuery: string,
): boolean {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return true;

  const fullName = `${customer.firstName ?? ""} ${customer.lastName ?? ""}`
    .trim()
    .toLowerCase();
  const city = (customer.city ?? "").trim().toLowerCase();
  const phone = (customer.phoneNumber ?? "").trim().toLowerCase();

  if (fullName.includes(query)) return true;
  if (city.includes(query)) return true;
  if (phone.includes(query)) return true;

  // Also allow matching formatted phone numbers when user types raw digits (or vice versa)
  const queryDigits = query.replace(/\D/g, "");
  if (queryDigits.length >= 3) {
    const phoneDigits = phone.replace(/\D/g, "");
    if (phoneDigits.includes(queryDigits)) return true;
  }

  return false;
}

// ---------------------------------------------------------------------------
// Ledgers transaction-type filtering
// ---------------------------------------------------------------------------

export type LedgerTransactionTypeFilter =
  | "all"
  | "order"
  | "payment"
  | "credit"
  | "debit";

export interface FilterableLedgerEntry {
  sourceType?: string | null;
  entryType?: string | null;
}

/**
 * Filter ledger entries by transaction type (`All`, `Order`, `Payment`,
 * `Credit`, `Debit`).
 */
export function matchesLedgerTransactionType(
  entry: FilterableLedgerEntry,
  filter: LedgerTransactionTypeFilter,
): boolean {
  if (filter === "all") return true;

  const source = (entry.sourceType ?? "").toLowerCase();
  const type = (entry.entryType ?? "").toLowerCase();

  switch (filter) {
    case "order":
      return source === "order";
    case "payment":
      return source === "payment";
    case "credit":
      return type === "credit";
    case "debit":
      return type === "debit";
    default:
      return true;
  }
}

/**
 * Compute the true signed numeric amount for a ledger entry so sorting
 * matches the displayed `−` (debit) and `+` (credit) values:
 * debits are negative, credits are positive.
 */
export function getSignedLedgerAmount(entry: {
  entryType?: string | null;
  amount: CurrencyAmount;
}): number {
  const magnitude = Math.abs(parseCurrency(entry.amount));
  const isDebit = (entry.entryType ?? "").toLowerCase() === "debit";
  return isDebit ? -magnitude : magnitude;
}

// ---------------------------------------------------------------------------
// Pagination count resolution (prevents flashing "of 10" while corpus loads)
// ---------------------------------------------------------------------------

export interface PaginationCountInput {
  useClientCorpus: boolean;
  isCorpusReady: boolean;
  isClientFiltered: boolean;
  filteredLength: number;
  corpusTotal?: number;
  paginatedTotal?: number;
  paginatedPages?: number;
  pageSize: number;
}

export interface ResolvedPaginationCounts {
  totalCount: number;
  pageCount: number | undefined;
}

/**
 * Resolve `totalCount` and `pageCount` without overwriting accurate server
 * pagination totals with the current page's 10 rows while the full corpus
 * query is still in flight.
 */
export function resolveTablePaginationCounts(
  input: PaginationCountInput,
): ResolvedPaginationCounts {
  const {
    useClientCorpus,
    isCorpusReady,
    isClientFiltered,
    filteredLength,
    corpusTotal,
    paginatedTotal,
    paginatedPages,
    pageSize,
  } = input;

  if (!useClientCorpus || !isCorpusReady) {
    return {
      totalCount: paginatedTotal ?? 0,
      pageCount: paginatedPages,
    };
  }

  const totalCount = isClientFiltered
    ? filteredLength
    : Math.max(filteredLength, corpusTotal ?? 0);
  const pageCount = Math.max(1, Math.ceil(filteredLength / pageSize));

  return { totalCount, pageCount };
}

// ---------------------------------------------------------------------------
// Admin table view-state resolution
// ---------------------------------------------------------------------------

export type AdminTableViewState = "error" | "loading" | "empty" | "ready";

/**
 * Resolve the mutually exclusive view state for an admin data table.
 *
 * Guarantees:
 * - Error states are strictly separated from empty states.
 * - Empty states only trigger when `!isError && !isLoading && !isFetching && rowCount === 0`.
 * - Initial loads and empty-result refetches render the loading skeleton instead of flashing empty.
 * - Background refetches / pagination with existing rows (`rowCount > 0`) stay in `"ready"`.
 */
export function resolveAdminTableState({
  isError,
  isLoading,
  isFetching,
  rowCount,
}: {
  isError: boolean;
  isLoading: boolean;
  isFetching: boolean;
  rowCount: number;
}): AdminTableViewState {
  if (isError) return "error";
  if (isLoading || (isFetching && rowCount === 0)) return "loading";
  if (rowCount === 0) return "empty";
  return "ready";
}

export const MAX_PAGE_LIMIT = 100;

/**
 * Clamps a pagination `limit` parameter to `[1, MAX_PAGE_LIMIT]` so callers
 * never exceed the backend `@Max(100)` DTO cap.
 */
export function clampPageLimit(limit: number): number {
  if (!Number.isFinite(limit)) return 1;
  return Math.min(Math.max(1, Math.floor(limit)), MAX_PAGE_LIMIT);
}
