# 👑 Jelajah Johor

<p align="center">
  <img src="docs/logo-landscape.jpg" alt="Jelajah Johor — official logo" width="600">
</p>

**Discover Beyond the City. Connect with Local Experiences.**

The Johor Innovation Challenge brings together youth, industry, government and communities to explore how technology can address real-world challenges across Johor. Jelajah Johor is a full-stack tourism connectivity platform built for the **Johor Innovation Challenge 2026** — Focus Area: *Tourism, Hospitality & MICE*, **Problem Statement 4: "How might we help visitors in Johor discover leisure and educational activities, focusing on small and medium operators, across the ETS line?"**

## 🌐 Live

**https://jelajah-johor-three.vercel.app** — full-stack deployment on Vercel: serverless REST API + static frontend, HTTPS, works on any device.

> *Johor still ends where the city does.* Visitors concentrate their spending in Johor Bahru while small and medium operators in towns along the ETS line remain unlisted and unreviewed. Jelajah Johor flips that: it plans journeys around **how much time a visitor actually has** — between ETS rides, hospital visits, or meetings — and routes every ringgit to verified small operators across the line.

---

## ✨ The Five Signature Features

### 1. 🧭 Smart Free-Time Explorer
The platform's core innovation. Visitors enter their location, nearest ETS station, available time, budget and interests (or tap a scenario shortcut: Medical Visitor / Business Traveller / ETS Traveller / Leisure / Educational). The recommendation engine matches their free hours with verified local operators and returns a **time-scheduled plan with explainable recommendations** — every stop shows *why* it was chosen (interest match, distance, budget fit, duration fit, rating). Includes budget indicator, live departure context, and Details/Book actions.

### 2. 🚆 ETS Corridor Tourism Discovery
An interactive corridor map of all 7 ETS stations (JB Sentral → Gemas). Clicking a station opens a detail popup with the **ETS ticket price from JB Sentral**, **next departures with live countdowns** (following the published KTM ETS service pattern, labelled as demo data), verified operators at that station, and hidden gems. Destinations are honestly marked 🚆 ETS-connected or 🚗 onward-transport-required.

### 3. 💎 Local Gems Marketplace
Verified small and medium operators across the corridor — food stalls, homestays, craft workshops, nature guides. Search, category and district filters, operator detail profiles with reviews, and **WhatsApp booking at 0% commission**. New operators register free and go live only after district-council verification.

### 4. ✦ Jelajah AI Assistant
A bilingual chat assistant (gold ✦ floating button, available on every page) that answers visitor questions **grounded in live platform data** — ETS ticket prices per station, departure patterns, verified operators by station/interest, destination history, entry fees, and booking guidance. Understands both **English and Bahasa Melayu** questions, with a BM/BI toggle in the chat header that switches the whole conversation. Falls back to helpful example questions instead of dead ends.

### 5. 🏛️ Account Architecture & Four Role Experiences (3 authenticated portals)

**Registration with mandatory account-type selection:** every new user chooses **🏪 Business Account** or **🧳 Public Account** before the form. Business Accounts provide full business details (SSM registration type/number, address, district, contacts) and receive a linked Business Profile atomically — role assignment is server-side (Government/Admin cannot self-select). Public Accounts can later upgrade via **"Register Your Business"**, keeping the same credentials and visitor history.
- **Business Owner Studio** — dashboard computed from the database, rich business-profile editor (address, contacts, hours, facilities, source URL), listing CRUD with the full verification workflow (draft → pending → under review → approved / rejected / correction-required → resubmit), booking confirm/reject, revenue from recorded transactions, review replies, analytics, real password change, notifications
- **Government Intelligence Portal** — full verification workflow with immutable history, business directory with search/filters, tourism intelligence with sourced official indicators (DOSM, Tourism Johor, KTMB — "Official data not yet available" rather than invented figures), district intelligence, ETS corridor monitoring, DB-backed tourism programmes, 10+ report exports, notification centre with announcements, officer profile
- **Platform Administration** — 15 modules: expanded stats, user management with last-login and activity history, RBAC reference, verification oversight, destinations CMS (publish → live on the public site immediately), district & corridor management, programmes, reports, announcements, persisted system settings, audit logs
- Layout: fixed left sidebar + main content beside it, one shared page scroll, full-height sidebar, mobile drawer at ≤760px
- Dashboards are **auth-gated pages**; every API call re-enforces permissions server-side (401 vs 403 properly distinguished)

