# Circuvo Mobile — Implementation Plan

> Single source of truth for the Circuvo mobile app. Every implementation decision in `mobile/` traces back to a section here. When reality forces a change, update this file in the same commit.

---

## 0. Context: what exists today

Circuvo is an npm-workspaces monorepo:

| Package | Stack | Role |
|---|---|---|
| `web/` | Next.js 16 (App Router), React 18, Tailwind, next-intl (en/bn), socket.io-client, lucide-react | Household, collector, admin and government dashboards |
| `server/` | Express 4, Prisma (Postgres/Neon), Socket.IO, Zod, Cloudinary, Gemini, SSLCommerz | REST API at `/api/v1/*` + realtime events |

### Backend contract (reused verbatim by mobile)

- **Envelope** — success `{ data: T }`, error `{ error: { code, message } }`, paginated `{ data: { items, nextCursor } }`.
- **Auth** — JWT pair delivered as **httpOnly cookies** (`access_token` 15m, `refresh_token` 7d) plus a readable `csrf_token` cookie. `requireAuth` reads only the cookie (no `Authorization` header support).
- **CSRF** — mutating routes run `requireCsrf`: passes if the `x-csrf-token` header equals the `csrf_token` cookie, **or** if the request `Origin` is in `CLIENT_ORIGIN`.
- **Refresh** — `POST /auth/refresh` rotates the pair (reuse detection revokes the family). Web retries a 401 once after refresh, de-duplicating concurrent refreshes.
- **Realtime** — Socket.IO authenticates from the handshake `Cookie` header. Collector status transitions (`EN_ROUTE`, `ARRIVED`), live GPS, weight submission/acceptance are **socket-only** events.
- **Places** — the web calls Google Places directly with a browser key. The pickup endpoint trusts `formattedAddress + latitude + longitude` when present, so `placeId` can be any non-empty identifier.

### Roles

| Role | Mobile? | Rationale |
|---|---|---|
| `USER` (household) | **Yes** | Core consumer flow — request pickups on the go, photo capture, track collector |
| `COLLECTOR` | **Yes** | Field worker — the phone *is* their tool (GPS, jobs, route, weights) |
| `ADMIN`, `GOVERNMENT` | No (web-only) | Desk-bound, table-heavy analytics. Mobile signs them in and shows a "continue on web" screen |

---

## 1. Tech stack

| Concern | Choice | Why |
|---|---|---|
| Framework | **React Native + Expo (latest SDK), TypeScript strict** | Same language and React mental model as `web/`; one codebase for Android, iOS and web preview; OTA updates and EAS builds |
| Navigation | **Expo Router** (file-based) | Mirrors Next.js App Router conventions the team already uses — route groups, layouts, typed routes, deep links for free |
| Server state | **TanStack Query v5** | Caching, retries, pull-to-refresh, infinite queries for the server's cursor pagination, focus/online refetch |
| Client state | React Context (auth session) + local component state | Little true client state exists; no Redux/Zustand needed |
| HTTP | Thin `fetch` wrapper (`src/api/client.ts`) | Ports `web/lib/api/auth.ts#authFetch` semantics 1:1 |
| Secure storage | `expo-secure-store` | Persist the CSRF token on native |
| Realtime | `socket.io-client` | Same events as web |
| Media | `expo-image-picker`, `expo-image` | Camera/library capture, cached image rendering |
| Location | `expo-location` | Current position for pickups and collector live tracking |
| Fonts | `@expo-google-fonts/plus-jakarta-sans`, `inter`, `ibm-plex-mono` | Same families as the web brand |
| Icons | `lucide-react-native` + `react-native-svg` | Same icon family as web (`lucide-react`) |
| Haptics | `expo-haptics` | Tactile confirmation on primary actions |
| Forms/validation | `zod` | Same validation library as both web and server |

