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

const resetPasswordPayloadSchema = z.object({
  token: z.string().trim().min(1, "Reset token is required").max(512),
  password: z
    .string()
    .min(12, "Password must be at least 12 characters")
    .max(256),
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

  const parsed = resetPasswordPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return noStoreJson(
      {
        message:
          parsed.error.issues[0]?.message ?? "Invalid password reset payload",
      },
      { status: 400 },
    );
  }

  const upstreamResult = await fetchUpstream(
    `${apiUrl}/api/auth/reset-password`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: parsed.data.token,
        password: parsed.data.password,
      }),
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
