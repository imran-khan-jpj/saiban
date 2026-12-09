"use client";

import * as React from "react";
import {
  createIdempotencyKeyManager,
  type IdempotencyKeyManager,
} from "@/lib/idempotency";

/**
 * Manages a stable `Idempotency-Key` UUID per user submission intent.
 * Reuses the same key across retries of the same submission, and resets
 * automatically when `watchedValues` changes or when `reset()` is called.
 */
export function useIdempotencyKey(watchedValues?: unknown) {
  const managerRef = React.useRef<IdempotencyKeyManager | null>(null);
  if (!managerRef.current) {
    managerRef.current = createIdempotencyKeyManager();
  }

  const serialized =
    watchedValues === undefined ? undefined : JSON.stringify(watchedValues);
  const prevSnapshotRef = React.useRef<string | undefined>(serialized);

  React.useEffect(() => {
    if (serialized === undefined) return;
    if (prevSnapshotRef.current !== serialized) {
      prevSnapshotRef.current = serialized;
      managerRef.current?.reset();
    }
  }, [serialized]);

  const getKey = React.useCallback((fingerprint: string) => {
    return managerRef.current!.getKey(fingerprint);
  }, []);

  const reset = React.useCallback(() => {
    managerRef.current?.reset();
  }, []);

  return { getKey, reset };
}