Plus: destination explorer with real Johor places (history, entry fees, opening hours, access notes), ten-district guide, visitor collections & trip plans, day/night themes.

---

## 📄 SSM Verification & Business Publishing (v2 system)

A first-class SSM module rebuilt around dedicated application records:

- **Business Owners** submit SSM applications with versioned documents (PDF/JPG/PNG, magic-byte validated, 10 MB limit) — each submission gets a stable **Submission ID** linked to the Business ID and Owner User ID
- **Document versions** are preserved permanently: resubmissions create v2, v3… while every prior version and decision remains in the timeline
- **Government** reviews via the SSM Queue (search, district/registration-type/date filters, sort) — approve, reject with mandatory reason, request resubmission, add internal notes; every decision is recorded with officer identity + timestamp and audit-logged
- **Admin oversight** shows the same records with status statistics and officer attribution
- **Publication is separate from verification**: approval sets `ssmVerificationStatus = APPROVED` and `publicationStatus = PENDING PUBLICATION`; the owner clicks **Publish Business** (backend-validated: SSM approved + profile complete) to go `LIVE` — the approved SSM record and history remain permanently visible after publishing
- **Statuses:** SSM = not submitted / pending review / under review / approved / rejected / resubmission required / expired · Publication = draft / pending SSM verification / pending publication / live / suspended / unpublished
- Notifications for submission, review, decision and publication; document access is private (ownership/role-checked endpoint, audit-logged)
- The same Submission ID is visible identically in Business Owner, Government and Administrator portals

---

## 🏗️ Architecture (v3 — full-stack rebuild)

```
├── api/index.mjs        # Vercel serverless entry → routes /api/* to the router
├── server/              # BACKEND (TypeScript → dist-api/)
│   ├── types.ts         # shared domain model (Station, Operator, Booking, Plan…)
│   ├── store.ts         # data store: scrypt-hashed passwords, session tokens,
│   │                    #   deterministic Johor seed data, CRUD with role checks
│   ├── explorer.ts      # explainable recommendation engine (scoring + reasons)
│   ├── ets.ts           # KTM ETS service pattern, fares, departure search
│   ├── api.ts           # REST router: auth, operators, search, explorer,
│   │                    #   corridor, timetable, bookings, reviews, collections,
│   │                    #   plans, owner CRUD, gov queue/intel, admin
│   └── dev.ts           # local dev server (API + static files on :3001)
├── src/                 # FRONTEND (TypeScript → public/js/)
│   ├── lib/api.ts       # typed REST client
│   ├── lib/session.ts   # token-backed session state
│   ├── lib/explorer-client.ts
│   ├── main.ts          # API-driven sections + hash-page router
│   ├── ui/chatbot.ts    # Jelajah AI bilingual assistant (BM/EN)
│   └── css/             # design system (tokens + components + premium)
├── public/index.html    # frontend markup (deployed static root)
├── public/manifest.json # web app manifest (icons, theme colour)
├── schema.sql           # production PostgreSQL migration path
└── vercel.json          # build + output config
```

**Auth:** scrypt-hashed passwords, stateless HMAC-signed session tokens (7-day expiry — they survive serverless cold starts, so valid users never see "Login required"), server-side revocation on logout, role-based access control enforced on every endpoint (visitor / owner / gov / admin). Logout invalidates the token and returns the user to the public homepage.

**Data:** JSON-file persistence (writable `/tmp` on serverless) seeded with deterministic demo records — clearly labelled as demonstration data — mirrored on every write to a **durable shared store** so state survives serverless cold starts and every portal instance converges on the same revision (pull-before-read; GitHub Contents API via `GITHUB_SYNC_TOKEN`/`GITHUB_SYNC_REPO` env secrets is the primary durable store, with Vercel Blob and optional `DATA_SYNC_URL` as alternates). `store.ts` methods map 1:1 to `schema.sql` tables for a straightforward production swap to PostgreSQL.

---

## 🗄️ Demo Dataset (clearly labelled)

