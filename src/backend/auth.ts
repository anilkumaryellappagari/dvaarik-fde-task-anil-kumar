import crypto from "crypto";
import type { NextRequest } from "next/server";

export const ADMIN_COOKIE_NAME = "sunrise_admin_session";
export const ADMIN_OAUTH_STATE_COOKIE = "sunrise_google_oauth_state";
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

export function getAdminSession(req: NextRequest): { valid: boolean; username?: string } {
  const token = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminSessionToken(token);
}

export function isAdminRequestAuthenticated(req: NextRequest): boolean {
  return getAdminSession(req).valid;
}

export function getGoogleOAuthConfig(origin?: string) {
  const clientId = (process.env.GOOGLE_CLIENT_ID ?? "").trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET ?? "").trim();
  const redirectUri =
    (process.env.GOOGLE_REDIRECT_URI ?? "").trim() ||
    (origin ? `${origin}/api/admin/google/callback` : "");
  return { clientId, clientSecret, redirectUri };
}

export function isGoogleOAuthConfigured(): boolean {
  const { clientId, clientSecret } = getGoogleOAuthConfig();
  return Boolean(clientId && clientSecret);
}

export function getAllowedAdminEmails(): string[] {
  return (process.env.ADMIN_ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAllowedAdminEmail(
  email: string,
  allowedListOverride?: string[]
): boolean {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  const allowList = allowedListOverride ?? getAllowedAdminEmails();
  if (allowList.length === 0) return false;
  return allowList.includes(normalized);
}

export function safeCompareStrings(a: string, b: string): boolean {
  return safeEqual(a, b);
}

export function buildGoogleAuthUrl(options: {
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const params = new URLSearchParams({
    client_id: options.clientId,
    redirect_uri: options.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: options.state,
    prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}
