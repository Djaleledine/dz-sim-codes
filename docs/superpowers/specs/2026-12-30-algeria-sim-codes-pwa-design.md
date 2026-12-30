# Algeria SIM Codes & Offers Index PWA — Design Document

**Date:** 2026-12-30
**Status:** Draft (pending user approval)

## 1. Intent & Why

A phone/telecom shop worker in Algeria regularly helps walk-in customers who do not know their SIM card's USSD codes (balance, own number, recharge, internet menu, customer care, etc.) or what is included in each mobile offer. Looking these up ad hoc slows down service at the counter.

This project builds a fast, installable, offline-first Progressive Web App (PWA) that acts as a **clean, read-only reference index** of Algerian SIM card codes and current mobile offers, hosted live on HTTPS so the shop worker can install and use it immediately on their phone or counter device.

For now, the user is the sole user of the app.

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Complete Operator Coverage:** Cover Algeria's three mobile SIM operators—**Mobilis**, **Djezzy**, and **Ooredoo**—plus **Algérie Télécom (Idoom 4G LTE)** for 4G SIM/modem codes and recharge tiers.
- **Read-Only Index Experience:** Present every USSD/service code clearly and cleanly so the clerk can scan and read it aloud or refer to it instantly—**no copy-to-clipboard buttons, no tap-to-dial links, and no interactive code-builder forms** cluttering the index.
- **Full Offer & Bundle Details:** List current major offers and bundles per operator with scannable summaries (name, price in DA, headline data/calls, activation code) and an expandable/detail view showing full breakdowns: price, data volume, calls/minutes, SMS, unlimited/social perks, validity duration, activation method/code, and eligibility/conditions.
- **Stay Updated When New Offers Exist:**
  - Automatically check a hosted `catalog.json` feed whenever the device is online and refresh cached offers seamlessly.
  - Display catalog freshness ("Last updated" date/version) and provide a manual **Check for updates** control.
  - Provide a tucked-away **Manage Offers** screen (separate from the main index) so the user can immediately add, edit, or archive an offer/code locally on their device when a carrier announces a change—and export/import `catalog.json` so they can update the hosted file anytime.
- **Trilingual Support with RTL:** Instant switcher between **Arabic (العربية, RTL)**, **French (Français)**, and **English**, translating both UI chrome and code/offer descriptions, with language preference saved locally.
- **Fast Search & Filtering:** Search across codes, offer names, prices (e.g., `500`, `*600#`, `PixX`, `Dima`, `Hayla`, `balance`, `رصيد`, `solde`), and filter by operator and category (Essential Codes, Offers & Bundles, Services & Support, SIM & Technical / APN).
- **Offline-First & Installable PWA:** Valid Web App Manifest, icons, and Service Worker so the app installs to the phone home screen and opens instantaneously even when shop internet is down.
- **Live HTTPS Hosting:** Deployed to a public HTTPS URL (GitHub Pages) ready to open and install immediately.

### Non-Goals
- No user accounts, login/authentication, or multi-user cloud backend (single user for now).
- No automated web scraping of operator websites (carrier sites lack public APIs and change layout unpredictably).
- No copy buttons, `tel:` dialers, QR code sharing, or interactive Flexy/credit-transfer input calculators.

### Anti-Goals (Failure Modes to Avoid)
- **Counter friction / UI clutter:** Copy buttons, edit icons on every row, or noisy cards that make it harder to read a USSD code at a glance.
- **Corrupted USSD strings in Arabic RTL:** Dial codes like `*222#` or `*600*1#` reversing direction in RTL mode. Every code string MUST remain strictly LTR (`dir="ltr"` / `unicode-bidi: isolate`).
- **Stale or fabricated codes:** Every bundled USSD code and offer detail must be verified against current official Algerian operator information, with clear `lastVerified` metadata.
- **Offline breakage:** The app must never show an offline error page or empty state after first load.
- **Losing local edits on remote sync:** Syncing a newer remote `catalog.json` must preserve the user's local additions/overrides cleanly rather than silently wiping them.

## 3. Constraints

- **HTTPS Required:** PWAs require HTTPS for Service Worker registration and home-screen installation.
- **Zero-Backend Static Hosting:** Deployable directly to GitHub Pages (free, HTTPS, and editing `catalog.json` in the repo updates the live feed automatically).
- **Lightweight Runtime:** Vanilla HTML, CSS, and JavaScript with no heavy framework bundle so it loads instantly on any mid/low-range Android phone.
- **Single-User Local Persistence:** Local offer edits/additions and preferences (language, theme, last sync state) stored in browser storage (`localStorage` / `IndexedDB`).
- **Clear Sync Layering:** Base catalog comes from bundled/remote `catalog.json`; local edits are stored as a separate overlay (`add`, `edit`, `hide`) keyed by item ID, merged at runtime so remote updates and local edits coexist safely. Users can also export the merged `catalog.json` (ready to replace the hosted file) or reset local edits.

## 4. Approaches Considered

| Approach | How It Works | Trade-offs |
|---|---|---|
| **1. Offline-First Static PWA + Remote JSON Feed + Local Quick-Edit** *(Selected)* | Static PWA with full catalog bundled offline. Automatically checks a hosted `catalog.json` when online (with manual refresh + freshness indicator). Includes a separate **Manage Offers** view for immediate local edits and `catalog.json` export/import. Hosted free on GitHub Pages. | Zero server maintenance, free HTTPS hosting, instant offline speed. Shared catalog updates happen by updating `catalog.json` rather than scraping carrier sites. |
| **2. PWA + Live Backend with Scheduled Offer Checker** | Same PWA frontend backed by a server/worker API that periodically scrapes Mobilis, Djezzy, and Ooredoo pages and serves `/api/catalog`. | Closer to hands-free detection of new offers, but requires backend hosting and breaks whenever operators redesign their websites. |
| **3. Purely Offline PWA (Local Edits Only)** | Self-contained static PWA with no remote catalog sync; all updates done manually on the device. | Simplest build, but offers never auto-update from a hosted feed and require manual file transfer between devices. |

