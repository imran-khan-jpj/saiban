import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";

dayjs.extend(customParseFormat);

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format a date string or Date object using dayjs
 * @param date - Date string or Date object
 * @param format - Format string (default: "MMM D, YYYY")
 * @returns Formatted date string
 */
export function formatDate(
  date: string | Date,
  format: string = "DD-MMM-YYYY",
): string {
  return dayjs(date).format(format);
}

/**
 * Format a date to relative time (e.g., "2 hours ago")
 * @param date - Date string or Date object
 * @returns Relative time string
 */
export function formatRelativeTime(date: string | Date): string {
  const now = dayjs();
  const target = dayjs(date);
  const diffInDays = now.diff(target, "day");

  if (diffInDays === 0) {
    return "Today";
  } else if (diffInDays === 1) {
    return "Yesterday";
  } else if (diffInDays < 7) {
    return `${diffInDays} days ago`;
  } else {
    return formatDate(date);
  }
}

/**
 * Monetary values from the API may be numbers or decimal strings.
 */
export type CurrencyAmount = number | string | null | undefined;

/** Monetary field as returned by the API (always present). */
export type ApiCurrencyAmount = number | string;

/**
 * Parse API or form currency values into a finite number (2 decimal places).
 */
export function parseCurrency(amount: CurrencyAmount): number {
  if (amount == null || amount === "") return 0;

  const numeric =
    typeof amount === "number"
      ? amount
      : parseFloat(String(amount).replace(/,/g, ""));

  if (!Number.isFinite(numeric)) return 0;
  return roundCurrency(numeric);
}

/**
 * Format a number with comma separators for better readability
 * @param amount - Number or string to format
 * @returns Formatted number string with commas (e.g., "1,000" or "1,000,000")
 */
