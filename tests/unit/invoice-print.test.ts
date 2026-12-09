import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("Invoice print preview and @media print CSS contracts", () => {
  const root = process.cwd();
  const globalsCss = readFileSync(path.join(root, "app/globals.css"), "utf8");
  const printSheetSrc = readFileSync(
    path.join(root, "components/orders/invoice-print-sheet.tsx"),
    "utf8",
  );
  const orderDetailSrc = readFileSync(
    path.join(root, "components/admin/orders/order-detail.tsx"),
    "utf8",
  );

  it("defines @page margins, repeating thead, and break-inside: avoid in @media print", () => {
    expect(globalsCss).toContain("@page");
    expect(globalsCss).toMatch(/@page\s*\{[\s\S]*?margin:/);
    expect(globalsCss).toContain("@media print");
    expect(globalsCss).toContain("display: table-header-group");
    expect(globalsCss).toContain(".invoice-print-row");
    expect(globalsCss).toContain(".invoice-print-bottom");
    expect(globalsCss).toContain("break-inside: avoid");
  });

  it("keeps InvoicePrintSheet in parity with OrderPDFV2 summary labels and table structure", () => {
    expect(printSheetSrc).toContain("calculateOrderSummary(order)");
    expect(printSheetSrc).toContain("ORDER_SUMMARY_LABELS.grossSubtotal");
    expect(printSheetSrc).toContain("ORDER_SUMMARY_LABELS.discount");
    expect(printSheetSrc).toContain("ORDER_SUMMARY_LABELS.grandTotal");
    expect(printSheetSrc).toContain("formatDiscountAmount(summary.discountTotal)");
    expect(printSheetSrc).toContain("<thead>");
    expect(printSheetSrc).toContain("invoice-print-row");
    expect(printSheetSrc).toContain("invoice-print-bottom");
  });

  it("wires Print Preview next to Download PDF and uses InvoiceWarrantyCard on OrderDetail", () => {
    expect(orderDetailSrc).toContain("Print Preview");
    expect(orderDetailSrc).toContain("InvoicePrintPreviewDialog");
    expect(orderDetailSrc).toContain("InvoiceWarrantyCard");
  });
});
