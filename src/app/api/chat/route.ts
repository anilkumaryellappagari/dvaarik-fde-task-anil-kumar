import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runFrontDeskAgent } from "@/backend/agent";

const ChatSchema = z.object({
  sessionId: z.string().min(1, "sessionId is required").max(120),
  message: z.string().min(1, "message is required").max(2000),
  language: z.enum(["en-IN", "te-IN", "hi-IN"]).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = ChatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await runFrontDeskAgent(parsed.data.sessionId, parsed.data.message, {
      preferredLanguage: parsed.data.language,
    });
    return NextResponse.json(result);
  } catch (err) {
    console.error("[POST /api/chat] error:", err);
    const message = err instanceof Error ? err.message : "Unexpected server error";
    return NextResponse.json(
      {
        error: message,
        hint: "Verify your LLM_PROVIDER and API key in .env.local (see .env.example).",
      },
      { status: 500 }
    );
  }
}
