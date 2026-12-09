import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  getCustomerInitials,
  mapCustomerToBusinessFields,
  stripTrailingCity,
} from "../../lib/customer-utils";

describe("customer-utils", () => {
  describe("mapCustomerToBusinessFields", () => {
    it("moves a legacy city stored in lastName into city without data loss", () => {
      expect(
        mapCustomerToBusinessFields({
          firstName: "ABBAS HOMEO STORE",
          lastName: "khanawal",
          city: "",
        }),
      ).toEqual({
        businessName: "ABBAS HOMEO STORE",
        contactPerson: "",
        city: "khanawal",
      });
    });

    it("combines split business names when lastName is a business suffix", () => {
      expect(
        mapCustomerToBusinessFields({
          firstName: "Al-Shifa",
          lastName: "Clinic",
          city: "Lahore",
        }),
      ).toEqual({
        businessName: "Al-Shifa Clinic",
        contactPerson: "",
        city: "Lahore",
      });

      expect(
        mapCustomerToBusinessFields({
          firstName: "City",
          lastName: "Pharmacy",
          city: "Multan",
        }),
      ).toEqual({
        businessName: "City Pharmacy",
        contactPerson: "",
        city: "Multan",
      });
    });

    it("preserves businessName, contactPerson, and city for standard B2B records", () => {
      expect(
        mapCustomerToBusinessFields({
          firstName: "Abbas Homeo Store",
          lastName: "Dr. Abbas",
          city: "Khanewal",
        }),
      ).toEqual({
        businessName: "Abbas Homeo Store",
        contactPerson: "Dr. Abbas",
        city: "Khanewal",
      });
    });

    it("extracts a trailing known city from firstName when city and lastName are empty", () => {
      expect(
        mapCustomerToBusinessFields({
          firstName: "ABBAS HOMEO STORE khanawal",
          lastName: "",
          city: "",
        }),
      ).toEqual({
        businessName: "ABBAS HOMEO STORE",
        contactPerson: "",
        city: "khanawal",
      });
    });

    it("does not strip a city when it matches the only word in firstName", () => {
      expect(
        mapCustomerToBusinessFields({
          firstName: "Lahore",
          lastName: "",
          city: "",
        }),
      ).toEqual({
        businessName: "Lahore",
        contactPerson: "",
        city: "",
      });
    });
  });

  describe("stripTrailingCity", () => {
    it("strips an explicit custom city at the end of the business name", () => {
      expect(
        stripTrailingCity("Green Valley Clinic, Abbottabad", "Abbottabad"),
      ).toEqual({
        name: "Green Valley Clinic",
        extractedCity: "Abbottabad",
      });
    });

    it("strips multi-word known trailing cities", () => {
      expect(stripTrailingCity("Al-Noor Medical Rahim Yar Khan")).toEqual({
        name: "Al-Noor Medical",
        extractedCity: "Rahim Yar Khan",
      });
    });

    it("does not strip a leading city name", () => {
      expect(stripTrailingCity("Lahore Pharmacy", "Lahore")).toEqual({
        name: "Lahore Pharmacy",
        extractedCity: "",
      });
    });
  });

  describe("getCustomerInitials", () => {
    it("produces AH instead of AK for ABBAS HOMEO STORE khanawal", () => {
      expect(
        getCustomerInitials({
          firstName: "ABBAS HOMEO STORE",
          lastName: "khanawal",
        }),
      ).toBe("AH");

      expect(
        getCustomerInitials({
          firstName: "ABBAS HOMEO STORE khanawal",
        }),
      ).toBe("AH");
    });

    it("uses the first two meaningful words of multi-word business names", () => {
      expect(
        getCustomerInitials({
          firstName: "Al-Shifa",
          lastName: "Clinic",
          city: "Lahore",
        }),
      ).toBe("AC");

      expect(
        getCustomerInitials({
          firstName: "Saiban Pharma",
          lastName: "Dr. Muhammad Ali",
          city: "Lahore",
        }),
      ).toBe("SP");

      expect(
        getCustomerInitials({
          firstName: "Shifa Clinic Lahore",
          city: "Lahore",
        }),
      ).toBe("SC");
    });

    it("ignores non-meaningful leading words like The, M/S, Dr.", () => {
      expect(getCustomerInitials({ firstName: "The Homeo Store" })).toBe("HS");
      expect(getCustomerInitials({ firstName: "M/S Abbas Homeo" })).toBe("AH");
      expect(getCustomerInitials({ firstName: "Dr. Ahmed Clinic" })).toBe("AC");
    });

    it("falls back to first two letters for single-word business names", () => {
      expect(
        getCustomerInitials({
          firstName: "Saiban",
          lastName: "Ahmed",
          city: "Lahore",
        }),
      ).toBe("SA");

      expect(
        getCustomerInitials({
          firstName: "Shifa Lahore",
          city: "Lahore",
        }),
      ).toBe("SH");
    });

    it("returns ? when name is empty", () => {
      expect(getCustomerInitials({ firstName: "   " })).toBe("?");
    });
  });

  describe("Modal ergonomics and form domain wiring", () => {
    it("uses max-h-[85vh] flex flex-col with sticky header, scrollable body, and border-t footer in shared Dialog", () => {
      const dialogSource = fs.readFileSync(
        path.resolve(__dirname, "../../components/ui/dialog.tsx"),
        "utf8",
      );
      expect(dialogSource).toContain("max-h-[85vh]");
      expect(dialogSource).toContain("flex-col");
      expect(dialogSource).toContain("overflow-y-auto");
      expect(dialogSource).toContain("border-t");
      expect(dialogSource).toContain("DialogBody");
    });

    it("disables auto-selecting Product name on Edit product open and applies dir=rtl + font-urdu to Description (Urdu)", () => {
      const productsSource = fs.readFileSync(
        path.resolve(__dirname, "../../components/admin/products/index.tsx"),
        "utf8",
      );
      const productFormSource = fs.readFileSync(
        path.resolve(
          __dirname,
          "../../components/admin/products/product-form.tsx",
        ),
        "utf8",
      );
      expect(productsSource).toContain("onOpenAutoFocus");
      expect(productFormSource).toContain('dir="rtl"');
      expect(productFormSource).toContain("font-urdu");
    });

    it("uses Business / Clinic Name, Contact Person, and City in CustomerForm", () => {
      const customerFormSource = fs.readFileSync(
        path.resolve(
          __dirname,
          "../../components/admin/customers/customer-form.tsx",
        ),
        "utf8",
      );
      expect(customerFormSource).toContain("Business / Clinic Name");
      expect(customerFormSource).toContain("Contact Person");
      expect(customerFormSource).toContain('label="City"');
      expect(customerFormSource).not.toContain('label="First name"');
      expect(customerFormSource).not.toContain('label="Last name"');
    });
  });
});
