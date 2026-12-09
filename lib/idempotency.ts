/**
 * Generates an RFC4122 v4 UUID for `Idempotency-Key` headers.
 */
export function generateIdempotencyKey(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }

  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const rand = Math.floor(Math.random() * 16);
    const value = char === "x" ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}

export interface IdempotencyKeyManager {
  /**
   * Returns the active idempotency key if `fingerprint` matches the previous
   * attempt (retry of the same submission), or generates a fresh key when
   * starting a new attempt or when inputs have changed.
   */
  getKey: (fingerprint: string) => string;
  /** Clears the active key so the next submission generates a new UUID. */
  reset: () => void;
}

/**
 * Pure state machine for per-intent idempotency keys.
 */
export function createIdempotencyKeyManager(
  generator: () => string = generateIdempotencyKey,
): IdempotencyKeyManager {
  let currentKey: string | null = null;
  let currentFingerprint: string | null = null;

  return {
    getKey(fingerprint: string): string {
      if (currentKey !== null && currentFingerprint === fingerprint) {
        return currentKey;
      }
      currentKey = generator();
      currentFingerprint = fingerprint;
      return currentKey;
    },
    reset(): void {
      currentKey = null;
      currentFingerprint = null;
    },
  };
}
