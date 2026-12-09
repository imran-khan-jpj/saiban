import { ADMIN_ROUTES } from "@/lib/admin-routes";

export interface BreadcrumbTrailItem {
  label: string;
  href?: string;
}

export interface DetailNavigationContext {
  backHref: string;
  backLabel: string;
  breadcrumbs: BreadcrumbTrailItem[];
}

export type CustomerDetailOrigin =
  | { from: "orders" }
  | { from: "order"; orderId: string; orderLabel?: string }
  | { from: "ledger"; ledgerCustomerId?: string }
  | { from: "dashboard" };

export type OrderDetailOrigin =
  | { from: "customer"; customerId: string; customerName?: string }
  | { from: "ledger"; customerId?: string; customerName?: string }
  | { from: "dashboard" };

const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

function sanitizeId(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return SAFE_ID_PATTERN.test(trimmed) ? trimmed : null;
}

function sanitizeLabel(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed.slice(0, 80) : null;
}

export function buildCustomerDetailHref(
  customerId: string,
  origin?: CustomerDetailOrigin,
): string {
  const base = `${ADMIN_ROUTES.customers}/${customerId}`;
  if (!origin) return base;

  const params = new URLSearchParams();
  params.set("from", origin.from);

  if (origin.from === "order") {
    params.set("orderId", origin.orderId);
    if (origin.orderLabel) {
      params.set("orderLabel", origin.orderLabel);
    }
  } else if (origin.from === "ledger" && origin.ledgerCustomerId) {
    params.set("ledgerCustomerId", origin.ledgerCustomerId);
  }

  return `${base}?${params.toString()}`;
}

export function buildOrderDetailHref(
  orderId: string,
  origin?: OrderDetailOrigin,
): string {
  const base = `${ADMIN_ROUTES.orders}/${orderId}`;
  if (!origin) return base;

  const params = new URLSearchParams();
  params.set("from", origin.from);

  if (origin.from === "customer") {
    params.set("customerId", origin.customerId);
    if (origin.customerName) {
      params.set("customerName", origin.customerName);
    }
  } else if (origin.from === "ledger") {
    if (origin.customerId) {
      params.set("customerId", origin.customerId);
    }
    if (origin.customerName) {
      params.set("customerName", origin.customerName);
    }
  }

  return `${base}?${params.toString()}`;
}

export function buildCustomerLedgerHref(customerId: string): string {
  return `${ADMIN_ROUTES.ledger}/${customerId}`;
}

export function resolveCustomerDetailNav(
  searchParams: Pick<URLSearchParams, "get">,
  currentLabel: string,
): DetailNavigationContext {
  const from = searchParams.get("from");

  if (from === "orders") {
    return {
      backHref: ADMIN_ROUTES.orders,
      backLabel: "Back to Orders",
      breadcrumbs: [
        { label: "Orders", href: ADMIN_ROUTES.orders },
        { label: currentLabel },
      ],
    };
  }

  if (from === "order") {
    const orderId = sanitizeId(searchParams.get("orderId"));
    const orderLabel = sanitizeLabel(searchParams.get("orderLabel"));
    if (orderId) {
      const orderHref = `${ADMIN_ROUTES.orders}/${orderId}`;
      const crumbLabel = orderLabel ? `Order ${orderLabel}` : "Order details";
      return {
        backHref: orderHref,
        backLabel: orderLabel ? `Back to Order ${orderLabel}` : "Back to Order",
        breadcrumbs: [
          { label: "Orders", href: ADMIN_ROUTES.orders },
          { label: crumbLabel, href: orderHref },
          { label: currentLabel },
        ],
      };
    }

    return {
      backHref: ADMIN_ROUTES.orders,
      backLabel: "Back to Orders",
      breadcrumbs: [
        { label: "Orders", href: ADMIN_ROUTES.orders },
        { label: currentLabel },
      ],
    };
  }

  if (from === "ledger") {
    const ledgerCustomerId = sanitizeId(searchParams.get("ledgerCustomerId"));
    if (ledgerCustomerId) {
      const ledgerHref = `${ADMIN_ROUTES.ledger}/${ledgerCustomerId}`;
      return {
        backHref: ledgerHref,
        backLabel: "Back to Ledger",
        breadcrumbs: [
          { label: "Ledger", href: ADMIN_ROUTES.ledger },
          { label: "Customer ledger", href: ledgerHref },
          { label: currentLabel },
        ],
      };
    }

    return {
      backHref: ADMIN_ROUTES.ledger,
      backLabel: "Back to Ledger",
      breadcrumbs: [
        { label: "Ledger", href: ADMIN_ROUTES.ledger },
        { label: currentLabel },
      ],
    };
  }

  if (from === "dashboard") {
    return {
      backHref: ADMIN_ROUTES.dashboard,
      backLabel: "Back to Dashboard",
      breadcrumbs: [
        { label: "Dashboard", href: ADMIN_ROUTES.dashboard },
        { label: currentLabel },
      ],
    };
  }

  return {
    backHref: ADMIN_ROUTES.customers,
    backLabel: "All customers",
    breadcrumbs: [
      { label: "Customers", href: ADMIN_ROUTES.customers },
      { label: currentLabel },
    ],
  };
}

