import { AGENT_TOOLS, type ToolDefinition } from "./tools";

export type LLMProvider = "gemini" | "groq" | "openai" | "anthropic" | "ollama";

export interface LLMToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

export interface LLMMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  toolCallId?: string;
  toolName?: string;
  toolCalls?: LLMToolCall[];
}

export interface LLMResponse {
  text: string;
  toolCalls: LLMToolCall[];
}

export interface LLMClient {
  generate(messages: LLMMessage[], tools: ToolDefinition[]): Promise<LLMResponse>;
}

export function resolveLLMProvider(): LLMProvider {
  const configured = (process.env.LLM_PROVIDER ?? "").trim().toLowerCase();
  if (
    configured === "gemini" ||
    configured === "groq" ||
    configured === "openai" ||
    configured === "anthropic" ||
    configured === "ollama"
  ) {
    return configured;
  }
  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.GROQ_API_KEY) return "groq";
  if (process.env.OPENAI_API_KEY) return "openai";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  return "ollama";
}

export function createLLMClient(): LLMClient {
  const provider = resolveLLMProvider();

  switch (provider) {
    case "gemini":
      return createGeminiClient();
    case "groq":
      return createOpenAICompatibleClient({
        name: "groq",
        baseUrl: "https://api.groq.com/openai/v1",
        apiKey: process.env.GROQ_API_KEY ?? "",
        model: process.env.LLM_MODEL || "openai/gpt-oss-120b",
      });
    case "openai":
      return createOpenAICompatibleClient({
        name: "openai",
        baseUrl: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
        apiKey: process.env.OPENAI_API_KEY ?? "",
        model: process.env.LLM_MODEL || "gpt-4o-mini",
      });
    case "ollama":
      return createOpenAICompatibleClient({
        name: "ollama",
        baseUrl: `${(process.env.OLLAMA_BASE_URL || "http://localhost:11434").replace(/\/$/, "")}/v1`,
        apiKey: "ollama",
        model: process.env.LLM_MODEL || "qwen2.5:7b",
      });
    case "anthropic":
      return createAnthropicClient();
  }
}

