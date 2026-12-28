import crypto from "crypto";
import type { WebhookLog } from "@/shared/types";
import { saveWebhookLog } from "./db";

export function signWebhookPayload(rawBody: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
}

export interface SendWebhookOptions {
  url?: string;
  secret?: string;
  maxRetries?: number;
  baseDelayMs?: number;
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
  persistLog?: boolean;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Sends a signed JSON webhook with HMAC-SHA256 in the X-Signature header.
 * Retries up to 3 times with exponential backoff and logs failures.
 */
export async function sendSignedWebhook(
  event: "site_visit.booked" | "lead.hot",
  payload: Record<string, unknown>,
  options: SendWebhookOptions = {}
): Promise<WebhookLog> {
  const url = options.url ?? process.env.CRM_WEBHOOK_URL ?? "";
  const secret = options.secret ?? process.env.WEBHOOK_SECRET ?? "dev-webhook-secret";
  const maxRetries = options.maxRetries ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 400;
  const fetchImpl = options.fetchImpl ?? fetch;
  const sleepImpl = options.sleepImpl ?? defaultSleep;
  const persistLog = options.persistLog ?? true;

  const bodyObj = {
    event,
    timestamp: new Date().toISOString(),
    data: payload,
  };
  const rawBody = JSON.stringify(bodyObj);
  const signature = signWebhookPayload(rawBody, secret);

  const summary = `${event}: ${String(payload.name ?? "Unknown")} ${
    payload.project ? `(${String(payload.project)})` : ""
  }`.trim();

  if (!url) {
    const skippedLog: WebhookLog = {
      id: `wh_${crypto.randomUUID().slice(0, 8)}`,
      event,
      url: "(not configured)",
      status: "skipped",
      attempts: 0,
      signature,
      error: "CRM_WEBHOOK_URL is not set",
      payloadSummary: summary,
      createdAt: new Date().toISOString(),
    };
    console.info(`[webhook] skipped (${event}): CRM_WEBHOOK_URL not configured`);
    if (persistLog) await saveWebhookLog(skippedLog);
    return skippedLog;
  }

  let attempts = 0;
  let lastStatusCode: number | undefined;
  let lastError: string | undefined;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    attempts = attempt;
    try {
      const response = await fetchImpl(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Signature": signature,
          "X-Webhook-Event": event,
        },
        body: rawBody,
      });

      lastStatusCode = response.status;
      if (response.ok) {
        const sentLog: WebhookLog = {
          id: `wh_${crypto.randomUUID().slice(0, 8)}`,
          event,
          url,
          status: "sent",
          attempts,
          statusCode: response.status,
          signature,
          payloadSummary: summary,
          createdAt: new Date().toISOString(),
        };
        if (persistLog) await saveWebhookLog(sentLog);
        return sentLog;
      }

      lastError = `HTTP ${response.status} ${response.statusText}`;
      console.warn(
        `[webhook] attempt ${attempt}/${maxRetries} failed for ${event}: ${lastError}`
      );
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      console.warn(
        `[webhook] attempt ${attempt}/${maxRetries} error for ${event}: ${lastError}`
      );
    }

    if (attempt < maxRetries) {
      const delay = baseDelayMs * Math.pow(2, attempt - 1);
      await sleepImpl(delay);
    }
  }

  console.error(
    `[webhook] FAILED after ${attempts} attempts for ${event} -> ${url}: ${lastError}`
  );

  const failedLog: WebhookLog = {
    id: `wh_${crypto.randomUUID().slice(0, 8)}`,
    event,
    url,
    status: "failed",
    attempts,
    statusCode: lastStatusCode,
    signature,
    error: lastError,
    payloadSummary: summary,
    createdAt: new Date().toISOString(),
  };
  if (persistLog) await saveWebhookLog(failedLog);
  return failedLog;
}
