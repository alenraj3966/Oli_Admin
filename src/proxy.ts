import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";

/**
 * Next.js 16 renamed `middleware.ts` to `proxy.ts` — this is the gate in front of EVERY route.
 * There are no public pages: anything but the login screen and the login/logout endpoints
 * requires a valid signed admin session cookie. (Pages and API routes verify the session
 * again themselves via lib/auth.ts.)
 */
const PUBLIC_PATHS = new Set(["/login", "/api/auth/login", "/api/auth/logout"]);

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");

  // Cross-site request forgery guard for state-changing API calls (on top of SameSite=Strict).
  if (isApi && !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).host !== request.headers.get("host")) {
      return Response.json({ error: "Cross-origin request blocked", code: "FORBIDDEN" }, { status: 403 });
    }
  }

  const session = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);

  if (PUBLIC_PATHS.has(pathname)) {
    // Already signed in? Skip the login screen.
    if (session && pathname === "/login") return NextResponse.redirect(new URL("/", request.url));
    return NextResponse.next();
  }

  if (session) return NextResponse.next();

  if (isApi) {
    return Response.json({ error: "Your session has expired. Please sign in again.", code: "UNAUTHORIZED" }, { status: 401 });
  }

  const login = new URL("/login", request.url);
  if (pathname !== "/") login.searchParams.set("next", pathname + search);
  const res = NextResponse.redirect(login);
  // Drop a stale/forged cookie so the browser stops sending it.
  if (request.cookies.has(SESSION_COOKIE)) res.cookies.delete(SESSION_COOKIE);
  return res;
}

export const config = {
  // Everything except Next.js build assets and the tab icon. Files in /public are gated too.
  matcher: ["/((?!_next/static|_next/image|icon\\.svg$).*)"],
};
