import dayjs from "dayjs";
import { formatCurrency, formatDate, parseCurrency, roundCurrency } from "@/lib/utils";
import {
  normalizeOrderNote,
  resolveLedgerOrderReference,
} from "@/lib/order-identifier";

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

/**
 * RFC 4180 CSV cell escaping.
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value == null ? "" : String(value);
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
      formatDate(entry.createdAt),
      name,
      email,
      sourceLabel,
      invoiceNumber ?? "",
      note,
      entry.entryType === "debit" ? "Debit" : "Credit",
      signedAmount.toFixed(2),
    ]
      .map(escapeCsvCell)
      .join(",");
  });

  return `\uFEFF${[headers.map(escapeCsvCell).join(","), ...rows].join("\r\n")}`;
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

export interface PrintLedgerOptions extends BuildLedgerExportOptions {
  title?: string;
  documentTitle?: string;
  subtitle?: string;
  startDate?: Date;
  endDate?: Date;
}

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

  const filterParts: string[] = [];
  if (options.subtitle) filterParts.push(options.subtitle);
  if (options.startDate || options.endDate) {
    const from = options.startDate ? formatDate(options.startDate) : "Start";
    const to = options.endDate ? formatDate(options.endDate) : "Present";
    filterParts.push(`Period: ${from} – ${to}`);
  }
  filterParts.push(`Entries: ${entries.length}`);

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

      return `<tr>
        <td class="nowrap">${escapeHtml(formatDate(entry.createdAt))}</td>
        <td>${escapeHtml(name)}</td>
        <td>
          <div>${escapeHtml(sourceText)}</div>
          ${note ? `<div class="note">${escapeHtml(note)}</div>` : ""}
        </td>
        <td class="nowrap">${isDebit ? "Debit" : "Credit"}</td>
        <td class="num ${isDebit ? "debit" : "credit"}">${isDebit ? "−" : "+"}${escapeHtml(formatCurrency(amount))}</td>
      </tr>`;
    })
    .join("");

  const net = roundCurrency(totalCredits - totalDebits);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(documentTitle)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #111827;
      margin: 0;
      padding: 24px;
      font-size: 15px;
      line-height: 1.5;
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      border-bottom: 2px solid #111827;
      padding-bottom: 14px;
      margin-bottom: 20px;
    }
    h1 { margin: 0 0 6px 0; font-size: 26px; line-height: 1.2; }
    .meta { color: #4b5563; font-size: 13.5px; }
    .summary {
      display: flex;
      gap: 32px;
      margin-bottom: 20px;
      padding: 14px 18px;
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
    }
    .summary-item label {
      display: block;
      font-size: 12px;
      margin-bottom: 2px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #6b7280;
    }
    .summary-item strong {
      font-size: 19px;
      font-variant-numeric: tabular-nums;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th, td {
      padding: 10px 12px;
      border-bottom: 1px solid #e5e7eb;
      text-align: left;
      vertical-align: top;
      font-size: 15px;
    }
    th {
      background: #f3f4f6;
      font-size: 13px;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      color: #374151;
    }
    .num { text-align: right; font-variant-numeric: tabular-nums; font-weight: 600; white-space: nowrap; }
    .nowrap { white-space: nowrap; }
    .debit { color: #b91c1c; }
    .credit { color: #047857; }
    .note { color: #6b7280; font-size: 13px; margin-top: 3px; }
    @media print {
      body {
        padding: 0;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      @page { margin: 12mm; }
      thead { display: table-header-group; }
      tr { break-inside: avoid; page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>${escapeHtml(title)}</h1>
      <div class="meta">${escapeHtml(filterParts.join(" · "))}</div>
    </div>
    <div class="meta">Printed ${escapeHtml(generatedAt)}</div>
  </header>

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

  <table>
    <thead>
      <tr>
        <th>Date</th>
        <th>Customer</th>
        <th>Source / Note</th>
        <th>Type</th>
        <th class="num">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || '<tr><td colspan="5" style="text-align:center;color:#6b7280;padding:24px;">No ledger entries</td></tr>'}
    </tbody>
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
