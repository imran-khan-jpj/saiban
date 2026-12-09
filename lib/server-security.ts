import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

import { AUTH_COOKIE_NAME } from "@/lib/auth-cookie";
import type { ApiUser } from "@/lib/user";

export const UPSTREAM_TIMEOUT_MS = 15_000;

export const ALLOWED_ADMIN_ROLES = new Set(["admin", "staff"]);

export const NO_STORE_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store, max-age=0",
  Pragma: "no-cache",
};

export function getApiUrl(): string | undefined {
  // TODO(L-3): Remove NEXT_PUBLIC_API_URL fallback once API_URL is confirmed set in Vercel and local .env
  return process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL;
}

export function noStoreJson(
  body: unknown,
  init?: ResponseInit,
): NextResponse {
  const headers = new Headers(init?.headers);
  for (const [key, value] of Object.entries(NO_STORE_HEADERS)) {
    headers.set(key, value);
  }
  return NextResponse.json(body, { ...init, headers });
}

export function sanitizeUpstreamError(status: number, data: unknown): unknown {
  if (status >= 500) {
    return { message: "Internal server error" };
  }
  return data;
}

function getExpectedOrigin(request: NextRequest): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedHost && forwardedProto) {
    const host = forwardedHost.split(",")[0]?.trim();
    const proto = forwardedProto.split(",")[0]?.trim();
    if (host && (proto === "http" || proto === "https")) {
      return `${proto}://${host}`;
    }
  }
  return request.nextUrl.origin;
}

/**
 * CSRF protection for cookie-authenticated state-changing BFF routes.
 * Enforces that browser-originated non-GET/HEAD requests come from the same origin.
 */
export function assertSameOrigin(request: NextRequest): NextResponse | null {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return null;
  }

  const expectedOrigin = getExpectedOrigin(request);
  const origin = request.headers.get("origin");
  const secFetchSite = request.headers.get("sec-fetch-site");
  const referer = request.headers.get("referer");

  if (origin) {
    if (origin !== expectedOrigin) {
      return noStoreJson(
        { message: "Forbidden: cross-origin request blocked" },
        { status: 403 },
      );
    }
    return null;
  }

  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return noStoreJson(
      { message: "Forbidden: cross-site request blocked" },
      { status: 403 },
    );
  }

  if (referer) {
    try {
      if (new URL(referer).origin !== expectedOrigin) {
        return noStoreJson(
          { message: "Forbidden: invalid referer origin" },
          { status: 403 },
        );
      }
    } catch {
      return noStoreJson(
        { message: "Forbidden: malformed referer header" },
        { status: 403 },
      );
    }
  }

  return null;
}

export async function fetchUpstream(
  url: string,
  init: RequestInit = {},
): Promise<
  | { ok: true; response: Response }
  | { ok: false; errorResponse: NextResponse }
> {
  try {
    const response = await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    return { ok: true, response };
  } catch (err) {
    const isTimeout =
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError");
    return {
      ok: false,
      errorResponse: noStoreJson(
        {
          message: isTimeout
            ? "Upstream service timed out"
            : "Upstream service unavailable",
        },
        { status: isTimeout ? 504 : 502 },
      ),
    };
  }
}

export function isAuthorizedAdminRole(role: unknown): boolean {
  return typeof role === "string" && ALLOWED_ADMIN_ROLES.has(role.toLowerCase());
}

/**
 * Server-side session verification against `${API_URL}/api/auth/me`.
 * Returns the verified user if the cookie is valid and the user holds an
 * authorized admin/staff role; otherwise returns null.
 */
export async function verifyServerAdminSession(): Promise<ApiUser | null> {
  const apiUrl = getApiUrl();
  if (!apiUrl) return null;

  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  if (!token) return null;

  const result = await fetchUpstream(`${apiUrl}/api/auth/me`, {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!result.ok || !result.response.ok) {
    return null;
  }

  const data = (await result.response.json().catch(() => null)) as {
    user?: Partial<ApiUser>;
  } | null;

  const user = data?.user;
  if (
    !user ||
    typeof user.id !== "string" ||
    !user.id ||
    typeof user.email !== "string" ||
    !user.email ||
    !isAuthorizedAdminRole(user.role)
  ) {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    name: typeof user.name === "string" ? user.name : undefined,
    role: user.role as string,
  };
}
