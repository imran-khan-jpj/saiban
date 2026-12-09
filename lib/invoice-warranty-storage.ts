import { DEFAULT_INVOICE_WARRANTY_NOTE } from "@/components/orders/constants";

const STORAGE_KEY_PREFIX = "saiban:invoice-warranty:";

export interface StoredWarrantyNote {
  note: string;
  savedAt: string;
}

export interface LoadedWarrantyNote {
  note: string;
  savedAt: string | null;
  isCustom: boolean;
}

export type SaveWarrantyNoteResult =
  | { ok: true; savedAt: string }
  | { ok: false; error: string };

export function getWarrantyStorageKey(orderId: string): string {
  return `${STORAGE_KEY_PREFIX}${orderId}`;
}

function resolveStorage(storage?: Storage | null): Storage | null {
  if (storage !== undefined) {
    return storage;
  }
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadInvoiceWarrantyNote(
  orderId: string,
  storage?: Storage | null,
): LoadedWarrantyNote {
  const fallback: LoadedWarrantyNote = {
    note: DEFAULT_INVOICE_WARRANTY_NOTE,
    savedAt: null,
    isCustom: false,
  };

  if (!orderId) return fallback;

  const target = resolveStorage(storage);
  if (!target) return fallback;

  try {
    const raw = target.getItem(getWarrantyStorageKey(orderId));
    if (!raw) return fallback;

    const parsed = JSON.parse(raw) as Partial<StoredWarrantyNote>;
    if (typeof parsed.note !== "string") {
      return fallback;
    }

    return {
      note: parsed.note,
      savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : null,
      isCustom: true,
    };
  } catch {
    return fallback;
  }
}

export function saveInvoiceWarrantyNote(
  orderId: string,
  note: string,
  storage?: Storage | null,
): SaveWarrantyNoteResult {
  if (!orderId) {
    return { ok: false, error: "Order ID is required to save warranty note." };
  }

  const target = resolveStorage(storage);
  if (!target) {
    return {
      ok: false,
      error: "Browser storage is unavailable. Unable to save warranty note.",
    };
  }

  const savedAt = new Date().toISOString();
  const payload: StoredWarrantyNote = { note, savedAt };

  try {
    target.setItem(getWarrantyStorageKey(orderId), JSON.stringify(payload));
    return { ok: true, savedAt };
  } catch (err) {
    const message =
      err instanceof Error && err.message
        ? err.message
        : "Storage quota exceeded or access denied.";
    return {
      ok: false,
      error: `Failed to save warranty note: ${message}`,
    };
  }
}

export function formatSavedTimestamp(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}
