# 🚆 Jelajah Johor

**Discover Johor by dwell time, not destination.**

Jelajah Johor is an AI-powered journey designer built for the **Johor Innovation Challenge Programme** — Focus Area: *Tourism, Hospitality & MICE*, **Problem Statement 4: "Connecting visitors in Johor."**

> *Johor still ends where the city does.* Visitors concentrate their spending in Johor Bahru while small and medium operators in towns along the ETS line remain unlisted and unreviewed. Jelajah Johor flips that: it plans journeys around **how much time a visitor actually has** — between ETS rides, hospital visits, or meetings — and routes every ringgit to verified small operators across the line.

---

## ✨ What It Does

### 🧳 Public — AI Journey Designer
- **Dwell-time planning** — tell Jelajah (the AI concierge) who you are and how many free hours you have; it builds a transit-aware itinerary with ETS timings and return buffers
- **Animated ETS rail map** — tappable stations from JB Sentral to Gemas, each revealing its hidden gems
- **Verified operator marketplace** — small operators in Kluang, Kulai, Muar, Segamat & Batu Pahat, each verified with district tourism councils
- **WhatsApp booking** — operators confirm within an hour; **0% commission, forever**

### 🏛️ Government — Command Centre
- Live spending-distribution analytics by district, with AI policy insights (e.g. where to onboard next for highest ROI)
- Monthly rural-spending trends vs Visit Johor 2027 targets
- **Operator verification queue** — AI pre-screens listings (photo check, price sanity, duplicate detection); councils approve before listings go live

### 🏪 Business Owner — Studio
- **Free registration flow**: describe your business, pick your ETS-line location, and submit — no website or app needed
- Listings go live **only after district council approval** (try it: register → switch to Government → approve → watch it appear on the public marketplace)
- Bookings, payouts, ratings, and an AI coach that suggests improvements — all managed via WhatsApp

### 🔐 Platform Features
- **Login gate** for Government & Business roles (public users browse freely, no account needed)
- **Dark / Light mode** (saved across visits)
- **Full BM / English language toggle**

---

## 🚀 Try It

Single file, zero dependencies, works offline:

```bash
# just open index.html in any browser
```

Or serve it:

```bash
python -m http.server 8000
# → http://localhost:8000
```

### Demo Accounts

| Role | Email | Password |
|---|---|---|
| 🏛️ Government | `gov@johor.gov.my` | `demo123` |
| 🏪 Business | `biz@kluang.my` | `demo123` |

> Public users don't need an account — just click **Generate my journey**.

---

## 🧠 The Problem We Solve

| | |
|---|---|
| **Who is affected** | Business travellers, medical tourists, and leisure visitors — plus 120+ unlisted small operators |
| **What goes wrong** | Spending concentrates in JB city centre; visitors with free time (especially medical travellers) have no trustworthy way to find or reach towns along the ETS line |
| **Why it matters** | If unsolved, JS-SEZ and RTS investments will deepen the imbalance — Johor remains, for most visitors, just JB |

**Root cause:** a *discovery and trust* gap, not a lack of attractions. Small operators can't afford OTA listings; no existing tool answers *"what can I do in 5 hours near Kluang station?"*

**Our differentiator:** every other travel app plans by destination. Jelajah Johor plans by **dwell time** — the one input every visitor already knows and no platform uses.

---

## 🛠 Tech

- Pure **HTML / CSS / JavaScript** — single file, no frameworks, no build step, runs offline
- **AI concierge** itinerary engine (rule-based demo logic; production connects to live LLM + ETS timetable APIs)
- **WhatsApp-first operator onboarding** via conversational AI assistant (BM/English)
- **PWA-ready** design (cached itineraries for low-connectivity rural areas)
- Role-based access: Public / Government / Business Owner

> ℹ️ Dashboard figures and operator listings are **seeded pilot data** for demonstration; the production engine connects to live ETS timetables, district council registries, and payment rails.

---

## 👥 Team

Built by a student team for the **Johor Innovation Challenge Programme** — Problem Statement 4 (Tourism, Hospitality & MICE).

## 📄 License

MIT.
