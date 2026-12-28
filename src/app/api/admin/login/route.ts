import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  ADMIN_COOKIE_NAME,
  createAdminSessionToken,
  verifyAdminAccessKey,
  verifyAdminCredentials,
} from "@/backend/auth";

const KeyLoginSchema = z.object({
  accessKey: z.string().min(1, "Admin access key is required"),
});

const PasswordLoginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Primary mode: Personal Admin Access Key
    if (typeof body?.accessKey === "string") {
      const parsedKey = KeyLoginSchema.safeParse(body);
      if (!parsedKey.success) {
        return NextResponse.json(
          { error: "Please enter your Admin Access Key." },
          { status: 400 }
        );
      }

      const check = verifyAdminAccessKey(parsedKey.data.accessKey);
      if (!check.valid || !check.adminName) {
        return NextResponse.json(
          { error: "Invalid Admin Access Key. Please check and try again." },
          { status: 401 }
        );
      }

      const token = createAdminSessionToken(check.adminName);
      const response = NextResponse.json({
        ok: true,
        adminUser: check.adminName,
      });
      response.cookies.set(ADMIN_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24,
      });
      return response;
    }

    // Fallback mode: Username + Password
    const parsed = PasswordLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Admin access key (or username & password) is required." },
        { status: 400 }
      );
    }

    if (!verifyAdminCredentials(parsed.data.username, parsed.data.password)) {
      return NextResponse.json(
        { error: "Invalid admin username or password." },
        { status: 401 }
      );
    }

    const token = createAdminSessionToken(parsed.data.username.trim());
    const response = NextResponse.json({
      ok: true,
      adminUser: parsed.data.username.trim(),
    });
    response.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
}
