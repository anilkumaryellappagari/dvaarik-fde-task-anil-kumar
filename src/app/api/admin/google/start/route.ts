import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_OAUTH_STATE_COOKIE,
  buildGoogleAuthUrl,
  getGoogleOAuthConfig,
  isGoogleOAuthConfigured,
} from "@/backend/auth";

export async function GET(req: NextRequest) {
  if (!isGoogleOAuthConfigured()) {
    const loginUrl = new URL("/admin", req.nextUrl.origin);
    loginUrl.searchParams.set(
      "authError",
      "Google Sign-In is not configured yet. Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and ADMIN_ALLOWED_EMAILS in .env.local."
    );
    return NextResponse.redirect(loginUrl);
  }

  const { clientId, redirectUri } = getGoogleOAuthConfig(req.nextUrl.origin);
  const state = crypto.randomBytes(16).toString("hex");
  const authUrl = buildGoogleAuthUrl({ clientId, redirectUri, state });

  const response = NextResponse.redirect(authUrl);
  response.cookies.set(ADMIN_OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 10, // 10 minutes
  });
  return response;
}