**Decision:** The user selected **Approach 1**, hosted live with a shareable HTTPS link for personal use.

## 5. User-Decided Product Shape

- **Operators:** Mobilis (06), Djezzy (07), Ooredoo (05), and Algérie Télécom / Idoom 4G.
- **Languages:** Arabic (RTL), French, English — switchable in one tap from the header.
- **Main Index View (Read-Only):**
  - Top bar: App title, language switcher (`AR | FR | EN`), catalog update status / check-for-updates trigger, and a subtle settings/manage icon.
  - Operator tabs: `Mobilis`, `Djezzy`, `Ooredoo`, `Idoom 4G` (with quick visual color cue per operator).
  - Global search bar: Searches across the active operator or all operators (matching code, offer name, price, or keywords in AR/FR/EN).
  - Two primary sections per operator (or quick filter pills):
    1. **USSD & Service Codes** — grouped cleanly into Essentials (balance, own number, recharge, offers menu), Services (credit transfer, call-me-back, voicemail, roaming/barring), Support & Numbers (customer service, emergency), and Technical (APN settings, SIM/PUK info). Each row shows the prominent LTR monospace code + concise label + optional brief note/cost (e.g., Free vs 5 DA). **No copy or dial buttons.**
    2. **Offers & Bundles** — scannable rows showing Offer Name, Price (DA), key data/voice summary, and activation USSD code. Tapping an offer opens a clean **Offer Detail view** (expandable drawer/modal) showing full structured details:
       - Price (DA) & validity (e.g., 24h, 7 days, 30 days)
       - Data allowance (Go/Mo) & post-quota behavior (e.g., reduced speed / unlimited social)
       - Calls & SMS allowances (on-net vs all networks)
       - Social / bonus perks (Facebook, WhatsApp, YouTube, etc.)
       - Activation code / method (e.g., `*600#`, `*720#`, `*500#`, My Ooredoo / Djezzy / MobiSpace)
       - Eligible SIM / conditions & last-verified date
- **Catalog Updates & Offer Management (Tucked Away from Main Index):**
  - Automatic background check against `./data/catalog.json` (cache-busted / network-first) whenever online; shows a subtle non-intrusive banner or badge when a newer catalog version is loaded.
  - Separate **Manage / Update Catalog** panel (opened from the header icon) allowing the user to:
    - Manually trigger **Check for remote updates** (and optionally configure a custom remote `catalog.json` URL).
    - **Add** a new offer or USSD code, **Edit** an existing one, or **Archive/Hide** a discontinued offer locally.
    - **Export** the merged `catalog.json` (to commit/upload to GitHub Pages when publishing updates) or **Import** a `catalog.json` file, or **Reset** local overrides.

## 6. Data Model Outline

`data/catalog.json` schema (versioned):
- `version`: string (e.g., `"2026.12.30.1"`)
- `updatedAt`: ISO date string
- `operators`: array of operator metadata (`id`, `name`, `prefix`, `brandColor`, `supportNumber`, `officialUrl`, `apn`)
- `codes`: array of code entries:
  - `id`, `operatorId`, `category` (`essentials` | `services` | `support` | `technical`)
  - `code` (strict LTR string, e.g. `"*222#"`)
  - `title`: `{ ar, fr, en }`
  - `description`: `{ ar, fr, en }`
  - `fee`: `{ ar, fr, en }` (e.g., Free / Gratuit / مجاني, or 5 DA)
  - `tags`: string[] (for fast search across AR/FR/EN/Darja keywords)
- `offers`: array of offer entries:
  - `id`, `operatorId`, `family` (e.g., `PixX`, `Sama`, `Hayla`, `Speed`, `Dima`, `La Gold`, `N'YOOZ`, `Idoom 4G`)
  - `name`: `{ ar, fr, en }`
  - `priceDa`: number
  - `validity`: `{ ar, fr, en }`
  - `data`: `{ ar, fr, en }`
  - `calls`: `{ ar, fr, en }`
  - `sms`: `{ ar, fr, en }`
  - `bonuses`: `{ ar, fr, en }` (optional social/night/reduced-speed perks)
  - `activationCode`: string (strict LTR, e.g. `"*600#"`)
  - `activationSteps`: `{ ar, fr, en }`
  - `eligibility`: `{ ar, fr, en }`
  - `status`: `"active"` | `"promo"` | `"archived"`
  - `lastVerified`: ISO date string

## 7. Left to the Builder

- Visual design system (typography with crisp Arabic + Latin font pairing such as Cairo/IBM Plex Sans Arabic + Inter/JetBrains Mono, light/dark mode support, high-contrast scannability for bright shop counters, clean operator color coding without gaudy borders or clutter).
- Exact Service Worker caching strategy (versioned precache for app shell + network-first/stale-while-revalidate for `data/catalog.json`).
- Storage implementation (`localStorage` vs `IndexedDB` for cached catalog + local overlay).
- PWA icons (192x192, 512x512, maskable, Apple touch icon) and manifest configuration with relative paths compatible with GitHub Pages subpath hosting (`/repo-name/`).
- Verification of all Algerian operator USSD codes and current 2025/2026 offers before populating `data/catalog.json`.
- Creating the public GitHub repository, enabling GitHub Pages, verifying live HTTPS serving, Service Worker registration, offline mode, and Arabic/French/English rendering.
