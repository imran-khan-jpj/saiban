import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Order, OrderLineItem } from "@/app/api/orders/use-get-all";
import {
  filterActiveProducts,
  getOrderBalanceSummary,
  getOrderItems,
  isActiveProduct,
  resolveOrderCustomer,
  resolveOrderItemProduct,
} from "@/lib/order-safe";
import { buildInvoiceFileName } from "@/components/orders/generate-pdf";

function makeBaseOrder(overrides: Partial<Order> = {}): Order {
  return {
    _id: "67300000000000000000abcd",
    customerId: {
      _id: "673000000000000000001111",
      firstName: "LAHORE HOMEO CLINIC",
      lastName: "JAMPOR",
      email: "clinic@example.com",
      phoneNumber: "03317353419",
      streetAddress: "Main Bazar",
      city: "Jampur",
      state: "Punjab",
    },
    items: [],
    status: "completed",
    paymentMethod: "cash",
    discountTotal: 0,
    gstTotal: 0,
    note: "",
    subtotal: 1000,
    grandTotal: 1000,
    createdAt: "2026-11-01T10:00:00.000Z",
    updatedAt: "2026-11-01T10:00:00.000Z",
    invoiceNumber: "INV-2611-0006",
    __v: 0,
    invoiceBalanceSummary: null,
    ...overrides,
  };
}

describe("resolveOrderItemProduct", () => {
  it("resolves a populated product object and normalizes its name and packing", () => {
    const item: OrderLineItem = {
      productId: {
        _id: "prod-1",
        name: "AKINCA 30ML",
        size: 30,
        packType: "ML",
        batchNo: "B-101",
        mfg: "01/2026",
        expiry: "01/2029",
        purchasePrice: 120,
      },
      quantity: 2,
      unitPrice: 200,
      discountPercentage: 10,
      lineTotal: 360,
    };

    const resolved = resolveOrderItemProduct(item);
    expect(resolved.isDeleted).toBe(false);
    expect(resolved.isArchived).toBe(false);
    expect(resolved.isMissing).toBe(false);
    expect(resolved.id).toBe("prod-1");
    expect(resolved.name).toBe("Akinca 30ml");
    expect(resolved.packing).toBe("30 ML");
    expect(resolved.batchNo).toBe("B-101");
    expect(resolved.mfg).toBe("01/2026");
    expect(resolved.expiry).toBe("01/2029");
    expect(resolved.purchasePrice).toBe(120);
  });

  it("preserves all fields for soft-deleted (archived) products and marks isArchived=true", () => {
    const item: OrderLineItem = {
      productId: {
        _id: "prod-archived",
        name: "BERBERIS VULGARIS Q",
        size: 30,
        packType: "ML",
        batchNo: "B-404",
        mfg: "02/2025",
        expiry: "02/2028",
        purchasePrice: 95,
        isDeleted: true,
        deletedAt: "2026-12-01T12:00:00.000Z",
        deletedBy: "admin-1",
      },
      quantity: 3,
      unitPrice: 180,
      discountPercentage: 0,
      lineTotal: 540,
    };

    const resolved = resolveOrderItemProduct(item);
    expect(resolved.isArchived).toBe(true);
    expect(resolved.isMissing).toBe(false);
    expect(resolved.isDeleted).toBe(true);
    expect(resolved.deletedAt).toBe("2026-12-01T12:00:00.000Z");
    expect(resolved.name).toBe("Berberis Vulgaris Q");
    expect(resolved.packing).toBe("30 ML");
    expect(resolved.batchNo).toBe("B-404");
    expect(resolved.mfg).toBe("02/2025");
    expect(resolved.expiry).toBe("02/2028");
    expect(resolved.purchasePrice).toBe(95);
  });

  it("handles null productId (hard-deleted catalog product) without throwing", () => {
    const item: OrderLineItem = {
      productId: null,
      quantity: 1,
      unitPrice: 150,
      discountPercentage: 0,
      lineTotal: 150,
    };

    const resolved = resolveOrderItemProduct(item);
    expect(resolved.isDeleted).toBe(true);
    expect(resolved.isArchived).toBe(false);
    expect(resolved.isMissing).toBe(true);
    expect(resolved.id).toBeNull();
    expect(resolved.name).toBe("Deleted product");
    expect(resolved.packing).toBe("");
    expect(resolved.purchasePrice).toBeUndefined();
  });

  it("handles undefined productId and bare string IDs with optional snapshot fallbacks", () => {
    const item = {
      productId: "673000000000000000009999",
      productName: "ARNICA 200C",
      productSize: 30,
      productPackType: "ML",
      batchNo: "B-99",
      quantity: 1,
      unitPrice: 100,
      discountPercentage: 0,
      lineTotal: 100,
    } as OrderLineItem;

    const resolved = resolveOrderItemProduct(item);
    expect(resolved.isDeleted).toBe(true);
    expect(resolved.isArchived).toBe(false);
    expect(resolved.isMissing).toBe(true);
    expect(resolved.id).toBe("673000000000000000009999");
    expect(resolved.name).toBe("Arnica 200C");
    expect(resolved.packing).toBe("30 ML");
    expect(resolved.batchNo).toBe("B-99");
  });
});

