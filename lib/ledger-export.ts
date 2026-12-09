import dayjs from "dayjs";
import {
  formatCurrency,
  formatDate,
  parseCurrency,
  roundCurrency,
  type CurrencyAmount,
} from "@/lib/utils";
import {
  normalizeOrderNote,
  resolveLedgerOrderReference,
} from "@/lib/order-identifier";
import {
  normalizeCustomerBalance,
  type BalanceDirection,
} from "@/lib/payment-balance";

export interface ExportableLedgerEntry {
  _id: string;
  customerId?:
    | {
        _id: string;
        firstName: string;
        lastName?: string;
        email?: string;
      }
    | string;
  entryType: "debit" | "credit";
  amount: number;
  sourceType: string;
  sourceId?: string | { _id: string; invoiceNumber?: string };
  invoiceNumber?: string;
  orderInvoiceNumber?: string;
  order?: { _id?: string; invoiceNumber?: string };
  note?: string;
  createdAt: string;
}

const SOURCE_LABELS: Record<string, string> = {
  order: "Order",
  payment: "Payment",
  adjustment: "Balance adjustment",
  refund: "Refund",
};

const FILENAME_INVALID_CHARS = /[\\/:*?"<>|]/g;

/** Title-case ("ashraf centre" -> "Ashraf Centre") + collapse repeated spaces. */
function titleCase(text: string): string {
  return text
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

/** Strip filesystem-reserved characters and collapse whitespace. */
function sanitizeForFilename(text: string): string {
  return text.replace(FILENAME_INVALID_CHARS, "").replace(/\s+/g, " ").trim();
}

export interface BuildLedgerFileNameOptions {
  customerName?: string;
  startDate?: Date;
  endDate?: Date;
  extension?: "csv" | "pdf";
  now?: Date;
}

/**
 * Build a friendly ledger export filename matching the invoice naming convention:
 * `Saiban Ledger {DateOrPeriod} - {Customer Name}[.{ext}]`
 *
 * Examples:
 * - `Saiban Ledger 2026-12-09 - Ashraf Centre.csv`
 * - `Saiban Ledger 2026-12-01 to 2026-12-09 - Ashraf Centre`
 */
export function buildLedgerFileName(
  options: BuildLedgerFileNameOptions = {},
): string {
  const safeCustomerName =
    sanitizeForFilename(titleCase(options.customerName ?? "")) || "Customer";

  let datePart: string;
  if (options.startDate && options.endDate) {
    datePart = `${dayjs(options.startDate).format("YYYY-MM-DD")} to ${dayjs(options.endDate).format("YYYY-MM-DD")}`;
  } else if (options.startDate) {
    datePart = `From ${dayjs(options.startDate).format("YYYY-MM-DD")}`;
  } else if (options.endDate) {
    datePart = `Until ${dayjs(options.endDate).format("YYYY-MM-DD")}`;
  } else {
    datePart = dayjs(options.now).format("YYYY-MM-DD");
  }

  const base = `Saiban Ledger ${datePart} - ${safeCustomerName}`;
  return options.extension ? `${base}.${options.extension}` : base;
}

const CSV_FORMULA_PREFIX = /^[=+\-@\t\r]/;
const SIGNED_NUMBER_LITERAL = /^[+-]?\d+(?:\.\d+)?$/;

/**
 * RFC 4180 CSV cell escaping with spreadsheet formula-injection neutralization.
 * Prefixes string cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with
 * a leading single quote (`'`) unless explicitly marked as a signed numeric
 * column (e.g. `Amount (PKR)`).
 */
export function escapeCsvCell(
  value: string | number | null | undefined,
  options?: { allowSignedNumber?: boolean },
): string {
  if (value == null) return "";
  if (typeof value === "number") return String(value);

  let str = String(value);
  if (
    CSV_FORMULA_PREFIX.test(str) &&
    !(options?.allowSignedNumber && SIGNED_NUMBER_LITERAL.test(str))
  ) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function getCustomerName(
  entry: ExportableLedgerEntry,
  fallbackCustomerName?: string,
): { name: string; email: string } {
  if (entry.customerId && typeof entry.customerId === "object") {
    const fullName = `${entry.customerId.firstName} ${entry.customerId.lastName ?? ""}`.trim();
    return {
      name: fullName || fallbackCustomerName || "",
      email: entry.customerId.email ?? "",
    };
  }
  if (fallbackCustomerName) {
    return { name: fallbackCustomerName, email: "" };
  }
  if (typeof entry.customerId === "string" && entry.customerId) {
    return { name: `#${entry.customerId.slice(-8)}`, email: "" };
  }
  return { name: "", email: "" };
}

export interface BuildLedgerExportOptions {
  fallbackCustomerName?: string;
  invoiceByOrderId?: ReadonlyMap<string, string>;
}

/**
 * Build a UTF-8 BOM CSV string from ledger entries.
 */
export function buildLedgerCsv(
  entries: ExportableLedgerEntry[],
  options: BuildLedgerExportOptions = {},
): string {
  const headers = [
    "Date",
    "Customer",
    "Email",
    "Source",
    "Invoice",
    "Note",
    "Type",
    "Amount (PKR)",
  ];

  const rows = entries.map((entry) => {
    const { name, email } = getCustomerName(entry, options.fallbackCustomerName);
    const sourceLabel = SOURCE_LABELS[entry.sourceType] ?? entry.sourceType;
    const { orderId, invoiceNumber } = resolveLedgerOrderReference(
      entry,
      options.invoiceByOrderId,
    );
    const note = normalizeOrderNote(entry.note, orderId, invoiceNumber);
    const amount = roundCurrency(parseCurrency(entry.amount));
    const signedAmount = entry.entryType === "debit" ? -amount : amount;

    return [
      escapeCsvCell(formatDate(entry.createdAt)),
      escapeCsvCell(name),
      escapeCsvCell(email),
      escapeCsvCell(sourceLabel),
      escapeCsvCell(invoiceNumber ?? ""),
      escapeCsvCell(note),
      escapeCsvCell(entry.entryType === "debit" ? "Debit" : "Credit"),
      escapeCsvCell(signedAmount.toFixed(2), { allowSignedNumber: true }),
    ].join(",");
  });

  return `\uFEFF${[headers.map((header) => escapeCsvCell(header)).join(","), ...rows].join("\r\n")}`;
}

export function triggerCsvDownload(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface PrintLedgerBalance {
  netBalance?: CurrencyAmount;
  direction?: string;
  absoluteAmount?: CurrencyAmount;
}

export interface PrintLedgerOptions extends BuildLedgerExportOptions {
  title?: string;
  documentTitle?: string;
  subtitle?: string;
  startDate?: Date;
  endDate?: Date;
  currentBalance?: PrintLedgerBalance | null;
  hideCustomerColumn?: boolean;
}

const BALANCE_PRINT_META: Record<
  BalanceDirection,
  { label: string; description: string; toneClass: string }
> = {
  customer_owes: {
    label: "Pending Payment",
    description: "Amount payable by customer",
    toneClass: "balance-owes",
  },
  we_owe_customer: {
    label: "Advance",
    description: "Advance credit available on account",
    toneClass: "balance-advance",
  },
  settled: {
    label: "Settled",
    description: "Account is settled — no balance due",
    toneClass: "balance-settled",
  },
};

/**
 * Build a standalone printable HTML document for ledger entries.
 */
export function buildLedgerPrintHtml(
  entries: ExportableLedgerEntry[],
  options: PrintLedgerOptions = {},
): string {
  const title = options.title ?? "Ledger Statement";
  const documentTitle = options.documentTitle ?? title;
  const generatedAt = dayjs().format("DD-MMM-YYYY, h:mm A");
  const hideCustomerColumn = Boolean(options.hideCustomerColumn);

  const filterParts: string[] = [];
  if (options.subtitle) filterParts.push(options.subtitle);
  if (options.startDate || options.endDate) {
    const from = options.startDate ? formatDate(options.startDate) : "Start";
    const to = options.endDate ? formatDate(options.endDate) : "Present";
    filterParts.push(`Period: ${from} – ${to}`);
  }
  filterParts.push(
    `${entries.length} ${entries.length === 1 ? "entry" : "entries"}`,
  );

  let totalDebits = 0;
  let totalCredits = 0;

  const rowsHtml = entries
    .map((entry) => {
      const { name } = getCustomerName(entry, options.fallbackCustomerName);
      const sourceLabel = SOURCE_LABELS[entry.sourceType] ?? entry.sourceType;
      const { orderId, invoiceNumber } = resolveLedgerOrderReference(
        entry,
        options.invoiceByOrderId,
      );
      const note = normalizeOrderNote(entry.note, orderId, invoiceNumber);
      const amount = roundCurrency(parseCurrency(entry.amount));
      const isDebit = entry.entryType === "debit";

      if (isDebit) {
        totalDebits = roundCurrency(totalDebits + amount);
      } else {
        totalCredits = roundCurrency(totalCredits + amount);
      }

      const sourceText = invoiceNumber
        ? `${sourceLabel} (${invoiceNumber})`
        : sourceLabel;

      const customerCell = hideCustomerColumn
        ? ""
        : `<td>${escapeHtml(name)}</td>`;

      return `<tr>
        <td class="nowrap date-cell">${escapeHtml(formatDate(entry.createdAt))}</td>
        ${customerCell}
        <td>
          <div class="source-title">${escapeHtml(sourceText)}</div>
          ${note ? `<div class="note">${escapeHtml(note)}</div>` : ""}
        </td>
        <td class="nowrap">
          <span class="type-badge ${isDebit ? "type-debit" : "type-credit"}">${isDebit ? "Debit" : "Credit"}</span>
        </td>
        <td class="num ${isDebit ? "debit" : "credit"}">${isDebit ? "−" : "+"}${escapeHtml(formatCurrency(amount))}</td>
      </tr>`;
    })
    .join("");

  const net = roundCurrency(totalCredits - totalDebits);
  const colSpan = hideCustomerColumn ? 4 : 5;

  let balanceHeroHtml = "";
  if (options.currentBalance) {
    const snapshot = normalizeCustomerBalance(options.currentBalance);
    const meta = BALANCE_PRINT_META[snapshot.direction];
    balanceHeroHtml = `
  <section class="balance-card ${meta.toneClass}">
    <div class="balance-left">
      <div class="balance-eyebrow">Current Account Balance</div>
      <div class="balance-amount">${escapeHtml(formatCurrency(snapshot.absoluteAmount))}</div>
      <div class="balance-desc">${escapeHtml(meta.description)}</div>
    </div>
    <div class="balance-right">
      <span class="balance-badge">
        <span class="balance-dot"></span>
        ${escapeHtml(meta.label)}
      </span>
    </div>
  </section>`;
  }

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(documentTitle)}</title>
  <style>
    * { box-sizing: border-box; }
    @page {
      size: A4 portrait;
      margin: 0;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 15px;
      line-height: 1.5;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page-frame {
      width: 100%;
      table-layout: fixed;
      border-collapse: collapse;
    }
    .page-frame > thead > tr > td,
    .page-frame > tbody > tr > td,
    .page-frame > tfoot > tr > td {
      padding: 0;
      border: 0;
      background: transparent;
    }
    .page-margin-top {
      height: 12mm;
    }
    .page-margin-bottom {
      height: 12mm;
    }
    .page-body {
      width: 100%;
      padding: 0 14mm;
      overflow-wrap: break-word;
    }
    .statement-header {
      border-bottom: 2.5px solid #0d9488;
      padding-bottom: 14px;
      margin-bottom: 18px;
    }
    .brand-eyebrow {
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #0d9488;
      margin-bottom: 4px;
    }
    h1 {
      margin: 0 0 6px 0;
      font-size: 26px;
      font-weight: 700;
      line-height: 1.2;
      color: #0f172a;
    }
    .meta {
      color: #475569;
      font-size: 13.5px;
    }
    .printed-at {
      margin-top: 4px;
      color: #64748b;
      font-size: 13px;
    }
    .balance-card {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      margin-bottom: 16px;
      padding: 16px 20px;
      border-radius: 8px;
      border: 1px solid #cbd5e1;
      border-left-width: 5px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .balance-owes {
      background: #fef2f2;
      border-color: #fecaca;
      border-left-color: #dc2626;
    }
    .balance-advance {
      background: #ecfdf5;
      border-color: #a7f3d0;
      border-left-color: #059669;
    }
    .balance-settled {
      background: #f8fafc;
      border-color: #cbd5e1;
      border-left-color: #0d9488;
    }
    .balance-eyebrow {
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #475569;
      margin-bottom: 2px;
    }
    .balance-amount {
      font-size: 26px;
      font-weight: 700;
      line-height: 1.2;
      font-variant-numeric: tabular-nums;
      color: #0f172a;
    }
    .balance-owes .balance-amount { color: #b91c1c; }
    .balance-advance .balance-amount { color: #047857; }
    .balance-desc {
      margin-top: 3px;
      font-size: 13.5px;
      color: #475569;
    }
    .balance-badge {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 6px 14px;
      border-radius: 9999px;
      font-size: 13px;
      font-weight: 700;
      white-space: nowrap;
      border: 1px solid transparent;
    }
    .balance-dot {
      width: 8px;
      height: 8px;
      border-radius: 9999px;
      display: inline-block;
    }
    .balance-owes .balance-badge {
      background: #ffffff;
      color: #b91c1c;
      border-color: #fca5a5;
    }
    .balance-owes .balance-dot { background: #dc2626; }
    .balance-advance .balance-badge {
      background: #ffffff;
      color: #047857;
      border-color: #6ee7b7;
    }
    .balance-advance .balance-dot { background: #059669; }
    .balance-settled .balance-badge {
      background: #ffffff;
      color: #0f766e;
      border-color: #99f6e4;
    }
    .balance-settled .balance-dot { background: #0d9488; }
    .summary {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 16px;
      margin-bottom: 20px;
      padding: 14px 18px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .summary-item label {
      display: block;
      font-size: 12px;
      font-weight: 600;
      margin-bottom: 3px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #64748b;
    }
    .summary-item strong {
      font-size: 19px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      color: #0f172a;
    }
    .transactions-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }
    .transactions-table th,
    .transactions-table td {
      padding: 10px 12px;
      border-bottom: 1px solid #e2e8f0;
      text-align: left;
      vertical-align: top;
      font-size: 15px;
      overflow-wrap: break-word;
    }
    .transactions-table th {
      background: #f1f5f9;
      border-top: 1px solid #cbd5e1;
      border-bottom: 1.5px solid #cbd5e1;
      font-size: 13px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      color: #334155;
    }
    .transactions-table tbody tr:nth-child(even) {
      background: #f8fafc;
    }
    .col-date { width: 19%; }
    .col-customer { width: 20%; }
    .col-source { width: 45%; }
    .col-source-with-customer { width: 25%; }
    .col-type { width: 13%; }
    .col-amount { width: 23%; }
    .date-cell {
      color: #334155;
      font-variant-numeric: tabular-nums;
    }
    .source-title {
      font-weight: 500;
      color: #0f172a;
    }
    .type-badge {
      display: inline-block;
      padding: 2px 10px;
      border-radius: 9999px;
      font-size: 13px;
      font-weight: 600;
    }
    .type-debit {
      background: #fef2f2;
      color: #b91c1c;
    }
    .type-credit {
      background: #ecfdf5;
      color: #047857;
    }
    .transactions-table th.num,
    .transactions-table td.num {
      text-align: right;
      font-variant-numeric: tabular-nums;
      font-weight: 600;
      white-space: nowrap;
    }
    .transactions-table th.num {
      font-weight: 700;
    }
    .nowrap { white-space: nowrap; }
    .debit { color: #b91c1c; }
    .credit { color: #047857; }
    .note { color: #64748b; font-size: 13px; margin-top: 3px; }
    .statement-footer {
      margin-top: 22px;
      padding-top: 10px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      color: #64748b;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    @media print {
      .page-frame > thead { display: table-header-group; }
      .page-frame > tfoot { display: table-footer-group; }
      .transactions-table thead { display: table-header-group; }
      .transactions-table tr { break-inside: avoid; page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <table class="page-frame">
    <thead>
      <tr><td class="page-margin-top"></td></tr>
    </thead>
    <tbody>
      <tr>
        <td>
          <div class="page-body">
          <header class="statement-header">
            <div class="brand-eyebrow">Saiban Homoeopathic Pharma · Ledger Statement</div>
            <h1>${escapeHtml(title)}</h1>
            <div class="meta">${escapeHtml(filterParts.join(" · "))}</div>
            <div class="printed-at">Printed ${escapeHtml(generatedAt)}</div>
          </header>
          ${balanceHeroHtml}
          <section class="summary">
            <div class="summary-item">
              <label>Total Debits</label>
              <strong class="debit">${escapeHtml(formatCurrency(totalDebits))}</strong>
            </div>
            <div class="summary-item">
              <label>Total Credits</label>
              <strong class="credit">${escapeHtml(formatCurrency(totalCredits))}</strong>
            </div>
            <div class="summary-item">
              <label>Net Movement</label>
              <strong>${net < 0 ? "−" : "+"}${escapeHtml(formatCurrency(Math.abs(net)))}</strong>
            </div>
          </section>

          <table class="transactions-table">
            <thead>
              <tr>
                <th class="col-date">Date</th>
                ${hideCustomerColumn ? "" : '<th class="col-customer">Customer</th>'}
                <th class="${hideCustomerColumn ? "col-source" : "col-source-with-customer"}">Source / Note</th>
                <th class="col-type">Type</th>
                <th class="col-amount num">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml || `<tr><td colspan="${colSpan}" style="text-align:center;color:#64748b;padding:24px;">No ledger entries</td></tr>`}
            </tbody>
          </table>

          <footer class="statement-footer">
            <span>Saiban Homoeopathic Pharma · Computer-generated ledger statement</span>
            <span>Phone: 0316 7072121</span>
          </footer>
          </div>
        </td>
      </tr>
    </tbody>
    <tfoot>
      <tr><td class="page-margin-bottom"></td></tr>
    </tfoot>
  </table>
</body>
</html>`;
}

/**
 * Print an HTML document using a hidden iframe so popup blockers don't interfere
 * and the app shell's layout constraints don't clip the table.
 *
 * When `documentTitle` is provided, temporarily sets the host `document.title`
 * so browsers (Chrome/Edge/Safari) use it as the default "Save as PDF" filename,
 * then restores the original title once printing completes.
 */
export function printHtmlDocument(html: string, documentTitle?: string): void {
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.setAttribute("aria-hidden", "true");
  document.body.appendChild(iframe);

  const previousTitle = document.title;
  let cleanedUp = false;
  let fallbackTimer: ReturnType<typeof setTimeout> | undefined;

  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (fallbackTimer !== undefined) {
      clearTimeout(fallbackTimer);
    }
    window.removeEventListener("afterprint", cleanup);
    if (documentTitle) {
      document.title = previousTitle;
    }
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  };

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    cleanup();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const win = iframe.contentWindow;
  win.onafterprint = cleanup;
  window.addEventListener("afterprint", cleanup, { once: true });

  setTimeout(() => {
    if (documentTitle) {
      document.title = documentTitle;
    }
    win.focus();
    win.print();
    // Fallback cleanup in case onafterprint doesn't fire
    fallbackTimer = setTimeout(cleanup, 60_000);
  }, 150);
}
