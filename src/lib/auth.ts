import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifySessionToken, type SessionPayload } from "@/lib/session";
import { jsonError } from "@/lib/api";

/**
 * proxy.ts already turns away anonymous requests; these checks run again next to the data
 * so that no page or API route depends on the proxy alone.
 */
export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value);
}

/** For Server Components: redirects to /login when there is no valid session. */
export async function requireAdmin(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

/** For Route Handlers: returns a 401 Response when there is no valid session, otherwise null. */
export async function guardApi(): Promise<Response | null> {
  const session = await getSession();
  return session ? null : jsonError(401, "Your session has expired. Please sign in again.", "UNAUTHORIZED");
}
