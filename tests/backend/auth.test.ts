import { describe, expect, it } from "vitest";
import {
  createAdminSessionToken,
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

    // Tampered token
    expect(
      verifyAdminSessionToken(`${token}x`, { secret, nowMs: now + 1000 }).valid
    ).toBe(false);

    // Wrong secret
    expect(
      verifyAdminSessionToken(token, { secret: "other-secret", nowMs: now + 1000 })
        .valid
    ).toBe(false);

    // Expired (after 24 hours)
    expect(
      verifyAdminSessionToken(token, {
        secret,
        nowMs: now + 25 * 60 * 60 * 1000,
      }).valid
    ).toBe(false);
  });
});
