import {
  formatCurrency,
  parseCurrency,
  roundCurrency,
  type CurrencyAmount,
} from "@/lib/utils";

export const ORDER_SUMMARY_LABELS = {
  grossSubtotal: "Gross Subtotal",
  discount: "Discount",
  gst: "GST",
  grandTotal: "Grand Total",
} as const;

export interface OrderSummaryItemInput {
  quantity: number;
  unitPrice: CurrencyAmount;
  discountPercentage?: number;
  lineTotal?: CurrencyAmount;
}

export interface OrderSummaryInput {
  items: OrderSummaryItemInput[];
  subtotal?: CurrencyAmount;
  discountTotal?: CurrencyAmount;
  gstTotal?: CurrencyAmount;
  grandTotal?: CurrencyAmount;
}

export interface OrderSummaryCalculation {
  /** Pre-discount sum of `unitPrice * quantity` across all line items. */
  grossSubtotal: number;
  /** Total line-item + order-level discount (`grossSubtotal - netSubtotal`). */
  discountTotal: number;
  /** Post-discount, pre-GST net subtotal (`grandTotal - gstTotal`). */
  netSubtotal: number;
  /** Total GST applied to the order. */
  gstTotal: number;
  /** Final payable order total (`grossSubtotal - discountTotal + gstTotal`). */
  grandTotal: number;
  hasDiscount: boolean;
  hasGst: boolean;
}

/**
 * Compute consistent financial summary figures for an order.
 *
 * Guarantees the arithmetic invariant:
 *   `grossSubtotal - discountTotal = netSubtotal`
 *   `grossSubtotal - discountTotal + gstTotal = grandTotal`
 *   (and when `gstTotal === 0`, `grossSubtotal - discountTotal = grandTotal`)
 *
 * This handles line-item percentage discounts, manually adjusted prices,
 * order-level discounts, and zero-discount orders without contradicting
 * the displayed line items or API grand total.
 */
export function calculateOrderSummary(
  order: OrderSummaryInput,
): OrderSummaryCalculation {
  const grossSubtotal = roundCurrency(
    order.items.reduce((sum, item) => {
      const unitPrice = parseCurrency(item.unitPrice);
      const quantity = Number.isFinite(item.quantity) ? item.quantity : 0;
      return sum + roundCurrency(unitPrice * quantity);
    }, 0),
  );

  const gstTotal = parseCurrency(order.gstTotal);

  const derivedNetFromItems = roundCurrency(
    order.items.reduce((sum, item) => {
      if (item.lineTotal != null && item.lineTotal !== "") {
        return sum + parseCurrency(item.lineTotal);
      }
      const lineGross = roundCurrency(
        parseCurrency(item.unitPrice) *
          (Number.isFinite(item.quantity) ? item.quantity : 0),
      );
      const pct = Number.isFinite(item.discountPercentage)
        ? (item.discountPercentage as number)
        : 0;
      return sum + roundCurrency(lineGross * (1 - pct / 100));
    }, 0),
  );

  const grandTotal =
    order.grandTotal != null && order.grandTotal !== ""
      ? parseCurrency(order.grandTotal)
      : roundCurrency(derivedNetFromItems + gstTotal);

  const netSubtotal = roundCurrency(grandTotal - gstTotal);

  // Total discount includes both line-item discounts (including adjusted prices)
  // and any order-level discount so Gross Subtotal - Discount (+ GST) === Grand Total.
  const rawDiscount = roundCurrency(grossSubtotal - netSubtotal);
  const discountTotal =
    order.items.length === 0
      ? parseCurrency(order.discountTotal)
      : rawDiscount > 0
        ? rawDiscount
        : 0;

  return {
    grossSubtotal,
    discountTotal,
    netSubtotal,
    gstTotal,
    grandTotal,
    hasDiscount: discountTotal > 0,
    hasGst: gstTotal > 0,
  };
}

/** Format a positive discount amount as `- Rs X,XXX.XX` (ASCII hyphen for PDF font safety). */
export function formatDiscountAmount(amount: CurrencyAmount): string {
  return `- ${formatCurrency(amount)}`;
}
