import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { z } from "zod";

import { AUTH_COOKIE_NAME, clearAuthCookie } from "@/lib/auth-cookie";
import {
  assertSameOrigin,
  fetchUpstream,
  getApiUrl,
  noStoreJson,
  sanitizeUpstreamError,
} from "@/lib/server-security";

export const dynamic = "force-dynamic";

const profilePayloadSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
});

export async function PATCH(request: NextRequest) {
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
  const authToken = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  if (!authToken) {
    return noStoreJson({ message: "Unauthorized" }, { status: 401 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return noStoreJson({ message: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = profilePayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return noStoreJson(
      { message: parsed.error.issues[0]?.message ?? "Invalid profile payload" },
      { status: 400 },
    );
  }

  const upstreamResult = await fetchUpstream(`${apiUrl}/api/auth/profile`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${authToken}`,
    },
    body: JSON.stringify({ name: parsed.data.name }),
  });

  if (!upstreamResult.ok) {
    return upstreamResult.errorResponse;
  }

  const upstream = upstreamResult.response;
  const data = await upstream.json().catch(() => ({}));

  if (!upstream.ok) {
    if (upstream.status === 401) {
      await clearAuthCookie();
    }
    return noStoreJson(sanitizeUpstreamError(upstream.status, data), {
      status: upstream.status,
    });
  }

  return noStoreJson(data);
}
