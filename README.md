# RepairQuote AI

**AI-powered repair quote assistant for landlords and homeowners.**

Describe a small home repair, and RepairQuote AI structures the issue, searches
compliant vendor data sources, prepares outreach drafts, helps you collect and
parse vendor replies, and presents the best repair options — all while you keep
final control of every message and decision.

> Demo login: `demo@repairquote.app` / `Demo1234!`

---

## Table of contents

1. [Product overview](#1-product-overview)
2. [Why this is an AI assistant, not a marketplace](#2-why-this-is-an-ai-repair-quote-assistant-not-a-marketplace)
3. [Architecture](#3-architecture)
4. [Mobile app screenshots](#4-mobile-app-screenshots)
5. [Local setup](#5-local-setup)
6. [Environment variables](#6-environment-variables)
7. [Mock mode](#7-mock-mode)
8. [Real provider mode](#8-real-provider-mode)
9. [Google Places setup](#9-google-places-setup)
10. [Yelp Fusion setup](#10-yelp-fusion-setup)
11. [Outreach compliance](#11-outreach-compliance)
12. [App Store checklist](#12-app-store-checklist)
13. [Privacy checklist](#13-privacy-checklist)
14. [Account deletion](#14-account-deletion)
15. [Roadmap](#15-roadmap)
16. [License](#16-license)

---

## 1. Product overview

RepairQuote AI is a productivity tool for US landlords and homeowners managing
small home repairs (plumbing, electrical, appliances, HVAC, locksmith, drywall,
cleaning, handyman work).

The core loop:

1. **Describe** — user submits a repair request with photos, urgency,
   availability and budget.
2. **Structure** — AI normalizes the issue: summary, vendor type, search
   terms, missing details, risk flags.
3. **Search** — vendor candidates are pulled from compliant data sources
   (official Google Places / Yelp Fusion APIs, admin-imported CSV, or mock
   data).
4. **Draft** — AI writes polite, privacy-aware outreach drafts (SMS / email /
   phone script). The user reviews, edits, copies and sends them manually.
5. **Collect** — the user pastes vendor replies; AI parses quote amounts,
   ranges, availability, conditions and declines, with a confidence score.
6. **Compare** — quotes are ranked by a transparent, deterministic formula
   (price 35%, availability 25%, rating 15%, distance 15%, response speed
   10%) into a Top 3 with recommendation reasons and risk notes.
7. **Choose** — user selects a vendor and gets a next-steps checklist.

## 2. Why this is an AI repair quote assistant, not a marketplace

This distinction drives the whole design and matters for App Store review:

- **We do not employ, vet, license, insure, or guarantee vendors.** Vendors are
  search results from data providers, clearly labeled with their source.
- **We do not process payments or take commissions.** No transactions occur in
  the app.
- **We do not auto-contact anyone.** v1 ships in `draft` outreach mode: AI only
  writes drafts; the user copies and sends them from their own SMS/email apps.
- **We do not scrape.** Vendor data comes only from official APIs (with terms
  compliance), user-imported CSVs, or fictional mock data.
- **Quotes are estimates.** The app repeats this disclaimer wherever quotes are
  shown: *"Quotes are estimates. Final price may vary after inspection."*

The product value is organization + AI assistance for a workflow landlords
already do manually — not intermediation.

## 3. Architecture

```
repairquote-ai/
├── apps/
│   ├── mobile/          # Expo (React Native + TypeScript + Expo Router)
│   │   └── src/
│   │       ├── app/     # file-based routes (tabs, auth, request flow, settings)
│   │       ├── api/     # ApiClient interface + RealApiClient + MockApiClient
│   │       ├── components/  # design system (cards, forms, timeline, ...)
│   │       └── stores/  # zustand auth store
│   ├── api/             # Fastify + Prisma + Zod (Node 20)
│   │   ├── prisma/      # schema.prisma (SQLite) + schema.postgres.prisma
│   │   └── src/
│   │       ├── routes/  # auth, properties, repair-requests, photos, ai,
│   │       │            # vendors, outreach, quotes, legal, audit
│   │       └── services/ # llm/, vendors/, sms/ provider connectors + state machine
│   └── admin/           # Vite + React + Ant Design operator console (internal)
├── packages/
│   └── shared/          # types, Zod schemas, constants, deterministic AI
│                        # fallback engine, mock vendor dataset, legal docs
├── docker-compose.yml   # Postgres + API
└── .env.example
```

Key design decisions:

- **Shared deterministic AI engine** (`packages/shared/src/aiFallback.ts`) is
  used by the backend `MockLLMProvider`, as a fallback when real LLM output
  fails Zod validation, and by the mobile app's offline mock mode. The app can
  never crash on malformed AI output.
- **Provider abstractions** — `LLMProvider`, `VendorProvider`, `SmsProvider`
  interfaces with mock implementations selected automatically when API keys
  are absent.
- **State machine** — repair requests move through
  `draft → submitted → structured → vendors_found → outreach_drafted →
  outreach_in_progress → replies_received → quotes_ranked → vendor_selected →
  closed` (plus `cancelled`). Illegal transitions are rejected server-side.
- **Append-only audit log** — every state transition, AI action, consent
  change and blocked outreach attempt is recorded.

## 4. Mobile app screenshots

| Home | New request | AI review | Vendors | Drafts | Quotes |
|---|---|---|---|---|---|
| _placeholder_ | _placeholder_ | _placeholder_ | _placeholder_ | _placeholder_ | _placeholder_ |

(Add screenshots from the iOS simulator before publishing.)

## 5. Local setup

Prerequisites: Node 20+, npm 10+, (optional) Docker Desktop, (optional) Xcode
or the Expo Go app on your phone.

```bash
git clone <your-repo-url> repairquote-ai
cd repairquote-ai

# 1. Install workspace deps (shared, api, admin)
npm install

# 2. Install mobile deps (separate tree because of React Native)
cd apps/mobile && npm install && cd ../..

# 3. Set up the backend (SQLite — zero config)
cd apps/api
copy ..\..\.env.example .env        # macOS/Linux: cp ../../.env.example .env
npm run db:push                      # create dev.db
npm run seed                         # demo user + data
npm run dev                          # http://localhost:4000
```

In separate terminals:

```bash
# Admin console (http://localhost:5173)
npm run admin:dev

# Mobile app — mock mode runs with NO backend at all
cd apps/mobile && npm run start
# press "i" for the iOS simulator, or scan the QR code in Expo Go
```

### Docker (Postgres + API in one command)

```bash
docker compose up
# API on http://localhost:4000, Postgres on :5432, auto-migrated and seeded
```

### Tests

```bash
npm run api:test      # 26 backend tests: auth, CRUD, full AI mock flow,
                      # outreach guards, parsing, ranking, account deletion
```

## 6. Environment variables

All keys live **only** in backend env vars (`apps/api/.env`). The mobile app
bundle never contains secrets — see `.env.example` for the full annotated list.

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | `file:./dev.db` | SQLite for demo; Postgres URL for prod |
| `JWT_SECRET` | dev placeholder | **Change in production** |
| `OPENAI_API_KEY` | _(empty)_ | Empty → deterministic MockLLMProvider |
| `OPENAI_BASE_URL` / `OPENAI_MODEL` | OpenAI defaults | Any OpenAI-compatible endpoint |
| `VENDOR_PROVIDER` | `mock` | `mock` \| `google` \| `yelp` \| `csv` |
| `GOOGLE_PLACES_API_KEY` | _(empty)_ | Backend-only |
| `YELP_API_KEY` | _(empty)_ | Backend-only |
| `OUTREACH_MODE` | `draft` | `draft` \| `manual` \| `live` |
| `ENABLE_LIVE_OUTREACH` | `false` | Hard switch for live sending |
| `A2P_REGISTRATION_CONFIGURED` | `false` | Blocks live SMS until 10DLC is registered |

Mobile (`EXPO_PUBLIC_*` — bundled into the app, never secret):

| Variable | Default | Purpose |
|---|---|---|
| `EXPO_PUBLIC_API_MODE` | `mock` | `mock` = fully offline; `real` = use API |
| `EXPO_PUBLIC_API_URL` | `http://localhost:4000` | API base URL in real mode |

## 7. Mock mode

Everything works with **zero keys and zero servers**:

- **Mobile**: `EXPO_PUBLIC_API_MODE=mock` (default) runs the entire backend
  in-memory on the device — auth, properties, requests, AI structuring,
  vendor search (24 fictional US vendors across Austin/SF/LA/NYC/Seattle),
  outreach drafts, reply parsing and quote ranking. Demo credentials are
  pre-filled on the sign-in screen.
- **Backend**: with no `OPENAI_API_KEY`, the `MockLLMProvider` produces
  deterministic, rule-based output validated by the same Zod schemas; with
  `VENDOR_PROVIDER=mock`, vendor search returns the fictional dataset, clearly
  labeled "Demo data" in the UI.

## 8. Real provider mode

1. Backend: set `OPENAI_API_KEY` (any OpenAI-compatible provider via
   `OPENAI_BASE_URL`) and/or `VENDOR_PROVIDER=google|yelp|csv` with its key.
2. Mobile: set `EXPO_PUBLIC_API_MODE=real` and `EXPO_PUBLIC_API_URL` in
   `apps/mobile/.env`, restart Expo with `npx expo start -c`.
3. All third-party calls happen **server-side**. If a real LLM returns invalid
   JSON, the backend silently falls back to the deterministic engine — the
   client never sees a crash.

## 9. Google Places setup

1. Create a Google Cloud project → enable **Places API (New)**.
2. Create an API key, restrict it to the Places API and your server IPs.
3. Set `GOOGLE_PLACES_API_KEY=...` and `VENDOR_PROVIDER=google` in
   `apps/api/.env`.

Compliance notes (already implemented):

- Requests use a **field mask** so only the minimal fields are fetched
  (id, name, address, location, rating, count, phone, website).
- Results are cached only as normalized vendor rows; we don't store raw
  responses or any field outside the mask. Review Google's caching policy
  before extending retention.
- Errors handled: missing key (503), quota (429), timeout/network (502),
  invalid response (502).

## 10. Yelp Fusion setup

1. Create an app at <https://docs.developer.yelp.com> to get an API key.
2. Set `YELP_API_KEY=...` and `VENDOR_PROVIDER=yelp` in `apps/api/.env`.

Same compliance approach as Google: minimal fields, no raw-response storage,
explicit attribution via the source badge in the UI, full error handling.

## 11. Outreach compliance

This is the most sensitive area of the product. The implementation enforces:

**Modes** (`OUTREACH_MODE`):

- `draft` *(default)* — AI generates drafts only. Nothing leaves the system.
- `manual` — user copies drafts and sends them from their own apps, then
  marks them "sent" and pastes replies.
- `live` — system sends. **Disabled in v1** and additionally gated:

```text
live send allowed ⇔
      OUTREACH_MODE == "live"
  AND ENABLE_LIVE_OUTREACH == true
  AND vendor.consent_status == "opted_in"
  AND (channel != sms OR A2P_REGISTRATION_CONFIGURED == true)
```

Every blocked attempt is written to the audit log with the reason. Even when
all guards pass, v1 ships `MockSmsProvider`, which returns:
*"Live SMS is disabled in this build. You can copy this draft and send it
manually."*

**US SMS (A2P 10DLC / TCPA) requirements before ever enabling live SMS:**

- Register a 10DLC brand & campaign with carriers via your SMS vendor.
- Obtain and log vendor opt-in consent (the `consent_status` field +
  audit log exist for this; a vendor opt-in web endpoint is the planned
  mechanism).
- Honor `STOP` (opt-out) and `HELP` keywords automatically.
- Never send marketing content through a transactional campaign.

**Draft content rules** (enforced by prompt + deterministic generator):

- Sounds like a real homeowner; no marketing language, no "guaranteed job".
- Never includes the full street address — city/neighborhood only, until the
  user selects a vendor.
- Always requests an estimated quote and earliest availability.

## 12. App Store checklist

- [x] Real native functionality (full repair workflow) — not a WebView shell
- [x] Privacy Policy in-app (Settings → Privacy Policy) — host a copy at a
      public URL and put it in App Store Connect (`GET /legal/privacy` can
      serve it)
- [x] Terms of Service in-app — same as above (`GET /legal/terms`)
- [x] In-app account deletion (Settings → Delete Account, typed confirmation)
- [x] Permission strings for camera / photo library / location in `app.json`
      (`NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription`,
      `NSLocationWhenInUseUsageDescription`)
- [x] Location never required — addresses can always be typed manually
- [x] No hidden debug screens (admin console is a separate web app, never
      shipped in the binary)
- [x] No marketplace claims — copy says "search providers / compare estimates"
- [x] No automatic SMS — draft mode default, live sending hard-disabled
- [x] Estimate disclaimers on Home, Quotes, and in the ToS
- [ ] Test credentials for App Review: `demo@repairquote.app` / `Demo1234!`
      (point the review build at a seeded staging API, or ship the review
      build with `EXPO_PUBLIC_API_MODE=mock`)
- [ ] Stable production API endpoint (set in `eas.json` → `production.env`)
- [ ] Crash-free basic flow verified on a physical device
- [ ] App icon + splash assets (add under `apps/mobile/assets`)

### App Store metadata draft

- **Name**: RepairQuote AI
- **Subtitle**: AI repair quote assistant
- **Description**: RepairQuote AI helps landlords and homeowners organize
  small home repair requests and collect repair quote information more
  efficiently. Describe the issue, add photos, search nearby service
  providers using compliant data sources, prepare outreach drafts, record
  replies, and compare estimated quotes in one place.
- **Disclaimer**: RepairQuote AI provides organization and quote comparison
  tools. Quotes are estimates and may change after inspection. RepairQuote AI
  does not guarantee service availability, workmanship, licensing, insurance,
  or final pricing.
- **Keywords**: repair, landlord, handyman, home maintenance, quote, property,
  plumbing, contractor
- **Support URL / Privacy Policy URL**: _placeholders — host before submission_

## 13. Privacy checklist

- [x] Passwords hashed with bcrypt; JWT stored in iOS Keychain via
      `expo-secure-store`
- [x] All third-party API keys server-side only
- [x] Vendor drafts never reveal the full property address
- [x] Contact details shared only with vendors the user chooses
- [x] Data export endpoint (`GET /me/export`) + Settings entry
- [x] Account deletion with anonymization of retained audit records
- [x] Minimal vendor data retention (field-masked API responses)
- [x] iOS privacy manifest declared in `app.json`
- [x] No analytics/tracking SDKs in v1
- [ ] Replace `support@repairquote.example.com` with a real address
- [ ] Legal review of Privacy Policy / ToS before launch

## 14. Account deletion

Implemented end-to-end (App Store requirement):

1. Settings → Delete Account explains exactly what is removed.
2. The user must type `DELETE` to enable the destructive action.
3. `DELETE /me` removes properties, requests, photos, outreach, quotes, and
   anonymizes the user row (email → `deleted-<id>@anonymized.invalid`, name →
   `[anonymized]`, password hash destroyed).
4. Audit logs are retained for security/legal purposes but detached and
   anonymized, with a `delete_account_anonymized` marker entry.
5. The old JWT immediately stops working (deleted users fail auth lookup).

## 15. Roadmap

- **v1.1** — dark mode (theme structure is ready), push notifications for
  reply reminders, Apple Sign In, real password-reset emails.
- **v1.2** — vendor opt-in web portal (consent collection for live outreach),
  voice input for repair descriptions, photo analysis to enrich AI structure.
- **v2** — live outreach behind full compliance (10DLC registration, STOP/HELP
  handling, consent logging), vendor portal, multi-tenant property-manager
  teams.
- **Maybe** — payments for real-world repair services (would be physical-world
  services, not digital content, i.e. not subject to IAP; revisit with counsel
  before building).

## 16. License

MIT — see [LICENSE](./LICENSE).
