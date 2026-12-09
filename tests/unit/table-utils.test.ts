import { describe, expect, it } from "vitest";
import {
  getSignedLedgerAmount,
  isDateRangeActive,
  matchesCustomerSearch,
  matchesLedgerTransactionType,
  matchesOrderDateRange,
  parseTimestamp,
  resolveAdminTableState,
  resolveOrderDateRange,
  resolveTablePaginationCounts,
  sortRows,
} from "@/lib/table-utils";

describe("sortRows", () => {
  const rows = [
    { id: "a", stock: 25, cost: 120, date: "2026-03-10T10:00:00.000Z" },
    { id: "b", stock: 5, cost: null, date: "2026-01-05T10:00:00.000Z" },
    { id: "c", stock: 100, cost: 45.5, date: "2026-06-20T10:00:00.000Z" },
  ];

  it("sorts numeric columns ascending and descending", () => {
    const asc = sortRows(rows, [{ id: "stock", desc: false }], (r) => r.stock);
    expect(asc.map((r) => r.id)).toEqual(["b", "a", "c"]);

    const desc = sortRows(rows, [{ id: "stock", desc: true }], (r) => r.stock);
    expect(desc.map((r) => r.id)).toEqual(["c", "a", "b"]);
  });

  it("keeps nullish values last regardless of sort direction", () => {
    const asc = sortRows(rows, [{ id: "cost", desc: false }], (r) => r.cost);
    expect(asc.map((r) => r.id)).toEqual(["c", "a", "b"]);

    const desc = sortRows(rows, [{ id: "cost", desc: true }], (r) => r.cost);
    expect(desc.map((r) => r.id)).toEqual(["a", "c", "b"]);
  });

  it("sorts timestamps ascending and descending", () => {
    const asc = sortRows(rows, [{ id: "date", desc: false }], (r) =>
      parseTimestamp(r.date),
    );
    expect(asc.map((r) => r.id)).toEqual(["b", "a", "c"]);

    const desc = sortRows(rows, [{ id: "date", desc: true }], (r) =>
      parseTimestamp(r.date),
    );
    expect(desc.map((r) => r.id)).toEqual(["c", "a", "b"]);
  });

  it("preserves original order when sorting is empty", () => {
    const unsorted = sortRows(rows, [], (r) => r.stock);
    expect(unsorted.map((r) => r.id)).toEqual(["a", "b", "c"]);
  });
});

describe("orders date-range presets", () => {
  const refDate = new Date(2026, 5, 15, 14, 30, 0); // June 15, 2026 14:30 local

  it("resolves Today preset inclusively", () => {
    const range = resolveOrderDateRange("today", undefined, undefined, refDate);
    expect(isDateRangeActive(range)).toBe(true);
    expect(matchesOrderDateRange(new Date(2026, 5, 15, 0, 1, 0), range)).toBe(
      true,
    );
    expect(matchesOrderDateRange(new Date(2026, 5, 15, 23, 59, 0), range)).toBe(
      true,
    );
    expect(matchesOrderDateRange(new Date(2026, 5, 14, 23, 59, 0), range)).toBe(
      false,
    );
  });

  it("resolves Last 7 days preset inclusively", () => {
    const range = resolveOrderDateRange(
      "last_7_days",
      undefined,
      undefined,
      refDate,
    );
    expect(matchesOrderDateRange(new Date(2026, 5, 9, 0, 0, 0), range)).toBe(
      true,
    );
    expect(matchesOrderDateRange(new Date(2026, 5, 15, 18, 0, 0), range)).toBe(
      true,
    );
    expect(matchesOrderDateRange(new Date(2026, 5, 8, 23, 59, 0), range)).toBe(
      false,
    );
  });

  it("resolves This month preset", () => {
    const range = resolveOrderDateRange(
      "this_month",
      undefined,
      undefined,
      refDate,
    );
    expect(matchesOrderDateRange(new Date(2026, 5, 1, 0, 0, 0), range)).toBe(
      true,
    );
    expect(matchesOrderDateRange(new Date(2026, 5, 30, 23, 59, 0), range)).toBe(
      true,
    );
    expect(matchesOrderDateRange(new Date(2026, 4, 31, 23, 59, 0), range)).toBe(
      false,
    );
  });

  it("resolves Custom preset with start, end, or both", () => {
    const customEmpty = resolveOrderDateRange("custom", undefined, undefined);
    expect(isDateRangeActive(customEmpty)).toBe(false);

    const startOnly = resolveOrderDateRange(
      "custom",
      new Date(2026, 5, 10),
      undefined,
    );
    expect(matchesOrderDateRange(new Date(2026, 5, 10, 0, 0), startOnly)).toBe(
      true,
    );
    expect(matchesOrderDateRange(new Date(2026, 5, 9, 23, 59), startOnly)).toBe(
      false,
    );

    const bounded = resolveOrderDateRange(
      "custom",
      new Date(2026, 5, 10),
      new Date(2026, 5, 12),
    );
    expect(matchesOrderDateRange(new Date(2026, 5, 11, 12, 0), bounded)).toBe(
      true,
    );
    expect(matchesOrderDateRange(new Date(2026, 5, 13, 0, 0), bounded)).toBe(
      false,
    );
  });
});

