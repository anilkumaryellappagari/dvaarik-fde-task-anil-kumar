import knowledge from "@/shared/knowledge.json";
import type { LeadScore, Project } from "@/shared/types";

export const PROJECTS: Project[] = knowledge.projects;

export function formatKnowledgeForPrompt(): string {
  const { company, projects, paymentPlans, faqs } = knowledge;

  const projectLines = projects
    .map((p) => {
      const configs = p.configurations
        .map((c) => `  - ${c.type}: ${c.sizeSqFt} | ${c.priceRange}`)
        .join("\n");
      return [
        `### ${p.name} (${p.location})`,
        `- Landmark: ${p.landmark}`,
        `- Status: ${p.status} | Possession: ${p.possession}`,
        `- Scale: ${p.towers} | RERA: ${p.reraId}`,
        `- Configurations & Prices:`,
        configs,
        `- Amenities: ${p.amenities.join(", ")}`,
        `- Summary: ${p.summary}`,
      ].join("\n");
    })
    .join("\n\n");

  const faqLines = faqs.map((f) => `- Q: ${f.q}\n  A: ${f.a}`).join("\n");
  const paymentLines = paymentPlans.map((line) => `- ${line}`).join("\n");

  return [
    `# COMPANY KNOWLEDGE BASE — ${company.name}`,
    `- Tagline: ${company.tagline}`,
    `- City: ${company.city}`,
    `- Head Office: ${company.headOffice}`,
    `- Phone: ${company.phone} | Email: ${company.email}`,
    `- Site Visit Hours: ${company.siteVisitHours}`,
    `- About: ${company.about}`,
    "",
    "# PROJECTS",
    projectLines,
    "",
    "# PAYMENT PLANS",
    paymentLines,
    "",
    "# FAQs",
    faqLines,
  ].join("\n");
}

/**
 * Matches user/LLM project names or aliases to a canonical project name.
 */
export function normalizeProjectName(input: string): string | null {
  const cleaned = input.trim().toLowerCase();
  if (!cleaned) return null;

  for (const project of PROJECTS) {
    const id = project.id.toLowerCase();
    const name = project.name.toLowerCase();
    const shortName = name.replace("sunrise ", "");
    const cityArea = project.location.split(",")[0].trim().toLowerCase();

    if (
      cleaned === name ||
      cleaned === id ||
      cleaned === shortName ||
      cleaned.includes(shortName) ||
      cleaned.includes(cityArea)
    ) {
      return project.name;
    }
  }
  return null;
}

export interface SlotValidationResult {
  valid: boolean;
  normalizedDate?: string;
  normalizedTime?: string;
  reason?: string;
}

/**
 * Validates that a site visit is Monday–Saturday, 10:00 AM to 6:00 PM IST.
 * Expects date as YYYY-MM-DD and time as HH:MM (24-hour) or e.g. "2:30 PM".
 */
export function validateSiteVisitSlot(
  dateInput: string,
  timeInput: string
): SlotValidationResult {
  const dateTrimmed = dateInput.trim();
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateTrimmed);
  if (!dateMatch) {
    return {
      valid: false,
      reason: "Please provide the visit date in YYYY-MM-DD format (e.g., 2026-12-30).",
    };
  }

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));

  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return { valid: false, reason: "That calendar date is not valid." };
  }

  // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  if (dt.getUTCDay() === 0) {
    return {
      valid: false,
      reason:
        "Site visits are closed on Sundays. Please choose a day from Monday to Saturday, 10:00 AM to 6:00 PM IST.",
    };
  }

  const parsedTime = parseTimeTo24Hour(timeInput);
  if (!parsedTime) {
    return {
      valid: false,
      reason: "Please provide a valid time (e.g., 10:30, 14:00, or 2:00 PM IST).",
    };
  }

  const totalMinutes = parsedTime.hour * 60 + parsedTime.minute;
  const openMinutes = 10 * 60; // 10:00 AM IST
  const closeMinutes = 18 * 60; // 6:00 PM IST

  if (totalMinutes < openMinutes || totalMinutes > closeMinutes) {
    return {
      valid: false,
      reason:
        "Site visits are only available between 10:00 AM and 6:00 PM IST, Monday to Saturday.",
    };
  }

  const normalizedTime = `${String(parsedTime.hour).padStart(2, "0")}:${String(
    parsedTime.minute
  ).padStart(2, "0")}`;

  return {
    valid: true,
    normalizedDate: dateTrimmed,
    normalizedTime,
  };
}

