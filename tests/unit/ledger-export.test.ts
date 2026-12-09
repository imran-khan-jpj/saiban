import { describe, expect, it } from "vitest";
import {
  buildLedgerCsv,
  buildLedgerFileName,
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

  it("neutralizes spreadsheet formula prefixes on string cells while preserving signed numbers when allowed", () => {
    expect(escapeCsvCell("=SUM(A1:A5)")).toBe("'=SUM(A1:A5)");
    expect(escapeCsvCell("+1+1")).toBe("'+1+1");
    expect(escapeCsvCell("-2+3")).toBe("'-2+3");
    expect(escapeCsvCell("@HYPERLINK")).toBe("'@HYPERLINK");
    expect(escapeCsvCell("\t=1+1")).toBe("'\t=1+1");
    expect(escapeCsvCell("-2500.00")).toBe("'-2500.00");
    expect(escapeCsvCell("-2500.00", { allowSignedNumber: true })).toBe(
      "-2500.00",
    );
    expect(escapeCsvCell(-2500)).toBe("-2500");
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

describe("buildLedgerFileName", () => {
  it("matches the Saiban invoice filename convention with title-cased customer name", () => {
    const now = new Date(2026, 11, 9);
    expect(
      buildLedgerFileName({
        customerName: "ashraf centre dr rahmatullah",
        extension: "csv",
        now,
      }),
    ).toBe("Saiban Ledger 2026-12-09 - Ashraf Centre Dr Rahmatullah.csv");

    expect(
      buildLedgerFileName({
        customerName: "  ali   khan  ",
        now,
      }),
    ).toBe("Saiban Ledger 2026-12-09 - Ali Khan");
  });

  it("includes date range when startDate and/or endDate are provided", () => {
    const startDate = new Date(2026, 10, 1);
    const endDate = new Date(2026, 11, 9);

    expect(
      buildLedgerFileName({
        customerName: "Ali Khan",
        startDate,
        endDate,
        extension: "csv",
      }),
    ).toBe("Saiban Ledger 2026-11-01 to 2026-12-09 - Ali Khan.csv");

    expect(
      buildLedgerFileName({
        customerName: "Ali Khan",
        startDate,
      }),
    ).toBe("Saiban Ledger From 2026-11-01 - Ali Khan");

    expect(
      buildLedgerFileName({
        customerName: "Ali Khan",
        endDate,
      }),
    ).toBe("Saiban Ledger Until 2026-12-09 - Ali Khan");
  });

  it("strips invalid filesystem characters and falls back to Customer", () => {
    const now = new Date(2026, 11, 9);
    expect(
      buildLedgerFileName({
        customerName: 'A/B:C*?"<>| Store',
        now,
      }),
    ).toBe("Saiban Ledger 2026-12-09 - Abc Store");

    expect(buildLedgerFileName({ customerName: "   ", now })).toBe(
      "Saiban Ledger 2026-12-09 - Customer",
    );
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

  it("supports a distinct documentTitle for PDF save filenames and uses enlarged typography", () => {
    const html = buildLedgerPrintHtml(sampleEntries, {
      title: "Ali Khan — Ledger Statement",
      documentTitle: "Saiban Ledger 2026-12-09 - Ali Khan",
    });
    expect(html).toContain("<title>Saiban Ledger 2026-12-09 - Ali Khan</title>");
    expect(html).toContain("<h1>Ali Khan — Ledger Statement</h1>");
    expect(html).toContain("font-size: 15px;");
    expect(html).toContain("font-size: 26px;");
  });

  it("renders the current customer balance card for pending payment, advance, and settled states", () => {
    const owesHtml = buildLedgerPrintHtml(sampleEntries, {
      title: "Ali Khan",
      currentBalance: { direction: "customer_owes", absoluteAmount: 1499.5 },
      hideCustomerColumn: true,
    });
    expect(owesHtml).toContain("Current Account Balance");
    expect(owesHtml).toContain("Pending Payment");
    expect(owesHtml).toContain("Amount payable by customer");
    expect(owesHtml).toContain("Rs. 1,499.50");
    expect(owesHtml).not.toContain("<th>Customer</th>");

    const advanceHtml = buildLedgerPrintHtml(sampleEntries, {
      title: "Ali Khan",
      currentBalance: { direction: "we_owe_customer", absoluteAmount: 500 },
    });
    expect(advanceHtml).toContain("Advance");
    expect(advanceHtml).toContain("Advance credit available on account");
    expect(advanceHtml).toContain("Rs. 500.00");

    const settledHtml = buildLedgerPrintHtml(sampleEntries, {
      title: "Ali Khan",
      currentBalance: { direction: "settled", absoluteAmount: 0 },
    });
    expect(settledHtml).toContain("Settled");
    expect(settledHtml).toContain("Account is settled — no balance due");
  });

  it("suppresses browser default print headers/footers and prints only a single timestamp", () => {
    const html = buildLedgerPrintHtml(sampleEntries, { title: "Ali Khan" });
    expect(html).toMatch(/@page\s*\{[\s\S]*?margin:\s*0;/);
    expect(html.match(/Printed /g)).toHaveLength(1);
    expect(html).toContain("Computer-generated ledger statement");
    expect(html).toContain('<div class="page-body">');
    expect(html).toContain("padding: 0 14mm;");
    expect(html).toContain(".transactions-table th.num,");
    expect(html).toContain(".transactions-table td.num {");
  });
});
