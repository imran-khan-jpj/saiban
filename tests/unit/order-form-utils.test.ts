import { describe, expect, it } from "vitest";
import {
  canSubmitOrderForm,
  syncAdjustedPriceFromDiscount,
  syncDiscountFromAdjustedPrice,
  validateOrderItemRow,
  type OrderFormLineItem,
} from "@/lib/order-form-utils";

const baseItem = (overrides: Partial<OrderFormLineItem> = {}): OrderFormLineItem => ({
  product: "prod-1",
  quantity: 2,
  price: 100,
  cost: 70,
  discountedPrice: 100,
  discountPercentage: 0,
  ...overrides,
});

describe("order-form-utils", () => {
  describe("bi-directional discount & adjusted price sync", () => {
    it("recalculates adjusted price when discount % changes", () => {
      expect(syncAdjustedPriceFromDiscount(250, 10)).toBe(225);
      expect(syncAdjustedPriceFromDiscount(199.5, 15)).toBe(169.58);
      expect(syncAdjustedPriceFromDiscount(100, 100)).toBe(0);
      expect(syncAdjustedPriceFromDiscount(100, 0)).toBe(100);
    });

    it("recalculates discount % when adjusted price changes (including 0 for 100%)", () => {
      expect(syncDiscountFromAdjustedPrice(250, 225)).toBe(10);
      expect(syncDiscountFromAdjustedPrice(200, 0)).toBe(100);
      expect(syncDiscountFromAdjustedPrice(100, 120)).toBe(0);
      expect(syncDiscountFromAdjustedPrice(100, Number.NaN)).toBe(0);
    });
  });

  describe("validateOrderItemRow", () => {
    it("returns no errors for blank rows", () => {
      expect(
        validateOrderItemRow(baseItem({ product: "", quantity: 0 }), 10),
      ).toEqual({});
    });

    it("flags quantity <= 0, non-integer, or exceeding available stock", () => {
      expect(validateOrderItemRow(baseItem({ quantity: 0 }), 10)).toEqual({
        quantity: "Qty must be at least 1",
      });
      expect(validateOrderItemRow(baseItem({ quantity: 1.5 }), 10)).toEqual({
        quantity: "Qty must be a whole number",
      });
      expect(validateOrderItemRow(baseItem({ quantity: 15 }), 10)).toEqual({
        quantity: "Exceeds stock (max 10)",
      });
    });

    it("flags invalid discount % and adjusted price", () => {
      expect(
        validateOrderItemRow(
          baseItem({ discountPercentage: 120, discountedPrice: 150 }),
          10,
        ),
      ).toEqual({
        discountPercentage: "Must be 0–100%",
        discountedPrice: "Cannot exceed 100.00",
      });
    });
  });

  describe("canSubmitOrderForm", () => {
    it("requires a customer and at least one valid line item", () => {
      expect(
        canSubmitOrderForm({
          customerId: "",
          items: [baseItem()],
          stockLimits: { 0: 10 },
        }),
      ).toBe(false);

      expect(
        canSubmitOrderForm({
          customerId: "cust-1",
          items: [baseItem({ product: "" })],
          stockLimits: {},
        }),
      ).toBe(false);

      expect(
        canSubmitOrderForm({
          customerId: "cust-1",
          items: [baseItem(), baseItem({ product: "" })],
          stockLimits: { 0: 10 },
        }),
      ).toBe(true);
    });

    it("blocks submission when any selected item exceeds stock or is invalid", () => {
      expect(
        canSubmitOrderForm({
          customerId: "cust-1",
          items: [baseItem({ quantity: 11 })],
          stockLimits: { 0: 10 },
        }),
      ).toBe(false);
    });
  });
});
