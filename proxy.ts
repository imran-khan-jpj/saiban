import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { ADMIN_HOME_PATH, normalizeAdminPath } from "@/lib/admin-routes";
import { AUTH_COOKIE_NAME } from "@/lib/auth-cookie";

const PUBLIC_PAGES_WHEN_AUTHENTICATED = ["/login", "/forgot-password"];

export function proxy(request: NextRequest) {
  const authToken = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const { pathname, searchParams } = request.nextUrl;

  if (pathname === "/login" && searchParams.get("expired") === "1") {
    const response = NextResponse.next();
    if (authToken) {
      response.cookies.set(AUTH_COOKIE_NAME, "", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 0,
      });
    }
    return response;
  }

  if (pathname === "/register" && !authToken) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (pathname.startsWith("/admin")) {
    if (!authToken) {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    const canonical = normalizeAdminPath(pathname);
    if (canonical !== pathname) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = canonical;
      return NextResponse.redirect(redirectUrl);
    }
  }

  if (PUBLIC_PAGES_WHEN_AUTHENTICATED.includes(pathname) && authToken) {
    return NextResponse.redirect(new URL(ADMIN_HOME_PATH, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
  ],
};
