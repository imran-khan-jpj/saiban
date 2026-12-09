import { describe, expect, it } from "vitest";
import {
  CURRENCY_PREFIX,
  formatCurrency,
  formatCurrencyWhole,
  formatLocation,
  formatLocationPart,
  formatProductName,
} from "@/lib/utils";
import {
  resolveStatusBadgeVariant,
  statusBadgeClassName,
  STATUS_BADGE_VARIANT_STYLES,
} from "@/components/common/status-badge";

describe("formatCurrency and formatCurrencyWhole", () => {
  it("uses the single Rs. prefix consistently with two decimal places", () => {
    expect(CURRENCY_PREFIX).toBe("Rs.");
    expect(formatCurrency(18396)).toBe("Rs. 18,396.00");
    expect(formatCurrency("250.5")).toBe("Rs. 250.50");
    expect(formatCurrency(0)).toBe("Rs. 0.00");
    expect(formatCurrency(null)).toBe("Rs. 0.00");
    expect(formatCurrency(-1250.75)).toBe("-Rs. 1,250.75");
  });

  it("formats whole-rupee KPI values with the same Rs. prefix", () => {
    expect(formatCurrencyWhole(10188409.4)).toBe("Rs. 10,188,409");
    expect(formatCurrencyWhole(0)).toBe("Rs. 0");
    expect(formatCurrencyWhole(-499.6)).toBe("-Rs. 500");
  });
});

describe("formatLocation and formatLocationPart", () => {
  it("normalizes inconsistent city and province casing into clean title case", () => {
    expect(
      formatLocation({ city: "OLD CHICHAWATNI", state: "punjab" }),
    ).toBe("Old Chichawatni, Punjab");
    expect(formatLocation({ city: "lahore", state: "PUNJAB" })).toBe(
      "Lahore, Punjab",
    );
  });

  it("preserves known regional acronyms and alphanumeric sector codes", () => {
    expect(
      formatLocation({
        streetAddress: "house 12, sector g-11/3",
        city: "ISLAMABAD",
        state: "ict",
      }),
    ).toBe("House 12, Sector G-11/3, Islamabad, ICT");
    expect(formatLocation({ city: "peshawar", state: "kpk" })).toBe(
      "Peshawar, KPK",
    );
    expect(formatLocation({ city: "d.g. khan", state: "punjab" })).toBe(
      "D.G. Khan, Punjab",
    );
  });

  it("handles empty and whitespace-only values gracefully", () => {
    expect(formatLocationPart("")).toBe("");
    expect(formatLocationPart("   ")).toBe("");
    expect(formatLocationPart(null)).toBe("");
    expect(formatLocation({ city: "  ", state: undefined })).toBe("");
  });
});

describe("formatProductName", () => {
  it("normalizes ALL-CAPS and all-lowercase product names consistently", () => {
    expect(formatProductName("AKINCA 30ML")).toBe("Akinca 30ml");
    expect(formatProductName("alfafit 240ml")).toBe("Alfafit 240ml");
    expect(formatProductName("ALFA-TONIC (SUGAR FREE) 120ML")).toBe(
      "Alfa-Tonic (Sugar Free) 120ml",
    );
  });

  it("preserves homeopathic potencies, SKU codes, and intentional mixed case", () => {
    expect(formatProductName("DR. RECKEWEG R1 22ML")).toBe(
      "Dr. Reckeweg R1 22ml",
    );
    expect(formatProductName("ARNICA MONTANA 200C")).toBe(
      "Arnica Montana 200C",
    );
    expect(formatProductName("BioPlasgen No. 21")).toBe("BioPlasgen No. 21");
  });

  it("handles empty values safely", () => {
    expect(formatProductName("")).toBe("");
    expect(formatProductName(undefined)).toBe("");
  });
});

describe("StatusBadge helpers", () => {
  it("maps domain statuses to unified semantic variants", () => {
    expect(resolveStatusBadgeVariant("completed")).toBe("success");
    expect(resolveStatusBadgeVariant("credit")).toBe("success");
    expect(resolveStatusBadgeVariant("we_owe_customer")).toBe("success");
    expect(resolveStatusBadgeVariant("pending")).toBe("warning");
    expect(resolveStatusBadgeVariant("expiring_soon")).toBe("warning");
    expect(resolveStatusBadgeVariant("cancelled")).toBe("danger");
    expect(resolveStatusBadgeVariant("debit")).toBe("danger");
    expect(resolveStatusBadgeVariant("customer_owes")).toBe("danger");
    expect(resolveStatusBadgeVariant("expired")).toBe("danger");
    expect(resolveStatusBadgeVariant("settled")).toBe("neutral");
    expect(resolveStatusBadgeVariant("unknown")).toBe("neutral");
  });

  it("uses soft tinted backgrounds with subtle borders across all variants", () => {
    for (const variant of Object.keys(
      STATUS_BADGE_VARIANT_STYLES,
    ) as Array<keyof typeof STATUS_BADGE_VARIANT_STYLES>) {
      const classes = statusBadgeClassName(variant);
      expect(classes).toContain("rounded-full");
      expect(classes).toContain("border");
      expect(classes).not.toContain("bg-green-600");
      expect(classes).not.toContain("bg-orange-500");
      expect(classes).not.toContain("bg-red-600");
    }
  });
});
