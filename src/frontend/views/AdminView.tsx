"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarCheck,
  Eye,
  EyeOff,
  Flame,
  Lock,
  LogOut,
  MessageCircle,
  PhoneForwarded,
  RefreshCw,
  Send,
  ShieldCheck,
  Users,
  Webhook,
} from "lucide-react";
import { Navbar } from "@/frontend/components/Navbar";
import { getScoreBadgeClass } from "@/frontend/lib/ui-helpers";
import type { Handover, Lead, SiteVisit, WebhookLog } from "@/shared/types";

interface AdminData {
  adminUser?: string;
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
  const [needsAuth, setNeedsAuth] = useState(false);

  // Admin Sign-In form
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [googleEnabled, setGoogleEnabled] = useState(false);

  // Inbound ad lead simulator form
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
      if (res.status === 401) {
        const body = (await res.json().catch(() => ({}))) as { googleEnabled?: boolean };
        setGoogleEnabled(Boolean(body.googleEnabled));
        setNeedsAuth(true);
        setData(null);
        return;
      }
      if (!res.ok) throw new Error("Failed to fetch admin dashboard");
      const json = (await res.json()) as AdminData;
      setNeedsAuth(false);
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const errParam = new URLSearchParams(window.location.search).get("authError");
      if (errParam) {
        setAuthError(errParam);
        window.history.replaceState({}, "", "/admin");
      }
    }
    void loadData();
  }, [loadData]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAuthError(json.error || "Invalid credentials");
        return;
      }
      setPassword("");
      setNeedsAuth(false);
      await loadData();
    } catch {
      setAuthError("Unable to sign in right now. Please try again.");
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setData(null);
    setNeedsAuth(true);
    setUsername("");
    setPassword("");
  }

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

  if (needsAuth) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <main className="mx-auto flex min-h-[calc(100dvh-5rem)] max-w-md items-center justify-center px-4 py-10">
          <div className="w-full overflow-hidden rounded-3xl border border-slate-200/80 bg-white/95 shadow-[0_24px_60px_-24px_rgba(15,23,42,0.22)] backdrop-blur-xl">
            <div className="relative overflow-hidden bg-gradient-to-br from-[#0b1220] via-[#12263a] to-[#0f4c5c] px-6 py-7 text-center text-white">
              <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-teal-400/20 blur-2xl" />
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-sky-500 text-slate-950 shadow-lg shadow-teal-500/25">
                <Lock className="h-6 w-6" />
              </div>
              <h1 className="text-xl font-semibold tracking-tight">
                Admin Portal Sign In
              </h1>
              <p className="mt-1 text-xs text-slate-300">
                Restricted to authorized Sunrise Homes staff
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4 p-6">
              {authError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {authError}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Username
                </label>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter admin password"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-3.5 pr-10 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-slate-900 via-teal-800 to-sky-700 text-sm font-semibold text-white shadow-md shadow-teal-900/15 transition hover:from-slate-800 hover:to-sky-600 disabled:opacity-50"
              >
                <ShieldCheck className="h-4 w-4" />
                {authLoading ? "Signing in..." : "Sign In to Dashboard"}
              </button>

              <div className="relative py-1">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-[11px] uppercase tracking-wider text-slate-400">
                  <span className="bg-white px-2.5">or</span>
                </div>
              </div>

              <a
                href="/api/admin/google/start"
                className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.27 14.29A7.12 7.12 0 0 1 4.9 12c0-.8.14-1.57.37-2.29V6.62H1.29A11.99 11.99 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.98-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
                <span>Continue with Google</span>
              </a>

              <p className="rounded-xl border border-slate-200/70 bg-slate-50 px-3 py-2 text-center text-[11px] text-slate-500">
                {googleEnabled ? (
                  <>Only Gmail addresses listed in <code className="font-mono">ADMIN_ALLOWED_EMAILS</code> can sign in.</>
                ) : (
                  <>
                    Password login uses <code className="font-mono">ADMIN_USERNAME</code> /{" "}
                    <code className="font-mono">ADMIN_PASSWORD</code>. To enable Google login, add{" "}
                    <code className="font-mono">GOOGLE_CLIENT_ID</code>,{" "}
                    <code className="font-mono">GOOGLE_CLIENT_SECRET</code> &amp;{" "}
                    <code className="font-mono">ADMIN_ALLOWED_EMAILS</code> to{" "}
                    <code className="font-mono">.env.local</code>.
                  </>
                )}
              </p>
            </form>
          </div>
        </main>
      </div>
    );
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
              Leads, scores, inbound WhatsApp follow-ups, booked site visits &amp; signed CRM webhooks.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {data && (
              <>
                {data.adminUser && (
                  <span className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800">
                    Signed in: <strong>{data.adminUser}</strong>
                  </span>
                )}
                <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600">
                  DB: <strong className="text-slate-900">{data.storageMode}</strong>
                </span>
                <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600">
                  LLM: <strong className="text-slate-900">{data.llmProvider}</strong>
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
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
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
          <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Users className="h-4 w-4 text-teal-600" /> Total Leads
            </div>
            <div className="mt-2 text-2xl font-semibold text-slate-900">
              {data?.counts.leads ?? 0}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Flame className="h-4 w-4 text-rose-500" /> Hot Leads
            </div>
            <div className="mt-2 text-2xl font-semibold text-rose-600">
              {data?.counts.hotLeads ?? 0}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <CalendarCheck className="h-4 w-4 text-emerald-600" /> Booked Visits
            </div>
            <div className="mt-2 text-2xl font-semibold text-emerald-700">
              {data?.counts.visits ?? 0}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <PhoneForwarded className="h-4 w-4 text-amber-500" /> Handovers
            </div>
            <div className="mt-2 text-2xl font-semibold text-amber-600">
              {data?.counts.handovers ?? 0}
            </div>
          </div>
          <div className="col-span-2 rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-sm sm:col-span-1">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Webhook className="h-4 w-4 text-sky-600" /> Webhook Errors
            </div>
            <div className="mt-2 text-2xl font-semibold text-slate-900">
              {data?.counts.webhookFailures ?? 0}
            </div>
          </div>
        </div>

        {/* Inbound Ad Lead Simulator */}
        <section className="rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold text-slate-900">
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
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-teal-500 focus:bg-white"
            />
            <input
              type="text"
              required
              placeholder="Phone (+91...)"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-teal-500 focus:bg-white"
            />
            <select
              value={form.project}
              onChange={(e) => setForm({ ...form, project: e.target.value })}
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-teal-500 focus:bg-white"
            >
              <option value="Sunrise Meadow">Sunrise Meadow</option>
              <option value="Sunrise Heights">Sunrise Heights</option>
              <option value="Sunrise Gardens">Sunrise Gardens</option>
            </select>
            <select
              value={form.source}
              onChange={(e) => setForm({ ...form, source: e.target.value })}
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-teal-500 focus:bg-white"
            >
              <option value="meta_ad">meta_ad</option>
              <option value="google_ad">google_ad</option>
              <option value="magicbricks">magicbricks</option>
              <option value="website">website</option>
            </select>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 text-sm font-medium text-white shadow-sm transition hover:from-amber-600 hover:to-orange-600 disabled:opacity-50"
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
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 shadow-sm">
          <div className="border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">
              Leads ({data?.leads.length ?? 0})
            </h2>
          </div>
          {!data || data.leads.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-400">
              No leads saved yet. Chat with the agent or submit an inbound ad lead above.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Lead</th>
                    <th className="px-4 py-3">Score</th>
                    <th className="px-4 py-3">Source</th>
                    <th className="px-4 py-3">Project / Location</th>
                    <th className="px-4 py-3">Budget &amp; Timeline</th>
                    <th className="px-5 py-3">WhatsApp Follow-Up / Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.leads.map((lead) => (
                    <tr key={lead.id} className="align-top hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-slate-900">{lead.name}</div>
                        <div className="text-xs text-slate-500">{lead.phone}</div>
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
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-600">
                        {lead.source}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {lead.project || lead.preferredLocation || "—"}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        <div>{lead.budget || "—"}</div>
                        <div className="text-slate-400">{lead.buyingTimeline || ""}</div>
                      </td>
                      <td className="max-w-xs px-5 py-3.5 text-xs leading-relaxed text-slate-600">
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
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 shadow-sm">
          <div className="border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">
              Booked Site Visits ({data?.visits.length ?? 0})
            </h2>
          </div>
          {!data || data.visits.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-400">
              No site visits booked yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Project</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Time (IST)</th>
                    <th className="px-4 py-3">Visitor</th>
                    <th className="px-5 py-3">Phone</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.visits.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-medium text-teal-800">
                        {v.project}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs">{v.date}</td>
                      <td className="px-4 py-3.5 font-mono text-xs">{v.time}</td>
                      <td className="px-4 py-3.5">{v.name}</td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">{v.phone}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Handovers & Webhook Logs */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 shadow-sm">
            <div className="border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">
                Human Handovers ({data?.handovers.length ?? 0})
              </h2>
            </div>
            {!data || data.handovers.length === 0 ? (
              <p className="px-5 py-6 text-center text-sm text-slate-400">
                No handovers triggered.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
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
                    <p className="mt-1 text-xs text-slate-600">{h.reason}</p>
                    <p className="mt-1 font-mono text-[11px] text-slate-400">
                      Session: {h.sessionId}
                      {h.customerPhone ? ` · ${h.customerPhone}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 shadow-sm">
            <div className="border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">
                Webhook Delivery Log ({data?.webhookLogs.length ?? 0})
              </h2>
            </div>
            {!data || data.webhookLogs.length === 0 ? (
              <p className="px-5 py-6 text-center text-sm text-slate-400">
                No webhooks fired yet. Book a visit or save a hot lead.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.webhookLogs.map((w) => (
                  <li key={w.id} className="px-5 py-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-900">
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
                    <p className="mt-1 text-slate-600">{w.payloadSummary}</p>
                    {w.signature && (
                      <p className="mt-1 truncate font-mono text-[10px] text-slate-400">
                        X-Signature: {w.signature}
                      </p>
                    )}
                    {w.error && (
                      <p className="mt-1 text-[11px] text-rose-600">{w.error}</p>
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
