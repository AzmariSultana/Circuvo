# Circuvo Redesign Plan — Household & Admin Portals

**Goal:** a site that Bangladeshi parents and grandparents can use to sell their scrap (ভাঙারি) on their own, in Bangla, with as few taps as possible, and an admin portal that shows everything an operator needs, without filler.

**Status legend:** `[ ]` not started · `[~]` in progress · `[x]` done · `[?]` waiting on a decision

**Last updated:** 2026-11-10

---

## 0. Decisions needed before building

These change the build. Each option's recommendation comes first.

| # | Decision | Options | Status |
|---|---|---|---|
| D1 | **How households sign in** | **Decided: phone number + PIN, no SMS verification for now** (no premium SMS). Phone is format-checked only. Sign-in rebuild not started; sell flow already requires a phone. | `[x]` decided |
| D2 | **Choosing a collector's offer** | **Decided: manual choice only** (no auto-accept). H14 dropped. | `[x]` decided |
| D3 | **Rewards (Green Points)** | **Decided: keep everything** — redeem, membership tiers, gift claims, discount coupons — grouped under টাকা → পয়েন্ট ও পুরস্কার. | `[x]` decided |
| D4 | **Referral program** | **Done: "প্রতিবেশীকে আমন্ত্রণ" section in আমি.** | `[x]` |
| D5 | **Photos when selling** | **Done: optional** (server + sell flow). AI category suggestion not built yet. | `[x]` |
| D6 | **Support** | **(a) A help button that calls a hotline number on every page (you'd provide the number)** · (b) In-app chat only | `[?]` |
| D7 | **Notification channels** (one order sends ~15 notifications; 14 of them can also send an email) | **(a) In-app + email only for money and "your action needed" (offer received, confirm weights, confirm cash, payment received); SMS later for the same few (recommended: seniors rarely read email; ~7 emails per order × millions of orders is a real monthly bill)** · (b) Keep emailing every status change | `[?]` |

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

- [ ] **Bangla by default**, English as a switch. Plain spoken Bangla, not formal. Bangla digits (০–৯) for money, weight and dates.
- [ ] **One task per screen, one main button per screen.** The main button is big (at least 56 px tall), full width, and at the bottom where the thumb is.
- [ ] **Text at least 16 px; body text 18 px; key numbers (৳, kg) 28 px or more.** No grey-on-grey; contrast at least 4.5:1 (WCAG AA).
- [ ] **Every icon has a word under it.** No icon-only buttons.
- [ ] **Pictures over words** for scrap types (bottle, newspaper, pot, phone…).
- [ ] **No typing when a tap will do.** Dates are "আজ / কাল / পরশু" chips. Amounts are "অল্প / মাঝারি / অনেক". The address is saved once.
- [ ] **Always show what happens next**, e.g. "কালেক্টর আসছেন — বিকাল ৪টার মধ্যে".
- [ ] **Undo and confirm** before anything that can't be reversed (cancel pickup, confirm money received).
- [ ] **Works on slow 3G and small screens (360 px wide).** Skeletons, not blank screens. Pages under 200 KB of JavaScript where possible.
- [ ] **Warm and familiar, not childish:** see the design direction below.

### Design direction: familiar, not "AI-generated"

The current site uses the stock template look: floating gradient blobs, frosted-glass cards, a floating mascot, "AI Vision · Active" chips, rows of identical rounded stat tiles with an icon in the corner, and tiny grey uppercase labels. That look reads as "tech startup" to a young designer and as "not for me" to our users. We drop it.

**Principle:** the product should feel like the honest local ভাঙারির দোকান and the shopkeeper's **হিসাবের খাতা** (ledger notebook), made trustworthy. Familiar objects, plain surfaces, big honest numbers.

- [ ] **Surfaces:** flat, warm off-white (newsprint/kraft tone) background; solid colour blocks. No glassmorphism, no gradient blobs, no drop-shadow stacks, no floating/parallax animation.
- [ ] **Colour:** one deep green (trust, money, "done"), one warm jute/ochre (attention, "your turn"), ink-black text. Red only for real problems. No purple, no neon gradients.
- [ ] **Type:** a sturdy Bangla face for everything (Hind Siliguri or Noto Sans Bengali at 500–700 weight); Bangla headings larger than English ones would be. Sentence case. No tiny uppercase tracking labels.
- [ ] **Imagery:** real photographs of actual scrap items (a stack of newspapers, a sack of bottles, an old pressure cooker) shot on plain backgrounds. No 3D mascots, no emoji, no stock "smiling family" photos, no sparkle icons for AI.
- [ ] **Familiar metaphors:**
  - Weight confirmation looks like a **দাঁড়িপাল্লা / scale reading**: one huge number in kg per item.
  - Money looks like a **receipt / খাতার পাতা**: ruled lines, item, ওজন, দর, টাকা, a bold total, and a stamp-style "পরিশোধিত" when paid.
  - A pickup's progress is a short **list of plain sentences with ticks** ("✓ অনুরোধ পাঠানো হয়েছে · ✓ কালেক্টর রাজি হয়েছেন · ● রাস্তায় আছেন"), not a stepper of icons.
- [ ] **Layout:** a single column even on desktop for the household (max ~560 px wide, centred). Content in lists, not card grids. One primary action per screen in solid green at the bottom.
- [ ] **Motion:** only to confirm something happened (money received, request sent). Nothing loops or floats.
- [ ] **AI is invisible:** the photo step simply says "ছবি দেখে আমরা বুঝে নিচ্ছি…" and pre-selects the item tiles. No "AI-powered" labels, confidence %, or model jargon anywhere in the household UI.
- [ ] **Admin is the opposite register:** dense and utilitarian like an operations ledger. Tables first, tabular numerals, right-aligned money, compact rows, keyboard-friendly filters, no decorative cards or illustrations.

### Every screen size: phone, tablet and computer

Designed phone-first, then deliberately adapted. "It doesn't overflow" is not enough.

| Width | Household portal | Admin portal |
|---|---|---|
| **Small phone 320–389 px** | One column, bottom tab bar (4 tabs, icon + word), main button pinned above the tab bar. Tiles in 2 columns | Read-only friendly: cards instead of tables, filters in a sheet. Actions still possible |
| **Phone 390–767 px** | Same, tiles may grow to 3 columns on wider phones | Same |
| **Tablet 768–1023 px** | Centred column (max ~640 px) with larger type; bottom tab bar kept (thumb reach on a tablet held in two hands) | Side menu **with words** (not icons only); tables with the less important columns hidden |
| **Laptop/desktop ≥ 1024 px** | Side menu with words on the left; content column max ~640 px so lines stay short; no floating phone bar | Full side menu; full tables; detail opens in a side panel next to the list |
| **Large desktop ≥ 1440 px** | Same column, more white space (no stretching) | Wider tables; overview figures in more columns |

- [ ] R1. One set of breakpoints and layout primitives shared by both portals (no per-page media queries)
- [ ] R2. Every screen checked at 360, 390, 768, 1024, 1440 px, in Bangla **and** English (Bangla text runs longer), plus browser zoom at 200% (WCAG reflow)
- [ ] R3. Touch targets 48 px+ on every size; hover-only interactions not allowed

### Easy **and** trustworthy: selling safely

A parent should feel the same safety as selling at their own door, with more proof. Every safety step must cost them at most one tap.

**Trust they can see**
- [ ] T1. **Verified collector card** before they arrive: photo, name, "পরিচয় যাচাই করা ✓" (NID checked by admin), rating, number of pickups done, vehicle and its number, and a **কল করুন** button. Only verified collectors can ever be assigned (already enforced server-side).
- [ ] T2. **Today's fair price** shown while selling: "আজকের বাজার দর: পত্রিকা ৳১০–১২/কেজি" (from admin market prices), so they know if an offer is fair.
- [ ] T3. **The price is locked when they accept an offer.** The final total is always ওজন × the accepted দর; the collector can't change the rate at the door.
- [ ] T4. **Weight proof:** the collector photographs the scale reading for each item when submitting weights; the household sees the photo next to the kg on the confirmation screen.
- [ ] T5. **Receipt** (খাতার পাতা) for every sale, viewable and shareable on WhatsApp.

**Safety at the door**
- [ ] T6. **Handover code:** the household's screen shows a 4-digit code once the collector arrives; the collector enters it to start weighing. Proves the right person came, with no typing for the household.
- [ ] T7. The household never pays anything and is never asked for a PIN, OTP or bank details by a collector. This message is shown on the tracking card, in Bangla.
- [ ] T8. **"ওজন ঠিক নেই" / "টাকা পাইনি"** is one tap and opens a dispute that admin sees in the Inbox, with the pickup, photos and both people's details attached.
- [ ] T9. The collector sees the household's phone and exact address only after the household accepts their offer (already enforced) and loses access after completion.

**Account security without friction (ties to D1)**
- [ ] T10. Phone + 4-digit PIN (or OTP), and the device stays signed in for 30 days so most people never retype it. Wrong PINs are limited per account (same mechanism as the 6-digit codes).
- [ ] T11. Changing the phone number, deleting the account, or changing where money goes asks for the PIN again.
- [ ] T12. Plain-Bangla alerts for sensitive events ("আপনার অ্যাকাউন্টে নতুন ফোন থেকে লগইন হয়েছে").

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
- [ ] H2. New design tokens: type scale (18 px base), spacing, 56 px buttons, colours with AA contrast; remove 9–12 px text from household screens
- [x] H3. New household shell: 4-tab bottom bar (phone) / sidebar (desktop), help button (D6)
- [ ] H4. Rewrite household Bangla copy in plain spoken language (glossary in §5)
- [ ] H5. Store each user's language on the server and send notifications and emails in Bangla (today they are English-only, written in server code)

**Screens**
- [x] H6. হোম (Home) with "waiting on you" cards
- [x] H7. Sell flow: 3 steps (§2.3) replacing `/dashboard/analyze`, `/dashboard/pickups/new`, `/vision-ai`
- [x] H8. আমার বিক্রি list + pickup detail (tracking, offers, weights+payment confirm, receipt, rating, report problem)
- [x] H9. টাকা (money + points)
- [~] H10. আমি (profile, address, language, invite, help, logout, delete)
- [ ] H11. Sign-in / sign-up rebuilt per D1, Bangla first, as few fields as possible (name + phone + PIN/OTP)

**Server support**
- [ ] H12. Combined "confirm weights + cash received" endpoint (one tap completes the pickup and the payment)
- [ ] H13. "Call the same collector again" (re-request with a preferred collector from a past pickup)
- [x] ~~H14. Auto-accept the best offer~~ — dropped (D2: manual choice)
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
| **Inbox** | One queue for everything that needs a decision: open complaints, AI waste reviews, cash disputes, collector verifications, profile-change requests. Oldest first, with counts |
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
- [ ] A1. `GET /admin/overview?range=&city=`: every figure in §3.2 in one cached call (SQL aggregates, no row loading)
- [ ] A2. `GET /admin/pickups` (search, filters, cursor paging) + `GET /admin/pickups/:id` + actions (cancel / re-open / unassign), each recorded in an audit log
- [ ] A3. `GET /admin/households` + detail + ban/unban (reusing `releaseActiveWork`)
- [ ] A4. `GET /admin/inbox`: counts and oldest items across all queues
- [ ] A5. Cash disputes: list + resolve (mark paid / reopen)
- [ ] A6. Payments CSV export (streamed, date-range limited)
- [ ] A7. Admin action audit log (who did what, when): new table

**Screens**
- [ ] A8. New admin shell with 6 items (§3.1)
- [ ] A9. Overview: figures + needs-attention list
- [ ] A10. Pickups list + detail drawer
- [ ] A11. People (households + collectors, verification inside)
- [ ] A12. Money table + disputes + export
- [ ] A13. Inbox (merge complaints, waste reviews, verifications, profile changes, disputes)
- [ ] A14. Settings (market prices, government accounts, data sharing, feedback)
- [ ] A15. Remove the charts and the old Waste Analysis page (§3.3); delete unused components and recharts imports on admin pages

---

## 4. Order of work

| Phase | Contents | Status |
|---|---|---|
| 0 | Decisions D1–D6 | `[?]` |
| 1 | Foundation: H1, H2, H3, H4 + admin shell A8 | `[~]` H1, H3 done; H2 type scale partly (new screens 16–28 px); H4, A8 open |
| 2 | Household core: H6, H7, H8, H12, H15 + trust T1, T2, T3, T5, T7, T8 + layout R1 | `[~]` H6, H7, H15, T2 done; H8/H9 merged (inner screens still old style); T1/T3/T5/T7/T8, H12 open |
| 3 | Admin data: A1, A2, A3, A4, A7 + screens A9, A10, A11 | `[ ]` |
| 4 | Money and queues: H9, A5, A6, A12, A13, A14, A15 | `[ ]` |
| 5 | Sign-in (H11 per D1) with T10–T12, H5 Bangla notifications, H10, H13, H14, door safety T4, T6, T9 | `[ ]` |
| 6 | Clean-up H16, H17; accessibility and slow-network checks; screen sizes R1–R3 verified; test with 3–5 real senior users | `[ ]` |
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
- Weight confirmation screen (item × kg × rate = total) and the household receipt modal (items, rates, points, rating) — the clearest screens in the product.
- Full notification trail for both sides; complaint scoping (only your own pickup, only the other party) enforced.
- Address search uses Google session tokens + debounce (billed per search, not per keystroke).

### Bugs found and fixed during the test
| Bug | Impact | Fix |
|---|---|---|
| Offer "headline total" computed in the collector's browser and trusted by the server; also spread the job's whole max weight onto one category (showed ৳408 for a ৳252–৳372 offer) | A dishonest collector could advertise a big total with ৳1/kg rates; honest offers looked inflated | Server computes the total and a min–max range from each item's own estimate × rate (`lib/weightEstimate.ts` + 4 tests); household and live updates use it; collector rating now shown on offers |
| "Upload via phone" used raw `fetch` without the portal header | Phone photo upload broke after per-portal sessions | Uses the shared API client |
| Online payment retry after a cancel kept status CANCELLED | History showed "cancelled" during a live attempt | Retry resets to PENDING |
| Receipt page showed raw keys (`receipt.paymentReceipt`…) — the strings never existed — and "Billed to" the collector | Unreadable / wrong receipt | Added EN + BN strings; "Paid by (collector)" / "Received by (household)"; emails removed from receipts (page + API) since receipts get shared |
| Closed phone "More" menu stayed `aria-modal="true"` | Screen readers treat the page as blocked by an invisible dialog (all portals) | `aria-modal` only while open; `aria-hidden` + `inert` when closed |
| Every "My Route" view paid Google Distance Matrix for (N+1)² elements, uncached (~$0.60 per view at 10 stops) | Large, growing Maps bill | 15-minute shared cache keyed by stops + position rounded to ~100 m |
| Notifications never deleted (~15 rows per order) | Unbounded table; slower bells | Hourly batched prune of read notifications > 90 days, with a matching index (migration `20261110180000_notification_retention_index`) |

### Findings to fix in the redesign (mapped to plan items)
| Step | Finding | Plan item |
|---|---|---|
| Request | Submit button just greys out with no reason; −5 kg accepted client-side ("Total 19995 kg"); unlabeled quantity/unit/date fields; raw "User denied Geolocation" message; saved address truncated to "Block D, Dhaka" (no area/house/landmark); no time-of-day choice (stored as noon); phone-typed description lost from the phone upload | H7, H15 + new H18 (house/road/landmark field), H19 (time window) |
| Request | Household phone optional → collector sees "No phone number provided" and can't call | H11: phone required at sign-up |
| Offer | Job card says "No phone provided" (phone is hidden by design until chosen), repeats "3 kg, 2 bags", shows no distance; no market price hint for collectors; server's exact error ("max ৳5,000/kg") replaced by "Invalid offer details"; no "offer sent" confirmation | T2 + new C1 (collector job card) |
| Accept | "Yes, accept" is red (danger colour); agreed rates and expected total disappear after accepting — nothing to check at the door | T3 |
| Door | Collector home shows charts but not today's job (tracker imported, never rendered); "My Route" says "All caught up" above the upcoming job; "1 stops"; main buttons partly under the floating bar; no handover check | T6, R1 + new C2 (collector home = today's jobs) |
| Weights | Reject is instant, no reason, no limit — can loop forever; collector isn't told why or shown a "rejected" notice; buttons 40 px | T8 (reason + escalate to admin Inbox after 2nd reject), R3 |
| Payment | "Cash on Delivery — pay when collected" (shopping wording, wrong direction); return from gateway ignores `?status=success/cancel` (no message); "Receipt" offered on a cancelled payment; household's cash question buried under 6 tiles + 3 filters; "Customer" label | H9, H12, A12 |
| Receipt | Two different receipts (rich household modal vs bare `/receipt` page); `/receipt` lacks items/kg/rates | T5: one receipt (the modal's content), shareable |
| IDs | Same order shown as `9CMSF1SR`, `#MSF1SR`, `cmw9ogeb`, receipt `CMW9OQH4X001` | New X1: one short human order number everywhere (e.g. `CV-48213`), searchable by admin |
| Complaints | Must type the pickup ID (example "PKP-12345" doesn't exist) and an "Against User ID" nobody can see; collector not notified when a complaint is filed and can't respond; household gets no acknowledgement; 4 complaints open since August | §2.2 ("সমস্যা জানান" on the pickup), A13 + new X2 (collector reply, auto-acknowledge, SLA timer in Inbox) |
| Admin | Complaint's pickup can't be opened (no weights, rates, rejected weighing, payment) | A2, A10 |
| Errors | Server error reasons are English text, so the web swaps them for generic messages | New X3: server returns reason codes + params (e.g. `MAX_EXCEEDED {max:1000}`) that each language phrases (with H5) |

### Scale review of the order flow (millions of users)
| Step | Per-request cost today | Status |
|---|---|---|
| Open-jobs board | Index-backed bounding box, ≤300 rows scanned | OK (fixed earlier) |
| Offer creation / list | Indexed by pickup; server-side estimate | OK |
| Live tracking | Socket rooms per pickup; Redis adapter for multi-instance | OK with `REDIS_URL` set |
| Route planning | Google Distance Matrix (N+1)² elements | **Fixed now:** 15-min cache. Next: compute with OSRM self-hosted (free) and use Google only as fallback |
| Maps JS on tracking/route pages | Google Maps JS billed per page load | Open: load the map only when the user taps "দেখুন ম্যাপে" on household screens |
| Notifications | 1 insert + 1 socket emit (+ email) per event | Insert/emit fine; email volume = D7; retention **fixed now** |
| Payments | 1 row per pickup, idempotent points | OK |
| Admin pages | Polling every 30 s on 4 pages (incl. market prices, which never changes on its own) | Open: A9 — refresh on focus instead of timers |
| Phone-upload modal | Polls status every 3 s while open | Acceptable (short-lived); could use the existing socket |

**Test data left in the dev database:** the order above (completed, ৳307.2 sandbox payment, 90 points, a 5★ rating on Rauf Biswas, resolved complaint Q1NDL4) on the real accounts rauf.bm2002 / raufbiswas3. Its date was moved to today in the database to let the collector start it.

---

## 7. Change log

- 2026-11-10: **Implementation phase 2 — inside a sale.** Sell flow: the photo step now asks the AI which item it sees and ticks that tile (never unticks; the household can change it). New sale card for each running sale: order number, items in Bangla, when and where, a short tick list of steps (done / now / next only), offers sorted with "সবচেয়ে ভালো দাম", verified collector card with Call button, rating, vehicle and completed pickups, agreed rates + expected total kept visible at the door, map only while the collector is on the way, weights check with "ওজন ঠিক নেই" asking for a reason (second rejection opens a complaint for admin automatically), reschedule/cancel/report on the card itself. Finished sales are plain rows (items, date, শেষ/বাতিল, amount, রসিদ, রেটিং). **One receipt** for household and collector (pop-up and printable/shareable page): items kg × rate, total, পরিশোধিত/বাকি stamp with method and transaction, points, rating. টাকা tab: plain rows (date, order no., who paid, নগদ/অনলাইন, পেয়েছেন/নিশ্চিত করুন) with the cash question as a big yes/no; gateway return shows success/failed/cancelled. One short order number (`#MSF1SR`) everywhere (X1). Deleted the old PickupCard, LivePickupTrackerCard, PickupOffersPanel, OfferListItem and TrackPickupPanel.

- 2026-11-10: **Implementation phase 1.** Maps are now free: MapLibre + OpenFreeMap tiles (no key, no billing), addresses from phone GPS + map pin + typed text (no Places/Geocoding), route distances from straight-line × detour or an optional self-hosted OSRM (no Distance Matrix/Directions). Google Maps key removed from web and server. Bangla is the default language. Household portal cut to 4 tabs (হোম · আমার বিক্রি · টাকা · আমি) with no "More" menu; new Home (one sell button, "আপনার করণীয়", in-progress sale, earned + points); new 3-step sell flow (picture tiles with today's price, অল্প/মাঝারি/অনেক, day + time-of-day chips, saved address/phone asked once, honest price range); photos optional. Removed duplicate pages (Smart Pickup/Analyze, old request form, Vision AI, collector directory) with redirects; Active/Past merged into আমার বিক্রি; Payments + Rewards merged into টাকা (all rewards kept); Referral + help + logout moved into আমি, delete account last. Decisions recorded: D1 phone without SMS verification, D2 manual choice, D3 keep all rewards.

- 2026-11-10: Completed a full real order as household, collector and admin (§6): every step, both payment methods, cancel, cash dispute, receipts, rating, complaint. Fixed 7 bugs on the spot (server-trusted offer totals, phone upload after per-portal sessions, retry status, untranslated/inverted receipt, invisible modal blocking screen readers, uncached Google route matrix, unbounded notifications). Added decision D7 (notification channels) and items H18, H19, C1, C2, X1–X3.
- 2026-11-10: Walked the live household portal at phone size and added the findings table (§1). Added screen-size rules R1–R3 (phone, tablet, desktop for both portals) and the trust & safety section T1–T12 (verified collector card, today's price, locked rate, scale photo, receipt, handover code, one-tap disputes, PIN with 30-day device sign-in). Sell flow drops the food-waste and duplicate "Mixed" tiles and shows today's price per tile.
- 2026-11-10: Removed the visible account switcher. Each role still has its own separate session; the public site's Dashboard link only ever points to a household or collector account, never admin/government. Staff open their portal by address.
- 2026-11-10: Added the design direction (§1): drop the generic AI-template look (glass, gradient blobs, floating mascot, icon stat tiles); use familiar ledger/receipt/scale metaphors, real scrap photos, flat warm surfaces; admin as a dense operations ledger.
- 2026-11-10: Plan created from a review of the live admin portal and the household portal code. Findings: 10 household menu items with 3 duplicate pairs; 2 separate AI scan pages; 519 uses of 9–12 px text; English default despite complete Bangla translations; admin can't see households or pickups; admin overview and Waste Analysis rely on charts that don't lead to an action.
