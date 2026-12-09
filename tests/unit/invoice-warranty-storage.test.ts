import { describe, expect, it } from "vitest";
import { DEFAULT_INVOICE_WARRANTY_NOTE } from "@/components/orders/constants";
import {
  formatSavedTimestamp,
  getWarrantyStorageKey,
  loadInvoiceWarrantyNote,
  saveInvoiceWarrantyNote,
} from "@/lib/invoice-warranty-storage";

function createMemoryStorage(initial: Record<string, string> = {}): Storage {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe("invoice-warranty-storage", () => {
  it("falls back to DEFAULT_INVOICE_WARRANTY_NOTE when no note is saved", () => {
    const storage = createMemoryStorage();
    const loaded = loadInvoiceWarrantyNote("order-123", storage);

    expect(loaded).toEqual({
      note: DEFAULT_INVOICE_WARRANTY_NOTE,
      savedAt: null,
      isCustom: false,
    });
  });

  it("saves and reloads a custom warranty note with savedAt timestamp", () => {
    const storage = createMemoryStorage();
    const customText = "Custom warranty terms for batch #42";

    const saveResult = saveInvoiceWarrantyNote("order-123", customText, storage);
    expect(saveResult.ok).toBe(true);
    if (!saveResult.ok) return;

    const loaded = loadInvoiceWarrantyNote("order-123", storage);
    expect(loaded.note).toBe(customText);
    expect(loaded.savedAt).toBe(saveResult.savedAt);
    expect(loaded.isCustom).toBe(true);
  });

  it("preserves an intentionally saved empty string without reverting to default", () => {
    const storage = createMemoryStorage();
    const saveResult = saveInvoiceWarrantyNote("order-empty", "", storage);
    expect(saveResult.ok).toBe(true);

    const loaded = loadInvoiceWarrantyNote("order-empty", storage);
    expect(loaded.note).toBe("");
    expect(loaded.isCustom).toBe(true);
  });

  it("falls back to default when stored JSON is corrupted", () => {
    const storage = createMemoryStorage({
      [getWarrantyStorageKey("order-bad")]: "{not-valid-json",
    });

    const loaded = loadInvoiceWarrantyNote("order-bad", storage);
    expect(loaded.note).toBe(DEFAULT_INVOICE_WARRANTY_NOTE);
    expect(loaded.isCustom).toBe(false);
  });

  it("returns an error result when storage is unavailable", () => {
    const result = saveInvoiceWarrantyNote("order-123", "Some note", null);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("unavailable");
    }
  });

  it("returns an error result when storage.setItem throws", () => {
    const failingStorage = createMemoryStorage();
    failingStorage.setItem = () => {
      throw new Error("QuotaExceededError");
    };

    const result = saveInvoiceWarrantyNote(
      "order-123",
      "Some note",
      failingStorage,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("QuotaExceededError");
    }
  });

  it("formats valid ISO timestamps and returns empty string for invalid ones", () => {
    expect(formatSavedTimestamp("2026-12-09T07:30:00.000Z")).not.toBe("");
    expect(formatSavedTimestamp("not-a-date")).toBe("");
  });
});
