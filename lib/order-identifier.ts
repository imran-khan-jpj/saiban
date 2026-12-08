/**
 * Canonical order identifier helpers.
 *
 * Across the application, orders should always be identified by their canonical
 * invoice number (e.g. `INV-2612-0032`). Only when an order genuinely has no
 * `invoiceNumber` (legacy records before invoice numbering was introduced) do
 * we fall back to `#<LAST6>`.
 */

export interface OrderIdentifiable {
  _id?: string | null;
  invoiceNumber?: string | null;
}

export interface LedgerOrderReferenceSource {
  sourceType?: string | null;
  sourceId?: string | { _id?: string | null; invoiceNumber?: string | null } | null;
  invoiceNumber?: string | null;
  orderInvoiceNumber?: string | null;
  order?: { _id?: string | null; invoiceNumber?: string | null } | null;
  note?: string | null;
}

const CANONICAL_INVOICE_REGEX = /\bINV-\d{4}-\d+\b/i;
const MONGO_ID_REGEX = /^[a-f0-9]{24}$/i;

/**
 * Return the canonical display identifier for an order:
 * - `INV-YYMM-XXXX` when `invoiceNumber` is present
 * - `#XXXXXX` fallback when only `_id` is available
 * - `—` when neither is available
 */
export function formatOrderIdentifier(
  order: OrderIdentifiable | null | undefined,
): string {
  const invoiceNumber = order?.invoiceNumber?.trim();
  if (invoiceNumber) {
    return invoiceNumber;
  }

  const id = order?._id?.trim();
  if (id) {
    return `#${id.slice(-6).toUpperCase()}`;
  }

  return "—";
}

/**
 * Extract the MongoDB order ID from a ledger/transaction entry when the entry
 * references an order (`sourceType === "order"`).
 */
export function getLedgerOrderId(
  entry: LedgerOrderReferenceSource | null | undefined,
): string | null {
  if (!entry) return null;
  if (entry.sourceType !== "order") return null;

  if (typeof entry.sourceId === "string") {
    const trimmed = entry.sourceId.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  if (entry.sourceId && typeof entry.sourceId === "object") {
    const id = entry.sourceId._id?.trim();
    if (id) return id;
  }

  const nestedOrderId = entry.order?._id?.trim();
  return nestedOrderId || null;
}

/**
 * Extract a canonical invoice number directly from a ledger/transaction entry
 * without any network lookup (checks explicit fields, populated `sourceId`,
 * `order`, or an `INV-YYMM-XXXX` token inside `note`).
 */
export function extractInlineInvoiceNumber(
  entry: LedgerOrderReferenceSource | null | undefined,
): string | null {
  if (!entry) return null;

  const candidates = [
    entry.invoiceNumber,
    entry.orderInvoiceNumber,
    entry.order?.invoiceNumber,
    typeof entry.sourceId === "object" && entry.sourceId !== null
      ? entry.sourceId.invoiceNumber
      : undefined,
  ];

  for (const candidate of candidates) {
    const trimmed = candidate?.trim();
    if (trimmed) return trimmed;
  }

  if (entry.note) {
    const match = entry.note.match(CANONICAL_INVOICE_REGEX);
    if (match) {
      return match[0].toUpperCase();
    }
  }

  return null;
}

/**
 * Resolve the display reference for a ledger/transaction entry linked to an order.
 * Prefers inline invoice number, then `invoiceByOrderId` lookup, then falls back
 * to `#<LAST6>` only if no invoice number is known.
 */
export function resolveLedgerOrderReference(
  entry: LedgerOrderReferenceSource,
  invoiceByOrderId?: ReadonlyMap<string, string>,
): { orderId: string | null; invoiceNumber: string | null } {
  const orderId = getLedgerOrderId(entry);
  const inline = extractInlineInvoiceNumber(entry);
  if (inline) {
    return { orderId, invoiceNumber: inline };
  }

  if (orderId && invoiceByOrderId) {
    const lookedUp = invoiceByOrderId.get(orderId)?.trim();
    if (lookedUp) {
      return { orderId, invoiceNumber: lookedUp };
    }
  }

  return { orderId, invoiceNumber: null };
}

/**
 * Replace truncated order hashes (e.g. `#50D7A9`) or raw 24-char ObjectIds in a
 * ledger/transaction note with the canonical `INV-YYMM-XXXX` invoice number
 * when we know the entry's order ID and canonical invoice number.
 */
export function normalizeOrderNote(
  note: string | null | undefined,
  orderId: string | null | undefined,
  invoiceNumber: string | null | undefined,
): string {
  const trimmed = (note ?? "").trim();
  if (!trimmed || !invoiceNumber) return trimmed;

  let result = trimmed;
  const cleanId = orderId?.trim();

  if (cleanId && MONGO_ID_REGEX.test(cleanId)) {
    // Replace full ObjectId occurrences
    result = result.replace(new RegExp(cleanId, "gi"), invoiceNumber);

    // Replace truncated `#XXXXXX` hash matching the last 6 chars of the orderId
    const shortHash = cleanId.slice(-6);
    result = result.replace(
      new RegExp(`#${shortHash}\\b`, "gi"),
      invoiceNumber,
    );
  }

  return result;
}

export interface SearchableOrder {
  _id: string;
  invoiceNumber?: string | null;
  customerId?: {
    firstName?: string | null;
    lastName?: string | null;
    email?: string | null;
  } | null;
}

/**
 * Match an order against a search query on `/admin/orders`.
 * Matches canonical `Invoice #`, fallback `#XXXXXX` / `_id`, and customer name
 * (first name, last name, full name) or email — case-insensitively.
 */
export function matchesOrderSearch(
  order: SearchableOrder,
  rawQuery: string,
): boolean {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return true;

  const invoiceNumber = (order.invoiceNumber ?? "").trim().toLowerCase();
  const fallbackId = formatOrderIdentifier(order).toLowerCase();
  const rawId = (order._id ?? "").toLowerCase();

  const firstName = (order.customerId?.firstName ?? "").trim();
  const lastName = (order.customerId?.lastName ?? "").trim();
  const fullName = `${firstName} ${lastName}`.trim().toLowerCase();
  const email = (order.customerId?.email ?? "").trim().toLowerCase();

  return (
    invoiceNumber.includes(query) ||
    fallbackId.includes(query) ||
    rawId.includes(query) ||
    fullName.includes(query) ||
    email.includes(query)
  );
}
