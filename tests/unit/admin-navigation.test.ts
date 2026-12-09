import { describe, expect, it } from "vitest";
import {
  ADMIN_NAV,
  ADMIN_ROUTES,
  normalizeAdminPath,
} from "@/lib/admin-routes";
import {
  buildCustomerDetailHref,
  buildCustomerLedgerHref,
  buildOrderDetailHref,
  resolveCustomerDetailNav,
  resolveCustomerLedgerNav,
  resolveOrderDetailNav,
} from "@/lib/admin-navigation";

describe("admin routes & normalization", () => {
  it("exposes standardized canonical nav titles and URLs", () => {
    expect(ADMIN_NAV.map((item) => [item.title, item.url])).toEqual([
      ["Dashboard", "/admin/dashboard"],
      ["Inventory", "/admin/inventory"],
      ["Customers", "/admin/customers"],
      ["Orders", "/admin/orders"],
      ["Ledger", "/admin/ledger"],
    ]);
  });

  it("normalizes legacy /admin/products and /admin/ledgers routes", () => {
    expect(normalizeAdminPath("/admin/products")).toBe(ADMIN_ROUTES.inventory);
    expect(normalizeAdminPath("/admin/products/")).toBe(ADMIN_ROUTES.inventory);
    expect(normalizeAdminPath("/admin/ledgers")).toBe(ADMIN_ROUTES.ledger);
    expect(normalizeAdminPath("/admin/ledgers/")).toBe(ADMIN_ROUTES.ledger);
    expect(normalizeAdminPath("/admin/ledgers/cust123")).toBe(
      "/admin/ledger/cust123",
    );
    expect(normalizeAdminPath("/admin/ledgers/cust123/records")).toBe(
      "/admin/ledger/cust123",
    );
    expect(normalizeAdminPath("/admin/ledger/cust123/records")).toBe(
      "/admin/ledger/cust123",
    );
  });

  it("normalizes legacy /admin/v2/* routes through canonical targets", () => {
    expect(normalizeAdminPath("/admin/v2")).toBe(ADMIN_ROUTES.dashboard);
    expect(normalizeAdminPath("/admin/v2/products")).toBe(
      ADMIN_ROUTES.inventory,
    );
    expect(normalizeAdminPath("/admin/v2/ledgers")).toBe(ADMIN_ROUTES.ledger);
    expect(normalizeAdminPath("/admin/v2/ledgers/cust42/records")).toBe(
      "/admin/ledger/cust42",
    );
    expect(normalizeAdminPath("/admin/v2/orders/ord1")).toBe(
      "/admin/orders/ord1",
    );
  });

  it("leaves already-canonical admin routes unchanged", () => {
    expect(normalizeAdminPath("/admin/dashboard")).toBe("/admin/dashboard");
    expect(normalizeAdminPath("/admin/inventory")).toBe("/admin/inventory");
    expect(normalizeAdminPath("/admin/customers/abc")).toBe(
      "/admin/customers/abc",
    );
    expect(normalizeAdminPath("/admin/orders/ord1")).toBe("/admin/orders/ord1");
    expect(normalizeAdminPath("/admin/ledger")).toBe("/admin/ledger");
    expect(normalizeAdminPath("/admin/ledger/cust1")).toBe(
      "/admin/ledger/cust1",
    );
  });
});

