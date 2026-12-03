import { NextRequest, NextResponse } from "next/server";
import { COOKIE } from "./app/lib/bff/cookies";

/**
 * Route guard: dashboard pages need a session cookie. (The API itself is
 * protected by Django; this just sends signed-out visitors to the login page.)
 */
export function proxy(req: NextRequest) {
  const signedIn = Boolean(req.cookies.get(COOKIE.refresh)?.value);
  const { pathname, search } = req.nextUrl;

  if (pathname.startsWith("/dashboard") && !signedIn) {
    const url = new URL("/auth/login", req.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  if (pathname === "/auth/login" && signedIn) {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/dashboard/:path*", "/auth/login"] };
