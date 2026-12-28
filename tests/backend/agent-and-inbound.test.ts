import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runFrontDeskAgent } from "@/backend/agent";
import {
  disableInMemoryStore,
  enableInMemoryStore,
  listHandovers,
  listLeads,
  listVisits,
} from "@/backend/db";
import { handleInboundLeadRequest } from "@/backend/inbound";
import type { LLMClient } from "@/backend/llm";

describe("Backend — Mocked Agent & Inbound Leads", () => {
  beforeEach(() => {
    enableInMemoryStore();
  });

  afterEach(() => {
    disableInMemoryStore();
  });

  it("saves an inbound ad lead and creates a WhatsApp-style follow-up message", async () => {
    const res = await handleInboundLeadRequest({
      name: "Meera Krishnan",
      phone: "+919848012345",
      project: "Sunrise Gardens",
      source: "meta_ad",
    });

    expect(res.status).toBe(201);
    expect("lead" in res.json && Boolean(res.json.lead)).toBe(true);
    if ("lead" in res.json && res.json.lead) {
      expect(res.json.lead.source).toBe("meta_ad");
      expect(res.json.lead.project).toBe("Sunrise Gardens");
      expect(res.json.followUpMessage).toContain("Meera");
      expect(res.json.followUpMessage).toContain("Sunrise Gardens");
      expect(res.json.followUpMessage).toContain("Mon–Sat");
    }

    const savedLeads = await listLeads();
    expect(savedLeads).toHaveLength(1);
    expect(savedLeads[0].followUpMessage).toBeTruthy();
  });

  it("executes book_site_visit when a mocked LLM decides to call it", async () => {
    let callCount = 0;
    const fakeLLM: LLMClient = {
      async generate() {
        callCount++;
        if (callCount === 1) {
          return {
            text: "",
            toolCalls: [
              {
                id: "tc_1",
                name: "book_site_visit",
                args: {
                  name: "Vikram",
                  phone: "+919000011122",
                  project: "Sunrise Meadow",
                  date: "2026-12-30",
                  time: "11:00 AM",
                },
              },
            ],
          };
        }
        return {
          text: "Your visit to Sunrise Meadow is confirmed for 2026-12-30 at 11:00 IST!",
          toolCalls: [],
        };
      },
    };

    const result = await runFrontDeskAgent(
      "sess_mock_visit",
      "Please book Sunrise Meadow on 2026-12-30 at 11 AM for Vikram, +919000011122",
      { llmClient: fakeLLM }
    );

    expect(result.toolsUsed).toEqual(["book_site_visit"]);
    expect(result.reply).toContain("confirmed");
    expect(await listVisits()).toHaveLength(1);
  });

  it("flags the session and logs a handover when the customer is upset", async () => {
    let callCount = 0;
    const fakeLLM: LLMClient = {
      async generate() {
        callCount++;
        if (callCount === 1) {
          return {
            text: "",
            toolCalls: [
              {
                id: "tc_h1",
                name: "handover_to_human",
                args: {
                  reason: "Customer is upset and requested a senior manager.",
                  customerName: "Rajesh",
                },
              },
            ],
          };
        }
        return {
          text: "I apologize for the frustration. I have escalated this to our senior sales advisor right away.",
          toolCalls: [],
        };
      },
    };

    const result = await runFrontDeskAgent(
      "sess_upset",
      "This is ridiculous, connect me to a human manager now!",
      { llmClient: fakeLLM }
    );

    expect(result.handedOver).toBe(true);
    expect(result.toolsUsed).toEqual(["handover_to_human"]);
    expect(await listHandovers()).toHaveLength(1);
  });
});
