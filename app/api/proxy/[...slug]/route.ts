import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

import { AUTH_COOKIE_NAME, clearAuthCookie } from "@/lib/auth-cookie";
import {
  assertSameOrigin,
  fetchUpstream,
  getApiUrl,
  NO_STORE_HEADERS,
  noStoreJson,
} from "@/lib/server-security";

export const dynamic = "force-dynamic";

const ALLOWED_API_RESOURCES = new Set([
  "orders",
  "products",
  "customers",
  "ledger",
  "ledgers",
  "payment",
  "dashboard",
]);

const UNSAFE_SEGMENT_PATTERN = /(?:\.\.|%2e|\\|[\x00-\x1f\x7f])/i;

const STRIPPED_REQUEST_HEADERS = new Set([
  "host",
  "cookie",
  "connection",
  "content-length",
  "transfer-encoding",
  "keep-alive",
  "upgrade",
  "te",
  "proxy-authorization",
  "proxy-authenticate",
]);

const STRIPPED_RESPONSE_HEADERS = new Set([
  ...STRIPPED_REQUEST_HEADERS,
  "set-cookie",
  "cache-control",
  "pragma",
  "expires",
]);

function buildValidatedTargetUrl(
  apiUrl: string,
  slug: string[],
  search: string,
): string | null {
  if (!Array.isArray(slug) || slug.length < 2) {
    return null;
  }

  for (const segment of slug) {
    if (!segment || UNSAFE_SEGMENT_PATTERN.test(segment)) {
      return null;
    }
  }

  if (slug[0] !== "api" || !ALLOWED_API_RESOURCES.has(slug[1])) {
    return null;
  }

  let base: URL;
  let target: URL;
  try {
    base = new URL(apiUrl);
    const basePath = base.pathname.replace(/\/+$/, "");
    const joinedPath = `${basePath}/${slug.join("/")}`;
    target = new URL(`${joinedPath}${search}`, base.origin);
  } catch {
    return null;
  }

  if (target.origin !== base.origin) {
    return null;
  }

  const normalizedBasePath = base.pathname.replace(/\/+$/, "");
  if (
    normalizedBasePath &&
    !target.pathname.startsWith(`${normalizedBasePath}/api/`)
  ) {
    return null;
  }
  if (!normalizedBasePath && !target.pathname.startsWith("/api/")) {
    return null;
  }

  return target.toString();
}

async function forward(
  request: NextRequest,
  ctx: { params: Promise<{ slug: string[] }> },
) {
  const csrfError = assertSameOrigin(request);
  if (csrfError) return csrfError;

  const apiUrl = getApiUrl();
  if (!apiUrl) {
    return noStoreJson(
      { message: "API_URL is not configured on the server" },
      { status: 500 },
    );
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  if (!token) {
    return noStoreJson({ message: "Unauthorized" }, { status: 401 });
  }

  const { slug } = await ctx.params;
  const targetUrl = buildValidatedTargetUrl(
    apiUrl,
    slug,
    request.nextUrl.search,
  );
  if (!targetUrl) {
    return noStoreJson({ message: "Forbidden API path" }, { status: 403 });
  }

  const headers = new Headers();
  request.headers.forEach((value, key) => {
    if (!STRIPPED_REQUEST_HEADERS.has(key.toLowerCase())) {
      headers.set(key, value);
    }
  });
  const idempotencyKey = request.headers.get("idempotency-key");
  if (idempotencyKey) {
    headers.set("Idempotency-Key", idempotencyKey);
  }
  headers.set("Authorization", `Bearer ${token}`);

  const method = request.method.toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD";
  const body = hasBody ? await request.arrayBuffer() : undefined;

  const upstreamResult = await fetchUpstream(targetUrl, {
    method,
    headers,
    body,
    redirect: "manual",
  });

  if (!upstreamResult.ok) {
    return upstreamResult.errorResponse;
  }

  const upstream = upstreamResult.response;

  if (upstream.status === 401) {
    await clearAuthCookie();
  }

  if (upstream.status >= 500) {
    return noStoreJson(
      { message: "Internal server error" },
      { status: upstream.status },
    );
  }

  const responseBody = await upstream.arrayBuffer();
  const responseHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    if (!STRIPPED_RESPONSE_HEADERS.has(key.toLowerCase())) {
      responseHeaders.set(key, value);
    }
  });
  const idempotencyReplayed = upstream.headers.get("idempotency-replayed");
  if (idempotencyReplayed) {
    responseHeaders.set("Idempotency-Replayed", idempotencyReplayed);
  }
  for (const [key, value] of Object.entries(NO_STORE_HEADERS)) {
    responseHeaders.set(key, value);
  }

  return new NextResponse(responseBody, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const PATCH = forward;
export const DELETE = forward;
