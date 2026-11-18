# Circuvo Redesign Plan, Household & Admin Portals

**Goal:** a site that Bangladeshi parents and grandparents can use to sell their scrap (ভাঙারি) on their own, in Bangla, with as few taps as possible, and an admin portal that shows everything an operator needs, without filler.

**Status legend:** `[ ]` not started · `[~]` in progress · `[x]` done · `[?]` waiting on a decision

**Last updated:** 2026-11-10

---

## 0. Decisions needed before building

These change the build. Each option's recommendation comes first.

| # | Decision | Options | Status |
|---|---|---|---|
| D1 | **How households sign in** | **Decided & built (Phase 5): phone number + 4-digit PIN, zero SMS OTP.** Bangla-first Name + BD phone (`01XXXXXXXXX`) + 4-digit PIN with optional recovery email and 30-day refresh sessions; Google OAuth and email+password remain supported. | `[x]` |
| D2 | **Choosing a collector's offer** | **Decided: manual choice only** (no auto-accept). H14 dropped. | `[x]` decided |
| D3 | **Rewards (Green Points)** | **Decided: keep everything**, redeem, membership tiers, gift claims, discount coupons, grouped under টাকা → পয়েন্ট ও পুরস্কার. | `[x]` decided |
| D4 | **Referral program** | **Done: "প্রতিবেশীকে আমন্ত্রণ" section in আমি.** | `[x]` |
| D5 | **Photos when selling** | **Done: optional** (server + sell flow). AI category suggestion not built yet. | `[x]` |
| D6 | **Support** | **Decided: Hotline (`01234567891`) + live in-app Support Chat.** Accessible via the Help button (`SupportHelpSheet`) in Household and Collector headers, Household Profile Help, Complaints header, Offline page, and Admin Inbox's Support Chat tab. | `[x]` decided |
| D7 | **Notification channels** (one order sends ~15 notifications; 14 of them can also send an email) | **Decided: In-app + free Web Push (PWA/VAPID) for notifications + email only for money and action-needed events.** Routine transit pings and per-pickup Green Points emails were removed; `PushNotificationToggle` lets users opt in/out on Web/PWA. SMS can be added later for the same critical events. | `[x]` decided |

---

## 1. Who we're designing for

- **Primary user:** a 55–75 year old parent at home, often with limited reading ability, using an Android phone (often an older, smaller screen). They sell paper, bottles, metal and old electronics to a ভাঙারিওয়ালা today, in cash, at the door.
- **What they need:** "Someone comes, weighs it fairly, pays me." Trust, a fair price, and not being cheated on weight.
- **What gets in their way today:** English by default, small text (519 uses of 9–12 px text), 10 menu items, a long single-page request form with kg/unit inputs, two different AI-scan pages, technical words ("Vision AI", "Smart Pickup", "Active pickups", "Analyze").

### What the live household portal looks like today (walked at phone size, 2026-11-10)

| Page | What we saw | Problem for a senior user |
|---|---|---|
| Home (`/dashboard`) | "Good evening, **B**" · "Schedule a pickup" card · "Your impact" (2026 goal 0/50 kg, CO₂, **trees planted 0.00**) · "What would you like to do?" (Schedule / Scan waste / Find a collector) · Points & Earned · "Your activity" empty state | **"Schedule a pickup" appears 3 times on one screen.** Greeting uses the first word of the name ("B"). Vanity figures (goal, trees) with no meaning to the user. 47 tappable things, 53 bits of text under 14 px. All English |
| Smart Pickup step 1 (`/dashboard/analyze`) | "Analyze Waste": Browse photos, description, "Enter Manually", "Analyze Waste" | A whole page before the real form, with an AI step most won't understand; "Enter Manually" is the real path but looks secondary |
| Smart Pickup step 2 (`/dashboard/pickups/new`) | 8 category tiles (incl. **Organic: food waste**, and both **Mixed** and **Other**), **photo required**, quantities with units, date, 3-way address choice (saved / GPS / search), summary, "Post pickup request" | 3.3 phone screens of scrolling in one page. A required photo blocks people who can't upload. Food waste isn't scrap. Kg/unit inputs need numbers |
| Active pickups / Pickup history | Two separate pages, same list | Duplicate |
| Vision AI (`/vision-ai`) | "AI-powered scanning", deep analysis, recyclability tips, second-hand value | Duplicate of step 1; jargon; not needed to sell |
| Collectors (`/dashboard/collectors`) | "Set your location", vehicle filter, sort | Browsing collectors is not a household task |
| Green Rewards | Bronze member, lifetime points, available balance, benefits, progress to Silver, history | Tiers and badges are extra concepts on top of "money" |
| Referrals | Code, copy/share, 3 counters, **4 milestone tiers (tote bag, sapling…)**, history | A full page for a side feature |
| Profile | Photo, name, **phone "Not set"**, email, **address "Not set"**, 2 email toggles, **Delete account above Change password** | Phone and address are what a collector needs and are optional; the most dangerous button is placed before a routine one |
| Page titles | `/vision-ai`, `/referrals`, `/profile` show the generic site title | Inconsistent (they sit outside `/dashboard`) |
| Screen sizes | No horizontal overflow at 360 / 768 / 1280 px. But: **tablet nav is icons only, no words**; on desktop the phone's floating bottom bar overlaps content; text stays 10–12 px at every size | Layout doesn't really adapt, it just fits |

### Design rules (apply everywhere in the household portal)

- [x] **Bangla by default**, English as a switch. Plain spoken Bangla, not formal. Bangla digits (০–৯) for money, weight and dates.
- [x] **One task per screen, one main button per screen.** The main button is big (at least 56 px tall), full width, and at the bottom where the thumb is.
- [x] **Text at least 16 px; body text 18 px; key numbers (৳, kg) 28 px or more.** No grey-on-grey; contrast at least 4.5:1 (WCAG AA).
- [x] **Every icon has a word under it.** No icon-only buttons *(nav tabs and household actions carry labels; icon close/back controls carry accessible `aria-label`s and >=48 px hit areas)*.
- [~] **Pictures over words** for scrap types (bottle, newspaper, pot, phone…). *(Category tiles use distinct pictographic icons + Bangla names; bundled real scrap photography pending.)*
- [x] **No typing when a tap will do.** Dates are "আজ / কাল / পরশু" chips. Amounts are "অল্প / মাঝারি / অনেক". The address is saved once.
- [x] **Always show what happens next**, e.g. "কালেক্টর আসছেন, বিকাল ৪টার মধ্যে".
- [x] **Undo and confirm** before anything that can't be reversed (cancel pickup, confirm money received).
- [~] **Works on slow 3G and small screens (360 px wide).** Skeletons, not blank screens. Pages under 200 KB of JavaScript where possible. *(Pulse skeletons and explicit error + retry controls added across all household screens/sections; static 320–360 px single-column layout verified; live Slow-3G/Lighthouse bundle profiling pending outside offline sandbox.)*
- [x] **Warm and familiar, not childish:** see the design direction below.

### Design direction: familiar, not "AI-generated"

The current site uses the stock template look: floating gradient blobs, frosted-glass cards, a floating mascot, "AI Vision · Active" chips, rows of identical rounded stat tiles with an icon in the corner, and tiny grey uppercase labels. That look reads as "tech startup" to a young designer and as "not for me" to our users. We drop it.

**Principle:** the product should feel like the honest local ভাঙারির দোকান and the shopkeeper's **হিসাবের খাতা** (ledger notebook), made trustworthy. Familiar objects, plain surfaces, big honest numbers.

- [x] **Surfaces:** flat, warm off-white (newsprint/kraft tone) background; solid colour blocks. No glassmorphism, no gradient blobs, no drop-shadow stacks, no floating/parallax animation.
- [x] **Colour:** one deep green (trust, money, "done"), one warm jute/ochre (attention, "your turn"), ink-black text. Red only for real problems. No purple, no neon gradients.
- [x] **Type:** a sturdy Bangla face for everything (Hind Siliguri or Noto Sans Bengali at 500–700 weight); Bangla headings larger than English ones would be. Sentence case. No tiny uppercase tracking labels.
- [~] **Imagery:** real photographs of actual scrap items (a stack of newspapers, a sack of bottles, an old pressure cooker) shot on plain backgrounds. No 3D mascots, no emoji, no stock "smiling family" photos, no sparkle icons for AI. *(Removed 3D mascots, stock photos, and sparkle AI icons; scrap category tiles currently use clean vector icons pending real scrap photography.)*
- [x] **Familiar metaphors:**
  - Weight confirmation looks like a **দাঁড়িপাল্লা / scale reading**: one huge number in kg per item.
  - Money looks like a **receipt / খাতার পাতা**: ruled lines, item, ওজন, দর, টাকা, a bold total, and a stamp-style "পরিশোধিত" when paid.
  - A pickup's progress is a short **list of plain sentences with ticks** ("✓ অনুরোধ পাঠানো হয়েছে · ✓ কালেক্টর রাজি হয়েছেন · ● রাস্তায় আছেন"), not a stepper of icons.
