import fs from "fs/promises";
import path from "path";
import { Pool } from "pg";
import type {
  ChatMessage,
  DatabaseSnapshot,
  Handover,
  Lead,
  SessionData,
  SiteVisit,
  WebhookLog,
} from "@/shared/types";

const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const LOCAL_DATA_DIR = IS_SERVERLESS
  ? path.join("/tmp", "sunrise-data")
  : path.join(process.cwd(), "data");
const LOCAL_DB_FILE = path.join(LOCAL_DATA_DIR, "sunrise-store.json");

function emptySnapshot(): DatabaseSnapshot {
  return {
    visits: [],
    leads: [],
    handovers: [],
    webhookLogs: [],
    sessions: {},
  };
}

// Optional in-memory override used in automated tests
let inMemoryStore: DatabaseSnapshot | null = null;

export function enableInMemoryStore(): void {
  inMemoryStore = emptySnapshot();
}

export function disableInMemoryStore(): void {
  inMemoryStore = null;
}

// Optional PostgreSQL pool when DATABASE_URL is configured (e.g., Vercel + Neon/Supabase)
let pgPool: Pool | null = null;
let pgInitialized = false;

function getPgPool(): Pool | null {
  if (inMemoryStore) return null;
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) return null;
  if (!pgPool) {
    pgPool = new Pool({
      connectionString: databaseUrl,
      ssl: databaseUrl.includes("localhost") ? false : { rejectUnauthorized: false },
    });
  }
  return pgPool;
}

