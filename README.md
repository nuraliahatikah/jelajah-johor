# 🚆 Jelajah Johor

**Discover Johor by dwell time, not destination.**

Jelajah Johor is an AI-powered journey designer built for the **Johor Innovation Challenge Programme** — Focus Area: *Tourism, Hospitality & MICE*, **Problem Statement 4: "Connecting visitors in Johor."**

> *Johor still ends where the city does.* Visitors concentrate their spending in Johor Bahru while small and medium operators in towns along the ETS line remain unlisted and unreviewed. Jelajah Johor flips that: it plans journeys around **how much time a visitor actually has** — between ETS rides, hospital visits, or meetings — and routes every ringgit to verified small operators across the line.

---

## ✨ Features

### 🧳 Public — AI Journey Designer
- **Natural-language trip designer** — type anything: *"2 days in Segamat for durian season"* or *"half day in Muar, heritage and food, budget RM 30."* Jelajah parses duration, station, interests and budget, then builds a route from live operator data
- **AI concierge chat** — persona-based itineraries (medical visitor, leisure stopover, nature lover, weekend explorer) with typewriter streaming
- **Live ETS departures board** — real KTM timetable (from the DB) with per-second countdowns, refreshed every 30 seconds
- **Animated rail map + interactive SVG corridor** — tappable stations from JB Sentral to Gemas; hover operator-count pins for tooltips, click to open profiles
- **Operator profile pages** — ratings, distance from station, verification status, visitor reviews, and a working review form
- **Jelajah Passport** 🛂 — gamified station stamps with a progress ring; unlock operator discounts at 5 stamps, become a *Jelajah Legend* at 7/7 (persisted across visits)
- **Shareable itinerary cards** — branded share card with copy-to-clipboard text, so visitors market rural towns to each other
- **WhatsApp booking** — operators confirm within an hour; **0% commission, forever**
- **Live activity feed** — real-time stream of bookings, reviews and passport stamps across the corridor

### 🏛️ Government — Command Centre
- Spending-distribution analytics by district (computed from DB), monthly trends, KPIs vs Visit Johor 2027 targets
- **AI policy insights** — e.g. where to onboard next for highest ROI, RTS-readiness recommendations
- **Impact simulator** — drag an adoption slider (0–100%) to project rural spending, sustainable jobs, and towns with an active tourism economy
- **Operator verification queue** — AI pre-screens listings (photo check, price sanity, duplicate detection); councils approve before listings go live

### 🏪 Business Owner — Studio
- **Free registration flow**: business name, category, ETS-line location, description, price, WhatsApp — no website or app needed
- **Approval workflow**: registrations enter the council verification queue and go live on the public marketplace **only after approval** (fully demonstrable: register → login as Government → approve → listing appears live)
- Bookings, weekly payouts, ratings, and an AI coach — all manageable via WhatsApp

### 🔐 Platform
- **Role system**: Public / Government / Business Owner, with login gate for the latter two
- **Database-backed**: every listing, booking, review, payout and registration is stored and computed live
- **Dark / Light mode** (persisted) and **full BM / English language toggle**

---

## 🗄️ Database

The site runs on a real data layer:

- **`db.js`** — persistent CRUD store (localStorage-backed) exposing a clean API (`JDB.getOperators()`, `JDB.addBooking()`, `JDB.setRegistrationStatus()`, …) used by every section of the UI
- **`schema.sql`** — the production PostgreSQL design the store mirrors 1:1 (stations, services, service_stops, operators, registrations, visitors, bookings, reviews, payouts, itineraries, plus a `district_spend` materialized view)

### Real seeded data
- **7 ETS stations** with actual KTM codes: JBW (JB Sentral), KUI (Kulai), KLG (Kluang), BPS (Batu Pahat), MUR (Muar), SGM (Segamat), GMS (Gemas)
- **4 ETS services** (ET-2741–2744) with stop-by-stop times and published fares
- **10 operators** along the line — 8 live, 2 pending council approval (Kluang Rail Coffee, Warung Kak Pah, Zenxin Organic Park, Ulu Endau Homestay, Segamat Durian Orchard, Gunung Pulai loop, Muar Heritage Walk, Firefly Cruise Co-op…)
- **13 bookings**, 5 reviews, weekly payouts, per-district government analytics

> ℹ️ Figures are **research-based pilot seed data** for demonstration. The production engine connects to live ETS timetable APIs, district council registries and payment rails — see `schema.sql` for the migration path.

---

## 🚀 Run It

No build step, no frameworks. Because `db.js` is a separate module, serve it over HTTP:

```bash
python -m http.server 8000
# → http://localhost:8000
```

### Demo Accounts

| Role | Email | Password |
|---|---|---|
| 🏛️ Government | `gov@johor.gov.my` | `demo123` |
| 🏪 Business | `biz@kluang.my` | `demo123` |

> Public users don't need an account — just talk to Jelajah or type in the trip designer.

### Demo walkthrough (2-minute video script)
1. Type *"5 hours in Kluang, I love food"* in the NL designer → itinerary generates from DB
2. Departures board countdown → proves timetable sync
3. Click an operator card → profile with reviews → post one
4. Register a business → login as Government → approve → it goes live (toast fires)
5. Government dashboard: impact simulator + verification queue
6. Passport stamp + share card

Reset the database anytime: `JDB.reset()` in the browser console.

---

## 🧠 The Problem We Solve

| | |
|---|---|
| **Who is affected** | Business travellers, medical tourists, and leisure visitors — plus 120+ unlisted small operators |
| **What goes wrong** | Spending concentrates in JB city centre; visitors with free time (especially medical travellers) have no trustworthy way to find or reach towns along the ETS line |
| **Why it matters** | If unsolved, JS-SEZ and RTS investments will deepen the imbalance — Johor remains, for most visitors, just JB |

**Root cause:** a *discovery and trust* gap, not a lack of attractions. Small operators can't afford OTA listings; no existing tool answers *"what can I do in 5 hours near Kluang station?"*

**Our differentiator:** every other travel app plans by destination. Jelajah Johor plans by **dwell time** — the one input every visitor already knows and no platform uses. And the trust problem is solved structurally: district-council verification instead of cold-start reviews.

---

## 🛠 Tech

- Pure **HTML / CSS / JavaScript** — no frameworks, no build step
- **Client-side database** (`db.js`) mirroring a production PostgreSQL schema (`schema.sql`)
- **NL trip parser** (rule-based demo logic; production swaps in an LLM)
- **WhatsApp-first operator onboarding** via conversational assistant (BM/English)
- Gamification (passport), real-time feed, share mechanics — all vanilla JS

## 👥 Team

Built by a student team for the **Johor Innovation Challenge Programme** — Problem Statement 4 (Tourism, Hospitality & MICE).

## 📄 License

MIT.
