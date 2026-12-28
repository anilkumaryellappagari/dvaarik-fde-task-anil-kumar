export type LeadScore = "hot" | "warm" | "cold";

export type LeadSource = "chat" | "meta_ad" | "google_ad" | "website" | "referral" | string;

export interface ProjectConfig {
  type: string;
  sizeSqFt: string;
  priceRange: string;
}

export interface Project {
  id: string;
  name: string;
  location: string;
  landmark: string;
  status: string;
  possession: string;
  reraId: string;
  towers: string;
  accent: string;
  image?: string;
  gallery?: Array<{ src: string; caption: string }>;
  configurations: ProjectConfig[];
  amenities: string[];
  startingPriceLakhs: number;
  summary: string;
}

export interface SiteVisit {
  id: string;
  sessionId?: string;
  name: string;
  phone: string;
  project: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM (24-hour IST)
  notes?: string;
  createdAt: string;
}

export interface Lead {
  id: string;
  sessionId?: string;
  name: string;
  phone: string;
  project?: string;
  budget?: string;
  preferredLocation?: string;
  buyingTimeline?: string;
  score: LeadScore;
  scoreReason: string;
  source: LeadSource;
  followUpMessage?: string;
  createdAt: string;
}

export interface Handover {
  id: string;
  sessionId: string;
  reason: string;
  customerName?: string;
  customerPhone?: string;
  status: "open" | "resolved";
  createdAt: string;
}

export interface WebhookLog {
  id: string;
  event: "site_visit.booked" | "lead.hot";
  url: string;
  status: "sent" | "failed" | "skipped";
  attempts: number;
  statusCode?: number;
  signature?: string;
  error?: string;
  payloadSummary: string;
  createdAt: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  toolsUsed?: string[];
  createdAt: string;
}

export interface SessionData {
  sessionId: string;
  messages: ChatMessage[];
  handedOver: boolean;
  updatedAt: string;
}

export interface DatabaseSnapshot {
  visits: SiteVisit[];
  leads: Lead[];
  handovers: Handover[];
  webhookLogs: WebhookLog[];
  sessions: Record<string, SessionData>;
}

export interface ToolExecutionResult {
  toolName: string;
  ok: boolean;
  summary: string;
  data?: unknown;
}