function parseTimeTo24Hour(raw: string): { hour: number; minute: number } | null {
  const s = raw.trim().toUpperCase().replace(/\s*IST\s*$/i, "");

  // 12-hour format like "2:30 PM", "10 AM", "04:15PM"
  const m12 = /^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/.exec(s);
  if (m12) {
    let hour = Number(m12[1]);
    const minute = Number(m12[2] ?? "0");
    const period = m12[3];
    if (hour < 1 || hour > 12 || minute < 0 || minute > 59) return null;
    if (period === "AM" && hour === 12) hour = 0;
    if (period === "PM" && hour !== 12) hour += 12;
    return { hour, minute };
  }

  // 24-hour format like "10:00", "14:30", "18:00"
  const m24 = /^(\d{1,2}):(\d{2})$/.exec(s);
  if (m24) {
    const hour = Number(m24[1]);
    const minute = Number(m24[2]);
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
    return { hour, minute };
  }

  return null;
}

/**
 * Parses free-text Indian budgets like "80L", "₹1.2 Cr", "1.5 crore", "65 lakhs", "7500000"
 * into Lakhs (INR). Returns null if unparseable.
 */
export function parseBudgetToLakhs(raw?: string): number | null {
  if (!raw) return null;
  const text = raw.toLowerCase().replace(/,/g, "").replace(/₹|rs\.?|inr/g, "").trim();

  // Crore formats: "1.5 cr", "2 crore", "1.2cr"
  const crMatch = /(\d+(?:\.\d+)?)\s*(?:cr|crore|crores)\b/.exec(text);
  if (crMatch) {
    return Number(crMatch[1]) * 100;
  }

  // Lakh formats: "80l", "75 lakh", "90 lakhs", "65 lac"
  const lakhMatch = /(\d+(?:\.\d+)?)\s*(?:l|lac|lacs|lakh|lakhs)\b/.exec(text);
  if (lakhMatch) {
    return Number(lakhMatch[1]);
  }

  // Full rupee numbers: "8500000" -> 85 lakhs
  const numMatch = /(\d{6,9})/.exec(text);
  if (numMatch) {
    return Number(numMatch[1]) / 100000;
  }

  // Range/bare small number fallback e.g. "80-90" -> take higher or first
  const bareMatch = /^(\d+(?:\.\d+)?)/.exec(text);
  if (bareMatch) {
    const val = Number(bareMatch[1]);
    if (val > 0 && val <= 10) return val * 100; // likely crores e.g. "1.5"
    if (val > 10 && val < 1000) return val; // likely lakhs e.g. "85"
  }

  return null;
}

/**
 * Parses buying timeline text into estimated months. Returns null if unknown.
 */
export function parseTimelineToMonths(raw?: string): number | null {
  if (!raw) return null;
  const text = raw.toLowerCase().trim();

  if (
    /(immediate|asap|urgent|ready to move|this month|now|right away|within a week|1 week)/.test(
      text
    )
  ) {
    return 1;
  }

  const weekMatch = /(\d+)\s*week/.exec(text);
  if (weekMatch) return Math.max(0.5, Number(weekMatch[1]) / 4);

  const monthRangeMatch = /(\d+)\s*(?:-|to)\s*(\d+)\s*month/.exec(text);
  if (monthRangeMatch) {
    // Use the upper bound so "3-6 months" is scored conservatively as 6 months (warm)
    return Number(monthRangeMatch[2]);
  }

  const monthMatch = /(\d+)\s*(?:month|months|mo|mos)/.exec(text);
  if (monthMatch) return Number(monthMatch[1]);

  const yearMatch = /(\d+(?:\.\d+)?)\s*(?:year|years|yr|yrs)/.exec(text);
  if (yearMatch) return Number(yearMatch[1]) * 12;

  if (/(just browsing|just exploring|no rush|next year|later|future|undecided)/.test(text)) {
    return 12;
  }

  return null;
}

