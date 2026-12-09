import { describe, expect, it } from "vitest";
import {
  extractInlineInvoiceNumber,
  formatOrderIdentifier,
  getLedgerOrderId,
  matchesOrderSearch,
  normalizeOrderNote,
  resolveLedgerOrderReference,
} from "@/lib/order-identifier";

describe("order-identifier", () => {
  describe("formatOrderIdentifier", () => {
    it("returns canonical INV-YYMM-XXXX when invoiceNumber is present", () => {
      expect(
        formatOrderIdentifier({
          _id: "67a1b2c3d4e5f6a7b850d7a9",
          invoiceNumber: "INV-2612-0032",
        }),
      ).toBe("INV-2612-0032");
    });

    it("trims whitespace around invoiceNumber", () => {
      expect(
        formatOrderIdentifier({
          _id: "67a1b2c3d4e5f6a7b850d7a9",
          invoiceNumber: "  INV-2612-0032  ",
        }),
      ).toBe("INV-2612-0032");
    });

    it("falls back to #XXXXXX only when invoiceNumber is missing or empty", () => {
      expect(
        formatOrderIdentifier({
          _id: "67a1b2c3d4e5f6a7b850d7a9",
          invoiceNumber: "",
        }),
      ).toBe("#50D7A9");
      expect(
        formatOrderIdentifier({
          _id: "67a1b2c3d4e5f6a7b850d7a9",
        }),
      ).toBe("#50D7A9");
    });

    it("returns em-dash when neither invoiceNumber nor _id exists", () => {
      expect(formatOrderIdentifier(null)).toBe("—");
      expect(formatOrderIdentifier({})).toBe("—");
    });
  });

  describe("ledger order reference helpers", () => {
    const orderId = "67a1b2c3d4e5f6a7b850d7a9";

    it("extracts orderId only for sourceType === 'order'", () => {
      expect(
        getLedgerOrderId({ sourceType: "order", sourceId: orderId }),
      ).toBe(orderId);
      expect(
        getLedgerOrderId({ sourceType: "payment", sourceId: orderId }),
      ).toBeNull();
      expect(
        getLedgerOrderId({
          sourceType: "order",
          sourceId: { _id: orderId, invoiceNumber: "INV-2612-0032" },
        }),
      ).toBe(orderId);
    });

    it("extracts inline invoiceNumber from explicit fields, populated sourceId, or note", () => {
      expect(
        extractInlineInvoiceNumber({
          sourceType: "order",
          sourceId: orderId,
          invoiceNumber: "INV-2612-0032",
        }),
      ).toBe("INV-2612-0032");

      expect(
        extractInlineInvoiceNumber({
          sourceType: "order",
          sourceId: { _id: orderId, invoiceNumber: "INV-2612-0041" },
        }),
      ).toBe("INV-2612-0041");

      expect(
        extractInlineInvoiceNumber({
          sourceType: "order",
          sourceId: orderId,
          note: "Order inv-2612-0099 confirmed",
        }),
      ).toBe("INV-2612-0099");
    });

    it("resolves invoiceNumber via lookup map when not inline", () => {
      const lookup = new Map([[orderId, "INV-2612-0032"]]);
      expect(
        resolveLedgerOrderReference(
          { sourceType: "order", sourceId: orderId, note: "" },
          lookup,
        ),
      ).toEqual({
        orderId,
        invoiceNumber: "INV-2612-0032",
      });
    });

    it("normalizes truncated hashes and raw ObjectIds in order notes", () => {
      expect(
        normalizeOrderNote(
          "Order #50D7A9 confirmed",
          orderId,
          "INV-2612-0032",
        ),
      ).toBe("Order INV-2612-0032 confirmed");

      expect(
        normalizeOrderNote(
          `Order ${orderId} created`,
          orderId,
          "INV-2612-0032",
        ),
      ).toBe("Order INV-2612-0032 created");
    });
  });

  describe("matchesOrderSearch", () => {
    const order = {
      _id: "67a1b2c3d4e5f6a7b850d7a9",
      invoiceNumber: "INV-2612-0032",
      customerId: {
        firstName: "Ali",
        lastName: "Raza",
        email: "ali.raza@example.com",
      },
    };

    it("matches full and partial canonical Invoice # case-insensitively", () => {
      expect(matchesOrderSearch(order, "INV-2612-0032")).toBe(true);
      expect(matchesOrderSearch(order, "inv-2612")).toBe(true);
      expect(matchesOrderSearch(order, "0032")).toBe(true);
      expect(matchesOrderSearch(order, "#INV-2612-0032")).toBe(true);
      expect(matchesOrderSearch(order, "26120032")).toBe(true);
    });

    it("matches snake_case invoice_number as well as camelCase invoiceNumber", () => {
      const snakeOrder = {
        _id: "67a1b2c3d4e5f6a7b850d7a9",
        invoice_number: "INV-2612-0060",
        customerId: {
          firstName: "Sara",
          lastName: "Ahmed",
        },
      };
      expect(matchesOrderSearch(snakeOrder, "INV-2612-0060")).toBe(true);
      expect(matchesOrderSearch(snakeOrder, "inv-2612-0060")).toBe(true);
      expect(matchesOrderSearch(snakeOrder, "0060")).toBe(true);
    });

    it("matches customer first name, last name, full name, and email", () => {
      expect(matchesOrderSearch(order, "Ali")).toBe(true);
      expect(matchesOrderSearch(order, "raza")).toBe(true);
      expect(matchesOrderSearch(order, "ali raza")).toBe(true);
      expect(matchesOrderSearch(order, "ali.raza@example.com")).toBe(true);
    });

    it("returns false for non-matching queries and true for empty queries", () => {
      expect(matchesOrderSearch(order, "")).toBe(true);
      expect(matchesOrderSearch(order, "   ")).toBe(true);
      expect(matchesOrderSearch(order, "INV-2612-9999")).toBe(false);
      expect(matchesOrderSearch(order, "Zainab")).toBe(false);
    });
  });
});