export function formatAmount(amount: CurrencyAmount): string {
  const num = parseCurrency(amount);
  return num.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Sanitize currency input to digits and at most two decimal places.
 */
export function sanitizeCurrencyInput(value: string): string {
  const cleaned = value
    .replace(/[^0-9.]/g, "")
    .replace(/(\..*)\./g, "$1");

  if (!cleaned.includes(".")) {
    return cleaned;
  }

  const [whole, fraction = ""] = cleaned.split(".");
  return `${whole}.${fraction.slice(0, 2)}`;
}

/**
 * Round a currency amount to two decimal places.
 */
export function roundCurrency(amount: number): number {
  return Math.round(amount * 100) / 100;
}

/**
 * Profit = revenue − cost (rounded to 2 decimals).
 */
export function getProfit(revenue: CurrencyAmount, cost: CurrencyAmount): number {
  return roundCurrency(parseCurrency(revenue) - parseCurrency(cost));
}

/**
 * Gross margin as a percentage of revenue: (revenue − cost) / revenue × 100.
 * Returns 0 when revenue is 0 to avoid divide-by-zero noise.
 */
export function getMarginPercent(
  revenue: CurrencyAmount,
  cost: CurrencyAmount,
): number {
  const rev = parseCurrency(revenue);
  if (rev <= 0) return 0;
  return roundCurrency((getProfit(rev, cost) / rev) * 100);
}

/**
 * Format a margin/percentage value (e.g. "32.5%"). Accepts a pre-computed percent.
 */
export function formatPercent(value: number): string {
  return `${roundCurrency(value).toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  })}%`;
}

/**
 * Single source of truth for the display currency prefix across the admin panel.
 */
export const CURRENCY_PREFIX = "Rs.";

/**
 * Format a number as currency with a consistent `Rs.` prefix and 2 decimal places.
 * @param amount - Number or decimal string from API/forms
 * @returns Formatted currency string (e.g., "Rs. 1,000.00" or "-Rs. 250.50")
 */
export function formatCurrency(amount: CurrencyAmount): string {
  const num = parseCurrency(amount);
  const sign = num < 0 ? "-" : "";
  return `${sign}${CURRENCY_PREFIX} ${formatAmount(Math.abs(num))}`;
}

/**
 * Format a number as currency rounded to whole rupees (no decimals) with the
 * consistent `Rs.` prefix.
 * @param amount - Number or decimal string from API/forms
 * @returns Formatted currency string (e.g., "Rs. 10,188,409")
 */
export function formatCurrencyWhole(amount: CurrencyAmount): string {
  const rounded = Math.round(parseCurrency(amount)) || 0;
  const sign = rounded < 0 ? "-" : "";
  const formatted = Math.abs(rounded).toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  return `${sign}${CURRENCY_PREFIX} ${formatted}`;
}

/**
 * Format date for input display (DD-MMM-YYYY format)
 * @param date - Date string in YYYY-MM-DD format or empty string
 * @returns Formatted date string (e.g., "01-Jan-2025") or empty string
 */
export function formatDateForInput(date: string): string {
  if (!date) return "";
  return dayjs(date).format("DD-MMM-YYYY");
}

/**
 * Parse display date format to API format (YYYY-MM-DD)
 * @param date - Date string in DD-MMM-YYYY format
 * @returns Date string in YYYY-MM-DD format or empty string
 */
export function parseDateFromInput(date: string): string {
  if (!date) return "";
  const parsed = dayjs(date, "DD-MMM-YYYY");
  return parsed.isValid() ? parsed.format("YYYY-MM-DD") : "";
}

const LOCATION_ACRONYMS = new Set([
  "KPK",
  "ICT",
  "AJK",
  "GB",
  "DHA",
  "PWD",
  "GT",
  "II",
  "III",
  "IV",
  "VI",
  "VII",
  "VIII",
  "IX",
]);

function capitalizeLocationSegment(segment: string): string {
  if (!segment) return segment;
  const upper = segment.toUpperCase();
  if (LOCATION_ACRONYMS.has(upper)) return upper;
  if (/\d/.test(segment)) {
    return segment.replace(/[a-zA-Z]+/g, (letters) => letters.toUpperCase());
  }
  return segment.charAt(0).toUpperCase() + segment.slice(1).toLowerCase();
}

/**
 * Normalize a single location field (city, province/state, or street address)
 * into clean title case on render without mutating stored values.
 */
export function formatLocationPart(value?: string | null): string {
  if (!value) return "";
  const trimmed = value.trim().replace(/\s+/g, " ");
  if (!trimmed) return "";

  return trimmed
    .split(" ")
    .map((word) =>
      word
        .split(/([-/.])/)
        .map((part) =>
          /^[-/.]$/.test(part) ? part : capitalizeLocationSegment(part),
        )
        .join(""),
    )
    .join(" ");
}

/**
 * Format an address or `City, Province` location string with clean title-casing
 * on render without mutating stored raw values.
 */
export function formatLocation(location: {
  streetAddress?: string | null;
  city?: string | null;
  state?: string | null;
}): string {
  return [
    formatLocationPart(location.streetAddress),
    formatLocationPart(location.city),
    formatLocationPart(location.state),
  ]
    .filter(Boolean)
    .join(", ");
}

const METRIC_UNIT_RE =
  /^(\d+(?:\.\d+)?)(ml|mg|gm|g|kg|l|mcg|iu|tab|tabs|cap|caps)$/i;
const POTENCY_OR_CODE_RE =
  /^(?:(\d+(?:\.\d+)?)(x|c|m|lm|cm)|([a-z]{1,2})(\d+))$/i;

function formatProductToken(token: string): string {
  if (!token) return token;

  const metricMatch = token.match(METRIC_UNIT_RE);
  if (metricMatch) {
    return `${metricMatch[1]}${metricMatch[2].toLowerCase()}`;
  }

  if (POTENCY_OR_CODE_RE.test(token)) {
    return token.toUpperCase();
  }

  const upper = token.toUpperCase();
  if (upper === "Q" || upper === "CM" || upper === "LM") {
    return upper;
  }

  const isAllUpper =
    token === token.toUpperCase() && token !== token.toLowerCase();
  const isAllLower =
    token === token.toLowerCase() && token !== token.toUpperCase();
  if (!isAllUpper && !isAllLower) {
    return token;
  }

  return token.charAt(0).toUpperCase() + token.slice(1).toLowerCase();
}

/**
 * Normalize a product name on render for consistent display casing without
 * mutating stored raw values (e.g. "AKINCA 30ML" -> "Akinca 30ml").
 */
export function formatProductName(name?: string | null): string {
  if (!name) return "";
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (!trimmed) return "";

  return trimmed
    .split(" ")
    .map((word) =>
      word
        .split(/([-/.()])/)
        .map((part) =>
          /^[-/.()]$/.test(part) ? part : formatProductToken(part),
        )
        .join(""),
    )
    .join(" ");
}
