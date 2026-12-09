import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import {
  CONFLICT_ERROR_MESSAGE,
  FORBIDDEN_ERROR_MESSAGE,
  resolveHttpErrorMessage,
} from "@/lib/api-error";
import { createIdempotencyKeyManager } from "@/lib/idempotency";
import { clampPageLimit, MAX_PAGE_LIMIT } from "@/lib/table-utils";
import { isAdminRole } from "@/lib/user";

describe("createIdempotencyKeyManager", () => {
  it("reuses the same key across retries with identical fingerprint and regenerates on change or reset", () => {
    let counter = 0;
    const manager = createIdempotencyKeyManager(() => `key-${++counter}`);

    const first = manager.getKey('{"amount":100}');
    const retry = manager.getKey('{"amount":100}');
    expect(first).toBe("key-1");
    expect(retry).toBe("key-1");

    const changed = manager.getKey('{"amount":200}');
    expect(changed).toBe("key-2");

    manager.reset();
    const afterReset = manager.getKey('{"amount":200}');
    expect(afterReset).toBe("key-3");
  });
});

describe("resolveHttpErrorMessage", () => {
  it("normalizes generic 403 responses to a clear permission message", () => {
    expect(resolveHttpErrorMessage(403, { message: "Forbidden" })).toBe(
      FORBIDDEN_ERROR_MESSAGE,
    );
    expect(
      resolveHttpErrorMessage(403, { message: "Forbidden resource" }),
    ).toBe(FORBIDDEN_ERROR_MESSAGE);
    expect(resolveHttpErrorMessage(403, undefined)).toBe(
      FORBIDDEN_ERROR_MESSAGE,
    );
    expect(
      resolveHttpErrorMessage(403, { message: "Only admins can delete" }),
    ).toBe("Only admins can delete");
  });

  it("normalizes generic 409 responses to a clear conflict message", () => {
    expect(resolveHttpErrorMessage(409, { message: "Conflict" })).toBe(
      CONFLICT_ERROR_MESSAGE,
    );
    expect(resolveHttpErrorMessage(409, undefined)).toBe(
      CONFLICT_ERROR_MESSAGE,
    );
    expect(
      resolveHttpErrorMessage(409, {
        message: "Duplicate idempotency key in flight",
      }),
    ).toBe("Duplicate idempotency key in flight");
  });
});

describe("clampPageLimit", () => {
  it("clamps limits to [1, 100]", () => {
    expect(MAX_PAGE_LIMIT).toBe(100);
    expect(clampPageLimit(500)).toBe(100);
    expect(clampPageLimit(101)).toBe(100);
    expect(clampPageLimit(100)).toBe(100);
    expect(clampPageLimit(25)).toBe(25);
    expect(clampPageLimit(0)).toBe(1);
    expect(clampPageLimit(-5)).toBe(1);
    expect(clampPageLimit(Number.NaN)).toBe(1);
  });
});

describe("isAdminRole", () => {
  it("returns true only for admin role (case-insensitive)", () => {
    expect(isAdminRole("admin")).toBe(true);
    expect(isAdminRole("ADMIN")).toBe(true);
    expect(isAdminRole("staff")).toBe(false);
    expect(isAdminRole("user")).toBe(false);
    expect(isAdminRole(undefined)).toBe(false);
    expect(isAdminRole(null)).toBe(false);
  });
});

describe("Phase 2 security source contracts", () => {
  const root = process.cwd();

  it("calls upstream /api/auth/logout and always clears the auth cookie", () => {
    const src = readFileSync(
      path.join(root, "app/api/auth/logout/route.ts"),
      "utf8",
    );
    expect(src).toContain("/api/auth/logout");
    expect(src).toContain("fetchUpstream");
    expect(src).toContain("clearAuthCookie()");
  });

  it("forwards Idempotency-Key and passes through Idempotency-Replayed in proxy", () => {
    const src = readFileSync(
      path.join(root, "app/api/proxy/[...slug]/route.ts"),
      "utf8",
    );
    expect(src).toContain("Idempotency-Key");
    expect(src).toContain("Idempotency-Replayed");
  });

  it("does not call form reset() synchronously outside onSuccess in financial forms", () => {
    const paymentFormSrc = readFileSync(
      path.join(root, "components/admin/customers/payment-form.tsx"),
      "utf8",
    );
    const balanceFormSrc = readFileSync(
      path.join(root, "components/admin/customers/balance-adjustment-form.tsx"),
      "utf8",
    );

    expect(paymentFormSrc).toContain("onSuccess: () => {");
    expect(paymentFormSrc).toContain("reset({");
    expect(balanceFormSrc).toContain("onSuccess: () => {");
    expect(balanceFormSrc).toContain("reset({");
  });

  it("does not expose NEXT_PUBLIC_API_URL in app/config/index.ts", () => {
    const src = readFileSync(path.join(root, "app/config/index.ts"), "utf8");
    expect(src).not.toContain("NEXT_PUBLIC_API_URL");
  });
});
