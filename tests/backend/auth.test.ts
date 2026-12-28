import { describe, expect, it } from "vitest";
import {
  buildGoogleAuthUrl,
  createAdminSessionToken,
  isAllowedAdminEmail,
  parseAdminAccessKeys,
  verifyAdminAccessKey,
  verifyAdminCredentials,
  verifyAdminSessionToken,
} from "@/backend/auth";

describe("Backend — Admin Authentication", () => {
  it("verifies valid and invalid admin credentials", () => {
    expect(verifyAdminCredentials("admin", "sunrise-demo-2026")).toBe(true);
    expect(verifyAdminCredentials("admin", "wrong-password")).toBe(false);
    expect(verifyAdminCredentials("visitor", "sunrise-demo-2026")).toBe(false);
  });

  it("issues and verifies HMAC-signed session tokens and rejects tampered/expired tokens", () => {
    const secret = "test-admin-secret";
    const now = Date.now();
    const token = createAdminSessionToken("admin", { secret, nowMs: now });

    expect(verifyAdminSessionToken(token, { secret, nowMs: now + 1000 })).toEqual({
      valid: true,
      username: "admin",
    });

    expect(
      verifyAdminSessionToken(`${token}x`, { secret, nowMs: now + 1000 }).valid
    ).toBe(false);

    expect(
      verifyAdminSessionToken(token, { secret: "other-secret", nowMs: now + 1000 })
        .valid
    ).toBe(false);

    expect(
      verifyAdminSessionToken(token, {
        secret,
        nowMs: now + 25 * 60 * 60 * 1000,
      }).valid
    ).toBe(false);
  });

  it("enforces the admin Gmail allow-list case-insensitively", () => {
    const allowList = ["owner@sunrisehomes.example", "admin@gmail.com"];
    expect(isAllowedAdminEmail("ADMIN@GMAIL.COM", allowList)).toBe(true);
    expect(isAllowedAdminEmail("stranger@gmail.com", allowList)).toBe(false);
    expect(isAllowedAdminEmail("admin@gmail.com", [])).toBe(false);
  });

  it("builds a valid Google OAuth 2.0 authorization URL with CSRF state", () => {
    const url = buildGoogleAuthUrl({
      clientId: "123.apps.googleusercontent.com",
      redirectUri: "http://localhost:3000/api/admin/google/callback",
      state: "csrf_state_abc",
    });
    const parsed = new URL(url);
    expect(parsed.origin).toBe("https://accounts.google.com");
    expect(parsed.searchParams.get("client_id")).toBe("123.apps.googleusercontent.com");
    expect(parsed.searchParams.get("redirect_uri")).toBe(
      "http://localhost:3000/api/admin/google/callback"
    );
    expect(parsed.searchParams.get("state")).toBe("csrf_state_abc");
    expect(parsed.searchParams.get("scope")).toContain("email");
  });

  it("parses and verifies personal Admin Access Keys accurately", () => {
    const keys = parseAdminAccessKeys("srinivas:SUN-OWNER-99,ravi:SUN-SALES-88");
    expect(keys).toHaveLength(2);
    expect(verifyAdminAccessKey("SUN-OWNER-99", keys)).toEqual({
      valid: true,
      adminName: "srinivas",
    });
    expect(verifyAdminAccessKey("SUN-SALES-88", keys)).toEqual({
      valid: true,
      adminName: "ravi",
    });
    expect(verifyAdminAccessKey("WRONG-KEY", keys).valid).toBe(false);
    expect(verifyAdminAccessKey("", keys).valid).toBe(false);
  });
});
