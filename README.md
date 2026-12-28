# Sunrise Homes — Mini AI Front Desk

A multilingual AI front desk for **Sunrise Homes** (a fictional Hyderabad real estate developer with 3 RERA-registered projects). Built with **Next.js (TypeScript)**, **Tailwind CSS**, **native LLM tool calling**, **HMAC-SHA256 signed webhooks**, **browser Voice (Web Speech API)**, and a **mobile-first Admin Dashboard**.

> **Note:** All projects, prices, RERA numbers, phone numbers, and sample leads are 100% fictional.

---

## Quick Setup (5 Commands or Fewer)

```bash
git clone https://github.com/anilkumaryellappagari/dvaarik-fde-task-anil-kumar.git
cd dvaarik-fde-task-anil-kumar
npm install
cp .env.example .env.local   # Add ONE LLM key + CRM_WEBHOOK_URL + WEBHOOK_SECRET
npm run dev
```

On Windows PowerShell, use `Copy-Item .env.example .env.local` instead of `cp`.

Open:
- **Chat Front Desk (with Voice):** `http://localhost:3000`
- **Owner Admin Dashboard (Protected):** `http://localhost:3000/admin`
  - **Personal Admin Access Key (zero setup):** `SUN-OWNER-2026` (owner) or `SUN-SALES-2026` (sales) — customize/revoke anytime via `ADMIN_ACCESS_KEYS=name:key,name:key` in `.env.local`.
  - **Optional Google Sign-In:** set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `ADMIN_ALLOWED_EMAILS` in `.env.local` to show a "Continue with Google" button automatically.

Run automated tests (no LLM key required):
```bash
npm test            # Run all backend + frontend tests
npm run test:backend
npm run test:frontend
```

---

## Project Structure

```text
src/
├── app/                     # Thin Next.js routing layer (URLs & API endpoints)
│   ├── page.tsx             # /  -> HomeView
│   ├── admin/page.tsx       # /admin -> AdminView
│   └── api/                 # chat, leads/inbound, admin route handlers
├── frontend/                # All UI components, views & client helpers
│   ├── components/          # Navbar, ProjectShowcase (future 3D slot), ChatWindow
│   ├── views/               # HomeView, AdminView
│   └── lib/                 # ui-helpers.ts
├── backend/                 # All server, AI, DB, rules & webhook logic
│   ├── agent.ts, llm.ts, tools.ts
│   ├── rules.ts, webhook.ts, inbound.ts, db.ts
└── shared/                  # Shared types.ts & knowledge.json

tests/
├── backend/                 # rules-and-visits, webhooks, agent-and-inbound
└── frontend/                # ui-helpers
```

---

## What Is Built

| Feature | Details |
| :--- | :--- |
| **Knowledge Base (`src/shared/knowledge.json`)** | 24 verified facts across 3 Hyderabad projects: **Sunrise Meadow (Tellapur)**, **Sunrise Heights (Kondapur)**, and **Sunrise Gardens (Kompally)** — sizes, prices, landmarks, amenities, payment plans, visit hours, and FAQs. |
| **Chat API (`POST /chat` & `POST /api/chat`)** | Accepts `{ sessionId, message }`, maintains session history, strictly refuses to invent prices or unverified discounts, and replies in **English**, **Telugu (తెలుగు / Tenglish)**, or **Hindi (हिंदी / Hinglish)**. |
| **Agent Tools (`src/backend/tools.ts`)** | LLM decides when to call: `book_site_visit`, `save_lead`, and `handover_to_human`. |
| **Signed Outbound Webhook (`src/backend/webhook.ts`)** | Fires on every **booked visit** (`site_visit.booked`) and **hot lead** (`lead.hot`) to `CRM_WEBHOOK_URL` with **`X-Signature`** = `HMAC-SHA256(raw_body, WEBHOOK_SECRET)`. Retries up to **3 times with exponential backoff** and logs failures. |
| **Inbound Ad Lead API (`POST /leads/inbound` & `POST /api/leads/inbound`)** | Accepts `{ name, phone, project, source }`, saves the lead, and generates & stores the first WhatsApp-style follow-up message (nothing sent for real). |
| **Mobile-First Web UI (`src/frontend/`)** | Responsive **2D Chat + Project Showcase** (swappable slot ready for a future 3D campus upgrade), **Browser Voice button** (`en-IN`, `te-IN`, `hi-IN` speech-to-text + optional text-to-speech), and an **Admin Dashboard** showing leads, scores, sources, follow-ups, visits, handovers, and webhook logs. |
| **Multi-Provider LLM (`src/backend/llm.ts`)** | Switch via `LLM_PROVIDER` in `.env.local`: **Gemini**, **Groq**, **OpenAI**, **Anthropic**, or local **Ollama**. |
| **Zero-Config DB (`src/backend/db.ts`)** | Uses local persistent JSON store (`data/sunrise-store.json`) with zero setup. Automatically switches to **PostgreSQL** (`pg`) when `DATABASE_URL` is set (ideal for Vercel + Neon/Supabase). |

