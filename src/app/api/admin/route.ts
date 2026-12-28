import { NextRequest, NextResponse } from "next/server";
import { getAdminSession, isGoogleOAuthConfigured } from "@/backend/auth";
import {
  getStorageMode,
  listHandovers,
  listLeads,
  listVisits,
  listWebhookLogs,
} from "@/backend/db";
import { resolveLLMProvider } from "@/backend/llm";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = getAdminSession(req);
  if (!session.valid) {
    return NextResponse.json(
      {
        error: "Unauthorized — please sign in as admin.",
        googleEnabled: isGoogleOAuthConfigured(),
      },
      { status: 401 }
    );
  }

  try {
    const [leads, visits, handovers, webhookLogs] = await Promise.all([
      listLeads(),
      listVisits(),
      listHandovers(),
      listWebhookLogs(),
    ]);

    return NextResponse.json({
      adminUser: session.username,
      storageMode: getStorageMode(),
      llmProvider: resolveLLMProvider(),
      counts: {
        leads: leads.length,
        hotLeads: leads.filter((l) => l.score === "hot").length,
        visits: visits.length,
        handovers: handovers.length,
        webhookFailures: webhookLogs.filter((w) => w.status === "failed").length,
      },
      leads,
      visits,
      handovers,
      webhookLogs,
    });
  } catch (err) {
    console.error("[GET /api/admin] error:", err);
    return NextResponse.json({ error: "Failed to load admin data" }, { status: 500 });
  }
}