Rejected: **Flutter** (new language, no code sharing), **Capacitor wrapper of `web/`** (would require modifying the web app, poor native UX for camera/GPS), **bare React Native CLI** (loses Expo's managed tooling for no gain).

---

## 2. Architecture

```
┌──────────────────────── app/ (Expo Router screens) ────────────────────────┐
│  thin: compose hooks + components, own layout only                         │
└───────────────┬────────────────────────────────────────────┬───────────────┘
                │                                            │
     src/features/<domain>/                         src/components/ui/
     hooks.ts  (TanStack Query hooks)               design-system primitives
     components (domain widgets)                    (Text, Button, Card, Field…)
                │                                            │
     src/api/<domain>.ts  (typed endpoint fns)       src/theme/ (tokens)
                │
     src/api/client.ts  (fetch, envelope, 401→refresh→retry, CSRF)
                │
     src/lib/  (session store, socket, formatters, env)
```

Rules:
1. Screens never call `fetch` — only feature hooks.
2. API modules are pure and typed; types are ported from `web/lib/api/*` (not imported — `web/` stays untouched and has web-only deps).
3. UI primitives read colors only from `useTheme()`; no raw hex outside `src/theme`.
4. One query-key factory per feature so mutations invalidate precisely.

---

## 3. Folder structure

```
mobile/
├── src/app/                      # Expo Router (SDK 58 keeps routes under src/)
│   ├── _layout.tsx               # providers, fonts, splash, auth gate
│   ├── index.tsx                 # role-based redirect
│   ├── (auth)/                   # welcome, login, signup, verify-email, forgot-password
│   ├── (user)/                   # household tabs
│   │   ├── _layout.tsx           # bottom tabs
│   │   ├── index.tsx             # Home
│   │   ├── pickups/              # list, [id] detail, new
│   │   ├── rewards.tsx
│   │   └── account.tsx
│   ├── (collector)/              # collector tabs
│   │   ├── _layout.tsx
│   │   ├── index.tsx             # Today (active job)
│   │   ├── jobs/                 # open jobs board, [id] job + offer
│   │   ├── history.tsx
│   │   └── account.tsx
│   ├── notifications.tsx         # shared modal
│   └── web-only.tsx              # admin/government landing
├── src/
│   ├── api/                      # client.ts + one module per server router
│   ├── features/                 # auth, pickups, offers, rewards, jobs, notifications, profile
│   ├── components/ui/            # primitives
│   ├── lib/                      # env, session, socket, format, storage
│   └── theme/                    # tokens, ThemeProvider, typography
├── assets/
├── app.config.ts                 # Expo config
└── .env.example
```

`mobile/` is deliberately **not** added to the root `workspaces` — the web pins React 18 and Next; Expo needs its own React version. Every mobile dependency is installed in `mobile/node_modules`, so Metro's default resolution never falls through to the root packages.

---

## 4. Navigation flow

```
App start
  └─ restore session (GET /auth/me, refresh on 401)
       ├─ no user ─────────────▶ (auth)/welcome ─▶ login | signup ─▶ verify-email
       ├─ !isEmailVerified ────▶ (auth)/verify-email
       ├─ USER ────────────────▶ (user) tabs: Home · Pickups · [＋ Request] · Rewards · Account
       ├─ COLLECTOR ───────────▶ (collector) tabs: Today · Jobs · History · Account
       └─ ADMIN / GOVERNMENT ──▶ web-only
```

Stack screens pushed over tabs: pickup detail, offers, tracking, new pickup (full-screen modal), job detail + offer sheet, notifications (modal), edit profile.

Deep links (`circuvo://`): `pickups/{id}`, `jobs/{id}`, `notifications` — matches notification `relatedPickupRequestId`.

---

## 5. Screen list

### Auth
| Screen | API |
|---|---|
| Welcome | — |
| Login (email or phone + password) | `POST /auth/login` |
| Signup (role: household / collector) | `POST /auth/register` |
| Verify email (6-digit code, resend) | `POST /auth/verify-email`, `/auth/resend-verification-email` |
| Forgot / reset password | `POST /auth/forgot-password`, `/auth/reset-password` |

### Household (`USER`)
| Screen | API |
|---|---|
| Home — greeting, green points, active pickup card, smart reminder | `/rewards/balance`, `/pickups`, `/pickups/reminders/summary` |
| Pickups — history list (infinite) with status filter | `GET /pickups` |
| Pickup detail — timeline, items, photos, offers, cancel/reschedule, rate | `/pickups/:id`, `/pickups/:id/offers`, `/offers/:id/accept`, `/pickups/:id/cancel`, `/reschedule`, `/rate` |
| Track — collector live location | `/pickups/:id/tracking` + socket `pickup:location`/`pickup:status` |
| New pickup — categories + qty, photos (1–4), address (saved / current GPS), date | `/waste-photos`, `POST /pickups` |
| Rewards — membership tier, balance, history | `/rewards/balance`, `/rewards/history` |
| Notifications | `/notifications`, `PATCH /:id/read`, `/read-all` |
| Account — profile, sign out | `/users/me`, `/auth/logout` |

### Collector (`COLLECTOR`)
| Screen | API |
|---|---|
| Today — current assigned job, status stepper (En route → Arrived → Weigh) | `/pickups/assigned`, socket `pickup:status-update`, `pickup:submit-weights`, `pickup:location-update` |
| Jobs board — open pickups nearby | `GET /pickups/open`, socket `pickup:claimed` |
| Job detail + make offer (per-kg bid per category) | `POST /offers`, `POST /pickups/:id/ignore` |
| History | `/pickups/collector-history` |
| Account — verification status, rating, profile | `/users/me` |

---

## 6. State management

- **Server state** — TanStack Query. Keys: `['pickups', 'list']`, `['pickups', id]`, `['pickups', id, 'offers']`, `['rewards', 'balance']`, `['jobs', 'open']`, `['jobs', 'assigned']`, `['notifications']`. Cursor endpoints use `useInfiniteQuery` with `getNextPageParam: p => p.nextCursor`.
- **Socket events** patch the cache (`queryClient.setQueryData`) or invalidate the affected key — never a parallel store.
- **Session** — `AuthProvider` holds `user | null` and `status: 'restoring' | 'signedIn' | 'signedOut'`; the root layout gates routes on it.
- **Refetch on focus** — `focusManager` wired to `AppState`; `onlineManager` to network state.

---

## 7. API integration strategy

`src/api/client.ts` ports `authFetch`:

1. Base URL from `EXPO_PUBLIC_API_URL` (dev default: `http://<dev-machine-LAN-IP>:4000/api/v1`; `localhost` only works on web/iOS simulator, `10.0.2.2` on Android emulator).
2. `credentials: 'include'` — on native, React Native's networking layer keeps a persistent cookie jar (NSHTTPCookieStorage / OkHttp CookieJar), so the existing httpOnly-cookie session works **without backend changes**.
3. Unwrap `{ data }`; throw `ApiError(status, code, message)` on `{ error }`.
4. On 401 (except auth endpoints): single-flight `POST /auth/refresh`, then retry once.
5. **CSRF** on mutating requests:
   - Web build: read `csrf_token` from `document.cookie` (cookies are port-agnostic on `localhost`), send `x-csrf-token`.
   - Native: send `x-csrf-token` from the `Set-Cookie` captured on login/refresh where the platform exposes it, and always send `Origin: EXPO_PUBLIC_APP_ORIGIN` (the web origin already in `CLIENT_ORIGIN`). This uses the server's existing cross-domain CSRF path; CSRF is a browser-ambient-credential attack and does not apply to a native client.
6. Multipart uploads use RN `FormData` with `{ uri, name, type }` file parts.

Socket: `io(API_ORIGIN, { withCredentials: true, transports: ['websocket'] })`; the RN WebSocket implementation attaches cookies from the shared jar. On `connect_error: UNAUTHENTICATED` → refresh → reconnect (same as web).

### Recommended backend follow-up (not done here — server untouched)
Accept `Authorization: Bearer` alongside the cookie in `requireAuth` and the socket handshake, and return tokens in the login body for clients that ask. That removes the reliance on the native cookie jar and the Origin path.

---

## 8. Authentication flow

```
Login ─▶ POST /auth/login ─▶ Set-Cookie (access, refresh, csrf)
      ─▶ user in body ─▶ AuthProvider.signIn(user) ─▶ route by role
Launch ─▶ GET /auth/me ─┬─ 200 ─▶ signedIn
                        └─ 401 ─▶ POST /auth/refresh ─┬─ ok ─▶ retry /me
                                                      └─ 401 ─▶ signedOut
Any 401 mid-session ─▶ refresh once ─▶ retry, else signedOut + redirect to login
Logout ─▶ POST /auth/logout (CSRF) ─▶ clear query cache + secure store ─▶ welcome
```

Google OAuth is deferred (needs a redirect URI registered for the app scheme); email/phone + password covers all roles.

---

## 9. Feature mapping (Web → Mobile)

| Web route | Mobile | Notes |
|---|---|---|
| `/login`, `/signup`, `/verify-email`, `/forgot-password` | `(auth)/*` | Same endpoints, native keyboard types, autofill hints |
| `/dashboard` | `(user)/index` | Condensed to the three things that matter on a phone |
| `/dashboard/analyze`, `/dashboard/pickups/new` | `(user)/pickups/new` | Camera-first; saved, GPS or typed address (placed with the phone's geocoder) instead of Places autocomplete |
| `/dashboard/active-pickups`, `/dashboard/pickups` | `(user)/pickups` | One list, segmented Active / History |
| Offers panel, Track panel | `(user)/pickups/[id]` (+ `/track`) | Offer accept with confirm sheet |
| `/dashboard/rewards` | `(user)/rewards` | Read + history; gift/discount claim in phase 2 |
| `/profile` | `(user)/account` | |
| NotificationsPanel | `notifications` modal | |
| `/collector` (ActiveJobTracker) | `(collector)/index` | Big stepper buttons for gloved/outdoor use |
| `/collector/jobs` (AvailableJobsBoard) | `(collector)/jobs` | |
| `/collector/collection-history` | `(collector)/history` | |
| `/collector/profile` | `(collector)/account` | Read-only verification; editing in phase 2 |
| `/vision-ai`, `/dashboard/collectors`, `/referrals`, `/dashboard/payments`, complaints, chat, `/collector/route`, `/collector/stock`, payments | Phase 2 | See roadmap |
| `/admin/*`, `/government/*` | `web-only` | Out of scope |
| Landing, about, solutions, feedback | — | Marketing; not app content |

---

## 10. UI/UX adaptations

**Direction: "field ledger".** Circuvo is a scrap trade — weights, prices, points. The app leans into that: a warm paper background, deep forest ink, numbers set in IBM Plex Mono like a weigh-slip, hairline-ruled cards instead of floating drop-shadow tiles, and status shown as compact stamps. Brand green stays the action colour; collector screens swap the accent to the brand's collector blue so a phone handed between roles is never ambiguous.

| Token | Light | Dark |
|---|---|---|
| `bg` | `#F5F4EE` paper | `#0B1512` |
| `surface` | `#FFFFFF` | `#12201B` |
| `ink` | `#0E2A20` | `#E8F0EC` |
| `inkMuted` | `#4E5F57` | `#9DB0A7` |
| `rule` (borders) | `#E1DED3` | `#22332C` |
| `accent` (user) | `#00734D` text / `#00B87A` fill | `#36EAAD` |
| `accent` (collector) | `#1E3A8A` text / `#2563EB` fill | `#7FA6F5` |
| semantic | web `tokens.ts` success / warning / error / info | lightened variants |

Typography: Plus Jakarta Sans (headings, 700/600), Inter (body, 16px base, 1.5 line-height), IBM Plex Mono (all figures: kg, ৳, points, dates in tables).

Mobile-specific rules (from the UI/UX Pro Max checklist):
- Touch targets ≥ 48dp; primary actions in the bottom thumb zone; sticky CTA bars respect safe-area insets.
- Bottom tabs ≤ 5; the household centre tab is the "Request pickup" action.
- Pressed feedback via opacity/background within ~100ms, no layout-shifting transforms; haptic on commit actions.
- Lists: `FlatList`, pull-to-refresh, skeletons sized to the final layout, empty states that offer the next action.
- Forms: visible labels, inline errors under fields, correct `keyboardType`/`textContentType`/`autoComplete`, `KeyboardAvoidingView`.
- Destructive actions (cancel pickup, sign out) confirm via a bottom sheet / alert.
- Dark mode from system setting; both themes contrast-checked (≥ 4.5:1 body text).
- Respect reduced motion; all icon-only buttons have `accessibilityLabel`.
- No emoji as icons — Lucide only, stroke 1.75 (same as web `iconStrokeWidth`).

---

## 11. Roadmap & milestones

Each milestone is one commit (or a small series) and leaves the app runnable.

| # | Milestone | Done when |
|---|---|---|
| **M0** | This plan | `MOBILE_APP_PLAN.md` committed |
| **M1** | Scaffold & design system | Expo app in `mobile/`, Router, fonts, theme tokens (light/dark), UI primitives, metro isolation, README section; boots on web |
| **M2** | API layer & authentication | `client.ts` (envelope, refresh, CSRF), auth API, `AuthProvider`, login/signup/verify/forgot screens, role routing, web-only screen; sign-in works against local server |
| **M3** | Household core | Home, pickups list/detail, offers + accept, cancel, new pickup (photos + GPS + date), rewards, notifications, account |
| **M4** | Collector core | Today stepper with sockets + GPS broadcast, jobs board, offer submission, history, account |
| **M5** | Polish & docs | Empty/error states, accessibility pass, dark-mode pass, README complete, dev-only mock API for backend-free testing |

### Status (2026-10-26)

M0–M5, P2a and P2b are done; Phase 2 was verified the same way, in mock mode, in English and Bangla. Verified on the Expo web preview against both the local API (auth, CORS, error envelopes) and the mock API (every household and collector screen, both themes, the full offer → trip → weigh → confirm → rate loop). On a physical Android phone in Expo Go (2026-10-26, against the local API with a real household account): sign-in, the native cookie session surviving an app reload, authenticated reads, a write (mark all notifications read) and a CSRF-protected request (sign-out) all succeeded (§12.1, §12.2 confirmed). A camera photo uploaded through the Vision AI scan (after the §12.15 fix), and the request form's GPS option returned coordinates and a reverse-geocoded address. A pickup created with photos on the phone and cancelled from a second client refreshed the phone's open detail screen within the same second through `pickup:status`, so the cookie-authenticated socket works on a device. On an iPhone in Expo Go (which requires the same Expo account signed in on the phone and in the CLI): sign-in, authenticated reads, the session surviving an app reload, sign-out (CSRF), a camera photo through the Vision AI scan and estimate, the request form's GPS address and live updates (a pickup cancelled from another client refreshed the iPhone's open screen in the same second) all succeeded. Collector GPS broadcasting worked from the iPhone: after Start trip, the household's pickup showed the collector's live distance (once the card read the collector from `/tracking`, since `GET /pickups/:id` never includes it). Not yet checked on a device: broadcasting with the screen off, which needs a dev build (§12.7).
| **P2a** | Breadth, first batch | Vision AI scan (photo → follow-up questions → value and advice → prefilled pickup request), verified collector directory with preferred collectors on requests, referrals with share sheet and invite links, payments (collector pays by cash or SSLCommerz in an in-app browser; shared payment history) |
| **P2b** | Breadth, second batch | Complaints (list + report with photos), household ↔ collector chat over Socket.IO, collector route planner (new Route tab), stock and handovers, full Bangla UI with a language switch |
| P3 | Remaining | Push notifications (needs a server device-token endpoint), Google OAuth, physical-device QA |

### Internationalisation

- `src/i18n/en.ts` is the source of truth; `bn.ts` is typed against its shape, so a missing Bangla key fails `tsc`. Key terms match `web/messages/bn.json`.
- Components read strings with `useT()` and dates with `useFormat()`. Nothing translated is read from module state, because the React Compiler memoizes on inputs and would otherwise keep stale text after a language switch.
- Bangla text uses Noto Sans Bengali (the web's Bangla font) with extra line height; figures keep IBM Plex Mono and Latin digits (`bn-BD-u-nu-latn`), so weights and prices stay legible.
- The choice is stored per device (SecureStore, or localStorage on web) and defaults to the device language.
- Vision AI requests pass the active language, so the model answers in Bangla too.
- API error messages and other server-generated text (notifications, AI output in English mode) arrive as the server writes them.

---

## 12. Known challenges & assumptions

1. **Cookie auth on native.** Relies on RN's shared cookie jar for HTTP and WebSocket. Works on current iOS/Android RN; the Bearer-token server change in §7 is the durable fix.
2. **CSRF on native** uses the server's existing Origin allowlist path. `EXPO_PUBLIC_APP_ORIGIN` must be listed in the server's `CLIENT_ORIGIN`.
3. **Local web preview** (`expo start --web`, `http://localhost:8081`) is cross-origin to the API — `http://localhost:8081` must be appended to `CLIENT_ORIGIN` in the (gitignored) `server/.env`. No server code changes.
4. **Physical devices** can't reach `localhost`. Dev builds on a device or emulator rewrite a loopback `EXPO_PUBLIC_API_URL` to the dev machine from Expo's `hostUri` (`src/lib/env.ts`); release builds need a real host.
5. **Places autocomplete** keys are HTTP-referrer restricted for the web. Mobile offers the saved profile address, device GPS + `expo-location` reverse geocode, or a typed address placed with `geocodeAsync` (native). The pickup and profile endpoints accept `formattedAddress + latitude + longitude` with a synthetic `geo:` placeId. Android's geocoder needs location permission even for typed addresses. Browsers have no geocoder: the web preview uses GPS coordinates with a typed label, and typed lookup says it's unavailable.
6. **Maps.** `react-native-maps` needs per-platform keys and has no web support. M3 tracking shows collector distance/ETA, status and an "Open in Maps" handoff; an embedded map is phase 2.
7. **Background location** for collectors (screen off) needs a dev build + OS permission review; M4 broadcasts while the app is foregrounded, same as the web tab.
8. **Push notifications** need a server endpoint to store Expo push tokens — out of scope while the server stays untouched; in-app notifications + socket `notification:received` cover M3.
9. **i18n** — English first; strings live in one module per feature so Bangla can be added by porting `web/messages/bn.json`.
10. Server dev mode skips rate limits; production rate limits are keyed by IP and shared with web traffic.
11. **Collector job reads.** Collectors can't `GET /pickups/:id` for a pickup they aren't assigned to, so job detail reads from the open-jobs and assigned lists (`features/jobs/hooks.ts#useJob`).
12. **Testing without accounts.** Sign-up emails a verification code, and the dev database may be shared. `EXPO_PUBLIC_MOCK_API=1` swaps in an in-memory API and socket (`src/api/mock`) that mirrors the server's routes and status rules. It is gated on `__DEV__`, so release builds can't enable it.
13. **Dev tooling quirks seen on SDK 58.** Hot reload can re-evaluate `lib/env.ts` without inlined `EXPO_PUBLIC_*` values (a full reload fixes it), and typed routes may need a dev-server restart after adding nested route folders.
14. **Online payments return to the web.** SSLCommerz redirects to the web app's payment page (`getRedirectUrl` in `server/src/routes/payments.ts`), so the app opens checkout in an in-app browser and refreshes payment state when it closes. A deep-link return URL would need a server change.
15. **Multipart uploads on native.** SDK 58 installs `expo/fetch` as the global `fetch`, and its FormData serializer only accepts strings, Blobs or parts with a `bytes()` method; React Native's `{ uri, name, type }` parts are rejected before the request is sent. `appendFile` (`src/api/client.ts`) appends `{ name, type, bytes }` backed by an `expo-file-system` `File`.
16. **Avatar size.** The server rejects avatars over 2 MB, and phone photos are far larger, so the profile screen resizes the picked photo to 512 px with `expo-image-manipulator` before uploading (the server stores 512 px anyway).
17. **Android text clipping.** Android rounds a shrink-wrapped label's measured width down to whole pixels; text that needs a fraction more loses its last word or letter (seen with Bangla labels). `Text` (`src/components/ui/Text.tsx`) appends a hair space on Android, which adds slack to the measurement and is never drawn.
