import { NextRequest } from "next/server";

import { clearAuthCookie } from "@/lib/auth-cookie";
import { assertSameOrigin, noStoreJson } from "@/lib/server-security";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const csrfError = assertSameOrigin(request);
  if (csrfError) return csrfError;

  await clearAuthCookie();
  return noStoreJson({ success: true });
}
