import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_INVOICE_WARRANTY_NOTE,
  FORM_10_HEADER_LABEL,
  FORM_10_WARRANTY_BODY,
  FORM_10_WARRANTY_HEADING,
  FORM_10_WARRANTY_PARTY_B,
  formatWarrantyBuyerLine,
  MANUFACTURER_DRAP_ENLISTMENT,
  MANUFACTURER_NAME,
} from "@/components/orders/constants";

describe("Invoice print preview and @media print CSS contracts", () => {
  const root = process.cwd();
  const globalsCss = readFileSync(path.join(root, "app/globals.css"), "utf8");
  const printSheetSrc = readFileSync(
    path.join(root, "components/orders/invoice-print-sheet.tsx"),
    "utf8",
  );
  const orderPdfSrc = readFileSync(
    path.join(root, "components/orders/pdf-v2/order-pdf-v2.tsx"),
    "utf8",
  );
  const pdfStylesSrc = readFileSync(
    path.join(root, "components/orders/pdf-v2/styles.ts"),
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
    expect(globalsCss).toContain(".invoice-print-warranty");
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

  it("formats buyer line A cleanly without a trailing comma when address is empty", () => {
    expect(
      formatWarrantyBuyerLine("Al-Shifa Homeo Store", "Gulberg III, Lahore"),
    ).toBe("Al-Shifa Homeo Store, Gulberg III, Lahore");
    expect(formatWarrantyBuyerLine("Al-Shifa Homeo Store", "")).toBe(
      "Al-Shifa Homeo Store",
    );
    expect(formatWarrantyBuyerLine("  Al-Shifa Homeo Store  ", "   ")).toBe(
      "Al-Shifa Homeo Store",
    );
    expect(formatWarrantyBuyerLine("", "Lahore")).toBe("Lahore");
    expect(formatWarrantyBuyerLine("", "")).toBe("-");
  });

  it("hardcodes permanent Form 10 warranty and Roots Pharma branding in both templates", () => {
    expect(DEFAULT_INVOICE_WARRANTY_NOTE).toBe("");
    expect(FORM_10_HEADER_LABEL).toBe("FORM 10 [See Rule 9(2)]");
    expect(MANUFACTURER_NAME).toBe("Roots Pharma (Pvt.) Ltd.");
    expect(MANUFACTURER_DRAP_ENLISTMENT).toBe("DRAP ENLISTMENT #00553");
    expect(FORM_10_WARRANTY_HEADING).toBe("WARRANTY (Form 10 — See Rule 9(2)):");
    expect(FORM_10_WARRANTY_BODY).toContain("Drug Act / DRAP Act 2012");
    expect(FORM_10_WARRANTY_PARTY_B).toBe(
      "Roots Pharma (Pvt.) Ltd., Plot # 602, Sundar Industrial Estate, Raiwind Road, Lahore, Pakistan.",
    );

    for (const source of [printSheetSrc, orderPdfSrc]) {
      expect(source).toContain("FORM_10_HEADER_LABEL");
      expect(source).toContain("FORM_10_WARRANTY_HEADING");
      expect(source).toContain("FORM_10_WARRANTY_BODY");
      expect(source).toContain("FORM_10_WARRANTY_PARTY_B");
      expect(source).toContain("MANUFACTURER_NAME");
      expect(source).toContain("MANUFACTURER_DRAP_ENLISTMENT");
      expect(source).toContain("Authorized Signature");
      expect(source).not.toContain("Saiban Homoeopathic Pharma");
      expect(source).not.toContain("Reg. Trademark");
    }

    expect(pdfStylesSrc).not.toContain("companyTrademark");
  });
});