async function ensurePgTables(pool: Pool): Promise<void> {
  if (pgInitialized) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS visits (
      id TEXT PRIMARY KEY,
      session_id TEXT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      project TEXT NOT NULL,
      visit_date TEXT NOT NULL,
      visit_time TEXT NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL,
      UNIQUE(project, visit_date, visit_time)
    );
    CREATE TABLE IF NOT EXISTS leads (
      id TEXT PRIMARY KEY,
      session_id TEXT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      project TEXT,
      budget TEXT,
      preferred_location TEXT,
      buying_timeline TEXT,
      score TEXT NOT NULL,
      score_reason TEXT NOT NULL,
      source TEXT NOT NULL,
      follow_up_message TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS handovers (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      customer_name TEXT,
      customer_phone TEXT,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS webhook_logs (
      id TEXT PRIMARY KEY,
      event TEXT NOT NULL,
      url TEXT NOT NULL,
      status TEXT NOT NULL,
      attempts INTEGER NOT NULL,
      status_code INTEGER,
      signature TEXT,
      error TEXT,
      payload_summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      session_id TEXT PRIMARY KEY,
      messages JSONB NOT NULL DEFAULT '[]'::jsonb,
      handed_over BOOLEAN NOT NULL DEFAULT FALSE,
      updated_at TEXT NOT NULL
    );
  `);
  pgInitialized = true;
}

async function readLocalSnapshot(): Promise<DatabaseSnapshot> {
  if (inMemoryStore) return inMemoryStore;
  try {
    const raw = await fs.readFile(LOCAL_DB_FILE, "utf8");
    return JSON.parse(raw) as DatabaseSnapshot;
  } catch {
    return emptySnapshot();
  }
}

async function writeLocalSnapshot(snapshot: DatabaseSnapshot): Promise<void> {
  if (inMemoryStore) {
    inMemoryStore = snapshot;
    return;
  }
  await fs.mkdir(LOCAL_DATA_DIR, { recursive: true });
  const tmpFile = `${LOCAL_DB_FILE}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(snapshot, null, 2), "utf8");
  await fs.rename(tmpFile, LOCAL_DB_FILE);
}

// ---------------------------------------------------------------------------
// Site Visits
// ---------------------------------------------------------------------------

export async function findConflictingVisit(
  project: string,
  date: string,
  time: string
): Promise<SiteVisit | null> {
  const pool = getPgPool();
  if (pool) {
    await ensurePgTables(pool);
    const res = await pool.query(
      `SELECT id, session_id, name, phone, project, visit_date, visit_time, notes, created_at
       FROM visits WHERE LOWER(project) = LOWER($1) AND visit_date = $2 AND visit_time = $3 LIMIT 1`,
      [project, date, time]
    );
    if (res.rows.length === 0) return null;
    const r = res.rows[0];
    return {
      id: r.id,
      sessionId: r.session_id ?? undefined,
      name: r.name,
      phone: r.phone,
      project: r.project,
      date: r.visit_date,
      time: r.visit_time,
      notes: r.notes ?? undefined,
      createdAt: r.created_at,
    };
  }

  const db = await readLocalSnapshot();
  return (
    db.visits.find(
      (v) =>
        v.project.toLowerCase() === project.toLowerCase() &&
        v.date === date &&
        v.time === time
    ) ?? null
  );
}

export async function insertVisit(visit: SiteVisit): Promise<SiteVisit> {
  const pool = getPgPool();
  if (pool) {
    await ensurePgTables(pool);
    await pool.query(
      `INSERT INTO visits (id, session_id, name, phone, project, visit_date, visit_time, notes, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        visit.id,
        visit.sessionId ?? null,
        visit.name,
        visit.phone,
        visit.project,
        visit.date,
        visit.time,
        visit.notes ?? null,
        visit.createdAt,
      ]
    );
    return visit;
  }

  const db = await readLocalSnapshot();
  db.visits.unshift(visit);
  await writeLocalSnapshot(db);
  return visit;
}

export async function listVisits(): Promise<SiteVisit[]> {
  const pool = getPgPool();
  if (pool) {
    await ensurePgTables(pool);
    const res = await pool.query(
      `SELECT id, session_id, name, phone, project, visit_date, visit_time, notes, created_at
       FROM visits ORDER BY created_at DESC`
    );
    return res.rows.map((r) => ({
      id: r.id,
      sessionId: r.session_id ?? undefined,
      name: r.name,
      phone: r.phone,
      project: r.project,
      date: r.visit_date,
      time: r.visit_time,
      notes: r.notes ?? undefined,
      createdAt: r.created_at,
    }));
  }

  const db = await readLocalSnapshot();
  return db.visits;
}

// ---------------------------------------------------------------------------
// Leads
// ---------------------------------------------------------------------------

export async function insertLead(lead: Lead): Promise<Lead> {
  const pool = getPgPool();
  if (pool) {
    await ensurePgTables(pool);
    await pool.query(
      `INSERT INTO leads (
        id, session_id, name, phone, project, budget, preferred_location,
        buying_timeline, score, score_reason, source, follow_up_message, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [
        lead.id,
        lead.sessionId ?? null,
        lead.name,
        lead.phone,
        lead.project ?? null,
        lead.budget ?? null,
        lead.preferredLocation ?? null,
        lead.buyingTimeline ?? null,
        lead.score,
        lead.scoreReason,
        lead.source,
        lead.followUpMessage ?? null,
        lead.createdAt,
      ]
    );
    return lead;
  }

  const db = await readLocalSnapshot();
  db.leads.unshift(lead);
  await writeLocalSnapshot(db);
  return lead;
}

export async function listLeads(): Promise<Lead[]> {
  const pool = getPgPool();
  if (pool) {
    await ensurePgTables(pool);
    const res = await pool.query(
      `SELECT id, session_id, name, phone, project, budget, preferred_location,
              buying_timeline, score, score_reason, source, follow_up_message, created_at
       FROM leads ORDER BY created_at DESC`
    );
    return res.rows.map((r) => ({
      id: r.id,
      sessionId: r.session_id ?? undefined,
      name: r.name,
      phone: r.phone,
      project: r.project ?? undefined,
      budget: r.budget ?? undefined,
      preferredLocation: r.preferred_location ?? undefined,
      buyingTimeline: r.buying_timeline ?? undefined,
      score: r.score,
      scoreReason: r.score_reason,
      source: r.source,
      followUpMessage: r.follow_up_message ?? undefined,
      createdAt: r.created_at,
    }));
  }

  const db = await readLocalSnapshot();
  return db.leads;
}

// ---------------------------------------------------------------------------
// Handovers
// ---------------------------------------------------------------------------

export async function insertHandover(handover: Handover): Promise<Handover> {
  const pool = getPgPool();
  if (pool) {
    await ensurePgTables(pool);
    await pool.query(
      `INSERT INTO handovers (id, session_id, reason, customer_name, customer_phone, status, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [
        handover.id,
        handover.sessionId,
        handover.reason,
        handover.customerName ?? null,
        handover.customerPhone ?? null,
        handover.status,
        handover.createdAt,
      ]
    );
    return handover;
  }

  const db = await readLocalSnapshot();
  db.handovers.unshift(handover);
  if (db.sessions[handover.sessionId]) {
    db.sessions[handover.sessionId].handedOver = true;
  }
  await writeLocalSnapshot(db);
  return handover;
}

export async function listHandovers(): Promise<Handover[]> {
  const pool = getPgPool();
  if (pool) {
    await ensurePgTables(pool);
    const res = await pool.query(
      `SELECT id, session_id, reason, customer_name, customer_phone, status, created_at
       FROM handovers ORDER BY created_at DESC`
    );
    return res.rows.map((r) => ({
      id: r.id,
      sessionId: r.session_id,
      reason: r.reason,
      customerName: r.customer_name ?? undefined,
      customerPhone: r.customer_phone ?? undefined,
      status: r.status,
      createdAt: r.created_at,
    }));
  }

  const db = await readLocalSnapshot();
  return db.handovers;
}

// ---------------------------------------------------------------------------
// Webhook Logs
// ---------------------------------------------------------------------------

export async function saveWebhookLog(log: WebhookLog): Promise<void> {
  const pool = getPgPool();
  if (pool) {
    await ensurePgTables(pool);
    await pool.query(
      `INSERT INTO webhook_logs (id, event, url, status, attempts, status_code, signature, error, payload_summary, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        log.id,
        log.event,
        log.url,
        log.status,
        log.attempts,
        log.statusCode ?? null,
        log.signature ?? null,
        log.error ?? null,
        log.payloadSummary,
        log.createdAt,
      ]
    );
    return;
  }

  const db = await readLocalSnapshot();
  db.webhookLogs.unshift(log);
  db.webhookLogs = db.webhookLogs.slice(0, 100);
  await writeLocalSnapshot(db);
}

export async function listWebhookLogs(): Promise<WebhookLog[]> {
  const pool = getPgPool();
  if (pool) {
    await ensurePgTables(pool);
    const res = await pool.query(
      `SELECT id, event, url, status, attempts, status_code, signature, error, payload_summary, created_at
       FROM webhook_logs ORDER BY created_at DESC LIMIT 100`
    );
    return res.rows.map((r) => ({
      id: r.id,
      event: r.event,
      url: r.url,
      status: r.status,
      attempts: r.attempts,
      statusCode: r.status_code ?? undefined,
      signature: r.signature ?? undefined,
      error: r.error ?? undefined,
      payloadSummary: r.payload_summary,
      createdAt: r.created_at,
    }));
  }

  const db = await readLocalSnapshot();
  return db.webhookLogs;
}

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------

export async function getSession(sessionId: string): Promise<SessionData> {
  const pool = getPgPool();
  if (pool) {
    await ensurePgTables(pool);
    const res = await pool.query(
      `SELECT session_id, messages, handed_over, updated_at FROM sessions WHERE session_id = $1`,
      [sessionId]
    );
    if (res.rows.length === 0) {
      return {
        sessionId,
        messages: [],
        handedOver: false,
        updatedAt: new Date().toISOString(),
      };
    }
    const r = res.rows[0];
    return {
      sessionId: r.session_id,
      messages: (r.messages ?? []) as ChatMessage[],
      handedOver: Boolean(r.handed_over),
      updatedAt: r.updated_at,
    };
  }

  const db = await readLocalSnapshot();
  return (
    db.sessions[sessionId] ?? {
      sessionId,
      messages: [],
      handedOver: false,
      updatedAt: new Date().toISOString(),
    }
  );
}

export async function saveSession(session: SessionData): Promise<void> {
  const pool = getPgPool();
  if (pool) {
    await ensurePgTables(pool);
    await pool.query(
      `INSERT INTO sessions (session_id, messages, handed_over, updated_at)
       VALUES ($1,$2::jsonb,$3,$4)
       ON CONFLICT (session_id) DO UPDATE SET
         messages = EXCLUDED.messages,
         handed_over = EXCLUDED.handed_over,
         updated_at = EXCLUDED.updated_at`,
      [
        session.sessionId,
        JSON.stringify(session.messages.slice(-30)),
        session.handedOver,
        session.updatedAt,
      ]
    );
    return;
  }

  const db = await readLocalSnapshot();
  db.sessions[session.sessionId] = {
    ...session,
    messages: session.messages.slice(-30),
  };
  await writeLocalSnapshot(db);
}

export function getStorageMode(): "postgres" | "memory" | "local-json" | "serverless-tmp" {
  if (inMemoryStore) return "memory";
  if (process.env.DATABASE_URL) return "postgres";
  return IS_SERVERLESS ? "serverless-tmp" : "local-json";
}