/**
 * Deterministic lead scoring rules (documented in README.md):
 * - HOT:  Buying timeline <= 3 months AND budget >= ₹65 Lakh
 * - WARM: Buying timeline 3–6 months OR (timeline <= 3 months & budget ₹45L–₹64L)
 *         OR (budget >= ₹65L & timeline 4–6 months or unknown)
 * - COLD: Timeline > 6 months, OR budget < ₹45L, OR insufficient buying intent
 */
export function scoreLead(input: {
  budget?: string;
  preferredLocation?: string;
  buyingTimeline?: string;
}): { score: LeadScore; reason: string } {
  const budgetLakhs = parseBudgetToLakhs(input.budget);
  const timelineMonths = parseTimelineToMonths(input.buyingTimeline);

  if (timelineMonths !== null && timelineMonths <= 3 && budgetLakhs !== null && budgetLakhs >= 65) {
    return {
      score: "hot",
      reason: `High intent: timeline ≤ 3 months (${input.buyingTimeline}) and budget meets Sunrise Homes pricing (₹${budgetLakhs}L ≥ ₹65L).`,
    };
  }

  if (budgetLakhs !== null && budgetLakhs < 45) {
    return {
      score: "cold",
      reason: `Budget (₹${budgetLakhs}L) is below ₹45L threshold for Sunrise Homes projects (starting at ₹62L).`,
    };
  }

  if (timelineMonths !== null && timelineMonths > 6) {
    return {
      score: "cold",
      reason: `Long horizon: buying timeline is over 6 months (${input.buyingTimeline}).`,
    };
  }

  if (
    (timelineMonths !== null && timelineMonths <= 6) ||
    (budgetLakhs !== null && budgetLakhs >= 65)
  ) {
    const parts: string[] = [];
    if (timelineMonths !== null) parts.push(`timeline ~${timelineMonths} mo`);
    if (budgetLakhs !== null) parts.push(`budget ₹${budgetLakhs}L`);
    return {
      score: "warm",
      reason: `Moderate intent (${parts.join(", ")}). Worth timely follow-up.`,
    };
  }

  return {
    score: "cold",
    reason: "Exploratory lead without confirmed budget or near-term buying timeline.",
  };
}

/**
 * Generates the first WhatsApp-style follow-up message for an inbound ad lead.
 */
export function generateInboundFollowUp(input: {
  name: string;
  project?: string;
  source: string;
}): string {
  const matchedName = input.project ? normalizeProjectName(input.project) : null;
  const projectObj = PROJECTS.find((p) => p.name === matchedName);

  const firstName = input.name.trim().split(/\s+/)[0] || "there";

  if (projectObj) {
    const startConfig = projectObj.configurations[0];
    return `Hi ${firstName}! Thank you for your interest in *${projectObj.name}* (${projectObj.location}) via ${input.source}. Homes here start from ${startConfig.priceRange} (${startConfig.type}, ${startConfig.sizeSqFt}). Would you like to book a guided site visit? We're open *Mon–Sat, 10:00 AM–6:00 PM IST*. Reply with your preferred day & time and we'll confirm your slot!`;
  }

  return `Hi ${firstName}! Thank you for reaching out to *Sunrise Homes Hyderabad* via ${input.source}. We have 3 RERA-registered projects in Tellapur, Kondapur, and Kompally starting from ₹62 Lakh. Which location or BHK size interests you? Our site visits run *Mon–Sat, 10:00 AM–6:00 PM IST* — reply to schedule yours!`;
}
