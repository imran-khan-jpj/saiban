import { cookies } from "next/headers";

import { AUTH_COOKIE_NAME, clearAuthCookie } from "@/lib/auth-cookie";
import {
  fetchUpstream,
  getApiUrl,
  noStoreJson,
  sanitizeUpstreamError,
} from "@/lib/server-security";

export const dynamic = "force-dynamic";

export async function GET() {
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

  const upstreamResult = await fetchUpstream(`${apiUrl}/api/auth/me`, {
    method: "GET",
    headers: { Authorization: `Bearer ${authToken}` },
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
