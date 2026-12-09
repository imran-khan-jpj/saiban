import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  classifyExpiry,
  formatExpiryDisplay,
  getExpiryStatus,
  matchesExpiryFilter,
  normalizeExpiryFilter,
  parseExpiryDate,
} from "@/lib/expiry";

const REF_DATE = new Date(2026, 6, 15); // 15-Jul-2026

describe("expiry date parsing and classification", () => {
  it("classifies past DD-MMM-YYYY dates as expired", () => {
    expect(getExpiryStatus("18-Apr-2026", REF_DATE)).toBe("expired");
    expect(getExpiryStatus("07-Jun-2026", REF_DATE)).toBe("expired");
    expect(getExpiryStatus("14-Jul-2026", REF_DATE)).toBe("expired");
  });

  it("classifies today and dates within 90 days (inclusive) as expiring_soon", () => {
    expect(getExpiryStatus("15-Jul-2026", REF_DATE)).toBe("expiring_soon");
    expect(getExpiryStatus("15-Aug-2026", REF_DATE)).toBe("expiring_soon");
    // 15-Jul-2026 + 90 days = 13-Oct-2026
    expect(getExpiryStatus("13-Oct-2026", REF_DATE)).toBe("expiring_soon");
  });

  it("classifies dates more than 90 days out as valid", () => {
    // 15-Jul-2026 + 91 days = 14-Oct-2026
    expect(getExpiryStatus("14-Oct-2026", REF_DATE)).toBe("valid");
    expect(getExpiryStatus("01-Jan-2028", REF_DATE)).toBe("valid");
  });

  it("parses MM/YYYY month-year picker values as end of month", () => {
    const aprilEnd = parseExpiryDate("04/2026");
    expect(aprilEnd?.getFullYear()).toBe(2026);
    expect(aprilEnd?.getMonth()).toBe(3); // April (0-indexed)
    expect(aprilEnd?.getDate()).toBe(30);

    // 06/2026 ends 30-Jun-2026 -> expired on 15-Jul-2026
    expect(getExpiryStatus("06/2026", REF_DATE)).toBe("expired");
    // 07/2026 ends 31-Jul-2026 -> 16 days from 15-Jul-2026 -> expiring_soon
    expect(getExpiryStatus("07/2026", REF_DATE)).toBe("expiring_soon");
    // 12/2026 ends 31-Dec-2026 -> > 90 days -> valid
    expect(getExpiryStatus("12/2026", REF_DATE)).toBe("valid");
  });

  it("parses ISO dates and formats them cleanly for display", () => {
    const result = classifyExpiry("2026-04-18T00:00:00.000Z", REF_DATE);
    expect(result.status).toBe("expired");
    expect(result.displayDate).toBe("18-Apr-2026");
    expect(formatExpiryDisplay("04/2026")).toBe("04/2026");
  });

  it("returns none for empty or invalid expiry values", () => {
    expect(getExpiryStatus(undefined, REF_DATE)).toBe("none");
    expect(getExpiryStatus("", REF_DATE)).toBe("none");
    expect(getExpiryStatus("not-a-date", REF_DATE)).toBe("none");
  });

  it("filters products accurately for all, expired, and expiring_soon", () => {
    expect(matchesExpiryFilter("18-Apr-2026", "all", REF_DATE)).toBe(true);
    expect(matchesExpiryFilter("18-Apr-2026", "expired", REF_DATE)).toBe(true);
    expect(matchesExpiryFilter("18-Apr-2026", "expiring_soon", REF_DATE)).toBe(
      false,
    );

    expect(matchesExpiryFilter("15-Aug-2026", "expired", REF_DATE)).toBe(false);
    expect(matchesExpiryFilter("15-Aug-2026", "expiring_soon", REF_DATE)).toBe(
      true,
    );

    expect(matchesExpiryFilter("01-Jan-2028", "expired", REF_DATE)).toBe(false);
    expect(matchesExpiryFilter("01-Jan-2028", "expiring_soon", REF_DATE)).toBe(
      false,
    );
  });

  it("normalizes URL expiry filter query values safely", () => {
    expect(normalizeExpiryFilter("expired")).toBe("expired");
    expect(normalizeExpiryFilter("expiring_soon")).toBe("expiring_soon");
    expect(normalizeExpiryFilter("all")).toBe("all");
    expect(normalizeExpiryFilter("invalid")).toBe("all");
    expect(normalizeExpiryFilter(null)).toBe("all");
  });

  it("parses MM/YY and DD-MM-YYYY formats", () => {
    expect(getExpiryStatus("04/26", REF_DATE)).toBe("expired");
    expect(getExpiryStatus("08/26", REF_DATE)).toBe("expiring_soon");
    expect(getExpiryStatus("12/28", REF_DATE)).toBe("valid");
    expect(getExpiryStatus("18-04-2026", REF_DATE)).toBe("expired");
  });
});

describe("OrderForm combobox and Dashboard/Products safe expiry wiring", () => {
  it("shows valid expiry dates and warning badges in the OrderForm product dropdown", () => {
    const orderFormSrc = readFileSync(
      path.join(process.cwd(), "components/orders/order-form.tsx"),
      "utf8",
    );
    expect(orderFormSrc).toContain("showValidDate");
    expect(orderFormSrc).toContain("expiry={product.expiry}");
  });

  it("uses backend-safe corpus pagination instead of limit=500 in Dashboard and Products", () => {
    const root = process.cwd();
    const dashboardSrc = readFileSync(
      path.join(root, "components/admin/dashboard/index.tsx"),
      "utf8",
    );
    const productsSrc = readFileSync(
      path.join(root, "components/admin/products/index.tsx"),
      "utf8",
    );

    expect(dashboardSrc).toContain("useGetAllProductsCorpus");
    expect(dashboardSrc).not.toContain("useGetAllProducts(1, 500)");
    expect(productsSrc).toContain("useGetAllProductsCorpus");
    expect(productsSrc).not.toContain("? 500 :");
  });
});
