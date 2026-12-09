import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { formatDate } from "@/lib/utils";

dayjs.extend(customParseFormat);

export type ExpiryStatus = "expired" | "expiring_soon" | "valid" | "none";
export type ExpiryFilter = "all" | "expired" | "expiring_soon";

/** Threshold (in days, inclusive) for flagging a medicine as expiring soon. */
export const EXPIRING_SOON_DAYS = 90;

const MONTH_YEAR_SLASH_OR_DASH = /^(\d{1,2})[/-](\d{2}|\d{4})$/;
const YEAR_MONTH_SLASH_OR_DASH = /^(\d{4})[/-](\d{1,2})$/;
const ISO_DATE_PREFIX = /^\d{4}-\d{2}-\d{2}/;

/**
 * Parse a medicine expiry string into a local Date.
 *
 * Supports:
 * - Month/year formats from MonthYearPicker (`MM/YYYY`, `MM-YYYY`, `YYYY-MM`, `MMM YYYY`, `MMM-YYYY`),
 *   interpreted as the last day of that month (standard pharmaceutical convention).
 * - Explicit day formats (`DD-MMM-YYYY`, `D-MMM-YYYY`, `DD MMM YYYY`, `YYYY-MM-DD`, `DD/MM/YYYY`).
 * - Full ISO-8601 timestamps.
 */
export function parseExpiryDate(expiry?: string | null): Date | null {
  if (!expiry) return null;
  const raw = expiry.trim();
  if (!raw) return null;

  // MM/YYYY, MM-YYYY, MM/YY, or MM-YY -> end of month
  const mmYyyy = raw.match(MONTH_YEAR_SLASH_OR_DASH);
  if (mmYyyy) {
    const month = Number(mmYyyy[1]);
    const rawYear = mmYyyy[2];
    const year = rawYear.length === 2 ? 2000 + Number(rawYear) : Number(rawYear);
    if (month >= 1 && month <= 12) {
      return new Date(year, month, 0); // day 0 of next month = last day of `month`
    }
    return null;
  }

  // YYYY-MM or YYYY/MM -> end of month
  const yyyyMm = raw.match(YEAR_MONTH_SLASH_OR_DASH);
  if (yyyyMm) {
    const year = Number(yyyyMm[1]);
    const month = Number(yyyyMm[2]);
    if (month >= 1 && month <= 12) {
      return new Date(year, month, 0);
    }
    return null;
  }

  // Named month + year (e.g. "Apr 2026", "Apr-2026", "April 2026") -> end of month
  const namedMonthYear = dayjs(
    raw,
    ["MMM YYYY", "MMM-YYYY", "MMMM YYYY", "MMMM-YYYY"],
    true,
  );
  if (namedMonthYear.isValid()) {
    return namedMonthYear.endOf("month").toDate();
  }

  // Explicit full dates
  const explicitDate = dayjs(
    raw,
    [
      "DD-MMM-YYYY",
      "D-MMM-YYYY",
      "DD MMM YYYY",
      "D MMM YYYY",
      "YYYY-MM-DD",
      "DD/MM/YYYY",
      "D/M/YYYY",
      "DD-MM-YYYY",
      "D-M-YYYY",
    ],
    true,
  );
  if (explicitDate.isValid()) {
    return explicitDate.toDate();
  }

  // Fallback for ISO timestamps
  if (ISO_DATE_PREFIX.test(raw)) {
    const iso = dayjs(raw);
    if (iso.isValid()) return iso.toDate();
  }

  return null;
}

export interface ExpiryClassification {
  status: ExpiryStatus;
  date: Date | null;
  daysUntilExpiry: number | null;
  displayDate: string | null;
}

/**
 * Format an expiry string cleanly for display.
 * ISO date strings are formatted as `DD-MMM-YYYY`; already human-readable
 * strings (e.g. `18-Apr-2026`, `04/2026`) are preserved as-is.
 */
export function formatExpiryDisplay(expiry?: string | null): string | null {
  if (!expiry) return null;
  const raw = expiry.trim();
  if (!raw) return null;
  if (ISO_DATE_PREFIX.test(raw)) {
    const parsed = parseExpiryDate(raw);
    if (parsed) return formatDate(parsed);
  }
  return raw;
}

/**
 * Classify a medicine expiry date relative to `referenceDate` (defaults to today):
 * - `expired`: date < today
 * - `expiring_soon`: today <= date <= today + 90 days
 * - `valid`: date > today + 90 days
 * - `none`: missing or unparseable expiry date
 */
export function classifyExpiry(
  expiry?: string | null,
  referenceDate: Date = new Date(),
): ExpiryClassification {
  const displayDate = formatExpiryDisplay(expiry);
  const date = parseExpiryDate(expiry);
  if (!date) {
    return {
      status: "none",
      date: null,
      daysUntilExpiry: null,
      displayDate,
    };
  }

  const today = dayjs(referenceDate).startOf("day");
  const expiryDay = dayjs(date).startOf("day");
  const daysUntilExpiry = expiryDay.diff(today, "day");

  if (daysUntilExpiry < 0) {
    return { status: "expired", date, daysUntilExpiry, displayDate };
  }
  if (daysUntilExpiry <= EXPIRING_SOON_DAYS) {
    return { status: "expiring_soon", date, daysUntilExpiry, displayDate };
  }
  return { status: "valid", date, daysUntilExpiry, displayDate };
}

export function getExpiryStatus(
  expiry?: string | null,
  referenceDate: Date = new Date(),
): ExpiryStatus {
  return classifyExpiry(expiry, referenceDate).status;
}

export function matchesExpiryFilter(
  expiry: string | null | undefined,
  filter: ExpiryFilter,
  referenceDate: Date = new Date(),
): boolean {
  if (filter === "all") return true;
  const status = getExpiryStatus(expiry, referenceDate);
  if (filter === "expired") return status === "expired";
  if (filter === "expiring_soon") return status === "expiring_soon";
  return true;
}

export function normalizeExpiryFilter(value?: string | null): ExpiryFilter {
  if (value === "expired" || value === "expiring_soon") return value;
  return "all";
}
