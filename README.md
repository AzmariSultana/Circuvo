# Circuvo

[![CI](https://github.com/AzmariSultana/Circuvo/actions/workflows/ci.yml/badge.svg)](https://github.com/AzmariSultana/Circuvo/actions/workflows/ci.yml)

**Circuvo** is a bilingual (English & বাংলা) full-stack recycling and waste-collection platform for Dhaka. It connects households, collectors, dealers, platform administrators, and municipal officers through five role-based web portals backed by a real-time Express + Prisma API.

**Live site:** [circuvo-azrova.vercel.app](https://circuvo-azrova.vercel.app)

![Circuvo — Sell scrap from your place, at today's price](web/public/images/og-preview.png)

---

## Architecture

Circuvo is organized as an npm-workspaces monorepo for the web application and backend API (with a separate companion mobile app):

| Package | Stack | Description |
|---|---|---|
| [`web/`](web) | Next.js 16, React 19, TypeScript, Tailwind CSS | Public site and 5 role-based portals (Household, Collector, Dealer, Admin, Government) |
| [`server/`](server) | Node.js 24, Express 5, Prisma, PostgreSQL, Socket.IO | REST API (`/api/v1`), realtime tracking/chat events, payments, AI waste analysis |
| [`mobile/`](mobile) | Expo / React Native | Companion mobile app sharing the same API (see [`mobile/README.md`](mobile/README.md)) |

---

## Web Portals

| Portal | Route | Key Capabilities |
|---|---|---|
| **Household** | `/dashboard` | Request pickups, compare collector offers, Vision AI photo estimates, payments, referrals, impact tracking |
| **Collector** | `/collector` | Job board, route planning, live location sharing, stock management, buyer directory, payment history, complaints |
| **Dealer** | `/dealer` | Inventory, supply tracking, suppliers, transactions, reports |
| **Admin** | *Restricted (direct link only)* | Call center & phone orders, pickups & requests, people & dealer approvals, finance, inbox, analytics, audit logs |
| **Government** | *Restricted (direct link only)* | Material categories, collectors, facilities, city handovers, hotspots, partners, programs, reports |

---

## Call Center (Phone Orders)

Households without a smartphone or internet connection can still sell recyclables by calling the Circuvo helpline (`SUPPORT_HOTLINE`).

- **Caller lookup & intake:** Staff look up returning callers by phone and book pickup orders on their behalf using the shared pickup creation flow (`pickupCreate.service.ts`).
- **Dispatch queue:** Call-center staff monitor unassigned phone orders, inspect nearby verified collectors, and manually assign a collector.
- **Weight confirmation:** Staff can confirm final weighed amounts on behalf of callers who do not use the web or mobile app.
- **Portal isolation:** Staff sign in through dedicated, unlinked portals protected by `noindex, nofollow, noarchive, nosnippet` headers and `Referrer-Policy: no-referrer` so they stay out of search engines.

---

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, `next-intl` (EN / BN), MapLibre GL, Recharts, Framer Motion, Socket.IO Client, Lucide icons
- **Backend:** Express 5, TypeScript, Prisma ORM, PostgreSQL (Neon), Socket.IO, Redis (shared rate limits and multi-instance Socket.IO; required in production), Zod validation, Helmet, rate limiting, Pino structured logging
- **Integrations:** Gemini Vision AI (waste photo analysis), Cloudinary (media storage), SSLCommerz (payments), Web Push, Nodemailer / Resend (verification emails), Cloudflare Turnstile
- **Quality & CI:** TypeScript (`tsc --noEmit`), ESLint, unit tests (`tsx --test`), GitHub Actions CI with additive migration checks

---

## Key Engineering Highlights

- **Security:** httpOnly JWT access/refresh cookie auth, Google OAuth with PKCE (`S256`), CSRF protection (`x-csrf-token` / origin allowlist) including `/auth/refresh`, global sign-out (`logout-all`), separate portal sessions, rate limiting, Turnstile verification, Helmet headers, `noindex`/`no-referrer` on staff portals
- **Realtime:** Socket.IO rooms for live pickup status updates, collector location tracking, and in-app chat (with Redis adapter support for horizontal scaling)
- **Health & Observability:** Liveness (`GET /health`) and readiness (`GET /health/ready`) endpoints checking database and Redis connectivity, plus structured JSON logs via Pino
- **Localization:** Full English and বাংলা support across public pages and all five portals

---

## Getting Started

### Prerequisites

- **Node.js `>= 24.24.0`** (pinned in [`.nvmrc`](.nvmrc); run `nvm use`)
- PostgreSQL database (local or [Neon](https://neon.tech))

> **Note:** npm 11.19 (bundled with Node 24 LTS) only runs install scripts explicitly approved under `allowScripts` in `package.json`. Run `npm install-scripts ls` if npm flags new install scripts after changing dependencies.

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

**API:** copy [`server/server.env.example`](server/server.env.example) to `server/.env` and set:

| Variable | Notes |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Two different random strings, at least 16 characters (32 in production) |
| `CLIENT_ORIGIN` | `http://localhost:3000` for local development |
| `ADMIN_EMAIL` | Email for the first admin account. There is no default |
| `ADMIN_PASSWORD` | At least 8 characters (12 in production) |

The first admin account is created from `ADMIN_EMAIL` and `ADMIN_PASSWORD` when the API first starts. Integrations such as Gemini, Cloudinary, email, SSLCommerz, and Redis can stay blank for local development.

Changing `ADMIN_EMAIL` later creates a new admin but leaves the old one active. Log in with the new email, then run `npm run admin:retire-old -w server` to list the old admins, and again with `-- --yes` to block them.

**Web:** create `web/.env.local` with:

```bash
NEXT_PUBLIC_API_URL="http://localhost:4000/api/v1"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

### 3. Create the Database Tables & Run

```bash
npm exec -w server -- prisma migrate deploy
npm run dev
```

Run the migrate command again whenever you pull new migrations. The Prisma client is generated automatically on install.

- Web app: `http://localhost:3000`
- API server: `http://localhost:4000` (`/api/v1`)
- Health checks: `GET /health` and `GET /health/ready`

### Mobile App

The mobile app is not part of the npm workspaces, so it is installed and run separately. See [`mobile/README.md`](mobile/README.md), which also covers a mock mode that needs no backend.

---

## Available Scripts

Run from the repository root:

| Command | Description |
|---|---|
| `npm run dev` | Start both `web` and `server` in development mode |
| `npm run build` | Build both `web` and `server` for production |
| `npm run typecheck` | Run TypeScript type checks across both workspaces |
| `npm run lint` | Run ESLint across both workspaces |
| `npm test` | Run unit tests across both workspaces |

---

## Deployment

- **Web:** Vercel, production deployments only (preview builds are skipped in [`web/vercel.json`](web/vercel.json)).
- **API:** Render, with PostgreSQL on Neon. `npm start` applies pending migrations before the server starts, and the server stays down if a migration fails.
- **Production requirements:** the API refuses to start without `REDIS_URL`, SSLCommerz credentials, and `https` values for `API_URL` and `APP_URL`.

---

## Contributing

Please follow [`CONTRIBUTING.md`](CONTRIBUTING.md) for branching, commit naming, and pull request guidelines. Changes to `main` require a pull request with one approving review and a passing CI check.

---

## Contributors

- **Azmari Sultana** ([@AzmariSultana](https://github.com/AzmariSultana))
- **B M Rauf** ([@mebmrauf](https://github.com/mebmrauf))

---

## License

**Proprietary — All Rights Reserved.** Copyright (c) 2026 Azmari Sultana and B M Rauf.

This repository is shared for viewing and portfolio evaluation only. Copying, modifying, redistributing, or using this software for any commercial or derivative product is not permitted without prior written permission. See [`LICENSE`](LICENSE) for details and [`SECURITY.md`](SECURITY.md) for responsible vulnerability disclosure.
