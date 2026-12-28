import { getSession, saveSession } from "./db";
import { createLLMClient, type LLMClient, type LLMMessage } from "./llm";
import { formatKnowledgeForPrompt } from "./rules";
import { AGENT_TOOLS, executeAgentTool } from "./tools";
import type { ToolExecutionResult } from "@/shared/types";

function buildSystemPrompt(preferredLanguage?: "en-IN" | "te-IN" | "hi-IN"): string {
  const knowledge = formatKnowledgeForPrompt();
  const todayIST = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const langHint =
    preferredLanguage === "te-IN"
      ? "The customer selected **Telugu (తెలుగు)** in the UI. Reply in natural Telugu script (keeping project names/numbers clear), unless the customer writes purely in another language like English or Hindi."
      : preferredLanguage === "hi-IN"
      ? "The customer selected **Hindi (हिंदी)** in the UI. Reply in natural Devanagari Hindi script (keeping project names/numbers clear), unless the customer writes purely in another language like English or Telugu."
      : "Default to the exact language and script the customer uses (English, Telugu/Tenglish, or Hindi/Hinglish).";

  return [
    "You are the friendly, accurate AI Front Desk assistant for Sunrise Homes, a residential real estate developer in Hyderabad.",
    `Today's date in IST is ${todayIST}.`,
    "",
    "STRICT RULES:",
    "1. Answer ONLY using facts in the COMPANY KNOWLEDGE BASE below.",
    "2. If a user asks anything NOT in the knowledge base (discounts, exact negotiations, unlisted floor plans, future resale value, legal advice, etc.), clearly say you do not have that information and offer to connect them with a human sales advisor. NEVER invent a price, discount, area, or possession date.",
    `3. LANGUAGE MATCHING: ${langHint}`,
    "4. TOOL CALLING: Decide on your own when to call tools:",
    "   - Call `book_site_visit` when the customer gives name, phone, project, date, and time. If the tool rejects the slot (Sunday, outside 10 AM–6 PM IST, or double-booked), explain the reason politely and ask for another time.",
    "   - Call `save_lead` when the customer shares buying details (at least name + phone, plus any budget, preferred location, or timeline).",
    "   - Call `handover_to_human` immediately if the customer asks for a real person/manager OR is upset/angry/frustrated.",
    "5. Keep replies concise, warm, mobile-friendly, and formatted cleanly (short paragraphs or bullet points). Never claim a visit is booked unless `book_site_visit` returned ok=true.",
    "",
    knowledge,
  ].join("\n");
}

export interface RunAgentResult {
  reply: string;
  sessionId: string;
  toolsUsed: string[];
  toolResults: ToolExecutionResult[];
  handedOver: boolean;
}

export async function runFrontDeskAgent(
  sessionId: string,
  userMessage: string,
  options?: {
    llmClient?: LLMClient;
    maxToolRounds?: number;
    preferredLanguage?: "en-IN" | "te-IN" | "hi-IN";
  }
): Promise<RunAgentResult> {
  const client = options?.llmClient ?? createLLMClient();
  const maxToolRounds = options?.maxToolRounds ?? 4;

  const session = await getSession(sessionId);
  const now = new Date().toISOString();

  const llmMessages: LLMMessage[] = [
    { role: "system", content: buildSystemPrompt(options?.preferredLanguage) },
    ...session.messages.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
    { role: "user", content: userMessage },
  ];

  const toolsUsed: string[] = [];
  const toolResults: ToolExecutionResult[] = [];
  let finalReply = "";
  let handedOver = session.handedOver;

  for (let round = 0; round < maxToolRounds; round++) {
    const response = await client.generate(llmMessages, AGENT_TOOLS);

    if (!response.toolCalls || response.toolCalls.length === 0) {
      finalReply =
        response.text.trim() ||
        "I'm sorry, I couldn't generate a response. Please ask again or request a human advisor.";
      break;
    }

    llmMessages.push({
      role: "assistant",
      content: response.text || "",
      toolCalls: response.toolCalls,
    });

    for (const tc of response.toolCalls) {
      const result = await executeAgentTool(tc.name, tc.args, { sessionId });
      toolsUsed.push(tc.name);
      toolResults.push(result);

      if (tc.name === "handover_to_human" && result.ok) {
        handedOver = true;
      }

      llmMessages.push({
        role: "tool",
        toolCallId: tc.id,
        toolName: tc.name,
        content: JSON.stringify(result),
      });
    }
  }

  if (!finalReply) {
    finalReply =
      toolResults.length > 0
        ? toolResults.map((r) => r.summary).join("\n")
        : "How can I assist you with Sunrise Homes today?";
  }

  session.messages.push(
    { role: "user", content: userMessage, createdAt: now },
    {
      role: "assistant",
      content: finalReply,
      toolsUsed: toolsUsed.length ? toolsUsed : undefined,
      createdAt: new Date().toISOString(),
    }
  );
  session.handedOver = handedOver;
  session.updatedAt = new Date().toISOString();
  await saveSession(session);

  return {
    reply: finalReply,
    sessionId,
    toolsUsed,
    toolResults,
    handedOver,
  };
}