describe("matchesCustomerSearch", () => {
  const customer = {
    firstName: "Al-Shifa",
    lastName: "Clinic",
    city: "Rawalpindi",
    phoneNumber: "+92 300-1234567",
  };

  it("matches clinic name, city, and phone number case-insensitively", () => {
    expect(matchesCustomerSearch(customer, "al-shifa")).toBe(true);
    expect(matchesCustomerSearch(customer, "clinic")).toBe(true);
    expect(matchesCustomerSearch(customer, "rawal")).toBe(true);
    expect(matchesCustomerSearch(customer, "300-123")).toBe(true);
    expect(matchesCustomerSearch(customer, "03001234567")).toBe(false);
    expect(matchesCustomerSearch(customer, "3001234567")).toBe(true);
    expect(matchesCustomerSearch(customer, "Lahore")).toBe(false);
  });

  it("returns true for empty or whitespace queries", () => {
    expect(matchesCustomerSearch(customer, "")).toBe(true);
    expect(matchesCustomerSearch(customer, "   ")).toBe(true);
  });
});

describe("matchesLedgerTransactionType", () => {
  const orderDebit = { sourceType: "order", entryType: "debit" };
  const paymentCredit = { sourceType: "payment", entryType: "credit" };
  const adjustmentDebit = { sourceType: "adjustment", entryType: "debit" };
  const refundCredit = { sourceType: "refund", entryType: "credit" };

  it("filters All, Order, Payment, Credit, and Debit accurately", () => {
    expect(matchesLedgerTransactionType(orderDebit, "all")).toBe(true);
    expect(matchesLedgerTransactionType(paymentCredit, "all")).toBe(true);

    expect(matchesLedgerTransactionType(orderDebit, "order")).toBe(true);
    expect(matchesLedgerTransactionType(paymentCredit, "order")).toBe(false);

    expect(matchesLedgerTransactionType(paymentCredit, "payment")).toBe(true);
    expect(matchesLedgerTransactionType(refundCredit, "payment")).toBe(false);

    expect(matchesLedgerTransactionType(paymentCredit, "credit")).toBe(true);
    expect(matchesLedgerTransactionType(refundCredit, "credit")).toBe(true);
    expect(matchesLedgerTransactionType(orderDebit, "credit")).toBe(false);

    expect(matchesLedgerTransactionType(orderDebit, "debit")).toBe(true);
    expect(matchesLedgerTransactionType(adjustmentDebit, "debit")).toBe(true);
    expect(matchesLedgerTransactionType(paymentCredit, "debit")).toBe(false);
  });
});

