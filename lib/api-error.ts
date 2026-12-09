import { DEFAULTS } from "@/app/defaults";

export const FORBIDDEN_ERROR_MESSAGE =
  "You don't have permission for this action";

export const CONFLICT_ERROR_MESSAGE =
  "This request is already being processed or conflicts with a previous submission. Please check existing records before retrying.";

/**
 * Extracts a user-facing message from NestJS / BFF error bodies.
 * Handles `message` as a string, string array, or falls back to `error`.
 */
export function parseApiErrorMessage(
  data: unknown,
  fallback: string = DEFAULTS.ERROR_MESSAGE,
): string {
  if (!data || typeof data !== "object") return fallback;

  const obj = data as { message?: unknown; error?: unknown };

  if (typeof obj.message === "string" && obj.message.length > 0) {
    return obj.message;
  }

  if (Array.isArray(obj.message) && obj.message.length > 0) {
    const first = obj.message[0];
    if (typeof first === "string" && first.length > 0) return first;
  }

  if (typeof obj.error === "string" && obj.error.length > 0) {
    return obj.error;
  }

  return fallback;
}

/**
 * Resolves a user-facing HTTP error message, normalizing generic 403/409
 * responses to clear actionable copy while preserving specific backend messages.
 */
export function resolveHttpErrorMessage(
  status: number,
  data: unknown,
  fallback: string = DEFAULTS.ERROR_MESSAGE,
): string {
  if (status === 403) {
    const raw = parseApiErrorMessage(data, "");
    if (!raw || /^forbidden(\s+resource)?$/i.test(raw.trim())) {
      return FORBIDDEN_ERROR_MESSAGE;
    }
    return raw;
  }

  if (status === 409) {
    const raw = parseApiErrorMessage(data, "");
    if (!raw || /^conflict$/i.test(raw.trim())) {
      return CONFLICT_ERROR_MESSAGE;
    }
    return raw;
  }

  return parseApiErrorMessage(data, fallback);
}
