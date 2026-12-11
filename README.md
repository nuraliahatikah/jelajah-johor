# 👑 Jelajah Johor

**Discover Johor by dwell time, not destination.**

Jelajah Johor is an AI-powered journey designer built for the **Johor Innovation Challenge Programme** — Focus Area: *Tourism, Hospitality & MICE*, **Problem Statement 4: "Connecting visitors in Johor."**

## 🌐 Live

**https://jelajah-johor-three.vercel.app** — deployed on Vercel, HTTPS, works on any device. The database seeds itself in each visitor's browser, so every visitor gets the full demo experience.

> *Johor still ends where the city does.* Visitors concentrate their spending in Johor Bahru while small and medium operators in towns along the ETS line remain unlisted and unreviewed. Jelajah Johor flips that: it plans journeys around **how much time a visitor actually has** — between ETS rides, hospital visits, or meetings — and routes every ringgit to verified small operators across the line.

---

## ✨ Features

### 🧳 Public — AI Journey Designer
- **Natural-language trip designer** — type anything: *"2 days in Segamat for durian season"* or *"half day in Muar, heritage and food, budget RM 30."* Jelajah parses duration, station, interests and budget, then builds a scheduled route from live operator data
- **AI concierge chat** — persona-based itineraries (medical visitor, leisure stopover, nature lover, weekend explorer)
- **Interactive rail map** — click a station and the train animates there; a compact popup shows travel time, fare, the next departing service, hidden gems, and a **More details** button that opens the full station page (all places, prices, ratings)
- **Live ETS departures board** — real KTM timetable (from the DB) with countdowns, refreshed every 30 seconds
- **Operator profile pages** — ratings, distance from station, verification status, visitor reviews
- **Saved Collections + Trip Wizard** 🛂 — save places with 🤍, group them into named collections per trip, then **"Turn into itinerary"**: pick your arrival station, time window and interests → a time-scheduled plan → **Book all** with a confirmation screen
- **Jelajah Passport** — gamified station stamps with a progress ring; unlock operator discounts at 5 stamps, become a *Jelajah Legend* at 7/7 (persisted)
- **WhatsApp booking** — operators confirm within an hour; **0% commission, forever**
- **Live activity feed** — real-time stream of bookings, reviews and passport stamps across the corridor

### 🏛️ Government — Command Centre
- Spending-distribution analytics by district (computed from DB), monthly trends, KPIs vs Visit Johor 2027 targets
- **AI policy insights** — where to onboard next for highest ROI, RTS-readiness recommendations
- **Impact simulator** — drag an adoption slider (0–100%) to project rural spending, sustainable jobs, and towns with an active tourism economy
- **Operator verification queue** — AI pre-screens listings; councils approve before listings go live
- **SSM verification** — verify owners' Companies Commission certificates; verified businesses earn an SSM badge on the marketplace
- **Business management** — add / edit / delete any listing on an owner's behalf
- **Test accounts** — create instant demo accounts for any role
- **Visitor Insights** — plans by arrival station, visitor interest breakdown, spending KPIs

### 🏪 Business Owner — Studio
- **Free registration flow**: business name, category, ETS-line location, description, price, WhatsApp — no website or app needed
- **Approval workflow**: registrations enter the council verification queue and go live **only after approval** (register → login as Government → approve → listing appears live)
- **My Listings** — publish, edit and delete your own places
- **SSM upload** — submit your SSM certificate for verification
- Bookings, weekly payouts, ratings, and an AI coach — all manageable via WhatsApp

### 🔐 Platform
- **Role system**: Public / Government / Business Owner — Government and Business logins open a **dedicated workspace interface** (own theme, topbar, back-to-site button), completely separate from the public site
- **Database-backed**: every listing, booking, review, payout, plan and registration is stored and computed live
- **Day / Night themes** (persisted) and a **full BM / English interface toggle** — every static and dynamic string switches both ways, no reload needed

---

## 🏗️ Project Structure (TypeScript)

The app is a typed, modular codebase compiled with `tsc` (strict mode):

