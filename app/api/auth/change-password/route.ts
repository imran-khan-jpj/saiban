import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { z } from "zod";

import {
  AUTH_COOKIE_NAME,
  clearAuthCookie,
  setAuthCookie,
} from "@/lib/auth-cookie";
import {
  assertSameOrigin,
  fetchUpstream,
  getApiUrl,
  noStoreJson,
  sanitizeUpstreamError,
} from "@/lib/server-security";

export const dynamic = "force-dynamic";

const changePasswordPayloadSchema = z.object({
  currentPassword: z
    .string()
    .min(1, "Current password is required")
    .max(256),
  newPassword: z
    .string()
    .min(12, "New password must be at least 12 characters")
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

  const parsed = changePasswordPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return noStoreJson(
      {
        message:
          parsed.error.issues[0]?.message ?? "Invalid password change payload",
      },
      { status: 400 },
    );
  }

  const upstreamResult = await fetchUpstream(
    `${apiUrl}/api/auth/change-password`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
      }),
    },
  );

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

  const accessToken: string | undefined = data?.access_token;
  if (!accessToken) {
    return noStoreJson(
      { message: "Change password response missing access_token" },
      { status: 502 },
    );
  }

  await setAuthCookie(accessToken);

  return noStoreJson({ message: data.message });
}
