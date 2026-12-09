import { roundCurrency } from "@/lib/utils";

export interface OrderFormLineItem {
  product: string;
  quantity: number;
  price: number;
  cost?: number;
  discountedPrice: number;
  discountPercentage: number;
}

export interface OrderItemRowErrors {
  quantity?: string;
  discountPercentage?: string;
  discountedPrice?: string;
}

/**
 * Given a unit price and a user-entered adjusted unit price, compute the
 * corresponding discount percentage clamped to [0, 100] (rounded to 2 decimals).
 */
export function syncDiscountFromAdjustedPrice(
  unitPrice: number,
  adjustedPrice: number,
): number {
  if (!Number.isFinite(unitPrice) || unitPrice <= 0) return 0;
  if (!Number.isFinite(adjustedPrice)) return 0;

  const rawPercentage = ((unitPrice - adjustedPrice) / unitPrice) * 100;
  return Math.max(0, Math.min(100, roundCurrency(rawPercentage)));
}

/**
 * Given a unit price and a user-entered discount percentage, compute the
 * corresponding adjusted unit price (rounded to 2 decimals).
 */
export function syncAdjustedPriceFromDiscount(
  unitPrice: number,
  discountPercentage: number,
): number {
  if (!Number.isFinite(unitPrice) || unitPrice <= 0) return 0;
  const clampedPct = Number.isFinite(discountPercentage)
    ? Math.max(0, Math.min(100, discountPercentage))
    : 0;
  return roundCurrency(unitPrice * (1 - clampedPct / 100));
}

/**
 * Validate a single order line item against its stock limit and numeric bounds.
 * Blank rows (no product selected) return no errors so trailing empty rows do
 * not display noisy errors before a product is chosen.
 */
export function validateOrderItemRow(
  item: OrderFormLineItem,
  stockLimit?: number,
): OrderItemRowErrors {
  const errors: OrderItemRowErrors = {};
  if (!item.product) {
    return errors;
  }

  if (!Number.isFinite(item.quantity) || item.quantity < 1) {
    errors.quantity = "Qty must be at least 1";
  } else if (!Number.isInteger(item.quantity)) {
    errors.quantity = "Qty must be a whole number";
  } else if (stockLimit !== undefined && item.quantity > stockLimit) {
    errors.quantity = `Exceeds stock (max ${stockLimit})`;
  }

  if (
    !Number.isFinite(item.discountPercentage) ||
    item.discountPercentage < 0 ||
    item.discountPercentage > 100
  ) {
    errors.discountPercentage = "Must be 0–100%";
  }

  if (!Number.isFinite(item.discountedPrice) || item.discountedPrice < 0) {
    errors.discountedPrice = "Must be ≥ 0";
  } else if (item.price > 0 && item.discountedPrice > item.price) {
    errors.discountedPrice = `Cannot exceed ${item.price.toFixed(2)}`;
  }

  return errors;
}

/**
 * Determine whether the order form is ready to submit:
 * - A customer must be selected
 * - At least one valid line item (product selected, qty > 0) must exist
 * - No selected line item may have inline validation errors
 */
export function canSubmitOrderForm(params: {
  customerId: string;
  items: OrderFormLineItem[];
  stockLimits: Record<number, number | undefined>;
}): boolean {
  const { customerId, items, stockLimits } = params;
  if (!customerId) return false;

  let validItemCount = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item.product) continue;

    const rowErrors = validateOrderItemRow(item, stockLimits[i]);
    if (
      rowErrors.quantity ||
      rowErrors.discountPercentage ||
      rowErrors.discountedPrice
    ) {
      return false;
    }

    if (item.quantity > 0) {
      validItemCount += 1;
    }
  }

  return validItemCount >= 1;
}