describe("resolveAdminTableState", () => {
  it("returns error when isError is true regardless of loading or row count", () => {
    expect(
      resolveAdminTableState({
        isError: true,
        isLoading: false,
        isFetching: false,
        rowCount: 0,
      }),
    ).toBe("error");
    expect(
      resolveAdminTableState({
        isError: true,
        isLoading: true,
        isFetching: true,
        rowCount: 0,
      }),
    ).toBe("error");
    expect(
      resolveAdminTableState({
        isError: true,
        isLoading: false,
        isFetching: false,
        rowCount: 5,
      }),
    ).toBe("error");
  });

  it("returns loading during initial load and when fetching with zero rows", () => {
    expect(
      resolveAdminTableState({
        isError: false,
        isLoading: true,
        isFetching: true,
        rowCount: 0,
      }),
    ).toBe("loading");
    expect(
      resolveAdminTableState({
        isError: false,
        isLoading: true,
        isFetching: false,
        rowCount: 0,
      }),
    ).toBe("loading");
    expect(
      resolveAdminTableState({
        isError: false,
        isLoading: false,
        isFetching: true,
        rowCount: 0,
      }),
    ).toBe("loading");
  });

  it("gates empty strictly on !isError && !isLoading && !isFetching && rowCount === 0", () => {
    expect(
      resolveAdminTableState({
        isError: false,
        isLoading: false,
        isFetching: false,
        rowCount: 0,
      }),
    ).toBe("empty");
  });

  it("returns ready when rows exist, including during background refetches", () => {
    expect(
      resolveAdminTableState({
        isError: false,
        isLoading: false,
        isFetching: false,
        rowCount: 10,
      }),
    ).toBe("ready");
    expect(
      resolveAdminTableState({
        isError: false,
        isLoading: false,
        isFetching: true,
        rowCount: 10,
      }),
    ).toBe("ready");
  });
});

describe("getSignedLedgerAmount", () => {
  it("returns negative values for debits and positive values for credits", () => {
    expect(getSignedLedgerAmount({ entryType: "debit", amount: 900 })).toBe(
      -900,
    );
    expect(getSignedLedgerAmount({ entryType: "credit", amount: 1000 })).toBe(
      1000,
    );
    expect(
      getSignedLedgerAmount({ entryType: "debit", amount: "10,875.00" }),
    ).toBe(-10875);
  });

  it("sorts ledger rows in true signed ascending and descending order", () => {
    const entries = [
      { id: "d1", entryType: "debit", amount: 900 },
      { id: "c1", entryType: "credit", amount: 1000 },
      { id: "d2", entryType: "debit", amount: 10875 },
      { id: "c2", entryType: "credit", amount: 5000 },
    ];

    const asc = sortRows(entries, [{ id: "amount", desc: false }], (e) =>
      getSignedLedgerAmount(e),
    );
    expect(asc.map((e) => e.id)).toEqual(["d2", "d1", "c1", "c2"]);

    const desc = sortRows(entries, [{ id: "amount", desc: true }], (e) =>
      getSignedLedgerAmount(e),
    );
    expect(desc.map((e) => e.id)).toEqual(["c2", "c1", "d1", "d2"]);
  });
});

describe("resolveTablePaginationCounts", () => {
  it("preserves server pagination totals while corpus is still loading", () => {
    const result = resolveTablePaginationCounts({
      useClientCorpus: true,
      isCorpusReady: false,
      isClientFiltered: false,
      filteredLength: 10,
      corpusTotal: undefined,
      paginatedTotal: 317,
      paginatedPages: 32,
      pageSize: 10,
    });

    expect(result).toEqual({ totalCount: 317, pageCount: 32 });
  });

  it("uses full corpus counts once corpus is ready", () => {
    const sortedOnly = resolveTablePaginationCounts({
      useClientCorpus: true,
      isCorpusReady: true,
      isClientFiltered: false,
      filteredLength: 317,
      corpusTotal: 317,
      paginatedTotal: 317,
      paginatedPages: 32,
      pageSize: 10,
    });
    expect(sortedOnly).toEqual({ totalCount: 317, pageCount: 32 });

    const filtered = resolveTablePaginationCounts({
      useClientCorpus: true,
      isCorpusReady: true,
      isClientFiltered: true,
      filteredLength: 24,
      corpusTotal: 317,
      paginatedTotal: 317,
      paginatedPages: 32,
      pageSize: 10,
    });
    expect(filtered).toEqual({ totalCount: 24, pageCount: 3 });
  });
});