describe("resolveOrderCustomer", () => {
  it("resolves a populated customer including missing lastName", () => {
    const resolved = resolveOrderCustomer({
      _id: "cust-1",
      firstName: "LAHORE HOMEO CLINIC",
      lastName: undefined,
      email: "  test@example.com ",
    });

    expect(resolved.isMissing).toBe(false);
    expect(resolved.id).toBe("cust-1");
    expect(resolved.fullName).toBe("LAHORE HOMEO CLINIC");
    expect(resolved.email).toBe("test@example.com");
  });

  it("handles null customerId and bare string IDs safely", () => {
    const fromNull = resolveOrderCustomer(null);
    expect(fromNull.isMissing).toBe(true);
    expect(fromNull.id).toBeNull();
    expect(fromNull.fullName).toBe("Deleted customer");

    const fromString = resolveOrderCustomer("673000000000000000002222");
    expect(fromString.isMissing).toBe(true);
    expect(fromString.id).toBe("673000000000000000002222");
    expect(fromString.fullName).toBe("Deleted customer");
  });
});

describe("getOrderItems and getOrderBalanceSummary", () => {
  it("returns empty array when items is missing or null", () => {
    expect(getOrderItems(null)).toEqual([]);
    expect(getOrderItems({ items: null as unknown as OrderLineItem[] })).toEqual([]);
  });

  it("returns invoiceBalanceSummary only when both previousBalance and netPayable amounts exist", () => {
    expect(getOrderBalanceSummary(makeBaseOrder())).toBeNull();
    expect(
      getOrderBalanceSummary(
        makeBaseOrder({
          invoiceBalanceSummary: {
            previousBalance: {
              amount: undefined as unknown as number,
              sign: "+",
              direction: "customer_owes_us",
              note: "",
            },
            currentOrderBill: {
              amount: 1000,
              sign: "+",
              balanceImpact: 1000,
              note: "",
            },
            netPayable: {
              amount: 1000,
              sign: "+",
              direction: "settled",
              note: "",
            },
            calculation: {
              previousBalance: 0,
              orderImpact: 1000,
              netPayable: 1000,
              expression: "",
            },
            legend: { positive: "", negative: "", zero: "" },
            basis: "as_of_invoice_issue",
          },
        }),
      ),
    ).toBeNull();
  });
});

describe("buildInvoiceFileName", () => {
  it("falls back to Customer when customerId is null and ORD-<LAST6> when invoiceNumber is empty", () => {
    const fileName = buildInvoiceFileName(
      makeBaseOrder({
        customerId: null,
        invoiceNumber: "",
      }),
    );

    expect(fileName).toBe("Saiban Invoice ORD-00ABCD - Customer.pdf");
  });
});

describe("Invoice null-safety and on-demand PDF source contracts", () => {
  const root = process.cwd();

  it("uses resolveOrderItemProduct / resolveOrderCustomer across invoice views", () => {
    const itemsTable = readFileSync(
      path.join(root, "components/admin/orders/order-items-table.tsx"),
      "utf8",
    );
    const printSheet = readFileSync(
      path.join(root, "components/orders/invoice-print-sheet.tsx"),
      "utf8",
    );
    const pdfV2 = readFileSync(
      path.join(root, "components/orders/pdf-v2/order-pdf-v2.tsx"),
      "utf8",
    );
    const customerCard = readFileSync(
      path.join(root, "components/admin/orders/order-customer-card.tsx"),
      "utf8",
    );

    expect(itemsTable).toContain("resolveOrderItemProduct");
    expect(printSheet).toContain("resolveOrderItemProduct");
    expect(printSheet).toContain("resolveOrderCustomer");
    expect(pdfV2).toContain("resolveOrderItemProduct");
    expect(pdfV2).toContain("resolveOrderCustomer");
    expect(customerCard).toContain("resolveOrderCustomer");
  });

  it("generates PDF on demand via pdf(...).toBlob() instead of eager PDFDownloadLink", () => {
    const downloadBtn = readFileSync(
      path.join(root, "components/orders/pdf-v2/pdf-download-button-v2.tsx"),
      "utf8",
    );

    expect(downloadBtn).not.toContain("PDFDownloadLink");
    expect(downloadBtn).toContain(".toBlob()");
    expect(downloadBtn).toContain("URL.createObjectURL");
  });

  it("filters active products and wires soft-delete & restore endpoints", () => {
    expect(isActiveProduct({ isDeleted: false })).toBe(true);
    expect(isActiveProduct({ isDeleted: undefined })).toBe(true);
    expect(isActiveProduct({ isDeleted: true })).toBe(false);
    expect(isActiveProduct(null)).toBe(false);

    const active = filterActiveProducts([
      { _id: "1", isDeleted: false },
      { _id: "2", isDeleted: true },
      { _id: "3" },
    ]);
    expect(active.map((p) => p._id)).toEqual(["1", "3"]);

    const restoreHook = readFileSync(
      path.join(root, "app/api/products/use-restore.ts"),
      "utf8",
    );
    const deleteHook = readFileSync(
      path.join(root, "app/api/products/use-delete.ts"),
      "utf8",
    );
    const orderForm = readFileSync(
      path.join(root, "components/orders/order-form.tsx"),
      "utf8",
    );
    const itemsTable = readFileSync(
      path.join(root, "components/admin/orders/order-items-table.tsx"),
      "utf8",
    );
    const printSheet = readFileSync(
      path.join(root, "components/orders/invoice-print-sheet.tsx"),
      "utf8",
    );
    const pdfV2 = readFileSync(
      path.join(root, "components/orders/pdf-v2/order-pdf-v2.tsx"),
      "utf8",
    );

    expect(restoreHook).toContain("/api/products/${productId}/restore");
    expect(deleteHook).toContain("isDeleted");
    expect(deleteHook).toContain("deletedAt");
    expect(deleteHook).toContain("deletedBy");
    expect(orderForm).toContain("filterActiveProducts");
    expect(itemsTable).toContain("product.isArchived");
    expect(printSheet).toContain("product.isArchived");
    expect(pdfV2).toContain("product.isArchived");
  });
});