describe("contextual detail navigation", () => {
  it("falls back to All customers on direct navigation", () => {
    const nav = resolveCustomerDetailNav(new URLSearchParams(), "Acme Pharmacy");
    expect(nav.backHref).toBe("/admin/customers");
    expect(nav.backLabel).toBe("All customers");
    expect(nav.breadcrumbs).toEqual([
      { label: "Customers", href: "/admin/customers" },
      { label: "Acme Pharmacy" },
    ]);
  });

  it("preserves Orders context when navigating from /admin/orders", () => {
    const href = buildCustomerDetailHref("cust_1", { from: "orders" });
    expect(href).toBe("/admin/customers/cust_1?from=orders");

    const params = new URLSearchParams(href.split("?")[1]);
    const nav = resolveCustomerDetailNav(params, "Acme Pharmacy");
    expect(nav.backHref).toBe("/admin/orders");
    expect(nav.backLabel).toBe("Back to Orders");
    expect(nav.breadcrumbs).toEqual([
      { label: "Orders", href: "/admin/orders" },
      { label: "Acme Pharmacy" },
    ]);
  });

  it("preserves specific Order context when navigating from /admin/orders/[id]", () => {
    const href = buildCustomerDetailHref("cust_1", {
      from: "order",
      orderId: "ord_9",
      orderLabel: "INV-0009",
    });
    const params = new URLSearchParams(href.split("?")[1]);
    const nav = resolveCustomerDetailNav(params, "Acme Pharmacy");

    expect(nav.backHref).toBe("/admin/orders/ord_9");
    expect(nav.backLabel).toBe("Back to Order INV-0009");
    expect(nav.breadcrumbs).toEqual([
      { label: "Orders", href: "/admin/orders" },
      { label: "Order INV-0009", href: "/admin/orders/ord_9" },
      { label: "Acme Pharmacy" },
    ]);
  });

  it("ignores unsafe or unknown query params and falls back cleanly", () => {
    const unsafe = new URLSearchParams("from=order&orderId=../evil");
    const nav = resolveCustomerDetailNav(unsafe, "Acme Pharmacy");
    expect(nav.backHref).toBe("/admin/orders");
    expect(nav.backLabel).toBe("Back to Orders");

    const unknown = new URLSearchParams("from=https://evil.example");
    const fallback = resolveCustomerDetailNav(unknown, "Acme Pharmacy");
    expect(fallback.backHref).toBe("/admin/customers");
    expect(fallback.backLabel).toBe("All customers");
  });

  it("resolves Order detail navigation for direct and contextual entry points", () => {
    const direct = resolveOrderDetailNav(
      new URLSearchParams(),
      "Order INV-0042",
    );
    expect(direct.backHref).toBe("/admin/orders");
    expect(direct.backLabel).toBe("All orders");
    expect(direct.breadcrumbs).toEqual([
      { label: "Orders", href: "/admin/orders" },
      { label: "Order INV-0042" },
    ]);

    const fromCustomerHref = buildOrderDetailHref("ord_42", {
      from: "customer",
      customerId: "cust_7",
      customerName: "Acme Pharmacy",
    });
    const fromCustomer = resolveOrderDetailNav(
      new URLSearchParams(fromCustomerHref.split("?")[1]),
      "Order INV-0042",
    );
    expect(fromCustomer.backHref).toBe("/admin/customers/cust_7");
    expect(fromCustomer.backLabel).toBe("Back to Acme Pharmacy");
    expect(fromCustomer.breadcrumbs).toEqual([
      { label: "Customers", href: "/admin/customers" },
      { label: "Acme Pharmacy", href: "/admin/customers/cust_7" },
      { label: "Order INV-0042" },
    ]);

    const fromLedgerHref = buildOrderDetailHref("ord_42", { from: "ledger" });
    const fromLedger = resolveOrderDetailNav(
      new URLSearchParams(fromLedgerHref.split("?")[1]),
      "Order INV-0042",
    );
    expect(fromLedger.backHref).toBe("/admin/ledger");
    expect(fromLedger.backLabel).toBe("Back to Ledger");
    expect(fromLedger.breadcrumbs).toEqual([
      { label: "Ledger", href: "/admin/ledger" },
      { label: "Order INV-0042" },
    ]);
  });

  it("builds canonical customer ledger href and breadcrumb context", () => {
    expect(buildCustomerLedgerHref("cust_7")).toBe("/admin/ledger/cust_7");
    expect(resolveCustomerLedgerNav("Acme Pharmacy")).toEqual({
      backHref: "/admin/ledger",
      backLabel: "Back to Ledger",
      breadcrumbs: [
        { label: "Ledger", href: "/admin/ledger" },
        { label: "Acme Pharmacy" },
      ],
    });
  });
});