---

## Site Visit Rules (Enforced in Code)
- **Allowed days:** Monday to Saturday (**Sundays refused**).
- **Allowed hours:** **10:00 AM to 6:00 PM IST** (inclusive).
- **No double booking:** Two visits cannot be booked for the same project at the same date and time (different projects at the same time *are* allowed).

---

## Lead Scoring Rules (`src/backend/rules.ts`)

Every lead saved by `save_lead` is deterministically scored:

| Score | Rule |
| :--- | :--- |
| **`hot`** | Buying timeline **≤ 3 months** (or "immediate" / "asap" / "urgent") **AND** budget **≥ ₹65 Lakh**. |
| **`warm`** | Buying timeline **3–6 months**, **OR** budget **≥ ₹65 Lakh** without a confirmed >6-month horizon. |
| **`cold`** | Buying timeline **> 6 months** ("next year", "just exploring"), **OR** budget **< ₹45 Lakh**, **OR** no clear buying intent/budget. |

---

## Verifying the Webhook Signature

Every outbound webhook sends:
- Header `X-Signature`: hex-encoded `HMAC-SHA256(rawRequestBody, WEBHOOK_SECRET)`
- Header `X-Webhook-Event`: `site_visit.booked` or `lead.hot`

Quick Node check:
```js
const crypto = require("crypto");
const expected = crypto
  .createHmac("sha256", process.env.WEBHOOK_SECRET)
  .update(rawBody, "utf8")
  .digest("hex");
console.log(expected === req.headers["x-signature"]);
```

---

## Automated Tests (`tests/backend/` & `tests/frontend/`)

12 Vitest tests (8 backend + 4 frontend) run completely offline with an in-memory DB and mocked LLM (**no API key needed**):
1. Refuses visits before 10:00 AM, after 6:00 PM, and on Sundays.
2. Refuses double-booking the same project/date/time (allows different projects).
3. Verifies `hot`, `warm`, and `cold` lead scoring rules.
4. Verifies `HMAC-SHA256` `X-Signature` header accuracy.
5. Verifies **3 retries with exponential backoff** and failure logging.
6. Verifies `POST /leads/inbound` saves the lead and creates the WhatsApp follow-up message.
7. Verifies end-to-end agent tool calling (`book_site_visit`) with a mocked LLM.
8. Verifies `handover_to_human` escalates upset customers and flags the session.
9–12. Frontend UI helpers (`formatStartingPrice`, `getToolBadge`, `getScoreBadgeClass`, `stripMarkdownForSpeech`).

---

## Deploying to Vercel (Optional Bonus)

1. Push this repo to GitHub.
2. Import into Vercel and create a free **Neon** or **Supabase** Postgres database.
3. Add env vars in Vercel: `DATABASE_URL`, `LLM_PROVIDER`, your provider API key, `CRM_WEBHOOK_URL`, and `WEBHOOK_SECRET`.
4. Deploy — Vercel provides HTTPS automatically, which enables browser **microphone Voice input** on Chrome/Edge.

---

## WhatsApp Message to the Owner of Sunrise Homes

> Hi Srinivas garu! Quick update — your **Sunrise Homes AI Front Desk** is now live on our demo link. It answers buyer questions 24/7 in **English, Telugu/Tenglish, and Hindi/Hinglish** using only your approved project details for Meadow, Heights, and Gardens — it never guesses prices or discounts. It automatically books site visits (Mon–Sat, 10 AM–6 PM IST, zero double bookings), scores leads as Hot/Warm/Cold, prepares instant WhatsApp follow-ups for ad leads, and sends signed alerts to your CRM.
>
> **Next step:** Please test 2–3 chats on your phone and check the Admin tab.
>
> **What I need from you to go live:** (1) final price sheets & festival offers, (2) your CRM webhook URL, and (3) one sales advisor's phone/email for human handovers.
