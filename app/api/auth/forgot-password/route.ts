import { NextRequest } from "next/server";
import { z } from "zod";

import {
  assertSameOrigin,
  fetchUpstream,
  getApiUrl,
  noStoreJson,
  sanitizeUpstreamError,
} from "@/lib/server-security";

export const dynamic = "force-dynamic";

const forgotPasswordPayloadSchema = z.object({
  email: z.string().trim().email("Invalid email address").max(254),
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

  const parsed = forgotPasswordPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return noStoreJson(
      { message: parsed.error.issues[0]?.message ?? "Invalid email address" },
      { status: 400 },
    );
  }

  const upstreamResult = await fetchUpstream(
    `${apiUrl}/api/auth/forgot-password`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: parsed.data.email }),
    },
  );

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

  return noStoreJson(data);
}
