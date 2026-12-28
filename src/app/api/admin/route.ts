import { NextResponse } from "next/server";
import {
  getStorageMode,
  listHandovers,
  listLeads,
  listVisits,
  listWebhookLogs,
} from "@/backend/db";
import { resolveLLMProvider } from "@/backend/llm";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [leads, visits, handovers, webhookLogs] = await Promise.all([
      listLeads(),
      listVisits(),
      listHandovers(),
      listWebhookLogs(),
    ]);

    return NextResponse.json({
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
