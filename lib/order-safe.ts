import type {
  Order,
  OrderInvoiceBalanceSummary,
  OrderLineItem,
} from "@/app/api/orders/use-get-all";
import { formatProductName, type ApiCurrencyAmount } from "@/lib/utils";

export interface ResolvedOrderCustomer {
  id: string | null;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  streetAddress: string;
  city: string;
  state: string;
  isMissing: boolean;
}

export interface ResolvedOrderItemProduct {
  id: string | null;
  name: string;
  size: string;
  packType: string;
  packing: string;
  batchNo: string;
  mfg: string;
  expiry: string;
  purchasePrice?: ApiCurrencyAmount;
  /** True when the product is soft-deleted (`isDeleted: true`) or missing. */
  isDeleted: boolean;
  /** True when the product is soft-deleted (`isDeleted: true`) with preserved details. */
  isArchived: boolean;
  /** True when `productId` is null/unpopulated and no catalog record is present. */
  isMissing: boolean;
  deletedAt: string | null;
}

/**
 * Returns true if a product is active (not soft-deleted).
 */
export function isActiveProduct(
  product: { isDeleted?: boolean | null } | null | undefined,
): boolean {
  return Boolean(product) && product?.isDeleted !== true;
}

/**
 * Filters out soft-deleted (`isDeleted: true`) products from an array.
 */
export function filterActiveProducts<
  T extends { isDeleted?: boolean | null },
>(products: T[] | null | undefined): T[] {
  if (!Array.isArray(products)) return [];
  return products.filter((product) => isActiveProduct(product));
}

/**
 * Safely resolve an order's `customerId` whether populated, unpopulated string ID,
 * or `null`/`undefined` (e.g. deleted customer).
 */
export function resolveOrderCustomer(
  customerId: Order["customerId"] | undefined,
): ResolvedOrderCustomer {
  if (typeof customerId === "object" && customerId !== null) {
    const id = customerId._id?.trim() || null;
    const firstName = customerId.firstName?.trim() ?? "";
    const lastName = customerId.lastName?.trim() ?? "";
    const fullName = `${firstName} ${lastName}`.trim() || "Deleted customer";

    return {
      id,
      firstName,
      lastName,
      fullName,
      email: customerId.email?.trim() ?? "",
      phoneNumber: customerId.phoneNumber?.trim() ?? "",
      streetAddress: customerId.streetAddress?.trim() ?? "",
      city: customerId.city?.trim() ?? "",
      state: customerId.state?.trim() ?? "",
      isMissing: !firstName && !lastName,
    };
  }

  const rawId = typeof customerId === "string" ? customerId.trim() || null : null;

  return {
    id: rawId,
    firstName: "Deleted customer",
    lastName: "",
    fullName: "Deleted customer",
    email: "",
    phoneNumber: "",
    streetAddress: "",
    city: "",
    state: "",
    isMissing: true,
  };
}

/**
 * Safely resolve a line item's `productId` whether populated, unpopulated string ID,
 * or `null`/`undefined` (e.g. product deleted from catalog after order creation).
 */
export function resolveOrderItemProduct(
  item: OrderLineItem,
): ResolvedOrderItemProduct {
  const rawProduct = item.productId;

  if (typeof rawProduct === "object" && rawProduct !== null) {
    const id = rawProduct._id?.trim() || null;
    const rawName = rawProduct.name ?? item.productName;
    const hasName = Boolean(rawName?.trim());
    const isMissing = !hasName;
    const isArchived = rawProduct.isDeleted === true && !isMissing;
    const name = formatProductName(rawName) || "Deleted product";
    const size = rawProduct.size != null ? String(rawProduct.size) : "";
    const packType = rawProduct.packType?.trim() ?? "";
    const packing = `${size} ${packType}`.trim();

    return {
      id,
      name,
      size,
      packType,
      packing,
      batchNo: rawProduct.batchNo?.trim() || item.batchNo?.trim() || "",
      mfg: rawProduct.mfg?.trim() || item.mfg?.trim() || "",
      expiry: rawProduct.expiry?.trim() || item.expiry?.trim() || "",
      purchasePrice: rawProduct.purchasePrice,
      isDeleted: isArchived || isMissing,
      isArchived,
      isMissing,
      deletedAt: rawProduct.deletedAt ?? null,
    };
  }

  const id = typeof rawProduct === "string" ? rawProduct.trim() || null : null;
  const fallbackName = formatProductName(item.productName) || "Deleted product";
  const size = item.productSize != null ? String(item.productSize) : "";
  const packType = item.productPackType?.trim() ?? "";
  const packing = `${size} ${packType}`.trim();

  return {
    id,
    name: fallbackName,
    size,
    packType,
    packing,
    batchNo: item.batchNo?.trim() ?? "",
    mfg: item.mfg?.trim() ?? "",
    expiry: item.expiry?.trim() ?? "",
    purchasePrice: undefined,
    isDeleted: true,
    isArchived: false,
    isMissing: true,
    deletedAt: null,
  };
}

/**
 * Safely return an order's line items array.
 */
export function getOrderItems(
  order: Pick<Order, "items"> | null | undefined,
): OrderLineItem[] {
  return Array.isArray(order?.items) ? order.items : [];
}

/**
 * Return `invoiceBalanceSummary` only when both `previousBalance.amount` and
 * `netPayable.amount` are present, preventing render crashes on partial payloads.
 */
export function getOrderBalanceSummary(
  order: Pick<Order, "invoiceBalanceSummary"> | null | undefined,
): OrderInvoiceBalanceSummary | null {
  const summary = order?.invoiceBalanceSummary;
  if (
    !summary ||
    summary.previousBalance?.amount == null ||
    summary.netPayable?.amount == null
  ) {
    return null;
  }
  return summary;
}
