import { NextRequest } from "next/server";
import { z } from "zod";

import { setAuthCookie } from "@/lib/auth-cookie";
import {
  assertSameOrigin,
  fetchUpstream,
  getApiUrl,
  noStoreJson,
  sanitizeUpstreamError,
} from "@/lib/server-security";

export const dynamic = "force-dynamic";

const loginPayloadSchema = z.object({
  email: z.string().trim().email("Invalid email address").max(254),
  password: z.string().min(1, "Password is required").max(256),
});

export async function POST(request: NextRequest) {
  const csrfError = assertSameOrigin(request);
  if (csrfError) return csrfError;

  const apiUrl = getApiUrl();
  if (!apiUrl) {
    return noStoreJson(
      { message: "API_URL is not configured on the server" },
      { status: 500 },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return noStoreJson({ message: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = loginPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return noStoreJson(
      { message: parsed.error.issues[0]?.message ?? "Invalid login payload" },
      { status: 400 },
    );
  }

  const upstreamResult = await fetchUpstream(`${apiUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: parsed.data.email,
      password: parsed.data.password,
    }),
  });

  if (!upstreamResult.ok) {
    return upstreamResult.errorResponse;
  }

  const upstream = upstreamResult.response;
  const data = await upstream.json().catch(() => ({}));

  if (!upstream.ok) {
    return noStoreJson(sanitizeUpstreamError(upstream.status, data), {
      status: upstream.status,
    });
  }

  const accessToken: string | undefined = data?.access_token;
  if (!accessToken) {
    return noStoreJson(
      { message: "Login response missing access_token" },
      { status: 502 },
    );
  }

  await setAuthCookie(accessToken);

  return noStoreJson({ user: data.user });
}
