# Circuvo Mobile

React Native + Expo (SDK 58) app for Circuvo households and collectors. It reuses the existing API in [`../server`](../server) without changes. Architecture, scope and roadmap live in [`../MOBILE_APP_PLAN.md`](../MOBILE_APP_PLAN.md).

## Prerequisites

- Node.js 24.24.0 or newer (pinned in the repo's `.nvmrc`; `nvm use` picks it up)
- The API running locally (`npm run dev -w server` from the repo root) with a valid `server/.env`
- One of:
  - **Expo Go** on a phone (Android / iOS), on the same Wi-Fi as your computer
  - Android Studio emulator or Xcode simulator
  - A browser, for the web preview

## Setup

```bash
cd mobile
npm install
cp .env.example .env
```

### Environment

| Variable | Purpose |
|---|---|
| `EXPO_PUBLIC_API_URL` | API base URL including `/api/v1` |
| `EXPO_PUBLIC_APP_ORIGIN` | An origin listed in the server's `CLIENT_ORIGIN`. Native requests send it as `Origin` to pass the server's CSRF check |
| `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME` | Same value as the web's `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`; used to render avatars and photos |
| `EXPO_PUBLIC_SUPPORT_HOTLINE` | Same value as the web's `NEXT_PUBLIC_SUPPORT_HOTLINE`; the helpline households call to sell by phone |
| `EXPO_PUBLIC_MOCK_API` | `1` runs the app against an in-memory mock API (dev builds only), see below |

Keep `EXPO_PUBLIC_API_URL` on `localhost` for development: on a phone or emulator, dev builds automatically swap `localhost` for the address of the computer Expo is serving from (see `src/lib/env.ts`). Set a real host only for release builds.

### Server configuration (local only)

The server's CORS and CSRF allowlist is `CLIENT_ORIGIN` in `server/.env`. For the **web preview**, add the Expo dev origin alongside the web app:

```
CLIENT_ORIGIN="http://localhost:3000,http://localhost:8081"
```

Native builds don't need a CORS entry; they only need `EXPO_PUBLIC_APP_ORIGIN` to match one of the listed origins.

## Run

```bash
npm start          # Expo dev server, scan the QR code with Expo Go
npm run android    # open on a connected Android device / emulator
npm run ios        # open on the iOS simulator (macOS)
npm run web        # browser preview at http://localhost:8081
```

After changing `.env`, restart the dev server (`npm start -- --clear`). Values are inlined at build time.

To run the app on a real Android phone or iPhone against the local API, and for the device test checklist and results, see [`DEVICE_TESTING.md`](DEVICE_TESTING.md).

## Mock mode (no backend needed)

Set `EXPO_PUBLIC_MOCK_API="1"` in `.env` and restart. The API and Socket.IO are replaced by an in-memory fake (`src/api/mock/`) seeded with a household, a verified collector, pickups in every state, offers, rewards and notifications. Nothing touches the database.

| Sign in as | Email | Password |
|---|---|---|
| Household | `household@demo.test` | anything |
| Collector | `collector@demo.test` | anything |

Both accounts share one in-memory state, so you can run the whole loop in one session: accept an offer as the household, sign out, start the trip, arrive and weigh as the collector, then sign back in as the household to confirm the weights and rate. Reloading the page resets everything. Mock mode is ignored in release builds.

## Checks

```bash
npx tsc --noEmit
npx expo lint
npx expo-doctor
```

## What's in the app

| Household | Collector |
|---|---|
| Home: green points, tier progress, pickups in progress | Today: current job as a one-action stepper (start trip → arrived → weigh), GPS shared while en route |
| Request a pickup: materials + kg, 1–4 photos, saved, GPS or typed address, day | Open jobs board with per-kilo offers |
| Pickup detail: offers, live collector distance, weight confirmation, rating, cancel until the collector arrives | Pause a job with a reason, call / directions |
| Rewards ledger, notifications, account | Collection history, verification status, account |
| Profile: details, edit name / phone / email / photo / saved address | Profile: details, edit name / phone / email / photo |
| Vision AI: photo → questions → value, advice, one tap to a prefilled request | Pay households by cash or SSLCommerz from collection history |
| Collector directory (rating / nearest to the pickup's address, vehicle filter); pick up to 5 preferred collectors | Payment history |
| Invite friends: referral code, share sheet, milestones; payments received | Route planner: today's stops in order, start a route |
| Chat with the assigned collector | Chat with the household; stock and handovers to the city |
| Complaints | Complaints |

The whole app is available in English and বাংলা, switch on the welcome screen or under Account → Language. It defaults to the device language.

Admin and government accounts sign in and are pointed to the web dashboard.

## Project layout

```
src/
  app/              Expo Router screens (file-based routes)
  api/              typed API client, one module per server router; mock/ for mock mode
  features/         TanStack Query hooks and domain components
  i18n/             en/bn dictionaries, I18nProvider, useFormat
  components/ui/    design-system primitives
  lib/              env, session, socket, formatting helpers
  theme/            tokens, fonts, ThemeProvider
```

## Builds

Release builds use EAS: `npx eas-cli@latest build --platform android|ios`. Native folders (`android/`, `ios/`) are generated on demand and are not committed.
