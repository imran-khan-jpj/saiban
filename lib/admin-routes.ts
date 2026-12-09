export const ADMIN_ROUTES = {
  dashboard: "/admin/dashboard",
  inventory: "/admin/inventory",
  customers: "/admin/customers",
  orders: "/admin/orders",
  ledger: "/admin/ledger",
  account: "/admin/account",
} as const;

export const ADMIN_HOME_PATH = ADMIN_ROUTES.dashboard;

export type AdminNavKey =
  | "dashboard"
  | "inventory"
  | "customers"
  | "orders"
  | "ledger";

export const ADMIN_NAV: ReadonlyArray<{
  key: AdminNavKey;
  title: string;
  url: string;
}> = [
  { key: "dashboard", title: "Dashboard", url: ADMIN_ROUTES.dashboard },
  { key: "inventory", title: "Inventory", url: ADMIN_ROUTES.inventory },
  { key: "customers", title: "Customers", url: ADMIN_ROUTES.customers },
  { key: "orders", title: "Orders", url: ADMIN_ROUTES.orders },
  { key: "ledger", title: "Ledger", url: ADMIN_ROUTES.ledger },
] as const;

/**
 * Rewrites legacy admin URLs so bookmarks and old links keep working after
 * routes were flattened from /admin/v2/* and standardized to /admin/inventory
 * and /admin/ledger.
 */
export function normalizeAdminPath(pathname: string): string {
  let normalized = pathname;

  if (normalized === "/admin/v2" || normalized === "/admin/v2/") {
    return ADMIN_HOME_PATH;
  }

  if (normalized.startsWith("/admin/v2/")) {
    normalized = `/admin${normalized.slice("/admin/v2".length)}`;
  }

  if (normalized === "/admin/products" || normalized === "/admin/products/") {
    return ADMIN_ROUTES.inventory;
  }
  if (normalized.startsWith("/admin/products/")) {
    return `${ADMIN_ROUTES.inventory}${normalized.slice("/admin/products".length)}`;
  }

  const legacyLedgerRecords = normalized.match(
    /^\/admin\/ledgers?\/([^/]+)\/records\/?$/,
  );
  if (legacyLedgerRecords) {
    return `${ADMIN_ROUTES.ledger}/${legacyLedgerRecords[1]}`;
  }

  if (normalized === "/admin/ledgers" || normalized === "/admin/ledgers/") {
    return ADMIN_ROUTES.ledger;
  }
  if (normalized.startsWith("/admin/ledgers/")) {
    return `${ADMIN_ROUTES.ledger}${normalized.slice("/admin/ledgers".length)}`;
  }

  return normalized;
}
