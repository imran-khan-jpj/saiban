import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  calculateOrderSummary,
  formatDiscountAmount,
  ORDER_SUMMARY_LABELS,
} from "@/lib/order-summary";
import { formatCurrency, roundCurrency } from "@/lib/utils";

describe("calculateOrderSummary", () => {
  it("computes Gross Subtotal, Discount, and Grand Total for percentage discounts without contradicting Subtotal", () => {
    // Reproduces the reported case where API `subtotal` is post-discount (18,396.00)
    // while `discountTotal` is 22,484.00 and `grandTotal` is 18,396.00.
    const summary = calculateOrderSummary({
      items: [
        {
          unitPrice: "408.80",
          quantity: 100,
          discountPercentage: 55,
          lineTotal: "18396.00",
        },
      ],
      subtotal: "18396.00",
      discountTotal: "22484.00",
      gstTotal: "0.00",
      grandTotal: "18396.00",
    });

    expect(summary.grossSubtotal).toBe(40880);
    expect(summary.discountTotal).toBe(22484);
    expect(summary.netSubtotal).toBe(18396);
    expect(summary.grandTotal).toBe(18396);
    expect(summary.hasDiscount).toBe(true);
    expect(summary.hasGst).toBe(false);
    expect(roundCurrency(summary.grossSubtotal - summary.discountTotal)).toBe(
      summary.grandTotal,
    );
  });

  it("handles multiple line items with mixed percentage discounts and decimal API strings", () => {
    const summary = calculateOrderSummary({
      items: [
        {
          unitPrice: "450.50",
          quantity: 4,
          discountPercentage: 10,
          lineTotal: "1621.80",
        },
        {
          unitPrice: "125.25",
          quantity: 6,
          discountPercentage: 25,
          lineTotal: "563.63",
        },
      ],
      subtotal: "2185.43",
      discountTotal: "368.07",
      gstTotal: "0",
      grandTotal: "2185.43",
    });

    expect(summary.grossSubtotal).toBe(2553.5);
    expect(summary.discountTotal).toBe(368.07);
    expect(summary.grandTotal).toBe(2185.43);
    expect(roundCurrency(summary.grossSubtotal - summary.discountTotal)).toBe(
      summary.grandTotal,
    );
  });

  it("handles adjusted prices where discounted unit price produces rounded discount percentages", () => {
    // Retail 300 x 3 = 900; adjusted to 200/unit (33.33% -> 600.03 or exact 600.00)
    const exactAdjusted = calculateOrderSummary({
      items: [
        {
          unitPrice: 300,
          quantity: 3,
          discountPercentage: 33.33,
          lineTotal: 600,
        },
      ],
      subtotal: 600,
      discountTotal: 299.97, // stale/rounded percentage discount from API
      gstTotal: 0,
      grandTotal: 600,
    });

    expect(exactAdjusted.grossSubtotal).toBe(900);
    expect(exactAdjusted.discountTotal).toBe(300);
    expect(exactAdjusted.grandTotal).toBe(600);
    expect(
      roundCurrency(exactAdjusted.grossSubtotal - exactAdjusted.discountTotal),
    ).toBe(exactAdjusted.grandTotal);

    const roundedAdjusted = calculateOrderSummary({
      items: [
        {
          unitPrice: 300,
          quantity: 3,
          discountPercentage: 33.33,
          lineTotal: 600.03,
        },
      ],
      subtotal: 600.03,
      discountTotal: 299.97,
      gstTotal: 0,
      grandTotal: 600.03,
    });

    expect(roundedAdjusted.grossSubtotal).toBe(900);
    expect(roundedAdjusted.discountTotal).toBe(299.97);
    expect(roundedAdjusted.grandTotal).toBe(600.03);
    expect(
      roundCurrency(
        roundedAdjusted.grossSubtotal - roundedAdjusted.discountTotal,
      ),
    ).toBe(roundedAdjusted.grandTotal);
  });

  it("includes both line-item and order-level discounts in Discount", () => {
    // Line 1 gross 2000 (10% off -> 1800), Line 2 gross 500 (0% off -> 500),
    // plus an extra 100 order-level discount -> grandTotal 2200.
    const summary = calculateOrderSummary({
      items: [
        { unitPrice: 500, quantity: 4, discountPercentage: 10, lineTotal: 1800 },
        { unitPrice: 250, quantity: 2, discountPercentage: 0, lineTotal: 500 },
      ],
      subtotal: 2200,
      discountTotal: 300,
      gstTotal: 0,
      grandTotal: 2200,
    });

    expect(summary.grossSubtotal).toBe(2500);
    expect(summary.discountTotal).toBe(300);
    expect(summary.grandTotal).toBe(2200);
    expect(roundCurrency(summary.grossSubtotal - summary.discountTotal)).toBe(
      summary.grandTotal,
    );
  });

  it("handles zero-discount orders cleanly", () => {
    const summary = calculateOrderSummary({
      items: [
        { unitPrice: 150, quantity: 4, discountPercentage: 0, lineTotal: 600 },
        { unitPrice: 75.5, quantity: 2, discountPercentage: 0, lineTotal: 151 },
      ],
      subtotal: 751,
      discountTotal: 0,
      gstTotal: 0,
      grandTotal: 751,
    });

    expect(summary.grossSubtotal).toBe(751);
    expect(summary.discountTotal).toBe(0);
    expect(summary.grandTotal).toBe(751);
    expect(summary.hasDiscount).toBe(false);
    expect(roundCurrency(summary.grossSubtotal - summary.discountTotal)).toBe(
      summary.grandTotal,
    );
  });

  it("preserves arithmetic when GST is present", () => {
    const summary = calculateOrderSummary({
      items: [
        { unitPrice: 1000, quantity: 1, discountPercentage: 10, lineTotal: 900 },
      ],
      subtotal: 900,
      discountTotal: 100,
      gstTotal: 153,
      grandTotal: 1053,
    });

    expect(summary.grossSubtotal).toBe(1000);
    expect(summary.discountTotal).toBe(100);
    expect(summary.netSubtotal).toBe(900);
    expect(summary.gstTotal).toBe(153);
    expect(summary.grandTotal).toBe(1053);
    expect(summary.hasGst).toBe(true);
    expect(
      roundCurrency(
        summary.grossSubtotal - summary.discountTotal + summary.gstTotal,
      ),
    ).toBe(summary.grandTotal);
  });

  it("formats discount values with a leading minus sign", () => {
    expect(formatDiscountAmount(22484)).toBe(`- ${formatCurrency(22484)}`);
  });
});

describe("OrderSummaryCard and OrderPDFV2 label & math parity", () => {
  it("exports the exact required summary labels", () => {
    expect(ORDER_SUMMARY_LABELS).toEqual({
      grossSubtotal: "Gross Subtotal",
      discount: "Discount",
      gst: "GST",
      grandTotal: "Grand Total",
    });
  });

  it("ensures both OrderSummaryCard and OrderPDFV2 use the shared calculator and labels", () => {
    const root = process.cwd();
    const summaryCardSrc = readFileSync(
      path.join(root, "components/admin/orders/order-summary-card.tsx"),
      "utf8",
    );
    const pdfTemplateSrc = readFileSync(
      path.join(root, "components/orders/pdf-v2/order-pdf-v2.tsx"),
      "utf8",
    );

    for (const source of [summaryCardSrc, pdfTemplateSrc]) {
      expect(source).toContain("calculateOrderSummary(order)");
      expect(source).toContain("ORDER_SUMMARY_LABELS.grossSubtotal");
      expect(source).toContain("ORDER_SUMMARY_LABELS.discount");
      expect(source).toContain("ORDER_SUMMARY_LABELS.grandTotal");
      expect(source).toContain("formatDiscountAmount(summary.discountTotal)");
    }
  });
});
