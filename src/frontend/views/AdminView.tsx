"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarCheck,
  Flame,
  MessageCircle,
  PhoneForwarded,
  RefreshCw,
  Send,
  Users,
  Webhook,
} from "lucide-react";
import { Navbar } from "@/frontend/components/Navbar";
import { getScoreBadgeClass } from "@/frontend/lib/ui-helpers";
import type { Handover, Lead, SiteVisit, WebhookLog } from "@/shared/types";

interface AdminData {
  storageMode: string;
  llmProvider: string;
  counts: {
    leads: number;
    hotLeads: number;
    visits: number;
    handovers: number;
    webhookFailures: number;
  };
  leads: Lead[];
  visits: SiteVisit[];
  handovers: Handover[];
  webhookLogs: WebhookLog[];
}

export function AdminView() {
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "",
    phone: "",
    project: "Sunrise Meadow",
    source: "meta_ad",
  });
  const [submitting, setSubmitting] = useState(false);
  const [latestFollowUp, setLatestFollowUp] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to fetch admin dashboard");
      const json = (await res.json()) as AdminData;
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function submitInboundLead(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || !form.phone.trim()) return;
    setSubmitting(true);
    setLatestFollowUp(null);
    try {
      const res = await fetch("/api/leads/inbound", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Inbound lead failed");
      setLatestFollowUp(json.followUpMessage);
      setForm({ name: "", phone: "", project: "Sunrise Meadow", source: "meta_ad" });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save inbound lead");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Owner Admin Dashboard
            </h1>
            <p className="text-sm text-slate-500">
              Leads, scores, inbound WhatsApp follow-ups, booked site visits & signed CRM webhooks.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {data && (
              <>
                <span className="rounded-full border border-[#e7e2d9] bg-white px-3 py-1 text-xs font-medium text-[#4b5959]">
                  DB: <strong className="text-[#0f3d3e]">{data.storageMode}</strong>
                </span>
                <span className="rounded-full border border-[#e7e2d9] bg-white px-3 py-1 text-xs font-medium text-[#4b5959]">
                  LLM: <strong className="text-[#0f3d3e]">{data.llmProvider}</strong>
                </span>
              </>
            )}
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-slate-900 to-teal-800 px-3.5 py-2 text-xs font-medium text-white shadow-sm transition hover:from-slate-800 hover:to-teal-700"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-2xl border border-[#e7e2d9] bg-white p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-[#5c6b6b]">
              <Users className="h-4 w-4 text-[#0f3d3e]" /> Total Leads
            </div>
            <div className="mt-2 text-2xl font-semibold text-[#172121]">
              {data?.counts.leads ?? 0}
            </div>
          </div>
          <div className="rounded-2xl border border-[#e7e2d9] bg-white p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-[#5c6b6b]">
              <Flame className="h-4 w-4 text-rose-600" /> Hot Leads
            </div>
            <div className="mt-2 text-2xl font-semibold text-rose-700">
              {data?.counts.hotLeads ?? 0}
            </div>
          </div>
          <div className="rounded-2xl border border-[#e7e2d9] bg-white p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-[#5c6b6b]">
              <CalendarCheck className="h-4 w-4 text-emerald-700" /> Booked Visits
            </div>
            <div className="mt-2 text-2xl font-semibold text-emerald-800">
              {data?.counts.visits ?? 0}
            </div>
          </div>
          <div className="rounded-2xl border border-[#e7e2d9] bg-white p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-[#5c6b6b]">
              <PhoneForwarded className="h-4 w-4 text-amber-600" /> Handovers
            </div>
            <div className="mt-2 text-2xl font-semibold text-amber-700">
              {data?.counts.handovers ?? 0}
            </div>
          </div>
          <div className="col-span-2 rounded-2xl border border-[#e7e2d9] bg-white p-4 sm:col-span-1">
            <div className="flex items-center gap-2 text-xs font-medium text-[#5c6b6b]">
              <Webhook className="h-4 w-4 text-slate-600" /> Webhook Errors
            </div>
            <div className="mt-2 text-2xl font-semibold text-[#172121]">
              {data?.counts.webhookFailures ?? 0}
            </div>
          </div>
        </div>

        {/* Inbound Ad Lead Simulator */}
        <section className="rounded-2xl border border-[#e7e2d9] bg-white p-5">
          <div className="mb-3 flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-emerald-700" />
            <h2 className="text-sm font-semibold text-[#172121]">
              Test Inbound Ad Lead (POST /leads/inbound)
            </h2>
          </div>
          <form
            onSubmit={submitInboundLead}
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
          >
            <input
              type="text"
              required
              placeholder="Full name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="h-10 rounded-xl border border-[#e7e2d9] bg-[#faf8f4] px-3 text-sm outline-none focus:border-[#0f3d3e] focus:bg-white"
            />
            <input
              type="text"
              required
              placeholder="Phone (+91...)"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="h-10 rounded-xl border border-[#e7e2d9] bg-[#faf8f4] px-3 text-sm outline-none focus:border-[#0f3d3e] focus:bg-white"
            />
            <select
              value={form.project}
              onChange={(e) => setForm({ ...form, project: e.target.value })}
              className="h-10 rounded-xl border border-[#e7e2d9] bg-[#faf8f4] px-3 text-sm outline-none focus:border-[#0f3d3e] focus:bg-white"
            >
              <option value="Sunrise Meadow">Sunrise Meadow</option>
              <option value="Sunrise Heights">Sunrise Heights</option>
              <option value="Sunrise Gardens">Sunrise Gardens</option>
            </select>
            <select
              value={form.source}
              onChange={(e) => setForm({ ...form, source: e.target.value })}
              className="h-10 rounded-xl border border-[#e7e2d9] bg-[#faf8f4] px-3 text-sm outline-none focus:border-[#0f3d3e] focus:bg-white"
            >
              <option value="meta_ad">meta_ad</option>
              <option value="google_ad">google_ad</option>
              <option value="magicbricks">magicbricks</option>
              <option value="website">website</option>
            </select>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-4 text-sm font-medium text-white transition hover:bg-amber-700 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {submitting ? "Saving..." : "Submit Ad Lead"}
            </button>
          </form>

          {latestFollowUp && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-950">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
                Generated WhatsApp Follow-Up (Stored — Not Sent)
              </p>
              <p className="mt-1 whitespace-pre-wrap leading-relaxed">{latestFollowUp}</p>
            </div>
          )}
        </section>

        {/* Leads Table */}
        <section className="overflow-hidden rounded-2xl border border-[#e7e2d9] bg-white">
          <div className="border-b border-[#e7e2d9] px-5 py-3.5">
            <h2 className="text-sm font-semibold text-[#172121]">
              Leads ({data?.leads.length ?? 0})
            </h2>
          </div>
          {!data || data.leads.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-[#7a8989]">
              No leads saved yet. Chat with the agent or submit an inbound ad lead above.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="bg-[#faf8f4] text-xs uppercase tracking-wider text-[#5c6b6b]">
                  <tr>
                    <th className="px-5 py-3">Lead</th>
                    <th className="px-4 py-3">Score</th>
                    <th className="px-4 py-3">Source</th>
                    <th className="px-4 py-3">Project / Location</th>
                    <th className="px-4 py-3">Budget & Timeline</th>
                    <th className="px-5 py-3">WhatsApp Follow-Up / Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0ece4]">
                  {data.leads.map((lead) => (
                    <tr key={lead.id} className="align-top hover:bg-[#fcfbf9]">
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-[#172121]">{lead.name}</div>
                        <div className="text-xs text-[#5c6b6b]">{lead.phone}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase ${getScoreBadgeClass(
                            lead.score
                          )}`}
                        >
                          {lead.score}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-[#374343]">
                        {lead.source}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#374343]">
                        {lead.project || lead.preferredLocation || "—"}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#374343]">
                        <div>{lead.budget || "—"}</div>
                        <div className="text-[#7a8989]">{lead.buyingTimeline || ""}</div>
                      </td>
                      <td className="max-w-xs px-5 py-3.5 text-xs leading-relaxed text-[#4b5959]">
                        {lead.followUpMessage || lead.scoreReason}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Booked Site Visits */}
        <section className="overflow-hidden rounded-2xl border border-[#e7e2d9] bg-white">
          <div className="border-b border-[#e7e2d9] px-5 py-3.5">
            <h2 className="text-sm font-semibold text-[#172121]">
              Booked Site Visits ({data?.visits.length ?? 0})
            </h2>
          </div>
          {!data || data.visits.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-[#7a8989]">
              No site visits booked yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="bg-[#faf8f4] text-xs uppercase tracking-wider text-[#5c6b6b]">
                  <tr>
                    <th className="px-5 py-3">Project</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Time (IST)</th>
                    <th className="px-4 py-3">Visitor</th>
                    <th className="px-5 py-3">Phone</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0ece4]">
                  {data.visits.map((v) => (
                    <tr key={v.id} className="hover:bg-[#fcfbf9]">
                      <td className="px-5 py-3.5 font-medium text-[#0f3d3e]">
                        {v.project}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs">{v.date}</td>
                      <td className="px-4 py-3.5 font-mono text-xs">{v.time}</td>
                      <td className="px-4 py-3.5">{v.name}</td>
                      <td className="px-5 py-3.5 text-xs text-[#5c6b6b]">{v.phone}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Handovers & Webhook Logs */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="overflow-hidden rounded-2xl border border-[#e7e2d9] bg-white">
            <div className="border-b border-[#e7e2d9] px-5 py-3.5">
              <h2 className="text-sm font-semibold text-[#172121]">
                Human Handovers ({data?.handovers.length ?? 0})
              </h2>
            </div>
            {!data || data.handovers.length === 0 ? (
              <p className="px-5 py-6 text-center text-sm text-[#7a8989]">
                No handovers triggered.
              </p>
            ) : (
              <ul className="divide-y divide-[#f0ece4]">
                {data.handovers.map((h) => (
                  <li key={h.id} className="px-5 py-3.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-rose-800">
                        {h.customerName || "Customer"}
                      </span>
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-rose-700">
                        {h.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#4b5959]">{h.reason}</p>
                    <p className="mt-1 font-mono text-[11px] text-[#7a8989]">
                      Session: {h.sessionId}
                      {h.customerPhone ? ` · ${h.customerPhone}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="overflow-hidden rounded-2xl border border-[#e7e2d9] bg-white">
            <div className="border-b border-[#e7e2d9] px-5 py-3.5">
              <h2 className="text-sm font-semibold text-[#172121]">
                Webhook Delivery Log ({data?.webhookLogs.length ?? 0})
              </h2>
            </div>
            {!data || data.webhookLogs.length === 0 ? (
              <p className="px-5 py-6 text-center text-sm text-[#7a8989]">
                No webhooks fired yet. Book a visit or save a hot lead.
              </p>
            ) : (
              <ul className="divide-y divide-[#f0ece4]">
                {data.webhookLogs.map((w) => (
                  <li key={w.id} className="px-5 py-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-[#172121]">
                        {w.event}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          w.status === "sent"
                            ? "bg-emerald-100 text-emerald-800"
                            : w.status === "failed"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {w.status} ({w.attempts}x)
                      </span>
                    </div>
                    <p className="mt-1 text-[#4b5959]">{w.payloadSummary}</p>
                    {w.signature && (
                      <p className="mt-1 truncate font-mono text-[10px] text-[#7a8989]">
                        X-Signature: {w.signature}
                      </p>
                    )}
                    {w.error && (
                      <p className="mt-1 text-[11px] text-rose-700">{w.error}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
