import { NextRequest } from "next/server";
import { z } from "zod";

import {
  assertSameOrigin,
  fetchUpstream,
  getApiUrl,
  noStoreJson,
  sanitizeUpstreamError,
  verifyServerAdminSession,
} from "@/lib/server-security";

export const dynamic = "force-dynamic";

const registerPayloadSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  email: z.string().trim().email("Invalid email address").max(254),
  password: z
    .string()
    .min(12, "Password must be at least 12 characters")
    .max(256),
});

export async function POST(request: NextRequest) {
  const csrfError = assertSameOrigin(request);
  if (csrfError) return csrfError;

  const adminUser = await verifyServerAdminSession();
  if (!adminUser) {
    return noStoreJson(
      { message: "Forbidden: admin session required to register accounts" },
      { status: 403 },
    );
  }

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

  const parsed = registerPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return noStoreJson(
      {
        message: parsed.error.issues[0]?.message ?? "Invalid registration data",
      },
      { status: 400 },
    );
  }

  const upstreamResult = await fetchUpstream(`${apiUrl}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: parsed.data.name,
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

  return noStoreJson({ user: data.user });
}
