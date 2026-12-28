import crypto from "crypto";
import type { NextRequest } from "next/server";

export const ADMIN_COOKIE_NAME = "sunrise_admin_session";
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function getAdminConfig() {
  return {
    username: process.env.ADMIN_USERNAME || "admin",
    password: process.env.ADMIN_PASSWORD || "sunrise-demo-2026",
    secret:
      process.env.ADMIN_SESSION_SECRET ||
      process.env.WEBHOOK_SECRET ||
      "dev-admin-session-secret",
  };
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyAdminCredentials(username: string, password: string): boolean {
  const cfg = getAdminConfig();
  const userOk = safeEqual(username.trim(), cfg.username);
  const passOk = safeEqual(password, cfg.password);
  return userOk && passOk;
}

export function createAdminSessionToken(
  username: string,
  options?: { secret?: string; nowMs?: number }
): string {
  const secret = options?.secret ?? getAdminConfig().secret;
  const exp = (options?.nowMs ?? Date.now()) + SESSION_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ u: username, exp }), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", secret)
    .update(payload, "utf8")
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyAdminSessionToken(
  token: string | undefined | null,
  options?: { secret?: string; nowMs?: number }
): { valid: boolean; username?: string } {
  if (!token) return { valid: false };
  const parts = token.split(".");
  if (parts.length !== 2) return { valid: false };

  const [payload, sig] = parts;
  const secret = options?.secret ?? getAdminConfig().secret;
  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(payload, "utf8")
    .digest("base64url");

  if (!safeEqual(sig, expectedSig)) return { valid: false };

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { u?: string; exp?: number };
    const nowMs = options?.nowMs ?? Date.now();
    if (!parsed.u || !parsed.exp || nowMs > parsed.exp) {
      return { valid: false };
    }
    return { valid: true, username: parsed.u };
  } catch {
    return { valid: false };
  }
}

export function isAdminRequestAuthenticated(req: NextRequest): boolean {
  const token = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminSessionToken(token).valid;
}
