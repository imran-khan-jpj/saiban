import { describe, expect, it } from "vitest";
import {
  buildLedgerCsv,
  buildLedgerPrintHtml,
  escapeCsvCell,
  type ExportableLedgerEntry,
} from "@/lib/ledger-export";

const sampleEntries: ExportableLedgerEntry[] = [
  {
    _id: "e1",
    customerId: {
      _id: "c1",
      firstName: "Ali",
      lastName: "Khan",
      email: "ali@example.com",
    },
    entryType: "debit",
    amount: 2500,
    sourceType: "order",
    invoiceNumber: "INV-2026-001",
    note: 'Order "urgent", delivery',
    createdAt: "2026-12-01T10:00:00.000Z",
  },
  {
    _id: "e2",
    customerId: {
      _id: "c1",
      firstName: "Ali",
      lastName: "Khan",
      email: "ali@example.com",
    },
    entryType: "credit",
    amount: 1000.5,
    sourceType: "payment",
    note: "Cash receipt",
    createdAt: "2026-12-05T10:00:00.000Z",
  },
];

describe("escapeCsvCell", () => {
  it("quotes cells containing commas, quotes, or newlines", () => {
    expect(escapeCsvCell("plain")).toBe("plain");
    expect(escapeCsvCell("a,b")).toBe('"a,b"');
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvCell("line1\nline2")).toBe('"line1\nline2"');
  });
});

describe("buildLedgerCsv", () => {
  it("generates UTF-8 BOM CSV with headers and signed amounts", () => {
    const csv = buildLedgerCsv(sampleEntries);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    const lines = csv.slice(1).split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe(
      "Date,Customer,Email,Source,Invoice,Note,Type,Amount (PKR)",
    );
    expect(lines[1]).toContain("Ali Khan");
    expect(lines[1]).toContain("INV-2026-001");
    expect(lines[1]).toContain('"Order ""urgent"", delivery"');
    expect(lines[1]).toContain("Debit,-2500.00");
    expect(lines[2]).toContain("Credit,1000.50");
  });
});

describe("buildLedgerPrintHtml", () => {
  it("includes title, summary totals, and escaped entry content", () => {
    const html = buildLedgerPrintHtml(sampleEntries, {
      title: "Ledger Statement",
    });
    expect(html).toContain("<title>Ledger Statement</title>");
    expect(html).toContain("Ali Khan");
    expect(html).toContain("INV-2026-001");
    expect(html).toContain("Order &quot;urgent&quot;, delivery");
    expect(html).toContain("Total Debits");
    expect(html).toContain("Total Credits");
  });
});