function createOpenAICompatibleClient(cfg: {
  name: string;
  baseUrl: string;
  apiKey: string;
  model: string;
}): LLMClient {
  return {
    async generate(messages, tools) {
      if (cfg.name !== "ollama" && !cfg.apiKey) {
        throw new Error(
          `Missing API key for provider "${cfg.name}". Set it in .env.local (see .env.example).`
        );
      }

      const formattedMessages = messages.map((m) => {
        if (m.role === "tool") {
          return {
            role: "tool",
            tool_call_id: m.toolCallId ?? "call_0",
            content: m.content,
          };
        }
        if (m.role === "assistant" && m.toolCalls?.length) {
          return {
            role: "assistant",
            content: m.content || null,
            tool_calls: m.toolCalls.map((tc) => ({
              id: tc.id,
              type: "function",
              function: {
                name: tc.name,
                arguments: JSON.stringify(tc.args),
              },
            })),
          };
        }
        return { role: m.role, content: m.content };
      });

      const formattedTools = tools.map((t) => {
        const requiredSet = new Set(t.parameters.required);
        const properties: Record<string, { type: string | string[]; description: string }> = {};
        for (const [key, spec] of Object.entries(t.parameters.properties)) {
          // OpenAI/Groq strict validators often emit `null` for unknown optional args
          properties[key] = requiredSet.has(key)
            ? spec
            : { ...spec, type: [spec.type, "null"] };
        }
        return {
          type: "function",
          function: {
            name: t.name,
            description: t.description,
            parameters: {
              ...t.parameters,
              properties,
            },
          },
        };
      });

      const requestBody = JSON.stringify({
        model: cfg.model,
        messages: formattedMessages,
        tools: formattedTools,
        tool_choice: "auto",
        temperature: 0.2,
      });

      let res: Response | null = null;
      for (let attempt = 1; attempt <= 2; attempt++) {
        res = await fetch(`${cfg.baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}),
          },
          body: requestBody,
        });
        if (res.status !== 429 || attempt === 2) break;
        const retryAfter = Number(res.headers.get("retry-after") || "3");
        await new Promise((r) =>
          setTimeout(r, Math.min(Math.max(retryAfter, 1), 6) * 1000)
        );
      }

      if (!res || !res.ok) {
        const errText = res ? await res.text() : "No response";
        throw new Error(`${cfg.name} API error (${res?.status ?? 0}): ${errText}`);
      }

      const json = (await res.json()) as {
        choices?: Array<{
          message?: {
            content?: string | null;
            tool_calls?: Array<{
              id?: string;
              function?: { name?: string; arguments?: string };
            }>;
          };
        }>;
      };

      const msg = json.choices?.[0]?.message;
      const toolCalls: LLMToolCall[] = (msg?.tool_calls ?? []).map((tc, idx) => {
        let parsedArgs: Record<string, unknown> = {};
        try {
          parsedArgs = tc.function?.arguments
            ? (JSON.parse(tc.function.arguments) as Record<string, unknown>)
            : {};
        } catch {
          parsedArgs = {};
        }
        return {
          id: tc.id || `call_${idx}`,
          name: tc.function?.name ?? "",
          args: parsedArgs,
        };
      });

      return {
        text: msg?.content ?? "",
        toolCalls,
      };
    },
  };
}

function createGeminiClient(): LLMClient {
  const apiKey = process.env.GEMINI_API_KEY ?? "";
  const model = process.env.LLM_MODEL || "gemini-3.5-flash-lite";

  return {
    async generate(messages, tools) {
      if (!apiKey) {
        throw new Error("Missing GEMINI_API_KEY. Set it in .env.local (see .env.example).");
      }

      const systemMsg = messages.find((m) => m.role === "system")?.content ?? "";
      const contents: Array<{ role: string; parts: Array<Record<string, unknown>> }> = [];

      for (const m of messages) {
        if (m.role === "system") continue;
        if (m.role === "user") {
          contents.push({ role: "user", parts: [{ text: m.content }] });
        } else if (m.role === "assistant") {
          const parts: Array<Record<string, unknown>> = [];
          if (m.content) parts.push({ text: m.content });
          for (const tc of m.toolCalls ?? []) {
            parts.push({ functionCall: { name: tc.name, args: tc.args } });
          }
          contents.push({ role: "model", parts });
        } else if (m.role === "tool") {
          contents.push({
            role: "user",
            parts: [
              {
                functionResponse: {
                  name: m.toolName ?? "tool",
                  response: { result: m.content },
                },
              },
            ],
          });
        }
      }

      const functionDeclarations = tools.map((t) => ({
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      }));

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        apiKey
      )}`;

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: systemMsg ? { parts: [{ text: systemMsg }] } : undefined,
          contents,
          tools: [{ functionDeclarations }],
          generationConfig: { temperature: 0.2 },
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gemini API error (${res.status}): ${errText}`);
      }

      const json = (await res.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{
              text?: string;
              functionCall?: { name: string; args?: Record<string, unknown> };
            }>;
          };
        }>;
      };

      const parts = json.candidates?.[0]?.content?.parts ?? [];
      const textParts: string[] = [];
      const toolCalls: LLMToolCall[] = [];

      parts.forEach((p, idx) => {
        if (p.text) textParts.push(p.text);
        if (p.functionCall?.name) {
          toolCalls.push({
            id: `gemini_call_${idx}`,
            name: p.functionCall.name,
            args: p.functionCall.args ?? {},
          });
        }
      });

      return {
        text: textParts.join("\n").trim(),
        toolCalls,
      };
    },
  };
}

function createAnthropicClient(): LLMClient {
  const apiKey = process.env.ANTHROPIC_API_KEY ?? "";
  const model = process.env.LLM_MODEL || "claude-3-5-sonnet-latest";

  return {
    async generate(messages, tools) {
      if (!apiKey) {
        throw new Error("Missing ANTHROPIC_API_KEY. Set it in .env.local (see .env.example).");
      }

      const systemMsg = messages.find((m) => m.role === "system")?.content ?? "";
      const formattedMessages: Array<Record<string, unknown>> = [];

      for (const m of messages) {
        if (m.role === "system") continue;
        if (m.role === "user") {
          formattedMessages.push({ role: "user", content: m.content });
        } else if (m.role === "assistant") {
          const content: Array<Record<string, unknown>> = [];
          if (m.content) content.push({ type: "text", text: m.content });
          for (const tc of m.toolCalls ?? []) {
            content.push({
              type: "tool_use",
              id: tc.id,
              name: tc.name,
              input: tc.args,
            });
          }
          formattedMessages.push({ role: "assistant", content });
        } else if (m.role === "tool") {
          formattedMessages.push({
            role: "user",
            content: [
              {
                type: "tool_result",
                tool_use_id: m.toolCallId ?? "call_0",
                content: m.content,
              },
            ],
          });
        }
      }

      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model,
          max_tokens: 1024,
          system: systemMsg,
          messages: formattedMessages,
          tools: tools.map((t) => ({
            name: t.name,
            description: t.description,
            input_schema: t.parameters,
          })),
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Anthropic API error (${res.status}): ${errText}`);
      }

      const json = (await res.json()) as {
        content?: Array<{
          type: string;
          text?: string;
          id?: string;
          name?: string;
          input?: Record<string, unknown>;
        }>;
      };

      const textParts: string[] = [];
      const toolCalls: LLMToolCall[] = [];

      for (const block of json.content ?? []) {
        if (block.type === "text" && block.text) textParts.push(block.text);
        if (block.type === "tool_use" && block.name) {
          toolCalls.push({
            id: block.id ?? `anth_${toolCalls.length}`,
            name: block.name,
            args: block.input ?? {},
          });
        }
      }

      return {
        text: textParts.join("\n").trim(),
        toolCalls,
      };
    },
  };
}

export { AGENT_TOOLS };
