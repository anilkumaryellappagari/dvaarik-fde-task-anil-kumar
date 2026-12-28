import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  ADMIN_OAUTH_STATE_COOKIE,
  createAdminSessionToken,
  getGoogleOAuthConfig,
  isAllowedAdminEmail,
  safeCompareStrings,
} from "@/backend/auth";

function redirectWithError(origin: string, message: string) {
  const url = new URL("/admin", origin);
  url.searchParams.set("authError", message);
  const res = NextResponse.redirect(url);
  res.cookies.set(ADMIN_OAUTH_STATE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}

export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin;
  const oauthError = req.nextUrl.searchParams.get("error");
  if (oauthError) {
    return redirectWithError(origin, `Google Sign-In cancelled (${oauthError}).`);
  }

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const expectedState = req.cookies.get(ADMIN_OAUTH_STATE_COOKIE)?.value;

  if (!code || !state || !expectedState || !safeCompareStrings(state, expectedState)) {
    return redirectWithError(
      origin,
      "Security check failed (invalid OAuth state). Please try signing in again."
    );
  }

  const { clientId, clientSecret, redirectUri } = getGoogleOAuthConfig(origin);
  if (!clientId || !clientSecret) {
    return redirectWithError(origin, "Google OAuth environment variables are missing.");
  }

  try {
    // 1. Exchange authorization code for access token
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return redirectWithError(
        origin,
        "Could not complete Google login. Check your GOOGLE_CLIENT_SECRET and redirect URI."
      );
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return redirectWithError(origin, "Google did not return an access token.");
    }

    // 2. Fetch verified user email from Google
    const userRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (!userRes.ok) {
      return redirectWithError(origin, "Could not fetch your Google profile.");
    }

    const profile = (await userRes.json()) as {
      email?: string;
      email_verified?: boolean;
    };
    const email = (profile.email ?? "").trim().toLowerCase();

    if (!email || !profile.email_verified) {
      return redirectWithError(origin, "Your Google email address is not verified.");
    }

    // 3. Enforce admin Gmail allow-list
    if (!isAllowedAdminEmail(email)) {
      return redirectWithError(
        origin,
        `Access denied for ${email}. Add it to ADMIN_ALLOWED_EMAILS in .env.local to grant admin access.`
      );
    }

    // 4. Issue signed HttpOnly admin session cookie
    const sessionToken = createAdminSessionToken(email);
    const response = NextResponse.redirect(new URL("/admin", origin));
    response.cookies.set(ADMIN_OAUTH_STATE_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
    response.cookies.set(ADMIN_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return response;
  } catch (err) {
    console.error("[GET /api/admin/google/callback] error:", err);
    return redirectWithError(origin, "Unexpected error during Google Sign-In.");
  }
}
