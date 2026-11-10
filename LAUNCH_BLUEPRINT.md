# CIRCUVO — Comprehensive Startup, Architecture & Commercialization Blueprint
**Turning Waste into Worth — Smart Scrap Collection, Commercial Recycling & Municipal Waste-Flow Platform for Bangladesh**

> [!IMPORTANT]
> This blueprint fulfills all **15 Deliverables (§20)** and the **10-Part Strategic & Technical Framework (§21)** specified in [master_prompt.md](file:///Users/bmrauf/Github/Circuvo/master_prompt.md), directly mapped to the production codebase in [`web/`](file:///Users/bmrauf/Github/Circuvo/web) and [`server/`](file:///Users/bmrauf/Github/Circuvo/server).

---

## Deliverable 1 — Startup Research Report (Bangladesh Market & Regulatory Context)

### 1.1 Refined Startup Concept
**Circuvo** is a multi-stakeholder circular-economy marketplace and municipal traceability platform designed for urban Bangladesh (starting in Dhaka North `DNCC` and Dhaka South `DSCC`). Rather than attempting to replace Bangladesh's existing informal *ভাঙারি* (*Bhangari* / *Feriwala*) ecosystem with expensive company-owned fleets, Circuvo **digitizes and connects the existing value chain**:
- **Households & Small Generators** list dry recyclable scrap, view indicative per-kg market rates, schedule doorstep pickups, verify physical weights with a 4-digit doorstep safety code, and receive Cash or MFS (bKash/Nagad) payouts plus Green Points.
- **Independent Scrap Collectors (*Feriwalas*)** receive density-batched neighborhood pickup jobs on low-cost Android phones in Bangla, eliminating hours of unproductive street-calling, and sell their accumulated stock to verified buyers.
- **Scrap Dealers & Recyclers (*Bhangari* Shops & Processors)** publish live per-kg buying rates, discover available collector stock, and digitally verify bulk purchases (**Pathway A: Commercial Recycling**).
- **Government & Municipal Authorities (`DNCC`, `DSCC`, Pourashavas, Department of Environment)** gain privacy-preserving ward-level visibility into recyclable material diversion, coordinate targeted collection programs, and manage optional authorized facility handovers (**Pathway B: Government-Authorized Collection**).
- **Circuvo Admin** centrally governs verification, dispute resolution, indicative pricing, data-sharing permissions, and immutable audit logs.

### 1.2 Bangladesh Solid Waste & Recyclable Scrap Market Data (Verified Context vs. Estimates)
- **Urban Waste Generation (Verified Context):** Urban Bangladesh generates approximately **25,000–30,000 metric tons/day** of solid waste, with Dhaka alone generating **6,500–7,000+ metric tons/day** across DNCC and DSCC (*Source: JICA / DNCC-DSCC Clean Dhaka Master Plan & Department of Environment reports*).
- **Composition & Recyclable Fraction:** While 65%–75% of municipal solid waste in Bangladesh is organic, approximately **12%–18% by weight** (and a much higher share by economic value) consists of dry recyclables: paper, corrugated cardboard, PET/HDPE/PP plastics, ferrous/non-ferrous metals, glass, and e-waste.
- **Informal Sector Dominance:** Over **80% of post-consumer recycling in Dhaka** is handled by the informal sector—comprising an estimated 100,000+ waste pickers (*Tokai*), itinerant doorstep buyers (*Feriwalas*), neighborhood *Bhangari* aggregators, wholesale dealers in hubs like Tejgaon, Postogola, Lalbagh, and Islambagh, and downstream pelletizers/re-rolling mills.
- **Indicative Dhaka Doorstep vs. Wholesale Scrap Price Spreads (Observed Market Ranges, Subject to Fluctuation):**

| Material Category | Typical Household Doorstep Rate (BDT/kg) | Typical Wholesale *Bhangari* / Dealer Buying Rate (BDT/kg) | Gross Collector Spread |
|---|---|---|---|
| **Newspapers & Office Paper** | ৳12 – ৳22 / kg | ৳16 – ৳27 / kg | ~৳4 – ৳6 / kg |
| **Corrugated Cardboard** | ৳8 – ৳16 / kg | ৳12 – ৳21 / kg | ~৳3 – ৳5 / kg |
| **PET Plastic Bottles (Clear)** | ৳18 – ৳32 / kg | ৳25 – ৳42 / kg | ~৳6 – ৳10 / kg |
| **Mixed Rigid Plastics (HDPE/PP)** | ৳15 – ৳28 / kg | ৳20 – ৳35 / kg | ~৳5 – ৳7 / kg |
| **Ferrous Metal (Iron / Tin / Steel)** | ৳35 – ৳55 / kg | ৳45 – ৳68 / kg | ~৳8 – ৳13 / kg |
| **Aluminum / Copper / Brass** | ৳120 – ৳450+ / kg | ৳145 – ৳500+ / kg | ~৳25 – ৳50+ / kg |
| **Glass Bottles (Intact / Cullet)** | ৳3 – ৳10 / kg | ৳5 – ৳14 / kg | ~৳2 – ৳4 / kg |
| **E-Waste (Printed Circuit Boards / Phones)** | ৳50 – ৳300+ / kg (or per-piece) | ৳70 – ৳380+ / kg | Licensed dismantler required |

> [!NOTE]
> *Fact vs. Estimate Distinction:* The price ranges above reflect typical Dhaka informal-market observations and are configured as **indicative ranges** (`MarketPrice` in Prisma), never guaranteed fixed prices. Final settlement always depends on physical doorstep weighing and material purity/grading.

---

## Deliverable 2 — Critical Problem & Opportunity Analysis (Weaknesses & Practical Solutions)

Per Instruction #1 of `master_prompt.md`, we do not blindly accept naive "Uber for Scrap" assumptions. Below are the **core structural weaknesses** of digital scrap startups in Bangladesh and how Circuvo solves them in code and operations:

| Structural Weakness in Naive Concept | Why It Fails in Bangladesh | Circuvo's Practical Engineering & Operational Solution |
|---|---|---|
| **1. Small-Basket Negative Unit Economics** | Sending a collector 4 km for 2 kg of newspaper (worth ৳30) destroys collector earnings and platform margin. | **Neighborhood Route Batching & Minimum Weight Guidance:** Pickups are grouped by ward/area (`RoutePlannerView.tsx`, OSRM batching) and scheduled into time windows (`WhenPicker.tsx`) so collectors complete multiple pickups per street. |
| **2. Heavy Smartphone & Email Friction** | Many households and *Feriwalas* do not actively check email or remember complex alphanumeric passwords. | **Zero-SMS-Cost Phone + 4-Digit PIN Auth:** Implemented in [`pinAuth.ts`](file:///Users/bmrauf/Github/Circuvo/server/src/lib/pinAuth.ts) supporting Bangla numerals (`০-৯`) and `01XXXXXXXXX` phone numbers with Postgres brute-force lockout. |
| **3. Doorstep Weight & Price Manipulation** | Households distrust *Feriwala* scales; collectors fear false dispute claims. | **4-Digit Handover Safety Code + Scale Photo Proof + Bid Lock:** Implemented in [`doorSafety.ts`](file:///Users/bmrauf/Github/Circuvo/server/src/lib/doorSafety.ts) and `WeightRecord.scalePhotoUrls`, with a structured re-weigh & dispute workflow (`weightRejectionCount`). |
| **4. Assuming Government Buys All Scrap** | City Corporations (`DNCC`/`DSCC`) manage solid waste disposal; they do **not** commercially buy household PET/paper from *Feriwalas*. | **Dual-Pathway Architecture:** **Pathway A** (`/dealer`) handles commercial sales to private *Bhangari* dealers; **Pathway B** (`/government/handovers`) is strictly an optional, partnership-gated municipal handover workflow. |
| **5. False "100% Recycled" Claims** | Selling scrap to a middleman dealer is *aggregation/trading*, not physical recycling. | **Strict Stage Accounting:** Circuvo tracks *Collected Weight* (doorstep), *Dealer Transferred Weight* (`DealerTransaction`), and *Municipal Handover Weight* (`HandoverRequest`) separately, labeling environmental impact metrics as lifecycle estimates (`est.`). |
| **6. Platform Bypass (Disintermediation)** | Once a household meets a collector, they may trade off-platform via phone calls. | **Green Points Loyalty & Dealer Working-Capital Access:** Households earn redeemable `GreenPoints` + digital receipts only on-platform; collectors build verified volume history to access preferred dealer rates on `/collector/buyers`. |

---

## Deliverable 3 — Competitor Analysis (Bangladesh Market)

| Platform / Entity | Business Model | Target Segments | Geography | Strengths | Weaknesses / Gaps | Circuvo's Differentiation |
|---|---|---|---|---|---|---|
| **Informal *ভাঙারি* (*Feriwala* + Local *Bhangari*)** | Cash-based roaming doorstep purchase & neighborhood shop aggregation | All urban/peri-urban households & small shops | Nationwide | Zero tech overhead; immediate cash; deep local familiarity | Unpredictable timing; scale distrust; zero digital receipts; fragmented supply visibility for industrial recyclers | Digitizes rather than replaces *Feriwalas*; adds scheduled windows, verified scales, and dealer rate discovery |
| **Garbageman Limited** | Social enterprise focusing on waste management, organic composting, and corporate/NGO sustainability projects | Corporate clients, donor projects, selected residential zones | Dhaka (selected zones) | Strong brand recognition in sustainability circles & NGO/donor partnerships | Heavy operational overhead when using in-house collection teams; limited self-serve marketplace for independent *Bhangari* dealers | Asset-light marketplace connecting existing independent collectors and dealers with automated dual-pathway tracking |
| **E-Vangariwala / Digital Vangariwala / Bhangariwala** | Early-stage app/Facebook/call-center scrap pickup booking | Urban middle-class households | Dhaka (limited wards) | Simple phone/app booking concept | High fulfillment latency; manual call-center dispatch; lack of dedicated Dealer Portal or Government oversight module | Full 5-portal architecture (`Household`, `Collector`, `Dealer`, `Government`, `Admin`) with live bidding & route batching |
| **Municipal Primary Waste Collection (WCSPs / PCSPs)** | Monthly fee-based mixed household waste collection using rickshaw vans to Secondary Transfer Stations (STS) | Households per City Corporation ward | DNCC, DSCC, major cities | Universal ward coverage; recurring household touchpoint | Collects mixed wet/dry waste; high contamination; limited transparent accounting of recovered recyclables | Complements municipal collection by segregating clean, dry recyclables *before* they enter mixed waste streams |

---

## Deliverable 4 — Unique Value Proposition (UVP)

1. **Collector-First Asset-Light Network:** Empowers existing tricycle-van and bicycle *Feriwalas* with Bangla-first job batching (`/collector/jobs`, `/collector/route`) and live availability toggles rather than burdening the startup with vehicle CAPEX.
2. **Transparent Bidding & Verified Weighing:** Households see indicative market rates (`MarketPrice`), compare collector per-kg bids (`PickupOffer`), and verify doorstep weights with scale photo proof and a 4-digit handover PIN.
3. **Integrated Commercial + Municipal Downstream Pathways:** Connects collectors to both high-paying private scrap dealers (**Pathway A**: `/collector/buyers` ↔ `/dealer`) and authorized municipal recovery campaigns (**Pathway B**: `/collector/stock` ↔ `/government`).
4. **GovTech & EPR Readiness Out-of-the-Box:** Provides City Corporations (`DNCC`/`DSCC`) and corporate EPR sponsors with ward-level diversion analytics and program tracking (`/government/programs`) governed by strict privacy controls.

---

## Deliverable 5 — Business Model Canvas (BMC)

| BMC Building Block | Circuvo Specification |
|---|---|
| **1. Customer Segments** | • **Supply Side:** Urban households, apartment buildings (RWAs), offices, retail shops.<br>• **Fulfillment Partners:** Independent scrap collectors (*Feriwalas*).<br>• **Commercial Buyers (Primary Payers):** Wholesale scrap dealers (*Bhangari*), plastic pelletizers, paper mills, metal recyclers.<br>• **Institutional Clients:** FMCG brands (EPR compliance), City Corporations (`DNCC`, `DSCC`), donor-funded urban projects. |
| **2. Value Propositions** | • **Households:** Safe, scheduled doorstep pickup + fair weighed payout + Green Points.<br>• **Collectors:** Higher daily kg collected per hour with less street roaming + transparent dealer rates.<br>• **Dealers/Recyclers:** Live visibility into sorted collector stock (`CollectorStock`) + verified digital purchase ledgers.<br>• **Government:** Ward-level waste-flow analytics & Solid Waste Rules 2021 program monitoring. |
| **3. Channels** | • Progressive Web App (mobile-first Bangla/English UI at `circuvo`).<br>• Apartment society (RWA) partnerships & security-guard referral onboarding.<br>• Field onboarding agents at wholesale *Bhangari* hubs (Tejgaon, Mirpur, Postogola). |
| **4. Customer Relationships** | • Automated pickup status tracking, Web Push notifications, and digital receipts.<br>• 2-way rating & dispute resolution system managed by Circuvo Admin.<br>• Dedicated account support for verified wholesale dealers and institutional programs. |
| **5. Revenue Streams** | • **Model A (Dealer Marketplace Fee):** 2%–4% facilitation fee or per-ton commission on verified collector-to-dealer bulk sales (`DealerTransaction`).<br>• **Model B (Dealer SaaS Subscription):** Tiered monthly subscription (`৳1,500–৳5,000/mo`) for verified recyclers to broadcast promoted buying rates and access priority collector supply.<br>• **Model C (Apartment/Commercial Contracts):** Scheduled monthly dry-waste collection & ESG reporting for offices/apartments.<br>• **Model D & E (EPR & Institutional Programs):** Sponsored brand recovery drives and municipal analytics contracts (future upside, not required for initial survival). |
| **6. Key Resources** | • Multi-portal full-stack platform (`Next.js` + `Express` + `PostgreSQL`).<br>• Verified network of neighborhood collectors and wholesale dealers.<br>• Ward-level geospatial & pricing dataset. |
| **7. Key Activities** | • Collector & dealer KYC/trade-license verification.<br>• Neighborhood demand density generation & route batching.<br>• Weight verification auditing & dispute resolution. |
| **8. Key Partnerships** | • Local *Bhangari* associations & recycling mills.<br>• Apartment welfare associations (RWAs) in Dhaka.<br>• MFS providers (bKash, Nagad, SSLCommerz) & City Corporation waste management departments. |
| **9. Cost Structure** | • **Tech Infrastructure:** Ultra-lean ($0–$25/mo in pilot using OSM/Nominatim, OSRM, VAPID Web Push, Postgres).<br>• **Field Operations:** Collector/dealer onboarding incentives, portable digital hanging scales, local flyers.<br>• **Support & Admin:** Dispute resolution & partner verification staff. |

---

## Deliverable 6 — Stakeholder & Workflow Documentation

```mermaid
flowchart TD
    H["1. Household (/dashboard)"] -->|"Lists scrap, photos & pickup window"| PR["PickupRequest (PENDING)"]
    PR -->|"Nearby collectors bid or accept"| C["2. Scrap Collector (/collector)"]
    C -->|"Arrives, enters 4-digit Handover Code & weighs scrap"| WV["WeightRecord + Scale Photo Proof"]
    WV -->|"Household confirms weight & receives Cash / MFS"| PAY["Payment (COMPLETED) + CollectorStock Incremented"]
    PAY -->|"Downstream Transfer Choice"| CHOICE{"Select Downstream Pathway"}
    CHOICE -->|"Pathway A: Commercial Sale"| D["3. Scrap Dealer / Recycler (/dealer)"]
    CHOICE -->|"Pathway B: Municipal Handover"| G["4. Authorized Gov Facility (/government)"]
    D -->|"Verifies weight & settles payment"| DT["DealerTransaction (ACCEPTED)"]
    G -->|"Verifies weight & confirms receipt"| GH["HandoverRequest (ACCEPTED)"]
    DT -->|"Aggregated & Anonymized"| REP["5. Circuvo Admin (/admin) & Authorized Reporting"]
    GH -->|"Aggregated & Anonymized"| REP
```

### Strict Accounting & Terminology Rules Enforced in Code:
1. **Estimated vs. Verified Weight:** `PickupRequestItem.quantity` holds the household's initial estimate; `PickupRequestItem.exactWeightKg` and `WeightRecord` hold the physically weighed quantity verified at the doorstep.
2. **Collected vs. Traded vs. Recycled:**
   - Completing a household pickup (`PickupStatus.COMPLETED`) records **Collected Material** and increments `CollectorStock`.
   - Completing a `DealerTransaction` (`ACCEPTED`) records **Commercial Aggregation/Transfer** to a verified dealer/recycler (`DealerProfile`) and decrements `CollectorStock`.
   - Completing a `HandoverRequest` (`ACCEPTED`) records **Authorized Municipal Transfer** and decrements `CollectorStock`.

---

## Deliverable 7 — Product Requirements Document (PRD)

### 7.1 Functional Requirements (Implemented in Codebase)
- **FR-1 (Multi-Role Auth & Session Isolation):** Support `USER` (Household), `COLLECTOR`, `DEALER`, `GOVERNMENT`, and `ADMIN` roles with per-portal `httpOnly` cookie namespaces (`web/lib/portal.ts`, `server/src/lib/cookies.ts`).
- **FR-2 (Household Scrap Listing & Bidding):** Allow households to select categories, enter estimated weights, pick a date/time window, pin their address on OpenStreetMap, compare collector per-kg offers, and track live status (`/dashboard/sell`, `/dashboard/pickups`).
- **FR-3 (Collector Availability, Route Planning & Stock):** Allow collectors to toggle online/offline availability (`CollectorProfile.isAvailable`), view grouped route stops (`/collector/route`), record verified weights, and manage accumulated `CollectorStock` (`/collector/stock`).
- **FR-4 (Pathway A — Commercial Dealer Marketplace):** Allow dealers to manage accepted materials and per-kg buying rates (`/dealer/profile`), browse live collector stock (`/dealer/supply`), and verify/accept incoming collector sales (`/dealer/transactions`, `/collector/buyers`).
- **FR-5 (Pathway B — Government Portal & Programs):** Provide jurisdiction-scoped (`DNCC` / `DSCC`) dashboards (`/government`), ward hotspot maps (`/government/hotspots`), authorized collection programs (`/government/programs`), and handover verification (`/government/handovers`), gated by Admin data-sharing toggles (`GovernmentDataSharingSettings`).
- **FR-6 (Admin Governance & Audit Trail):** Provide centralized verification for collectors (`/admin/people`) and dealers (`/admin/dealers`), dispute/complaint queues (`/admin/inbox`), indicative market pricing (`/admin/settings`), and immutable audit logging (`/admin/audit-logs`).

### 7.2 Non-Functional Requirements
- **NFR-1 (Localization):** Full Bangla (`bn`) and English (`en`) UI translations (`web/messages/bn.json`, `web/messages/en.json`) with `Noto Sans Bengali` typography.
- **NFR-2 (Security):** Double-submit CSRF tokens, Helmet security headers, rate limiting on auth/PIN endpoints, and household PII redaction until a collector is assigned (`pickupAccess.ts`).
- **NFR-3 (Performance & Low Cost):** Cursor pagination on all lists, PostgreSQL geocoding cache (`GeocodeCache`), and graceful fallback when Redis is absent.

---

## Deliverable 8 — Technical Architecture

```mermaid
flowchart LR
    subgraph Client["Next.js 16 Frontend (web/)"]
        PUB["Public Site (/)"]
        U["Household Portal (/dashboard)"]
        COL["Collector Portal (/collector)"]
        DLR["Dealer Portal (/dealer)"]
        GOV["Government Portal (/government)"]
        ADM["Admin Portal (/admin)"]
    end

    subgraph API["Express + TypeScript Backend (server/)"]
        MW["Auth / RBAC / CSRF / Rate-Limit Middleware"]
        RTS["REST Routes (/api/v1/*) + Socket.IO"]
        ADP["Cost-Optimized Adapters (OSM, OSRM, VAPID, Cloudinary)"]
    end

    subgraph Data["Persistence Layer"]
        PG[("PostgreSQL + Prisma ORM")]
        RD[("Optional Redis / In-Memory Fallback")]
    end

    Client <-->|"HTTPS + Portal-Scoped Cookies + Socket.IO"| MW
    MW --> RTS
    RTS --> ADP
    RTS --> PG
    RTS --> RD
```

---

## Deliverable 9 — Database Schema & Entity-Relationship Diagram

Implemented in [`server/prisma/schema.prisma`](file:///Users/bmrauf/Github/Circuvo/server/prisma/schema.prisma) and migrations in [`server/prisma/migrations/`](file:///Users/bmrauf/Github/Circuvo/server/prisma/migrations):

```mermaid
erDiagram
    User ||--o| CollectorProfile : "has (COLLECTOR)"
    User ||--o| DealerProfile : "has (DEALER)"
    User ||--o{ PickupRequest : "requests (USER)"
    User ||--o{ PickupOffer : "bids (COLLECTOR)"
    PickupRequest ||--|{ PickupRequestItem : "contains"
    PickupRequest ||--o| WeightRecord : "verified by"
    PickupRequest ||--o| Payment : "settled via"
    User ||--o{ CollectorStock : "holds inventory"
    User ||--o{ DealerTransaction : "sells/buys (Pathway A)"
    User ||--o{ HandoverRequest : "transfers (Pathway B)"
    GovernmentProgram }o--|| User : "managed by (GOV/ADMIN)"
    AdminAuditLog }o--|| User : "actor (ADMIN)"
```

---

## Deliverable 10 — UI/UX Structure & Sitemap

Designed around a unified **Forest Green (`#147D64`, `#0D5747`), Mint (`#E8F5EF`, `#F2FAF6`), and Warm Off-White (`#F8FAF9`)** visual language with feathered atmospheric illustrations (`RecyclingHeroArtwork`, `CollectorLogisticsArtwork`), custom 3D-style vector material stickers (`MaterialCategorySticker`), and layered eco-hills (`ImpactHillsArtwork`):

- **Public Website (`/`)**: Hero with live transaction badges, 4-Step How It Works, Illustrated Scrap Categories & Indicative Prices, 4-Stakeholder Ecosystem Cards, Impact & Sustainability sections, and Role-based Signup (`/signup?role=USER|COLLECTOR|DEALER`).
- **Household Portal (`/dashboard`)**:
  - `/dashboard` — Atmospheric Hero Stage, 4 Horizontal KPI Capsules, Scrap Selling Activity Chart, Illustrated Material Categories, Soft-Mint Active Pickup Spotlight, Recycling Impact Card, and Botanical Referral Promo.
  - `/dashboard/sell` — Step-by-step Scrap Listing & Pickup Request wizard.
  - `/dashboard/pickups` — Active & past pickups, collector bids, 4-digit handover code, weight verification.
  - `/dashboard/money` — Payout ledger, cash confirmation, and Green Points rewards.
  - `/dashboard/impact` — Dedicated environmental impact & material breakdown dashboard.
  - `/dashboard/referrals` — Referral code sharing & bonus tracking.
- **Collector Portal (`/collector`)**:
  - `/collector` — Availability toggle, Logistics Hero Stage, 4 KPI Capsules, Next Pickup Spotlight, Illustrated Materials Collected list, and Customer Reviews.
  - `/collector/jobs` — Nearby available pickup requests & per-kg bidding.
  - `/collector/route` — Grouped neighborhood route stops & map navigation.
  - `/collector/stock` — Accumulated inventory & Pathway B municipal handover submission.
  - `/collector/buyers` — Pathway A verified Scrap Dealers directory, buying rate comparison, and commercial sale submission.
  - `/collector/payment-history` — Household payouts & collection ledger.
- **Dealer / Recycler Portal (`/dealer`)**:
  - `/dealer` — Recycler Hero Stage, 4 KPI Capsules, 6-Month Purchase Trend Area Chart, Incoming Collector Sales verification queue, Buying Rates card, and Collector Supply snapshot.
  - `/dealer/supply` — Filterable directory of live collector stock across Dhaka.
  - `/dealer/transactions` — Complete commercial purchase & weight verification ledger.
  - `/dealer/profile` — Business verification details & per-kg buying rate editor.
- **Government Portal (`/government`)**:
  - `/government` — Jurisdiction-scoped (`DNCC`/`DSCC`) overview KPIs, Collection Trend chart, Insights, Top Material Streams, and Authorized Collection Programs.
  - `/government/programs` — Create & monitor municipal recovery programs and view authorized downstream facilities.
  - `/government/categories`, `/government/hotspots`, `/government/collectors`, `/government/handovers`, `/government/reports`, `/government/settings`.
- **Admin Portal (`/admin`)**:
  - `/admin` — Platform overview KPIs, Needs Attention SLA queue, Operations/People/Scrap/Money/Quality ledgers.
  - `/admin/dealers` — Dealer trade-license review & approval queue.
  - `/admin/audit-logs` — Immutable administrative audit trail.
  - `/admin/pickups`, `/admin/people`, `/admin/inbox`, `/admin/money`, `/admin/analytics`, `/admin/settings`.

---

## Deliverable 11 — Financial Feasibility & Unit Economics (BDT Projections)

> [!WARNING]
> **Assumption vs. Fact Disclosure:** All financial figures below are **planning models and unit-economic projections** based on Dhaka scrap price spreads and lean cloud hosting costs. They must be validated during the 90-day pilot.

### 11.1 Startup & Monthly Operating Expenses (Lean Dhaka Pilot)
- **Initial Setup / CAPEX (~৳1,20,000 – ৳1,80,000 BDT):**
  - Trade License (DNCC/DSCC), RJSC/sole-proprietorship registration, TIN/BIN: `~৳25,000`
  - 30 calibrated portable digital hanging scales (co-financed/deposit with collectors) + high-visibility vests/ID cards: `~৳35,000`
  - Neighborhood leafleting & apartment RWA onboarding (Mirpur & Dhanmondi): `~৳40,000`
  - Working capital & dispute reserve buffer: `~৳50,000`
- **Monthly Operating Expenses (OPEX) during Pilot (~৳45,000 – ৳75,000 BDT/month):**
  - Cloud Hosting, Domain, Database, Free-tier OSM/OSRM/VAPID adapters: `~৳2,500 / mo`
  - 2 Field Operations / Collector & Dealer Coordinators: `~৳40,000 / mo`
  - Customer support, phone/data allowances, local marketing: `~৳15,000 / mo`

### 11.2 Per-Pickup & Per-Ton Unit Economics
- **Average Household Pickup Basket:** `14 kg` mixed dry recyclables (e.g., 6 kg paper/cardboard, 5 kg PET/plastics, 3 kg metal)
- **Average Household Payout Value:** `~৳310 BDT`
- **Average Wholesale Dealer Purchase Value (Pathway A):** `~৳405 BDT`
- **Collector Gross Margin per Pickup:** `~৳95 BDT` (At 4 batched pickups/day = `~৳380/day` incremental digital earnings on top of street collections)
- **Circuvo Platform Revenue:**
  - **Household/Collector Fee during Pilot:** `৳0` (0% to maximize adoption and prevent off-platform bypass)
  - **Dealer Marketplace Facilitation Fee (Pathway A):** `3%` of wholesale transaction value (`~৳12 BDT` per household pickup equivalent, or `~৳850/ton`) + **Dealer SaaS Subscription** (`৳2,000/month` per verified wholesale buyer).

### 11.3 12-Month Scenario Modeling (Month 12 Run-Rate)

| Metric (Month 12 Run-Rate) | Conservative | Base Case | Optimistic |
|---|---|---|---|
| **Active Verified Collectors** | 40 | 100 | 220 |
| **Active Verified Scrap Dealers (Paying)** | 12 | 30 | 65 |
| **Completed Household Pickups / Month** | 1,800 | 4,500 | 10,000 |
| **Total Verified Volume / Month (Tons)** | 25.2 tons | 63.0 tons | 140.0 tons |
| **Gross Merchandise Value (GMV / Month)** | ৳7,30,000 | ৳18,22,500 | ৳40,50,000 |
| **Dealer Marketplace Fee Revenue (3%)** | ৳21,900 | ৳54,675 | ৳1,21,500 |
| **Dealer SaaS + Apartment/Office Contracts** | ৳30,000 | ৳90,000 | ৳2,10,000 |
| **Total Monthly Platform Revenue** | **৳51,900** | **৳1,44,675** | **৳3,31,500** |
| **Monthly Operating Costs (OPEX)** | ৳60,000 | ৳1,15,000 | ৳2,10,000 |
| **Net Monthly Operating Margin** | **-৳8,100** | **+৳29,675 (Break-Even+)** | **+৳1,21,500** |

---

## Deliverable 12 — Government Integration Plan

### 12.1 Legal Mandates & Institutional Boundaries in Bangladesh
1. **City Corporations (`DNCC`, `DSCC`) & Pourashavas:** Mandated under the *Local Government (City Corporation) Act, 2009* and the *Solid Waste Management Rules, 2021* to oversee source segregation, secondary transfer stations (STS), and ward-level waste collection contractors.
2. **Department of Environment (DoE):** Mandated under the *Bangladesh Environment Conservation Act, 1995* and *Hazardous Waste (E-Waste) Management Rules, 2021* to license recyclers/dismantlers and enforce Extended Producer Responsibility (EPR).
3. **Strict Architectural Rule:** Circuvo's commercial marketplace (**Pathway A**) operates 100% independently without waiting for government tenders. The Government Portal (`/government`) operates in **5 progressive phases**:
   - **Phase 1:** Internal government-ready aggregation schema (`cityCorporation` scoping on users, pickups, and handovers).
   - **Phase 2:** Demonstration & academic/policy dashboard with Admin-controlled privacy toggles (`GovernmentDataSharingSettings`).
   - **Phase 3:** Non-financial MOU / pilot ward coordination (e.g., joint awareness drive in a DNCC/DSCC ward tracked via `/government/programs`).
   - **Phase 4:** Authorized facility handover workflow (**Pathway B** via `/government/handovers`) where a municipality or contracted NGO operates a Material Recovery Facility (MRF).
   - **Phase 5:** Formal EPR & municipal compliance reporting exports (`/government/reports`).

---

## Deliverable 13 — MVP Development Roadmap

| Milestone | Scope | Codebase Status |
|---|---|---|
| **M1: Foundation & Security** | Multi-portal JWT cookie isolation, CSRF protection, Phone + 4-digit PIN auth, bilingual (`bn`/`en`) i18n, Forest Green & Mint design system. | **Completed & Verified** |
| **M2: Household & Collector Core** | Scrap listing wizard, OpenStreetMap geocoding, collector bidding, 4-digit handover PIN, scale photo verification, OSRM route batching, payouts & Green Points. | **Completed & Verified** |
| **M3: Pathway A (Dealer Portal)** | `DEALER` role, `DealerProfile`, `DealerTransaction`, `/dealer` portal (overview, collector supply directory, weight verification, buying rates), and `/collector/buyers`. | **Completed & Verified** |
| **M4: Pathway B (Gov Portal) & Admin** | `/government` overview, hotspot maps, `GovernmentProgram` management (`/government/programs`), handover verification, Admin dealer verification (`/admin/dealers`), and audit logs (`/admin/audit-logs`). | **Completed & Verified** |

---

## Deliverable 14 — Go-to-Market Strategy & 90-Day Pilot Validation Plan

### 14.1 Geographic Beachhead: Mirpur (DNCC) & Dhanmondi (DSCC)
- **Why Mirpur & Dhanmondi:** High density of middle-class apartment buildings (strong paper, cardboard, and PET generation) located within 3–5 km of established wholesale *Bhangari* clusters in Mirpur-10/11, Gabtoli, and Hazaribagh/Lalbagh.

### 14.2 90-Day Validation Schedule
- **Phase 1 — Field Discovery & Baseline Interviews (Days 1–15):**
  - Interview 30 households, 10 tricycle-van *Feriwalas*, 5 neighborhood *Bhangari* shop owners, and 2 wholesale recyclers to benchmark daily collector earnings, waiting times, and per-kg spreads.
- **Phase 2 — Assisted Manual & Seeded Onboarding (Days 16–30):**
  - Onboard 10 verified *Feriwalas* and 5 *Bhangari* dealers onto Circuvo; complete the first 30 doorstep pickups in 2 adjacent wards to measure actual travel time and weighing accuracy.
- **Phase 3 — Full Digital Workflow & Route Batching (Days 31–60):**
  - Onboard 15–20 apartment building welfare associations (RWAs) for scheduled "Weekend Recycling Days" so collectors pick up from 5–8 flats in a single stop.
- **Phase 4 — Density Expansion & Unit-Economic Audit (Days 61–90):**
  - Scale to 150–200 completed pickups; test a 2.5%–3% dealer transaction fee on Pathway A bulk sales (`DealerTransaction`) and measure collector 30-day retention.

### 14.3 Critical Assumptions Requiring Real-World Validation
1. **Household Minimum Basket Size:** Will households wait until they accumulate ≥8–10 kg of recyclables before requesting a pickup, or will they request unprofitable 1–2 kg pickups?
2. **Collector Smartphone & App Habit:** Will *Feriwalas* reliably enter exact weights and upload scale photos at the doorstep without field-agent assistance?
3. **Dealer Willingness to Pay:** Will wholesale *Bhangari* dealers pay a 2.5%–3% platform fee or monthly subscription in exchange for pre-sorted, predictable collector supply?
4. **Disintermediation Rate:** What percentage of repeat household-collector pairs stay on Circuvo vs. transacting privately via phone calls?

---

## Deliverable 15 — Pitch Deck Outline (12-Slide Investor & Partner Structure)

1. **Title & Vision:** *CIRCUVO — Turning Waste into Worth.* Digitizing Bangladesh's Circular Economy Supply Chain.
2. **The Problem:** 7,000+ tons/day of waste in Dhaka; households struggle with inconvenient, opaque scrap selling while *Feriwalas* waste 50%+ of their day roaming streets for supply.
3. **Why Previous Approaches Stalled:** Asset-heavy collection vans burn cash; call-center apps lack collector density and downstream wholesale buyer integration.
4. **The Circuvo Solution:** A 5-stakeholder mobile-first platform connecting Households, *Feriwalas*, Wholesale Scrap Dealers, and Municipal Authorities.
5. **Product Walkthrough (Live Demo):** Bangla-first Phone+PIN signup → Scheduled Pickup & Bidding → 4-Digit Doorstep Handover & Weighing → Instant Payout & Green Points.
6. **Dual-Pathway Traceability Engine:** **Pathway A** (Commercial Collector-to-Dealer Marketplace) + **Pathway B** (Government-Authorized Collection & Handover).
7. **Market Opportunity (Bangladesh):** Tens of thousands of daily urban scrap transactions across Dhaka, Chattogram, and secondary cities + rising corporate EPR mandates.
8. **Business Model & Unit Economics:** Asset-light B2B dealer marketplace fees, recycler SaaS subscriptions, apartment/office collection contracts, and EPR recovery drives.
9. **GovTech & Regulatory Alignment:** Built-in support for *Solid Waste Management Rules 2021* (`DNCC`/`DSCC` ward analytics, authorized programs, privacy-safe reporting).
10. **Competitive Advantage:** Collector-first route batching, zero-SMS-cost Bangla PIN auth, and end-to-end verified weight ledgers.
11. **90-Day Pilot & Go-To-Market Roadmap:** Mirpur & Dhanmondi apartment-cluster rollout, KPI targets, and 12-month path to unit-economic break-even.
12. **Team, Funding Ask & Use of Funds:** Seed capital allocation across neighborhood density acquisition, dealer network onboarding, and municipal/EPR partnerships.