- **7 ETS stations** with actual KTM codes: JBW (JB Sentral), KUI (Kulai), KLG (Kluang), BPS (Batu Pahat), MUR (Muar), SGM (Segamat), GMS (Gemas)
- **4 ETS services** (ET-2741–2744) following the published Gemas–JB Sentral pattern
- **12 real Johor businesses** — publicly sourced with source URL + check date per profile (LEGOLAND Malaysia, Kluang Rail Coffee, JB Chinese Heritage Museum, Adventure Waterpark Desaru Coast, Pulau Kukup & Endau-Rompin national parks, Johor Premium Outlets, The Katerina Hotel, Muar River Cruise, Kampung Sungai Melayu Homestay, Mersing Day Trip, Gunung Ledang Resort) across 12 districts, each linked to a clearly-labelled demonstration owner account
- **10 corridor demo operators** — 8 live, 2 pending council approval (Kluang Rail Coffee, Warung Kak Pah, Zenxin Organic Park, Ulu Endau Homestay, and more)
- **Official tourism indicators** with traceable sources: Johor international arrivals (Tourism Johor), domestic tourism series (DOSM), Malaysia arrivals & hotel stock (Tourism Malaysia), KTM ETS timetable (ktmb.com.my)
- **9 destinations** with real history, entry fees, opening hours and access notes (LEGOLAND, Desaru Coast, Gunung Ledang, Endau-Rompin, Sultan Abu Bakar Mosque…)
- Bookings, reviews, collections, trip plans, per-district metrics

> ℹ️ All figures are **research-based demonstration data**. Timetables follow the published KTM ETS pattern; confirm live times at ktmb.com. The platform does not fabricate ratings, reviews or official statistics — dashboards state "derived from demo platform records."

---

## 🚀 Run It

**Local (API + frontend on one server):**
```bash
npm install
npm run build:all   # compile frontend + API, bundle CSS, copy assets
node dist-api/dev.js   # → http://localhost:3001
```

**Deploy to Vercel:**
```bash
npx vercel --prod --yes --name jelajah-johor
```
`vercel.json` runs `npm run build:all`; the API deploys as a serverless function from `api/`.

### Demo Accounts

| Role | Email | Password |
|---|---|---|
| 🏛️ Government | `gov@demo.johor` | `demo123` |
| 🏪 Business Owner | `owner@demo.johor` | `demo123` |
| 🧳 Visitor | `aisyah@demo.johor` | `demo123` |
| 🛡️ Administrator | `admin@demo.johor` | `demo123` |

**Real-business demo owner accounts** (one per real business, same password `demo123`): `railcoffee@`, `legoland@`, `heritage@`, `desaru@`, `kukup@`, `selai@`, `jpo@`, `katerina@`, `muarcruise@`, `sungaimelayu@`, `mersingtrip@`, `ledang@demo.johor`. These are platform-controlled demonstration accounts — they are **not** authorised representatives of the real businesses, and each profile shows its public source URL and check date.

> Visitors can browse, explore and use the Smart Explorer without an account. Sign-in unlocks bookings, reviews, saved collections and the role portals.

### Judges' demonstration journey
1. **Homepage** → introduces the Smart Free-Time Explorer
2. Tap the **🩺 Medical Visitor** scenario → *"4 hours free, RM60 budget, food & culture"*
3. **Explainable plan** appears → each stop shows why it was chosen
4. Click a stop's **Details** → operator profile with reviews and booking
5. Open **ETS Corridor** → click **Kluang** → ticket price + live departures countdown
6. Sign in as a **real-business demo owner** (e.g. `railcoffee@demo.johor`) → edit the business profile → add a listing → submit for verification
7. Sign in as **Government** → start review → approve (or request corrections with a reason) → the owner is notified and the approved listing appears on the public site immediately
8. **Government Intelligence** → official indicators with source URLs, district distribution from real records
9. Sign in as **Admin** → manage users/roles, publish a destination live, send an announcement, check the audit log
10. Click the gold **✦ Jelajah AI** button → ask *"Berapa harga tiket ke Kluang?"* → answers RM 25 in BM

---

## 🧠 The Problem We Solve

| | |
|---|---|
| **Who is affected** | Medical visitors, business travellers, transit passengers and leisure visitors — plus the small and medium operators they never find |
| **What goes wrong** | Spending concentrates in JB city centre; visitors with free time have no trustworthy way to discover towns along the ETS line |
| **Why it matters** | JS-SEZ and RTS investments will deepen the imbalance unless discovery extends beyond the city |

**Root cause:** a *discovery and trust* gap, not a lack of attractions. Small operators can't afford OTA listings; no existing tool answers *"what can I do in 4 hours near Kluang station?"*

**Our differentiator:** dwell-time planning + explainable AI recommendations + structural trust (district-council + SSM verification) + a full-stack platform ready to pilot.

## 👥 Team

Built by a student team for the **Johor Innovation Challenge 2026** — Problem Statement 4 (Tourism, Hospitality & MICE).

## 📄 License

MIT.
