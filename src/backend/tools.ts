import crypto from "crypto";
import {
  findConflictingVisit,
  insertHandover,
  insertLead,
  insertVisit,
} from "./db";
import {
  normalizeProjectName,
  scoreLead,
  validateSiteVisitSlot,
} from "./rules";
import type { Handover, Lead, SiteVisit, ToolExecutionResult } from "@/shared/types";
import { sendSignedWebhook } from "./webhook";

export interface ToolDefinition {
  name: "book_site_visit" | "save_lead" | "handover_to_human";
  description: string;
  parameters: {
    type: "object";
    properties: Record<string, { type: string; description: string }>;
    required: string[];
  };
}

export const AGENT_TOOLS: ToolDefinition[] = [
  {
    name: "book_site_visit",
    description:
      "Book a site visit for one of Sunrise Homes' 3 projects (Sunrise Meadow, Sunrise Heights, Sunrise Gardens). Allowed ONLY Monday to Saturday, 10:00 AM to 6:00 PM IST. Rejects Sundays, outside hours, and double-booked slots for the same project/date/time.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "Customer's full name" },
        phone: { type: "string", description: "Customer's phone number" },
        project: {
          type: "string",
          description:
            "Project name: Sunrise Meadow, Sunrise Heights, or Sunrise Gardens",
        },
        date: {
          type: "string",
          description: "Visit date in YYYY-MM-DD format (Monday to Saturday)",
        },
        time: {
          type: "string",
          description:
            "Visit start time in IST, 10:00 AM to 6:00 PM (e.g. 11:00, 14:30, or 3:00 PM)",
        },
        notes: {
          type: "string",
          description: "Optional notes such as BHK preference or language",
        },
      },
      required: ["name", "phone", "project", "date", "time"],
    },
  },
  {
    name: "save_lead",
    description:
      "Save a prospective buyer lead whenever they share their name, phone, budget, preferred location, or buying timeline. Automatically scores the lead as hot, warm, or cold using Sunrise Homes rules.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "Customer's name" },
        phone: { type: "string", description: "Customer's phone number" },
        budget: {
          type: "string",
          description: "Customer's budget (e.g. '85 Lakh', '1.2 Cr')",
        },
        preferredLocation: {
          type: "string",
          description: "Preferred Hyderabad location (e.g. Tellapur, Kondapur, Kompally)",
        },
        buyingTimeline: {
          type: "string",
          description: "When they plan to buy (e.g. 'immediate', '2 months', '6 months', '1 year')",
        },
        project: {
          type: "string",
          description: "Specific Sunrise Homes project if mentioned",
        },
      },
      required: ["name", "phone"],
    },
  },
  {
    name: "handover_to_human",
    description:
      "Escalate the conversation to a human sales advisor whenever the customer asks to speak with a person/agent/manager OR appears upset, angry, or frustrated.",
    parameters: {
      type: "object",
      properties: {
        reason: {
          type: "string",
          description: "Why the customer needs a human advisor",
        },
        customerName: {
          type: "string",
          description: "Customer name if known",
        },
        customerPhone: {
          type: "string",
          description: "Customer phone if known",
        },
      },
      required: ["reason"],
    },
  },
];

export interface ToolContext {
  sessionId: string;
  webhookOptions?: Parameters<typeof sendSignedWebhook>[2];
}

function cleanOptionalString(val: unknown): string | undefined {
  if (val === null || val === undefined) return undefined;
  const s = String(val).trim();
  if (!s || s.toLowerCase() === "null") return undefined;
  return s;
}

