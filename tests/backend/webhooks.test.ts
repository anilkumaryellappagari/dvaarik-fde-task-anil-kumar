import crypto from "crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { disableInMemoryStore, enableInMemoryStore, listWebhookLogs } from "@/backend/db";
import { sendSignedWebhook, signWebhookPayload } from "@/backend/webhook";

describe("Backend — Outbound Webhooks", () => {
  beforeEach(() => {
    enableInMemoryStore();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    disableInMemoryStore();
  });

  it("signs outbound webhook payload with HMAC-SHA256 X-Signature header", async () => {
    const secret = "super-test-secret";
    let capturedBody = "";
    let capturedSig = "";

    const mockFetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      capturedBody = String(init?.body ?? "");
      const headers = init?.headers as Record<string, string>;
      capturedSig = headers["X-Signature"];
      return new Response("ok", { status: 200 });
    });

    const log = await sendSignedWebhook(
      "lead.hot",
      { name: "Priya Sharma", project: "Sunrise Heights", score: "hot" },
      {
        url: "https://webhook.example.test/crm",
        secret,
        fetchImpl: mockFetch as typeof fetch,
        sleepImpl: async () => {},
      }
    );

    const expectedSig = crypto
      .createHmac("sha256", secret)
      .update(capturedBody, "utf8")
      .digest("hex");

    expect(log.status).toBe("sent");
    expect(log.attempts).toBe(1);
    expect(capturedSig).toBe(expectedSig);
    expect(signWebhookPayload(capturedBody, secret)).toBe(expectedSig);
  });

  it("retries failed webhooks up to 3 times with backoff and logs failure", async () => {
    const delays: number[] = [];
    const mockFetch = vi.fn(async () => new Response("Down", { status: 500 }));
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const log = await sendSignedWebhook(
      "site_visit.booked",
      { name: "Suresh Babu", project: "Sunrise Meadow" },
      {
        url: "https://webhook.example.test/fail",
        secret: "s",
        baseDelayMs: 100,
        fetchImpl: mockFetch as typeof fetch,
        sleepImpl: async (ms) => {
          delays.push(ms);
        },
      }
    );

    expect(mockFetch).toHaveBeenCalledTimes(3);
    expect(delays).toEqual([100, 200]);
    expect(log.status).toBe("failed");
    expect(log.attempts).toBe(3);
    expect(errSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalled();

    const storedLogs = await listWebhookLogs();
    expect(storedLogs).toHaveLength(1);
    expect(storedLogs[0].status).toBe("failed");
  });
});
