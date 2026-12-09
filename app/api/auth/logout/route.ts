import { cookies } from "next/headers";
import { NextRequest } from "next/server";

import { AUTH_COOKIE_NAME, clearAuthCookie } from "@/lib/auth-cookie";
import {
  assertSameOrigin,
  fetchUpstream,
  getApiUrl,
  noStoreJson,
} from "@/lib/server-security";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const csrfError = assertSameOrigin(request);
  if (csrfError) return csrfError;

  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  const apiUrl = getApiUrl();

  if (token && apiUrl) {
    await fetchUpstream(`${apiUrl}/api/auth/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
  }

  await clearAuthCookie();
  return noStoreJson({ success: true });
}
