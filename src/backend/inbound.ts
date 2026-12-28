import crypto from "crypto";
import { z } from "zod";
import { insertLead } from "./db";
import { generateInboundFollowUp, normalizeProjectName } from "./rules";
import type { Lead } from "@/shared/types";

const InboundLeadSchema = z.object({
  name: z.string().min(1, "name is required").max(120),
  phone: z.string().min(5, "phone is required").max(30),
  project: z.string().min(1, "project is required").max(120),
  source: z.string().min(1, "source is required").max(80),
});

export async function handleInboundLeadRequest(body: unknown) {
  const parsed = InboundLeadSchema.safeParse(body);
  if (!parsed.success) {
    return {
      status: 400 as const,
      json: { error: "Invalid inbound lead payload", details: parsed.error.flatten() },
    };
  }

  const canonicalProject =
    normalizeProjectName(parsed.data.project) ?? parsed.data.project.trim();
  const followUpMessage = generateInboundFollowUp({
    name: parsed.data.name,
    project: canonicalProject,
    source: parsed.data.source,
  });

  const lead: Lead = {
    id: `lead_${crypto.randomUUID().slice(0, 8)}`,
    name: parsed.data.name.trim(),
    phone: parsed.data.phone.trim(),
    project: canonicalProject,
    score: "warm",
    scoreReason: `Inbound ad inquiry from ${parsed.data.source} — awaiting budget & timeline confirmation.`,
    source: parsed.data.source.trim(),
    followUpMessage,
    createdAt: new Date().toISOString(),
  };

  await insertLead(lead);

  return {
    status: 201 as const,
    json: {
      lead,
      followUpMessage,
      note: "Follow-up message stored for preview only. No real WhatsApp message was sent.",
    },
  };
}