- [x] **Layout:** a single column even on desktop for the household (max ~560 px wide, centred). Content in lists, not card grids. One primary action per screen in solid green at the bottom.
- [x] **Motion:** only to confirm something happened (money received, request sent). Nothing loops or floats.
- [x] **AI is invisible:** the photo step simply says "ছবি দেখে আমরা বুঝে নিচ্ছি…" and pre-selects the item tiles. No "AI-powered" labels, confidence %, or model jargon anywhere in the household UI.
- [x] **Admin is the opposite register:** dense and utilitarian like an operations ledger. Tables first, tabular numerals, right-aligned money, compact rows, keyboard-friendly filters, no decorative cards or illustrations.

### Every screen size: phone, tablet and computer

Designed phone-first, then deliberately adapted. "It doesn't overflow" is not enough.

| Width | Household portal | Admin portal |
|---|---|---|
| **Small phone 320–389 px** | One column, bottom tab bar (4 tabs, icon + word), main button pinned above the tab bar. Tiles in 2 columns | Read-only friendly: cards instead of tables, filters in a sheet. Actions still possible |
| **Phone 390–767 px** | Same, tiles may grow to 3 columns on wider phones | Same |
| **Tablet 768–1023 px** | Centred column (max ~640 px) with larger type; bottom tab bar kept (thumb reach on a tablet held in two hands) | Side menu **with words** (not icons only); tables with the less important columns hidden |
| **Laptop/desktop ≥ 1024 px** | Side menu with words on the left; content column max ~640 px so lines stay short; no floating phone bar | Full side menu; full tables; detail opens in a side panel next to the list |
| **Large desktop ≥ 1440 px** | Same column, more white space (no stretching) | Wider tables; overview figures in more columns |

- [x] R1. One set of breakpoints and layout primitives shared by both portals (no per-page media queries)
- [~] R2. Every screen checked at 360, 390, 768, 1024, 1440 px, in Bangla **and** English (Bangla text runs longer), plus browser zoom at 200% (WCAG reflow) *(Static breakpoint/container reflow audit and 2,334-key EN/BN parity verified across all screens; live headless Chromium screenshots across 360–1440 px and 200% zoom remain open outside this offline Chromium-free sandbox.)*
- [x] R3. Touch targets 48 px+ on every size; hover-only interactions not allowed

### Easy **and** trustworthy: selling safely

A parent should feel the same safety as selling at their own door, with more proof. Every safety step must cost them at most one tap.

**Trust they can see**
- [x] T1. **Verified collector card** before they arrive: photo, name, "পরিচয় যাচাই করা ✓" (NID checked by admin), rating, number of pickups done, vehicle and its number, and a **কল করুন** button. Only verified collectors can ever be assigned (already enforced server-side).
- [x] T2. **Today's fair price** shown while selling: "আজকের বাজার দর: পত্রিকা ৳১০–১২/কেজি" (from admin market prices), so they know if an offer is fair.
- [x] T3. **The price is locked when they accept an offer.** The final total is always ওজন × the accepted দর; the collector can't change the rate at the door.
- [x] T4. **Weight proof:** the collector photographs the scale reading for each item (`POST /waste-photos` -> `WeightRecord.scalePhotoUrls`) when submitting weights; the household sees each scale photo below the item weight in `SaleCard.tsx` with tap-to-enlarge preview.
- [x] T5. **Receipt** (খাতার পাতা) for every sale, viewable and shareable on WhatsApp.

**Safety at the door**
- [x] T6. **Handover code:** the server generates a 4-digit code on `EN_ROUTE -> ARRIVED`; the household sees it on `SaleCard.tsx` and the collector verifies it via `POST /pickups/:id/verify-handover` before `pickup:submit-weights` is accepted.
- [x] T7. The household never pays anything and is never asked for a PIN, OTP or bank details by a collector. This message is shown on the tracking card, in Bangla.
- [x] T8. **"ওজন ঠিক নেই" / "টাকা পাইনি"** is one tap and opens a dispute that admin sees in the Inbox, with the pickup, photos and both people's details attached. *(Weight rejection quick reasons, atomic 2nd-rejection escalation, 3-attempt loop cap, collector rejection notice, and WeightRecord tracking done; Inbox UI tracked in A13.)*
- [x] T9. Collector pickup endpoints redact household `requester.phone`, `pickupFormattedAddress`, `placeId`, `latitude`, and `longitude` (while preserving derived `serviceArea`) whenever the pickup is `PENDING`, `COMPLETED`, or `CANCELLED`.

**Account security without friction (ties to D1)**
- [x] T10. Phone + 4-digit PIN (zero SMS OTP) with 30-day refresh sessions and Postgres brute-force PIN lockout (5 failed attempts trigger a 15-minute lock across workers).
- [x] T11. Changing the phone number, updating/setting the 4-digit PIN or password, or deleting the account confirms the current 4-digit PIN (or password when no PIN is set).
- [x] T12. Plain-Bangla and English `SECURITY_ALERT` in-app, Web Push, and security emails for sensitive account changes and new-device logins (`"আপনার অ্যাকাউন্টে নতুন ডিভাইস থেকে লগইন হয়েছে"`).

---

## 2. Household portal: new structure

### 2.1 Navigation: from 10 items to 4

Bottom tab bar on phones, side bar on desktop. Always icon + Bangla word.

| Tab | Bangla label | What's in it |
|---|---|---|
| Home | **হোম** | The big "ভাঙারি বিক্রি করুন" button, the current pickup (if any), and anything waiting on the household ("দাম বেছে নিন", "ওজন মিলিয়ে নিন", "টাকা পেয়েছেন?") |
| My pickups | **আমার বিক্রি** | Ongoing and past pickups in one list (tabs: চলছে / শেষ). Each pickup's detail page holds its tracking, offers, weights, payment, receipt, rating and "সমস্যা জানান" (report a problem) |
| Money | **টাকা** | Total earned, list of payments, points balance and redeem (per D3) |
| Me | **আমি** | Name, phone, saved address, language, invite a neighbour (per D4), help/hotline (per D6), log out, delete account |

### 2.2 What gets removed or merged (no duplicates)

| Today | Decision | Why |
|---|---|---|
| Dashboard | → **হোম** (rebuilt) | Keep, simplified |
| Smart Pickup (`/dashboard/analyze`) + Request form (`/dashboard/pickups/new`) | → **one sell flow** (§2.3) | Same job in two places |
| Vision AI (`/vision-ai`) | **Removed as a page.** The camera becomes an optional step inside the sell flow | Duplicate of the Smart Pickup AI scan |
| Active pickups + Pickup history | → **আমার বিক্রি** with two tabs | Same list, different filter |
| Payment history | → **টাকা** | |
| Complaints page | → "সমস্যা জানান" on each pickup + in **আমি** → help | Complaints are always about a pickup |
| Collectors directory | **Removed from navigation.** Replaced by "আগের কালেক্টরকে আবার ডাকুন" (call the same collector again) on a past pickup | Seniors don't browse collectors; they want the trusted one back |
| Green rewards (tiers, gifts, coupons) | → balance + redeem in **টাকা** (per D3) | Too many concepts |
| Referral program page | → one item in **আমি** (per D4) | |
| Profile page | → **আমি** | |

### 2.3 Sell flow ("ভাঙারি বিক্রি করুন"): 3 short steps