export async function executeBookSiteVisit(
  args: Record<string, unknown>,
  ctx: ToolContext
): Promise<ToolExecutionResult> {
  const name = String(args.name ?? "").trim();
  const phone = String(args.phone ?? "").trim();
  const rawProject = String(args.project ?? "").trim();
  const rawDate = String(args.date ?? "").trim();
  const rawTime = String(args.time ?? "").trim();
  const notes = cleanOptionalString(args.notes);

  if (!name || !phone || !rawProject || !rawDate || !rawTime) {
    return {
      toolName: "book_site_visit",
      ok: false,
      summary: "Missing required fields: name, phone, project, date, and time are all required.",
    };
  }

  const project = normalizeProjectName(rawProject);
  if (!project) {
    return {
      toolName: "book_site_visit",
      ok: false,
      summary: `Unknown project "${rawProject}". Valid projects are: Sunrise Meadow, Sunrise Heights, Sunrise Gardens.`,
    };
  }

  const slot = validateSiteVisitSlot(rawDate, rawTime);
  if (!slot.valid || !slot.normalizedDate || !slot.normalizedTime) {
    return {
      toolName: "book_site_visit",
      ok: false,
      summary: slot.reason ?? "Invalid site visit slot.",
    };
  }

  const conflict = await findConflictingVisit(
    project,
    slot.normalizedDate,
    slot.normalizedTime
  );
  if (conflict) {
    return {
      toolName: "book_site_visit",
      ok: false,
      summary: `Slot unavailable: ${project} already has a site visit booked on ${slot.normalizedDate} at ${slot.normalizedTime} IST. Please choose another time.`,
    };
  }

  const visit: SiteVisit = {
    id: `vst_${crypto.randomUUID().slice(0, 8)}`,
    sessionId: ctx.sessionId,
    name,
    phone,
    project,
    date: slot.normalizedDate,
    time: slot.normalizedTime,
    notes,
    createdAt: new Date().toISOString(),
  };

  await insertVisit(visit);

  // Send signed webhook (awaited so serverless environments complete retries before returning)
  await sendSignedWebhook(
    "site_visit.booked",
    {
      id: visit.id,
      name: visit.name,
      phone: visit.phone,
      project: visit.project,
      date: visit.date,
      time: visit.time,
      timezone: "IST",
    },
    ctx.webhookOptions
  );

  return {
    toolName: "book_site_visit",
    ok: true,
    summary: `Site visit confirmed for ${visit.name} at ${visit.project} on ${visit.date} at ${visit.time} IST (Ref: ${visit.id}).`,
    data: visit,
  };
}

export async function executeSaveLead(
  args: Record<string, unknown>,
  ctx: ToolContext
): Promise<ToolExecutionResult> {
  const name = String(args.name ?? "").trim();
  const phone = String(args.phone ?? "").trim();
  const budget = cleanOptionalString(args.budget);
  const preferredLocation = cleanOptionalString(args.preferredLocation);
  const buyingTimeline = cleanOptionalString(args.buyingTimeline);
  const rawProject = cleanOptionalString(args.project);
  const project = rawProject ? normalizeProjectName(rawProject) ?? rawProject : undefined;

  if (!name || !phone) {
    return {
      toolName: "save_lead",
      ok: false,
      summary: "Missing required fields: name and phone are required to save a lead.",
    };
  }

  const { score, reason } = scoreLead({
    budget,
    preferredLocation,
    buyingTimeline,
  });

  const lead: Lead = {
    id: `lead_${crypto.randomUUID().slice(0, 8)}`,
    sessionId: ctx.sessionId,
    name,
    phone,
    project,
    budget,
    preferredLocation,
    buyingTimeline,
    score,
    scoreReason: reason,
    source: "chat",
    createdAt: new Date().toISOString(),
  };

  await insertLead(lead);

  if (lead.score === "hot") {
    await sendSignedWebhook(
      "lead.hot",
      {
        id: lead.id,
        name: lead.name,
        phone: lead.phone,
        project: lead.project ?? null,
        budget: lead.budget ?? null,
        preferredLocation: lead.preferredLocation ?? null,
        buyingTimeline: lead.buyingTimeline ?? null,
        score: lead.score,
        scoreReason: lead.scoreReason,
        source: lead.source,
      },
      ctx.webhookOptions
    );
  }

  return {
    toolName: "save_lead",
    ok: true,
    summary: `Lead saved for ${lead.name} (score: ${lead.score.toUpperCase()} — ${lead.scoreReason})`,
    data: lead,
  };
}

export async function executeHandoverToHuman(
  args: Record<string, unknown>,
  ctx: ToolContext
): Promise<ToolExecutionResult> {
  const reason = String(args.reason ?? "Customer requested a human advisor.").trim();
  const customerName = cleanOptionalString(args.customerName);
  const customerPhone = cleanOptionalString(args.customerPhone);

  const handover: Handover = {
    id: `hnd_${crypto.randomUUID().slice(0, 8)}`,
    sessionId: ctx.sessionId,
    reason,
    customerName,
    customerPhone,
    status: "open",
    createdAt: new Date().toISOString(),
  };

  await insertHandover(handover);

  return {
    toolName: "handover_to_human",
    ok: true,
    summary: `Conversation escalated to a human sales advisor (Ref: ${handover.id}). Reason: ${handover.reason}`,
    data: handover,
  };
}

export async function executeAgentTool(
  toolName: string,
  args: Record<string, unknown>,
  ctx: ToolContext
): Promise<ToolExecutionResult> {
  switch (toolName) {
    case "book_site_visit":
      return executeBookSiteVisit(args, ctx);
    case "save_lead":
      return executeSaveLead(args, ctx);
    case "handover_to_human":
      return executeHandoverToHuman(args, ctx);
    default:
      return {
        toolName,
        ok: false,
        summary: `Unknown tool: ${toolName}`,
      };
  }
}