```
src/
├── types.ts          # domain model: Station, Operator, Plan, Session, TripQuery…
├── db.ts             # Database class — typed CRUD mirroring schema.sql, seeding, subscriptions
├── engine.ts         # pure logic: NL trip parser, dwell-time scheduler, ETS departures, ETA/fare math
├── i18n.ts           # full BM/EN dictionary
├── main.ts           # boot sequence
├── css/
│   ├── tokens.css    # design tokens: palette, typography, spacing (day + night themes)
│   └── components.css# component styles
└── ui/
    ├── state.ts      # theme + language state (bidirectional switching)
    ├── auth.ts       # session & role management
    ├── auth-modal.ts # login/register modal, WhatsApp assistant, share
    ├── railmap.ts    # animated rail map, station popups, train animation
    ├── features.ts   # marketplace, plan wizard, dashboards, passport, live feed
    ├── biz-forms.ts  # owner listing forms
    ├── gov-forms.ts  # government business forms
    ├── app.ts        # role/workspace switching + global handler bridge
    └── dom.ts        # DOM helpers, toasts, counters, scroll reveal
scripts/build-css.mjs # bundles src/css → dist/css/jelajah.css
dist/                 # compiled output (tsc + css bundle) — what the page loads
```

**Design system**: heritage daylight theme — ivory parchment, royal gold, maroon accents, serif display type (Cormorant Garamond) with batik-pattern textures; optional night mode. All colors are CSS tokens in `tokens.css`.

---

## 🗄️ Database

- **`src/db.ts`** — persistent CRUD store (localStorage-backed) exposing a typed API (`JDB.getOperators()`, `JDB.addBooking()`, `JDB.setRegistrationStatus()`, …) used by every module
- **`schema.sql`** — the production PostgreSQL design the store mirrors 1:1 (stations, services, service_stops, operators, registrations, visitors, bookings, reviews, payouts, itineraries, plus a `district_spend` materialized view)

### Real seeded data
- **7 ETS stations** with actual KTM codes: JBW (JB Sentral), KUI (Kulai), KLG (Kluang), BPS (Batu Pahat), MUR (Muar), SGM (Segamat), GMS (Gemas)
- **4 ETS services** (ET-2741–2744) with stop-by-stop times and published fares
- **10 operators** along the line — 8 live, 2 pending council approval
- **13 bookings**, 5 reviews, weekly payouts, per-district analytics, trip plans and visitor-insight stats

> ℹ️ Figures are **research-based pilot seed data** for demonstration. The production engine connects to live ETS timetable APIs, district council registries and payment rails — see `schema.sql` for the migration path.

---

## 🚀 Run It

**Local:**
```bash
npm install        # once
npm run build      # tsc + css bundle → dist/
npm run serve      # python -m http.server 8000 → http://localhost:8000
```

> Serve over HTTP (not `file://`) — the app loads ES modules from `dist/`.

**Deploy to Vercel:**
```bash
npx vercel --prod --yes --name jelajah-johor
```
`vercel.json` runs `npm run build` automatically; the site is fully static after build. The live deployment above was created exactly this way.

### Demo Accounts

| Role | Email | Password |
|---|---|---|
| 🏛️ Government | `gov@johor.gov.my` | `demo123` |
| 🏪 Business | `biz@kluang.my` | `demo123` |
| 🧳 Public | `aisyah@gmail.com` | `demo123` |

> Public browsing works without an account; login adds saved collections and the trip wizard.

### Demo walkthrough (2-minute video script)
1. Type *"5 hours in Kluang, I love food"* in the NL designer → itinerary generates from DB
2. Click **Kluang** on the rail map → train animates there → popup → **More details**
3. Departures board countdown → proves timetable sync
4. Open **Saved Collections** → **Turn into itinerary** → Book all → confirmation
5. Register a business → login as Government → approve → it goes live (toast fires)
6. Government workspace: impact simulator, SSM verification, Visitor Insights
7. Toggle 🌐 BM — the entire interface switches

Reset the database anytime: `JDB.reset()` in the browser console.

---

## 🧠 The Problem We Solve

| | |
|---|---|
| **Who is affected** | Business travellers, medical tourists, and leisure visitors — plus 120+ unlisted small operators |
| **What goes wrong** | Spending concentrates in JB city centre; visitors with free time (especially medical travellers) have no trustworthy way to find or reach towns along the ETS line |
| **Why it matters** | If unsolved, JS-SEZ and RTS investments will deepen the imbalance — Johor remains, for most visitors, just JB |

**Root cause:** a *discovery and trust* gap, not a lack of attractions. Small operators can't afford OTA listings; no existing tool answers *"what can I do in 5 hours near Kluang station?"*

**Our differentiator:** every other travel app plans by destination. Jelajah Johor plans by **dwell time** — the one input every visitor already knows and no platform uses. Trust is solved structurally: district-council + SSM verification instead of cold-start reviews.

## 👥 Team

Built by a student team for the **Johor Innovation Challenge Programme** — Problem Statement 4 (Tourism, Hospitality & MICE).

## 📄 License

MIT.