1. **কী বিক্রি করবেন?** Big picture tiles; tap to select several: কাগজ/পত্রিকা, প্লাস্টিক বোতল, লোহা/টিন, অ্যালুমিনিয়াম/তামা, কাঁচের বোতল, পুরনো ইলেকট্রনিক্স, অন্যান্য. ("Organic/food waste" and the separate "Mixed" tile are removed: not scrap, and "Mixed" duplicates "অন্যান্য".) Each tile shows today's price range (T2). For each selected item: **অল্প / মাঝারি / অনেক** (maps to the existing bags/estimate on the server). Optional "ছবি তুলুন" button: the AI suggests the tiles (per D5).
2. **কবে আসবে?** Chips: আজ / কাল / পরশু / অন্য দিন, plus সকাল / দুপুর / বিকাল. The address is pre-filled from the saved one ("এই ঠিকানায়?" ✓ / বদলান). Location and phone are asked for only the first time (both are needed by the collector; today they're optional and often "Not set").
3. **নিশ্চিত করুন** A summary in big text, then one button: **"কালেক্টর ডাকুন"**.

Success screen: "অনুরোধ পাঠানো হয়েছে। কালেক্টররা দাম জানালে আমরা আপনাকে জানাব।" with the expected next step.

### 2.4 After requesting: fewer steps for the household

| Today | New |
|---|---|
| Compare bids manually on a separate offers page | Offers appear on **হোম**, sorted by best estimated total, with the collector's photo, rating and "৳ এত টাকা পাবেন". One button: **এটা নিন**. Auto-accept per D2 |
| Track on a separate tracking panel | Live card on **হোম**: collector name, photo, **কল করুন** button, "রাস্তায় আছেন / পৌঁছেছেন" in plain words |
| Accept weights (one step) → confirm cash (another step) | **One screen:** items × kg × rate = **মোট ৳**, then "**ঠিক আছে, টাকা পেয়েছি**" (cash) or "ঠিক আছে" (online). A secondary button: "ওজন ঠিক নেই" |
| Rate the collector afterwards | 1-tap emoji/star row on the success screen, optional |

### 2.5 Household backlog (tracked)

**Foundation**
- [x] H1. Make Bangla the default locale (`web/i18n/request.ts`), keep the English switch, use Bangla digits in the bn locale
- [x] H2. New design tokens: type scale (18 px base), spacing, 56 px buttons, colours with AA contrast; remove 9–12 px text from household screens *(Completed: added `14: "56px"` token in `tokens.ts`/`tailwind.config.ts`, set `18px` household base in `DashboardShell.tsx`, removed `.glass-panel*`, blur blobs/backdrops, `animate-float/scan/scan-bottle`, and invalid status shades, fixed AA contrast and `<14px` text across all household screens and modals including `CollectorRatingModal.tsx` and `AvatarUpload.tsx`)*
- [x] H3. New household shell: 4-tab bottom bar (phone) / sidebar (desktop), help button (D6) *(Hotline `01234567891` + live in-app Support Chat sheet wired into Household and Collector headers, Profile Help, Complaints, and Offline fallback)*
- [x] H4. Rewrite household Bangla copy in plain spoken language (glossary in §5)
- [x] H5. Store each user's language (`User.preferredLocale`, `"bn"` default) on the server, sync via signup / Google OAuth / `PATCH /users/me` / `LanguageSwitcher`, and localize server notifications, Web Push payloads, recycling reminders, and emails in Bangla and English (`server/src/lib/serverI18n.ts`).

**Screens**
- [x] H6. হোম (Home) with "waiting on you" cards
- [x] H7. Sell flow: 3 steps (§2.3) replacing `/dashboard/analyze`, `/dashboard/pickups/new`, `/vision-ai`
- [x] H8. আমার বিক্রি list + pickup detail (tracking, offers, weights+payment confirm, receipt, rating, report problem)
- [x] H9. টাকা (money + points)
- [x] H10. আমি (profile, address, language, invite, help, logout, delete)
- [x] H11. Sign-in / sign-up rebuilt per D1, Bangla first, Name + BD phone (`01XXXXXXXXX`) + 4-digit PIN (+ optional recovery email, Bangla numeral normalization, and Google OAuth / email+password fallback)

**Server support**
- [x] H12. Combined "confirm weights + cash received" endpoint (one tap completes the pickup and the payment) *(Completed: transactional `completePickupWithWeights` shared by `POST /pickups/:id/confirm-weights` and Socket.IO `pickup:accept-weights`, wired in `WeightsCheck` (`SaleCard.tsx`) via `confirmPickupWeights`)*
- [x] H13. "Call the same collector again" (re-request with a preferred collector from a past pickup) *(Completed: `GET /pickups/preferred-collector/:collectorId`, `POST /pickups/:id/open-to-all`, Past Sales CTA to `/dashboard/sell?collectorId=...`, `COLLECTOR_UNAVAILABLE` open-to-all fallback)*
- [x] ~~H14. Auto-accept the best offer~~, dropped (D2: manual choice)
- [x] H15. Amount presets অল্প/মাঝারি/অনেক → estimate mapping

**Clean-up**
- [x] H16. Delete the removed pages and their components, translations and API calls (no dead code left)
- [x] H17. Redirect old URLs (`/vision-ai`, `/dashboard/analyze`, `/dashboard/active-pickups`, …) to their new homes

---

## 3. Admin portal: new structure

### 3.1 Navigation: from 8 items to 5

| Item | What's in it |
|---|---|
| **Overview** | Figures only (§3.2) + an "Needs attention" list with counts that link straight to the work |
| **Pickups** *(new)* | Every pickup: search by ID / phone / name, filter by status/date/city. Detail drawer: timeline, items & weights, offers, payment, complaints. Actions: cancel, re-open, remove collector |
| **People** *(new for households)* | Tabs: Households · Collectors. Search, status filters. Collector verification and profile-change approvals live here. Ban/unban for both. Person detail: pickups, payments, points, complaints |
| **Money** | Payments as a sortable table (not cards): filters, totals for the selected range, CSV export, **cash disputes** ("household said not received") |
| **Inbox** | One queue for everything that needs a decision: open complaints, AI waste reviews, cash disputes, collector verifications, profile-change requests, and live support chat threads. Oldest first, with counts |
| **Settings** | Market prices, government accounts, government data-sharing switches, survey feedback |

### 3.2 Overview: figures, not charts

A date-range switch (**Today · 7 days · 30 days**) and a city switch (All / DNCC / DSCC). Each figure shows the value and the change versus the previous period.

| Group | Figures |
|---|---|
| People | Households (total, new), Collectors approved (total, new), Collectors waiting for approval |
| Pickups | Requested, Completed, Cancelled, Completion rate %, **Waiting with no offer > 24 h**, **Past date but not completed** |
| Scrap | Total kg collected (and by category as a simple ranked list, not a pie), CO₂ saved estimate |
| Money | ৳ paid to households, Average ৳ per pickup, Online vs cash share, **Pending payments**, **Cash disputes** |
| Quality | Average collector rating, Open complaints, Average time from request to completion |
| Platform cost | AI scans today / this month (Gemini cost proxy), Photo uploads (Cloudinary) |

### 3.3 Charts: remove, replace with figures

| Chart | Where | Decision |
|---|---|---|
| Line chart "Activity trends" (pickups vs complaints, 30 days) | `admin/page.tsx` | **Remove.** Replaced by period figures with "vs previous period" change |
| Pie chart "Material distribution" | `admin/waste-analysis/page.tsx` | **Remove.** Replaced by a ranked list: category · kg · % |
| Bar chart "Confidence distribution" | `admin/waste-analysis/page.tsx` | **Remove.** Replaced by 3 counts: high / medium / low confidence |
| "Confidently classified" product gallery (water bottles, toy cars…) | `admin/waste-analysis/page.tsx` | **Remove.** Not actionable; review queue moves to Inbox |
| Household "Impact snapshot" | `dashboard/page.tsx` | Keep as 2 plain figures on **টাকা**: "মোট আয় ৳" and "মোট রিসাইকেল কেজি" |

Out of scope here (collector and government portals): `CollectorStatsChart`, the government area/bar/pie charts. Listed for a later pass.

### 3.4 Admin backlog (tracked)

**Server**
- [x] A1. `GET /admin/overview?range=&city=`: every figure in §3.2 in one cached call (SQL aggregates, no row loading) *(60 s read-through cache, Dhaka calendar period windows + previous-period deltas, composite overview indexes and `Payment.cashDisputedAt`/`cashRejectionCount` migration applied; removed dead `/admin/overview-trends`)*
- [x] A2. `GET /admin/pickups` (search, filters, cursor paging) + `GET /admin/pickups/:id` + actions (cancel / re-open / unassign), each recorded in an audit log *(Indexed `#XXXXXX` order code search via functional `PickupRequest_orderCode_idx`, BD phone prefixes, city, status, Dhaka calendar date bounds, and attention presets `waitingNoOffer24h` / `pastDateIncomplete`; atomic state-guarded interventions + route stop cleanup + overview cache invalidation + `AdminAuditLog`)*
- [x] A3. `GET /admin/households` + detail + ban/unban (reusing `releaseActiveWork`) *(Cursor-paginated household search, batched pickup/earning aggregates, shared `getAdminPersonDetail` for households & collectors, ban/unban reusing `releaseActiveWork` + refresh token/socket revocation + audit logging)*
- [x] A4. `GET /admin/inbox`: counts and oldest items across all queues *(`listAdminInbox` and `getAdminInboxCounts` in `adminInbox.ts` merge open `complaints`, `cashDisputes`, pending `wasteReviews`, pending `verifications`, and pending `profileUpdates` oldest-first via `(sortAt, queue, id)` keyset cursor pagination, 24h warning / 48h breach SLA timers, and composite indexes deployed in migration `20261110220000_complaint_reply_and_inbox_indexes`)*
- [x] A5. Cash disputes: list + resolve (mark paid / reopen) *(`listAdminPayments` filters open disputes via `?disputed=true` with SQL summary counts; `POST /admin/payments/:id/resolve-dispute` (`MARK_PAID` / `REOPEN`) updates payment and completed pickup state atomically, clears `cashDisputedAt`, notifies parties, invalidates overview/inbox caches, and records `AdminAuditLog`)*
- [x] A6. Payments CSV export (streamed, date-range limited) *(`GET /admin/payments/export` streams keyset-batched UTF-8 CSV with BOM, formula-injection escaping, Asia/Dhaka timestamps, and a 90-day date range bound enforced by `validateExportDateRange`)*
- [x] A7. Admin action audit log (who did what, when): new table *(`AdminAuditLog` table + `User` index deployed in Neon migration `20261110210000_admin_audit_log_and_search_indexes`, helper `recordAdminAudit` + `getAdminAuditLogs`, wired across pickup actions, household bans, and collector verifications, bans, and profile-update approvals)*

**Screens**
- [x] A8. New admin shell with 6 items (§3.1) *(6 flat items: Overview, Pickups, People, Money, Inbox, Settings; labeled sidebar on tablet and desktop; consolidated routes and redirects)*
- [x] A9. Overview: figures + needs-attention list *(Date range + city switches, Needs attention links, grouped ledger figures with previous-period deltas, Bangla numerals, throttled focus refresh, zero charts)*
- [x] A10. Pickups list + detail drawer *(Dense operations ledger in `/admin/pickups`, URL-synced filters & Overview attention links, `lg+` sticky side panel / `<lg` modal drawer `PickupDetailPanel`, inline audited cancel/unassign/reopen interventions, person cross-links, localized EN/BN with Bangla numerals)*
- [x] A11. People (households + collectors, verification inside) *(Completed Households tab + collector upgrades in `/admin/people`: cursor search ledger, `PersonDetailPanel` with pickups/payments/points/complaints/audit sub-tabs, shared `BanReasonModal`, localized profile-update strings, and 48 px+ targets)*
- [x] A12. Money table + disputes + export *(`/admin/money` built as sortable operations ledger with `<md` cards and `md+` table, server-computed SQL summary strip, clickable open-disputes filter, URL-synced filters separate from gateway status banners, Cash Dispute resolution modal, and streamed multi-portal CSV download)*
- [x] A13. Inbox (merge complaints, waste reviews, verifications, profile changes, disputes) *(`/admin/inbox` unifies all 5 queues behind `?queue=ALL|complaints|cashDisputes|wasteReviews|verifications|profileUpdates` with live SQL badge counts, 24h/48h SLA badges (`SlaBadge.tsx`), inline verification and profile-update confirmations, action modals (`InboxActionModals.tsx`), Complaints History search mode (`getAllComplaints`), and cross-links to People, Pickups, and Money)*
- [x] A14. Settings (market prices, government accounts, data sharing, feedback) *(Merged into tabbed `/admin/settings?tab=prices|government|feedback` using `MarketPricesTab`, `GovernmentTab`, `FeedbackTab`; deleted `/admin/market-prices`, `/admin/government-accounts`, `/admin/feedback` with permanent redirects in `next.config.js`; localized EN/BN strings, 48 px+ targets, focus/manual refresh instead of 30 s timers, and `landing:market-prices` cache invalidation on price updates)*
- [x] A15. Remove the charts and the old Waste Analysis page (§3.3); delete unused components and recharts imports on admin pages *(Removed all `recharts` imports (`PieChart`, `BarChart`), `"Confidently classified"` gallery, and 30 s polling; retired and deleted `/admin/waste-analysis`, removed legacy `/admin/waste-analysis*` admin endpoints and `adminWasteAnalysis` translations, kept `wasteReport.ts` intact for `/government/*`, and added permanent redirect `/admin/waste-analysis` to `/admin/inbox?queue=wasteReviews`)*

---

## 4. Order of work

| Phase | Contents | Status |
|---|---|---|
| 0 | Decisions D1-D7 | `[x]` All D1-D7 decided (Hotline `01234567891` + in-app support chat, PWA/Web Push + email cost trim) |
| 1 | Foundation: H1, H2, H3, H4 + admin shell A8 | `[x]` H1, H2, H3, H4, A8 done |
| 2 | Household core: H6, H7, H8, H12, H15 + trust T1-T8 + layout R1 | `[x]` H6, H7, H8, H9, H10, H12, H13, H15, H16, H17, T1-T8, R1 done |
| 3 | Admin data: A1, A2, A3, A4, A7 + screens A9, A10, A11 | `[x]` A1, A2, A3, A4, A7, A9, A10, A11 done |
| 4 | Money and queues: H9, A5, A6, A12, A13, A14, A15 | `[x]` H9, A5, A6, A12, A13, A14, A15 done |
| 5 | Sign-in (H11 per D1) with T10-T12, H5 Bangla notifications, door safety T4, T6, T9 | `[x]` H5, H11, D1, T4, T6, T9, T10, T11, T12 done (H13 done; H14 dropped per D2) |
| 6 | Clean-up H16, H17; accessibility and slow-network checks; screen sizes R1–R3 verified; test with 3–5 real senior users | `[~]` H4, H16, H17, R1, R3, A11, keyboard/focus modals, Slow-3G skeletons & error/retry states, T1 vehicle localization, and 2,334-key EN/BN parity done (`tsc`, `eslint --max-warnings 0` on touched files, `next build` 45/45, `server` checks + 61/61 tests passed); live Chromium viewport screenshots (360–1440 px / 200% zoom) for R2 and testing with 3–5 real senior users remain pending |
| 7 | Bring the same household changes to the mobile app (it shares the API) | `[ ]` |

Each phase ends with: typecheck + lint clean, every screen checked at 360 px wide in Bangla and English, and this file updated.

---

## 5. Plain-Bangla glossary (household copy)

| Concept | Use | Avoid |
|---|---|---|
| Sell scrap | ভাঙারি বিক্রি করুন | বর্জ্য বিশ্লেষণ, স্মার্ট পিকআপ |
| Pickup request | বিক্রির অনুরোধ | রিকোয়েস্ট সাবমিট |
| Collector | কালেক্টর (ভাঙারিওয়ালা) | সংগ্রাহক এজেন্ট |
| Offer / bid | দাম | বিড |
| Weights | ওজন | ভেরিফাইং ওয়েটস |
| On the way / arrived | রাস্তায় আছেন / পৌঁছেছেন | EN_ROUTE / ARRIVED |
| Payment received | টাকা পেয়েছি | পেমেন্ট কনফার্ম |
| Points | পয়েন্ট | গ্রিন রিওয়ার্ডস টিয়ার |
| Report a problem | সমস্যা জানান | কমপ্লেইন ফাইল |

---

## 6. End-to-end order test (2026-11-10)

One real order was taken through every step as household (rauf.bm2002) and collector (raufbiswas3), plus admin, on phone width. Order `cmw9ogebr000312vz9cmsf1sr`: Metal 3 kg + Paper 2 bags → offer ৳60/kg + ৳12/kg → weighed, rejected, re-weighed 3.2 kg + 9.6 kg → **৳307.2** → online cancel → cash reported → household "not received" → paid online (SSLCommerz sandbox) → 90 Green Points → 5★ rating → complaint filed and resolved by admin.

### What works well (keep)
- Server-side state machine held under abuse: double-taps on accept/rating/weights, replays (pay twice, rate twice, cancel/reschedule a completed order), and cross-role calls all refused (409/403/401). Exactly one payment, one completion, stock added once, points paid once.
- Weight confirmation screen (item × kg × rate = total) and the household receipt modal (items, rates, points, rating), the clearest screens in the product.
- Full notification trail for both sides; complaint scoping (only your own pickup, only the other party) enforced.
- Address search uses Google session tokens + debounce (billed per search, not per keystroke).

### Bugs found and fixed during the test
| Bug | Impact | Fix |
|---|---|---|
| Offer "headline total" computed in the collector's browser and trusted by the server; also spread the job's whole max weight onto one category (showed ৳408 for a ৳252–৳372 offer) | A dishonest collector could advertise a big total with ৳1/kg rates; honest offers looked inflated | Server computes the total and a min–max range from each item's own estimate × rate (`lib/weightEstimate.ts` + 4 tests); household and live updates use it; collector rating now shown on offers |
| "Upload via phone" used raw `fetch` without the portal header | Phone photo upload broke after per-portal sessions | Uses the shared API client |
| Online payment retry after a cancel kept status CANCELLED | History showed "cancelled" during a live attempt | Retry resets to PENDING |
| Receipt page showed raw keys (`receipt.paymentReceipt`…), the strings never existed, and "Billed to" the collector | Unreadable / wrong receipt | Added EN + BN strings; "Paid by (collector)" / "Received by (household)"; emails removed from receipts (page + API) since receipts get shared |
| Closed phone "More" menu stayed `aria-modal="true"` | Screen readers treat the page as blocked by an invisible dialog (all portals) | `aria-modal` only while open; `aria-hidden` + `inert` when closed |
| Every "My Route" view paid Google Distance Matrix for (N+1)² elements, uncached (~$0.60 per view at 10 stops) | Large, growing Maps bill | 15-minute shared cache keyed by stops + position rounded to ~100 m |
| Notifications never deleted (~15 rows per order) | Unbounded table; slower bells | Hourly batched prune of read notifications > 90 days, with a matching index (migration `20261110180000_notification_retention_index`) |

### Findings to fix in the redesign (mapped to plan items)
| Step | Finding | Plan item |
|---|---|---|
| Request | Submit button just greys out with no reason; −5 kg accepted client-side ("Total 19995 kg"); unlabeled quantity/unit/date fields; raw "User denied Geolocation" message; saved address truncated to "Block D, Dhaka" (no area/house/landmark); no time-of-day choice (stored as noon); phone-typed description lost from the phone upload | H7, H15 + new H18 (house/road/landmark field), H19 (time window) |
| Request | Household phone optional -> collector sees "No phone number provided" and can't call | **Done (H11):** BD phone required on household PIN signup |
| Offer | Job card says "No phone provided" (phone is hidden by design until chosen), repeats "3 kg, 2 bags", shows no distance; no market price hint for collectors; server's exact error ("max ৳5,000/kg") replaced by "Invalid offer details"; no "offer sent" confirmation | T2 + new C1 (collector job card) |
| Accept | "Yes, accept" is red (danger colour); agreed rates and expected total disappear after accepting, leaving nothing to check at the door | T3 |
| Door | Collector home shows charts but not today's job (tracker imported, never rendered); "My Route" says "All caught up" above the upcoming job; "1 stops"; main buttons partly under the floating bar; no handover check | **Done (T6, T4):** 4-digit handover code and per-category scale photo proof; R1 + new C2 open |
| Weights | Reject is instant, no reason, no limit, can loop forever; collector isn't told why or shown a "rejected" notice; buttons 40 px | T8 (reason + escalate to admin Inbox after 2nd reject), R3 |
| Payment | "Cash on Delivery, pay when collected" (shopping wording, wrong direction); return from gateway ignores `?status=success/cancel` (no message); "Receipt" offered on a cancelled payment; household's cash question buried under 6 tiles + 3 filters; "Customer" label | H9, H12, A12 |
| Receipt | Two different receipts (rich household modal vs bare `/receipt` page); `/receipt` lacks items/kg/rates | T5: one receipt (the modal's content), shareable |
| IDs | Same order shown as `9CMSF1SR`, `#MSF1SR`, `cmw9ogeb`, receipt `CMW9OQH4X001` | **Done (X1):** Canonical `#XXXXXX` order code via `formatOrderNumber`/`formatShortCode` (`server/src/lib/orderCode.ts` + index `PickupRequest_orderCode_idx`) and `orderNumber`/`shortOrderCode` (`web/lib/orderNumber.ts`) used consistently across backend messages, household `PastSalesSection.tsx`/`SaleCard.tsx`/`Receipt.tsx`, collector `ActiveJobTracker.tsx`, `PaymentHistoryTable.tsx`, and Admin (`#XXXXXX` searchable) |
| Complaints | Must type the pickup ID (example "PKP-12345" doesn't exist) and an "Against User ID" nobody can see; collector not notified when a complaint is filed and can't respond; household gets no acknowledgement; 4 complaints open since August | **Done:** §2.2 ("সমস্যা জানান" on the pickup), A13 unified Inbox, X2 (`POST /complaints/:id/reply` in `ComplaintsView`, auto-acknowledge notification, and 24h/48h SLA timer in Inbox) |
| Admin | Complaint's pickup can't be opened (no weights, rates, rejected weighing, payment) | A2, A10 |
| Errors | Server error reasons are English text, so the web swaps them for generic messages | **Done (X3):** Structured `{ code, message, params }` responses across Express routes, `formatZodError` (`server/src/lib/validationError.ts`), and Socket.IO acks/events, resolved in Bangla and English via `resolveApiError` and `resolveSocketError` (`web/lib/apiError.ts`) with 84 `apiErrors` and 52 `apiErrorFields` keys across all user, collector, admin, government, auth, and mobile-upload screens (server email/push localization remains tracked under H5) |

### Scale review of the order flow (millions of users)
| Step | Per-request cost today | Status |
|---|---|---|
| Open-jobs board | Index-backed bounding box, ≤300 rows scanned | OK (fixed earlier) |
| Offer creation / list | Indexed by pickup; server-side estimate | OK |
| Live tracking | Socket rooms per pickup; Redis adapter for multi-instance | OK with `REDIS_URL` set |
| Route planning | Google Distance Matrix (N+1)² elements | **Fixed now:** 15-min cache. Next: compute with OSRM self-hosted (free) and use Google only as fallback |
| Maps JS on tracking/route pages | Google Maps JS billed per page load | Open: load the map only when the user taps "দেখুন ম্যাপে" on household screens |
| Notifications | 1 insert + 1 socket emit + opt-in Web Push (+ email on money/action-needed only) | **Fixed now (D7):** Free browser Web Push (VAPID), emails trimmed to money and action-needed events, hourly 90-day retention prune |
| Payments | 1 row per pickup, idempotent points | OK |
| Admin pages | Polling every 30 s on legacy views; full-table scan in `wasteReport.ts` | **Fixed:** Overview, consolidated lists, Settings tabs, and Waste Analysis use throttled focus/manual refresh with zero polling timers; `wasteReport.ts` uses DB `groupBy` + 120 s cache |
| Phone-upload modal | Polls status every 3 s while open | Acceptable (short-lived); could use the existing socket |

**Test data left in the dev database:** the order above (completed, ৳307.2 sandbox payment, 90 points, a 5★ rating on Rauf Biswas, resolved complaint Q1NDL4) on the real accounts rauf.bm2002 / raufbiswas3. Its date was moved to today in the database to let the collector start it.

---

## 7. Change log

- 2026-11-18: **Material catalogue.** Two levels: the 7 fixed families (for analytics and government reports) plus admin-managed material types under them (e.g. তামা, কার্টন), each with its own Bangla/English name, examples and price. Pickup items now carry a material key; offer rates, weights, grades and scale photos are keyed by it, so one pickup can hold newspaper and cartons with different rates. Family defaults keep key = family name, so old pickups and the mobile app keep working. 14 common sub-materials are seeded switched off and unpriced; Admin → Settings → Materials & grading adds, prices and switches them on (a price is required to switch on). Web sell tiles, collector bids (with the material's own price guide), weighing, sale card, receipt and payment history, and mobile bids/weights/labels, all use material keys and names. Fixed: item payloads dropped `grade`, so grades never reached the receipt. Per-piece pricing (fridge/TV) not built yet.

- 2026-11-14: **Spec gaps closed (Master_Prompt.md / ui_design.md / start_prompt.md).** Fixed: Privacy, Terms and Refund pages with recorded signup consent (web + mobile, version 2026-11); sales to recyclers no longer labelled "recycled"; all CO₂/water/tree multipliers removed (UI, exports, AI scan); landing prices now from the admin price table; government no longer sees collector NID/email; government, handover and dealer actions are audit-logged with the actor's role. Built: material grades (A/B/C) at weighing, on receipts and dealer deliveries; admin category on/off/restrict switches with grading guide; price effective date and editor; platform fees (0% default) with a Finance page; 10-step government handover workflow with receiving facility, schedule, receipt confirmation (actual kg, officer, discrepancies, documents) and transfer history; authorised facilities and institutional partners; programme categories, partners and detail/update; report export history and coverage note; hotspot material/area filters; dealer purchase offers (collector agrees/declines), delivery verification with received weights, inventory, suppliers and reports; public Contact, For collectors, For businesses and Government partnerships pages with an admin Requests inbox. Ops: `/health/ready`, CI workflow, web unit tests, `npm test`, encrypted backup script, dependency-free load test, OPERATIONS.md. Not done: dark mode (by request); new material types still need a schema change.

- 2026-11-10: **Completed Phase 6 code, responsive primitive, accessibility, EN/BN parity, and Slow-3G recovery pass (live browser & senior-user QA pending).** Added shared [`HouseholdMain.tsx`](web/components/household/HouseholdMain.tsx) (`max-w-[560px] md:max-w-[640px]`), `hideBrandFrom` in `NavBar.tsx`, and `tabletSidebarMode` (`bottomBar`/`expanded`/`rail`) in `DashboardLayout.tsx` + `DashboardNav.tsx`; aligned household (`DashboardShell.tsx`, `loading.tsx`, `dashboard`, `sell`, `pickups`, `money`, `profile`, `receipt/[pickupId]`), collector (`DashboardShell.tsx`, `collector/page.tsx`), and government (`layout.tsx`, `government/page.tsx`) shells so sticky CTAs (`sell/page.tsx` `lg:static`) and bottom tabs never collide across 320–1440 px+. Audited and fixed >=48 px touch targets (`Button.tsx`, `PushNotificationToggle.tsx`, `OrDivider.tsx`, `CollectorRatingModal.tsx`, `profile/page.tsx`, `sell/page.tsx`), `Escape` + dialog semantics (`DashboardNav.tsx`, `Modal.tsx`, `ReceiptModal.tsx`, `CollectorRatingModal.tsx`, `AvailableJobListItem.tsx`, `collection-history/page.tsx`, `NotificationsPanel.tsx`, `SaleCard.tsx` lightbox), non-blocking logout error alerts (`DashboardNav.tsx`), `useSyncExternalStore` modal mount (`Modal.tsx`), `T1` localized collector `vehicleType` + `vehicleNumber` (`sell/page.tsx`, `SaleCard.tsx`), and zero-`any` typed translation lookups (`RewardsSection.tsx`). Added `animate-pulse` skeletons and explicit Retry recovery states across `dashboard`, `sell`, `money`, `profile`, `SaleCard.tsx` (`Offers`, `WithCollector`, `WeightsCheck`), `ActiveSalesSection.tsx`, `PastSalesSection.tsx`, `PaymentsSection.tsx`, `RewardsSection.tsx`, `InviteSection.tsx`, and `Receipt.tsx`, eliminating synchronous `setState`-in-effect warnings across all Phase 6 files and converting remaining `<img>` tags in `SaleCard.tsx` and `AvailableJobListItem.tsx` to `next/image`. Verified 2,334 EN/BN keys (0 missing, 0 ICU mismatches), plain spoken Bangla across all household namespaces (`H4`), `server` `npm run typecheck`, `npm run lint` (0 errors), `npm run build`, and `node --import tsx --test src/**/*.test.ts` (61/61 tests across 16 suites), plus `web` `npx next typegen && npx tsc --noEmit` (0 errors), `npm run lint` (0 errors; 13 pre-existing warnings in untouched files), strict `npx eslint --max-warnings 0` on all 37 Phase 6 files (0 errors/warnings), and `npm run build` (`45/45` routes). Remaining manual/browser checks outside this offline Chromium-free sandbox: `R2` live headless screenshots across 360/390/768/1024/1440 px + 200% browser zoom, real-device Slow-3G payload profiling, bundled scrap photography on category tiles, and testing with 3–5 real senior users.

- 2026-11-10: **Completed Phase 5: Phone + 4-digit PIN Auth (H11, D1, T10-T12), Server Bilingual Localization (H5), and Door Safety / Privacy (T4, T6, T9).** Applied Neon migration `20261110240000_phase5_pin_auth_locale_and_door_safety` adding nullable `User.email`, `User.pinHash`, `User.failedPinAttempts`, `User.pinLockedUntil`, `User.preferredLocale` (`"bn"` default), `SECURITY_ALERT`, `PickupRequest.handoverCode`, `handoverFailedAttempts`, `handoverVerifiedAt`, and `WeightRecord.scalePhotoUrls`. Implemented zero-OTP BD phone + 4-digit PIN household registration/login (`pinAuth.ts`, `auth.schemas.ts`, `routes/auth.ts`) alongside Google OAuth and email+password, 30-day refresh sessions, Postgres brute-force PIN lockout (5 attempts -> 15 min), current PIN/password verification before changing phone/PIN/password or deleting account (`routes/users.ts`), signed HMAC `knownDevices` cookie detection, and `SECURITY_ALERT` notifications + mandatory emails (`knownDevices.ts`). Built `serverI18n.ts` + locale sync across notifications, Web Push payloads, recycling reminders, and transactional emails in Bangla and English (`User.preferredLocale` synced via signup, OAuth, `PATCH /users/me`, and `LanguageSwitcher.tsx`). Implemented door safety (`doorSafety.ts`, `routes/pickups.ts`, `realtime/pickupEvents.ts`): 4-digit `handoverCode` generated on `EN_ROUTE -> ARRIVED`, verified via `POST /pickups/:id/verify-handover`, per-category scale proof photos (`scalePhotoUrls`) required on `pickup:submit-weights`, and collector redaction of household phone, exact address, `placeId`, and coordinates during `PENDING`/`COMPLETED`/`CANCELLED`. Rebuilt Household auth screens (`SignupForm.tsx`, `LoginForm.tsx`, `ForgotPasswordForm.tsx`, `VerifyEmailForm.tsx`, `OAuthButtons.tsx`) with Bangla numeral (`০-৯`) normalization and helpline `01234567891` recovery guidance, added `ChangePinSection.tsx` and PIN confirmation flows on household/collector profiles and `DeleteAccountSection.tsx`, added `SaleCard.tsx` handover code display + scale photo preview lightbox and `ActiveJobTracker.tsx` handover verification + scale photo capture, and synced all 2,343 EN/BN translation keys. Verified `server` `npm run typecheck`, `npm run lint` (`0` errors), `npm run build`, and 61/61 tests across 16 suites (`doorSafety`, `pinAuth`, `knownDevices`, `serverI18n`, `auth.schemas`); verified `web` `npx next typegen && npx tsc --noEmit` (`0` errors), `npm run lint` (`0` errors), and `npm run build` (`45/45` routes).

- 2026-11-10: **Completed D6 Support Hotline & Live Chat, PWA Support (`/manifest.json`, `/sw.js`, `/offline`), D7 Web Push Opt-In, and Notification Email Cost Trim.** Deployed Neon migration `20261110230000_support_chat_and_web_push` (`SUPPORT_MESSAGE`, `SupportThreadStatus`, `SupportThread`, `SupportMessage`, `PushSubscription`). Added `SUPPORT_HOTLINE="01234567891"` and REST + Socket.IO support chat (`supportChat.ts`, `support.ts`, `routes/support.ts`, `routes/admin.ts`, `adminInbox.ts`, `adminAudit.ts`, `realtime/socket.ts`, `realtime/events.ts`) with unread counts, 1-msg/2s burst cap, and thread resolution/reopening. Added real PWA packaging (`public/manifest.json`, PNG icons in `public/icons/`, deleted dead `web/app/manifest.ts` with permanent `/manifest.webmanifest` -> `/manifest.json` redirect and CSP `manifest-src 'self'` in `next.config.js`, Service Worker `public/sw.js` that never caches `/api/*` or `/socket.io*`, `/offline` fallback with 1-tap call to `01234567891`, and `PwaRegistrar.tsx` in `app/layout.tsx`). Built Web Push (`webPushHelpers.ts` + `webPush.ts`, 10-subscription per-user transaction cap, auto-pruning of `404`/`410` endpoints, `POST`/`DELETE /notifications/push/subscribe`, `GET /notifications/push/config`, `usePushNotifications.ts`, and `PushNotificationToggle.tsx` in `NotificationsPanel`, Household Profile, and Collector Profile) alongside D7 email cost trimming (routine transit pings and per-pickup point awards now use in-app + Web Push only while preserving emails on money and action-needed events). Wired `SupportHelpSheet` (`SupportHelpButton`) + `SupportChatPanel` across Household `DashboardShell`, `NavAuthActions`, Household Profile, `ComplaintsView`, Landing footer, and Admin Inbox `SupportInboxTab.tsx`; upgraded `ChatWidget.tsx` to remove `alert()`, `text-[10px]`, and `any`; and preserved full EN/BN parity across all 2,236 translation keys. Verified `server` `npm run typecheck`, `npm run lint`, `npm run build`, and 39/39 unit tests across 11 suites; verified `web` `npx next typegen && npx tsc --noEmit`, `0` errors/warnings across touched/new components (`collector/profile/page.tsx` retains only 2 pre-existing untouched warnings), and `npm run build` (`45/45` routes).

- 2026-11-10: **Completed X1 Short Order Codes, X3 Structured Bilingual Errors, H2 Design Tokens and Accessibility Cleanup, H12 Combined Confirm Weights + Cash Received, and H13 Repeat Collector Request.** Standardized canonical `#XXXXXX` codes across server (`formatOrderNumber` / `formatShortCode` in `orderCode.ts` + 4 tests in `orderCode.test.ts`, paired with Postgres `PickupRequest_orderCode_idx`) and frontend (`orderNumber` / `shortOrderCode` in `orderNumber.ts`), adding visible `#XXXXXX` badges on `PastSalesSection.tsx` and `ActiveJobTracker.tsx` and removing ad-hoc `.slice(-6)` formatting across components. Built end-to-end structured error plumbing (`sendValidationError` / `formatZodError` in `validationError.ts` + 6 tests in `validationError.test.ts`, structured `code` + `params` across REST and Socket.IO errors, `AuthApiError` params in `auth.ts`, `resolveApiError` / `resolveSocketError` in `apiError.ts`, and 84 `apiErrors` + 52 `apiErrorFields` keys with full EN/BN parity across all 2,152 translation keys), replacing hardcoded fallback error helpers and raw `err.message` leaks across auth (`LoginForm`, `SignupForm`, `VerifyEmailForm`, `ForgotPasswordForm`, `mobile-upload`), household (`sell`, `profile`, `SaleCard`, `ActiveSalesSection`, `PastSalesSection`, `RewardsSection`, `InviteSection`, `PaymentsSection`, `PaymentHistoryTable`, modals), collector (`profile`, `collection-history`, `payment-history`, `stock`, `AvailableJobsBoard`, `RoutePlannerView`, `ActiveJobTracker`, `ComplaintsView`), government (`login`, `handovers`), and admin (`page.tsx`, `login`, `inbox`, `money`, `MarketPricesTab`, `GovernmentTab`, `HouseholdsTab`, `CollectorsTab`, `BanReasonModal`, `PersonDetailPanel`, `PickupDetailPanel`). Completed H2 token and surface cleanup (`14: "56px"` token in `tokens.ts` and `tailwind.config.ts`, 18 px household base in `DashboardShell.tsx`, removed `.glass-panel*`, blur backdrops, background blobs, `animate-float` / `scan` / `scan-bottle`, and invalid status shades, raised contrast to AA, and eliminated all `<14px` text across household pages and modals including `CollectorRatingModal.tsx` and `AvatarUpload.tsx`). Completed H12 (`completePickupWithWeights` atomic transaction in `pickupCompletion.service.ts` + tests in `pickupCompletion.service.test.ts`, `POST /pickups/:id/confirm-weights`, and 1-tap `WeightsCheck` cash confirmation in `SaleCard.tsx`) and H13 (`GET /pickups/preferred-collector/:collectorId`, `POST /pickups/:id/open-to-all`, Past Sales repeat CTA to `/dashboard/sell?collectorId=...`, and `COLLECTOR_UNAVAILABLE` open-to-all fallback without synchronous effect state warnings). Verified `server` `npm run typecheck` (0 errors), `npm run lint` (0 errors), 32/32 server unit tests passing across 9 suites, `web` `npx next typegen && npx tsc --noEmit` (0 errors), ESLint `--max-warnings 0` across 76 changed files (`0` warnings/errors), and `npm run build` (`45/45` routes compiled cleanly).

- 2026-11-10: **Completed A4, A5, A6, A12 Money, A13 Unified Inbox, X2 Two-Way Complaint Reply and SLA Timers, and A15 Waste Analysis Route Retirement.** Deployed Neon migration `20261110220000_complaint_reply_and_inbox_indexes` adding `Complaint.targetReply`, `Complaint.targetRepliedAt`, and composite indexes on `CollectorProfile`, `CollectorProfileUpdateRequest`, and `Payment`. Built `adminPayments.ts` and `adminInbox.ts` (`adminMoneyInbox.test.ts`: 7 unit tests across CSV escaping, Dhaka timestamps, 90-day export bounds, SLA thresholds, queue sorting, and keyset cursors), added `POST /admin/payments/:id/resolve-dispute`, `GET /admin/payments/export` streamed CSV, `GET /admin/inbox`, and `POST /complaints/:id/reply` with auto-acknowledge notifications and target notice, and retired legacy `/admin/waste-analysis*` admin endpoints while keeping `wasteReport.ts` for `/government/*`. Built `/admin/money` (sortable table/cards, SQL summary strip, separated gateway status banners, Cash Dispute modal, and streamed CSV download), rebuilt `/admin/inbox` merging complaints, cash disputes, AI waste reviews, collector verifications, and profile updates with 24h/48h SLA timers and Complaints History search, added inline reply in `ComplaintsView.tsx` and reply visibility in `PickupDetailPanel.tsx` / `PersonDetailPanel.tsx`, deleted `/admin/waste-analysis` with a permanent redirect to `/admin/inbox?queue=wasteReviews`, updated `admin/page.tsx` and `admin/layout.tsx`, and removed `adminWasteAnalysis` and old placeholder translations with full EN/BN parity (1,983 keys).

- 2026-11-10: **Completed A7 Audit Log, A2/A10 Pickups Ledger and Detail Drawer, and A3/A11 People Directory (Households and Collectors).** Deployed Neon migration `20261110210000_admin_audit_log_and_search_indexes` adding `AdminAuditLog`, `User(role, isBanned, createdAt)`, and functional `PickupRequest_orderCode_idx` (`UPPER(RIGHT("id", 6))`). Added `adminAudit.ts`, `adminSearch.ts`, `adminPickups.ts`, `adminPeople.ts`, and `adminOperations.test.ts` (4 unit suites, 15 passing tests), plus overview cache invalidation and audit logging across pickup `CANCEL`/`UNASSIGN`/`REOPEN`, household `BAN`/`UNBAN` (reusing `releaseActiveWork` and revoking sessions/sockets), and collector verify, ban, and profile-update endpoints. Built `/admin/pickups` (`PickupDetailPanel`, URL-synced filters, Overview Needs Attention links) and upgraded `/admin/people` (`HouseholdsTab`, modularized `CollectorsTab`, shared `PersonDetailPanel`, `BanReasonModal`) with `lg+` sticky side panels and `<lg` modal drawers (`useIsLargeScreen`), 48 px+ targets, full EN/BN localization, Bangla numerals, and cleanup of obsolete placeholder keys.

- 2026-11-10: **Completed A14 Settings merge and A15 Waste Analysis chart, gallery, and polling removal.** Consolidated Market Prices, Government Accounts + Data Sharing switches, and Survey Feedback into tabbed `/admin/settings?tab=prices|government|feedback` (`MarketPricesTab`, `GovernmentTab`, `FeedbackTab`), deleted `/admin/market-prices`, `/admin/government-accounts`, and `/admin/feedback` with permanent redirects in `next.config.js`, simplified `admin/layout.tsx` active matchers, localized Government Accounts and Data Sharing copy across EN/BN, and invalidated `landing:market-prices` cache on market price updates. Removed all remaining `recharts` imports (`PieChart`, `BarChart`), the `"Confidently classified"` gallery (`topClassified` server `findMany` queries, client types, and dead translations), and all `setInterval` polling loops across `/admin/waste-analysis` and Settings; replaced Waste Analysis charts with a ranked category weight/share table and 3 confidence count panels plus throttled focus and manual refresh, and upgraded `getWasteReport` from full item row loading (`findMany`) to SQL `groupBy` with 120-second caching (`wasteReport.ts`).

- 2026-11-10: **Completed A1 and A9 Admin Overview without charts.** Added `Payment.cashDisputedAt`, `Payment.cashRejectionCount`, and composite indexes across `User`, `PickupRequest`, `Rating`, `Complaint`, `WasteAnalysisReport`, and `Payment` (`migration 20261110200000_admin_overview_indexes_and_cash_dispute`, deployed to Neon); updated `payments.ts` to record and settle cash dispute state cleanly. Added SQL-aggregated, 60-second cached `getAdminOverview(range, city)` (`adminOverview.ts` + 3 unit tests) covering all §3.2 People, Pickups, Scrap (ranked category table and CO2 savings), Money (paid, payouts, online vs cash, pending payouts, cash disputes), Quality (ratings, open complaints, avg completion time), Platform cost proxies (AI scans and deduplicated Cloudinary photo uploads), and Needs attention counts; wired `GET /admin/overview?range=&city=` in `admin.ts` and deleted dead `/admin/overview-trends` and `bucketByDay`. Rewrote `web/app/(admin)/admin/page.tsx` and `web/lib/api/admin.ts` as a dense operations ledger with `Today / 7d / 30d` and `All / DNCC / DSCC` filters, Needs attention action links, previous-period deltas, Bangla numerals, throttled focus refresh, and localized EN/BN strings; removed all `recharts` imports, `setInterval` polling, and `trends` translations from overview.

- 2026-11-10: **Completed A8 Admin Shell and dead code cleanup.** Replaced the 8-item two-group admin navigation in `admin/layout.tsx` with the 6-item list (`Overview`, `Pickups`, `People`, `Money`, `Inbox`, `Settings`). Updated `DashboardLayout.tsx` and `DashboardNav.tsx` with an expanded labeled sidebar mode for admin tablets (`768-1023px`), `min-h-[48px]` touch targets, flat non-glass admin styling, localized mobile drawer/logout labels, zero-effect drawer state, and clean logout state via `AuthContext.tsx` (`loggedOutFromPath` + `disconnectTrackingSocket`). Added `/admin/pickups` and `/admin/settings` shell pages, consolidated `/admin/collectors`, `/admin/payments`, and `/admin/complaints` into `/admin/people` (Collectors and Households tabs), `/admin/money`, and `/admin/inbox` with permanent redirects in `next.config.js` and focus-based refresh (`refreshOnFocus`) in `useCursorPagination.ts` replacing 30 s timers. Deleted unused `DatePicker.tsx`, `lib/api/collectors.ts`, unused exports in `pickups.ts`, `wasteAnalysis.ts`, `utils.ts`, `offerStatus.ts`, `estimate.ts`, `geo.ts`, `routeGrouping.ts`, and `socket.ts`, unused CSS/keyframes (`.gradient-primary`, `pulse-slow`, `fade-in-up`), dead `"Operations"` styling hooks, and unused translation keys (`paymentsPage`, removed `nav.*`, `profilePage.userAccount`).

- 2026-11-10: **Completed T8 weight rejection escalation, loop cap, and collector feedback.** Added `rejectionCount`, `lastRejectionReason`, and `lastRejectedAt` to `WeightRecord` and replaced the `PickupTrackingEvent(pickupRequestId)` index with a composite `[pickupRequestId, status]` index (`migration 20261110190000_weight_rejection_tracking`, applied to Neon). Added `weightRejection.ts` (+ 3 unit tests) and updated `pickupEvents.ts` so `handleRejectWeights` runs rejection counting and complaint escalation atomically inside `$transaction` (escalating at 2 rejections), caps submissions at 3 rejections (`MAX_WEIGHT_ATTEMPTS`) to prevent infinite loops and repeated email bursts, returns Socket.IO acks, and broadcasts rejection state via `PICKUP_STATUS_EVENT` and `toPickupSummary`. Updated `WeightsCheck` and `WithCollector` in `SaleCard.tsx` (1-tap Bangla/English quick reason chips, verified ack error handling, distinct post-reject and escalated banners), deduplicated socket room joins on reconnect in `ActiveSalesSection.tsx`, and added rejection, escalation, and pause notices to collector `ActiveJobTracker.tsx`.

- 2026-11-10: **Completed H9 Rewards, H10 আমি, and H16/H17 complaints route cleanup.** Rewrote `RewardsSection.tsx`, `MembershipNotification.tsx`, and `PlatinumGiftModal.tsx` with flat single-column layout, at least 16 px text, 48 px+ targets, Bangla numerals, localized strings/gift names, valid design tokens, AA contrast, and inline `ErrorBanner`. Rewrote `profile/page.tsx` and `InviteSection.tsx` (plus `user`/`comfortable` variants in `ChangePasswordSection.tsx`, `DeleteAccountSection.tsx`, `FieldDisplayRow.tsx`, `EditableField.tsx`, `AvatarUpload.tsx`, `Input.tsx`, and `LanguageSwitcher.tsx`) to single-column `max-w-[560px]` layout with localized Edit buttons, at least 48 px targets, and Delete account placed last. Deleted `/dashboard/complaints` (plus leftover empty old directories) and added a redirect from `/dashboard/complaints` to `/dashboard/pickups` in `next.config.js`.

- 2026-11-10: **Implementation phase 2, inside a sale.** Sell flow: the photo step now asks the AI which item it sees and ticks that tile (never unticks; the household can change it). New sale card for each running sale: order number, items in Bangla, when and where, a short tick list of steps (done / now / next only), offers sorted with "সবচেয়ে ভালো দাম", verified collector card with Call button, rating, vehicle and completed pickups, agreed rates + expected total kept visible at the door, map only while the collector is on the way, weights check with "ওজন ঠিক নেই" asking for a reason (second rejection opens a complaint for admin automatically), reschedule/cancel/report on the card itself. Finished sales are plain rows (items, date, শেষ/বাতিল, amount, রসিদ, রেটিং). **One receipt** for household and collector (pop-up and printable/shareable page): items kg × rate, total, পরিশোধিত/বাকি stamp with method and transaction, points, rating. টাকা tab: plain rows (date, order no., who paid, নগদ/অনলাইন, পেয়েছেন/নিশ্চিত করুন) with the cash question as a big yes/no; gateway return shows success/failed/cancelled. One short order number (`#MSF1SR`) everywhere (X1). Deleted the old PickupCard, LivePickupTrackerCard, PickupOffersPanel, OfferListItem and TrackPickupPanel.

- 2026-11-10: **Implementation phase 1.** Maps are now free: MapLibre + OpenFreeMap tiles (no key, no billing), addresses from phone GPS + map pin + typed text (no Places/Geocoding), route distances from straight-line × detour or an optional self-hosted OSRM (no Distance Matrix/Directions). Google Maps key removed from web and server. Bangla is the default language. Household portal cut to 4 tabs (হোম · আমার বিক্রি · টাকা · আমি) with no "More" menu; new Home (one sell button, "আপনার করণীয়", in-progress sale, earned + points); new 3-step sell flow (picture tiles with today's price, অল্প/মাঝারি/অনেক, day + time-of-day chips, saved address/phone asked once, honest price range); photos optional. Removed duplicate pages (Smart Pickup/Analyze, old request form, Vision AI, collector directory) with redirects; Active/Past merged into আমার বিক্রি; Payments + Rewards merged into টাকা (all rewards kept); Referral + help + logout moved into আমি, delete account last. Decisions recorded: D1 phone without SMS verification, D2 manual choice, D3 keep all rewards.

- 2026-11-10: Completed a full real order as household, collector and admin (§6): every step, both payment methods, cancel, cash dispute, receipts, rating, complaint. Fixed 7 bugs on the spot (server-trusted offer totals, phone upload after per-portal sessions, retry status, untranslated/inverted receipt, invisible modal blocking screen readers, uncached Google route matrix, unbounded notifications). Added decision D7 (notification channels) and items H18, H19, C1, C2, X1–X3.
- 2026-11-10: Walked the live household portal at phone size and added the findings table (§1). Added screen-size rules R1–R3 (phone, tablet, desktop for both portals) and the trust & safety section T1–T12 (verified collector card, today's price, locked rate, scale photo, receipt, handover code, one-tap disputes, PIN with 30-day device sign-in). Sell flow drops the food-waste and duplicate "Mixed" tiles and shows today's price per tile.
- 2026-11-10: Removed the visible account switcher. Each role still has its own separate session; the public site's Dashboard link only ever points to a household or collector account, never admin/government. Staff open their portal by address.
- 2026-11-10: Added the design direction (§1): drop the generic AI-template look (glass, gradient blobs, floating mascot, icon stat tiles); use familiar ledger/receipt/scale metaphors, real scrap photos, flat warm surfaces; admin as a dense operations ledger.
- 2026-11-10: Plan created from a review of the live admin portal and the household portal code. Findings: 10 household menu items with 3 duplicate pairs; 2 separate AI scan pages; 519 uses of 9–12 px text; English default despite complete Bangla translations; admin can't see households or pickups; admin overview and Waste Analysis rely on charts that don't lead to an action.
