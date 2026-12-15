import type { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, parseJson } from "@/lib/api";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, createSessionToken, safeEqual } from "@/lib/session";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(254),
  password: z.string().max(512),
});

/** Simple per-instance brute-force brake: 5 failures per IP per 15 minutes. */
const failures = new Map<string, { count: number; until: number }>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

function clientIp(request: NextRequest) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}

/** POST /api/auth/login — checks ADMIN_EMAIL / ADMIN_PASSWORD and sets the signed session cookie. */
export async function POST(request: NextRequest) {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword || !process.env.ADMIN_SECRET || process.env.ADMIN_SECRET.length < 32) {
    return jsonError(
      503,
      "The admin portal is not configured. Set ADMIN_EMAIL, ADMIN_PASSWORD and ADMIN_SECRET (32+ characters).",
      "NOT_CONFIGURED",
    );
  }

  const ip = clientIp(request);
  const now = Date.now();
  const record = failures.get(ip);
  if (record && record.until > now && record.count >= MAX_FAILURES) {
    const minutes = Math.ceil((record.until - now) / 60000);
    return jsonError(429, `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`, "RATE_LIMITED");
  }

  const { data, error } = await parseJson(request, loginSchema);
  if (error) return error;

  const [emailOk, passwordOk] = await Promise.all([
    safeEqual(data.email, adminEmail),
    safeEqual(data.password, adminPassword),
  ]);

  if (!emailOk || !passwordOk) {
    const fresh = !record || record.until <= now;
    failures.set(ip, { count: fresh ? 1 : record.count + 1, until: fresh ? now + WINDOW_MS : record.until });
    await new Promise((r) => setTimeout(r, 400));
    return jsonError(401, "Incorrect email or password.", "INVALID_CREDENTIALS");
  }

  failures.delete(ip);
  const token = await createSessionToken(adminEmail);
  const res = Response.json({ ok: true });
  const cookie = [
    `${SESSION_COOKIE}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${SESSION_TTL_SECONDS}`,
    process.env.NODE_ENV === "production" ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
  res.headers.append("Set-Cookie", cookie);
  return res;
}