export function resolveOrderDetailNav(
  searchParams: Pick<URLSearchParams, "get">,
  currentLabel: string,
): DetailNavigationContext {
  const from = searchParams.get("from");

  if (from === "customer") {
    const customerId = sanitizeId(searchParams.get("customerId"));
    const customerName = sanitizeLabel(searchParams.get("customerName"));
    if (customerId) {
      const customerHref = `${ADMIN_ROUTES.customers}/${customerId}`;
      return {
        backHref: customerHref,
        backLabel: customerName ? `Back to ${customerName}` : "Back to Customer",
        breadcrumbs: [
          { label: "Customers", href: ADMIN_ROUTES.customers },
          { label: customerName ?? "Customer", href: customerHref },
          { label: currentLabel },
        ],
      };
    }
  }

  if (from === "ledger") {
    const customerId = sanitizeId(searchParams.get("customerId"));
    const customerName = sanitizeLabel(searchParams.get("customerName"));
    if (customerId) {
      const ledgerHref = `${ADMIN_ROUTES.ledger}/${customerId}`;
      return {
        backHref: ledgerHref,
        backLabel: "Back to Ledger",
        breadcrumbs: [
          { label: "Ledger", href: ADMIN_ROUTES.ledger },
          { label: customerName ?? "Customer ledger", href: ledgerHref },
          { label: currentLabel },
        ],
      };
    }

    return {
      backHref: ADMIN_ROUTES.ledger,
      backLabel: "Back to Ledger",
      breadcrumbs: [
        { label: "Ledger", href: ADMIN_ROUTES.ledger },
        { label: currentLabel },
      ],
    };
  }

  if (from === "dashboard") {
    return {
      backHref: ADMIN_ROUTES.dashboard,
      backLabel: "Back to Dashboard",
      breadcrumbs: [
        { label: "Dashboard", href: ADMIN_ROUTES.dashboard },
        { label: currentLabel },
      ],
    };
  }

  return {
    backHref: ADMIN_ROUTES.orders,
    backLabel: "All orders",
    breadcrumbs: [
      { label: "Orders", href: ADMIN_ROUTES.orders },
      { label: currentLabel },
    ],
  };
}

export function resolveCustomerLedgerNav(
  currentLabel: string,
): DetailNavigationContext {
  return {
    backHref: ADMIN_ROUTES.ledger,
    backLabel: "Back to Ledger",
    breadcrumbs: [
      { label: "Ledger", href: ADMIN_ROUTES.ledger },
      { label: currentLabel },
    ],
  };
}
