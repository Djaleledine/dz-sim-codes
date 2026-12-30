# Algeria SIM Codes & Offers Index PWA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and host an installable, offline-first, trilingual (AR/FR/EN) PWA serving as a clean read-only index of Algerian SIM USSD codes and detailed offers (Mobilis, Djezzy, Ooredoo, Algérie Télécom Idoom 4G) with automatic remote `catalog.json` sync and a tucked-away local catalog manager.

**Architecture:** Zero-dependency vanilla HTML/CSS/ES-Module PWA hosted statically on GitHub Pages under a subpath (`/dz-sim-codes/`). A versioned `data/catalog.json` ships bundled and syncs network-first when online; user-created/edited/archived entries live in a separate local overlay merged non-destructively at runtime. All UI overlays use native `<dialog>` with `closedby="any"` + fallback, and theming uses `color-scheme` + `light-dark()`.

**Tech Stack:** HTML5, Vanilla CSS (logical properties, `light-dark()`), Vanilla ES Modules (JS), Service Worker + Web App Manifest, Node.js 22 built-in test runner (`node --test`), GitHub Pages (HTTPS).

**Spec:** `docs/superpowers/specs/2026-12-30-algeria-sim-codes-pwa-design.md`

## Global Constraints

- **Operators:** Must cover exactly four operators: `mobilis` (Mobilis, prefix `06`), `djezzy` (Djezzy, prefix `07`), `ooredoo` (Ooredoo, prefix `05`), and `idoom4g` (Algérie Télécom Idoom 4G).
- **Read-Only Main Index:** Zero copy-to-clipboard buttons, zero `tel:` dialer links, zero QR generators, and zero interactive code-builder forms on the main index.
- **Strict LTR Codes:** Every USSD / dial code element MUST have `dir="ltr"` and CSS `unicode-bidi: isolate` so `*222#` never reverses in Arabic RTL mode.
- **Trilingual UI & Data:** Support `ar` (RTL), `fr` (LTR), and `en` (LTR) with instant switching and persistent preference.
- **Zero Runtime Dependencies:** Pure vanilla HTML/CSS/JS with no npm runtime packages or build step; `package.json` is strictly for running `node --test`.
- **Relative Subpath URLs:** All asset, manifest, Service Worker, and `catalog.json` references MUST be relative (`./...`), never root-absolute (`/...`), so GitHub Pages subpath hosting works cleanly.
- **Safe DOM Rendering:** Never pass catalog or user-supplied strings to `innerHTML`; build DOM nodes with `document.createElement` and `textContent`.
- **Modern Web Guidance Compliance:** Use native `<dialog>` with `showModal()`, `closedby="any"` + pointer/bounds fallback for browsers lacking `closedBy`, `overscroll-behavior: contain` on `dialog:modal` and `dialog::backdrop`, `<meta name="color-scheme" content="light dark">` with inline FOUC script, and 3-state theme selector inside the Manage dialog (not persistent in header).

## Review Focus

- **Remote sync preserves local edits:** Pulling a newer remote `catalog.json` must preserve local additions, local overrides, and local hides without silently discarding them (`tests/store.test.mjs`).
- **Corrupt JSON / blocked storage resilience:** Malformed imported JSON or unavailable/corrupt `localStorage` must fail safely with a clean error and keep the app functional (`tests/store.test.mjs`).
- **Cross-script search tolerance:** Searching Arabic with/without hamza/alef variants (`أ/إ/آ` -> `ا`, `ة` -> `ه`), French with/without accents (`crédit` / `credit`), or bare digits (`222` matching `*222#`) must match accurately (`tests/search.test.mjs`).
- **Partial translation fallback for custom offers:** Custom offers added by the clerk in only one language (e.g., French) must display that text cleanly in Arabic and English rather than blank or `undefined` (`tests/i18n.test.mjs`).
- **Subpath-safe PWA assets & offline cache coverage:** Manifest, Service Worker precache list, and HTML links must all use relative paths and cover every core file so offline reload under `/dz-sim-codes/` never 404s (`tests/pwa.test.mjs`).

---

### Task 1: Project Scaffolding & Verified Algerian SIM Catalog

**Files:**
- Create: `package.json`
- Create: `data/catalog.json`
- Test: `tests/catalog.test.mjs`

**Interfaces:**
- Produces: `data/catalog.json` conforming to spec §6:
  - `{ version: string, updatedAt: string, operators: Operator[], codes: CodeEntry[], offers: OfferEntry[] }`
  - `Operator`: `{ id, name: LocalizedText, prefix, brandColor, supportNumber, officialUrl, apn }`
  - `CodeEntry`: `{ id, operatorId, category: 'essentials'|'services'|'support'|'technical', code, title: LocalizedText, description: LocalizedText, fee: LocalizedText, tags: string[] }`
  - `OfferEntry`: `{ id, operatorId, family, name: LocalizedText, priceDa: number, validity: LocalizedText, data: LocalizedText, calls: LocalizedText, sms: LocalizedText, bonuses: LocalizedText, activationCode: string, activationSteps: LocalizedText, eligibility: LocalizedText, status: 'active'|'promo'|'archived', lastVerified: string }`
  - `LocalizedText`: `{ ar: string, fr: string, en: string }`

- [ ] **Step 1: Initialize `package.json` and write failing catalog schema test**

Create `package.json` with `"type": "module"` and `"scripts": { "test": "node --test tests/*.test.mjs" }`.
Write `tests/catalog.test.mjs` asserting:
- `data/catalog.json` parses cleanly and has `version` (non-empty string) and `updatedAt` (ISO date `YYYY-MM-DD`).
- `operators` contains all 4 required IDs: `['mobilis', 'djezzy', 'ooredoo', 'idoom4g']`, each with non-empty `ar`/`fr`/`en` names, `brandColor`, `supportNumber`, `officialUrl`, and `apn`.
- Every `code` entry has a unique `id`, valid `operatorId`, valid `category` in `['essentials','services','support','technical']`, non-empty `code`, non-empty `ar`/`fr`/`en` `title`, `description`, `fee`, and array `tags`.
- Every `offer` entry has a unique `id`, valid `operatorId`, non-empty `family`, non-empty `ar`/`fr`/`en` `name`, numeric `priceDa >= 0`, non-empty `ar`/`fr`/`en` `validity`, `data`, `calls`, `sms`, `bonuses`, `activationSteps`, `eligibility`, non-empty `activationCode`, `status` in `['active','promo','archived']`, and `lastVerified` date.
- Each of the 4 operators has at least 4 codes and at least 4 offers (with comprehensive coverage: Mobilis `*222#`, `*101#`, `*111*CODE#`, `*600#`, `*606#`, `*610#`, `*680#`, `666`, PixX & Sama offers; Djezzy `*710#`, `#99#`, `*700*CODE#`, `*707#`, `*720#`, `*765#`, `*770#`, `777`, Legend & Hayla/Speed offers; Ooredoo `*200#`, `*113#`, `*151#`, `*500#`, `*115#`, `333`, La Gold, Dima, N'YOOZ, Internet & Call offers; Algérie Télécom Idoom 4G `1500`, `12`, `100`, `1500` recharge portal & 4G recharge tiers).

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL (`ENOENT` on `data/catalog.json`).

- [ ] **Step 3: Author verified `data/catalog.json`**

Populate `data/catalog.json` with verified Algerian SIM USSD codes, service numbers, APN settings, and current 2025/2026 offers for Mobilis, Djezzy, Ooredoo, and Algérie Télécom Idoom 4G, fully translated into natural Arabic, French, and English with rich search `tags` (including common Algerian terms like `flexy`, `solde`, `credit`, `رصيد`, `انترنت`, `سلكني`, `كلمني`, `رقمي`, `شحن`, `فورفي`).

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS (all catalog validation tests pass).

- [ ] **Step 5: Commit**

```bash
git init
git add package.json data/catalog.json tests/catalog.test.mjs docs/
git commit -m "feat: scaffold project and verified Algeria SIM codes catalog"
```

---

### Task 2: Catalog Store, Remote Sync & Local Overlay Engine

**Files:**
- Create: `js/store.js`
- Test: `tests/store.test.mjs`

**Interfaces:**
- Consumes: `data/catalog.json` shape from Task 1.
- Produces (exported from `js/store.js`):
  - `STORAGE_KEYS`: `{ cachedCatalog, overlay, syncMeta, feedUrl, lang, theme }`
  - `validateCatalog(data) -> { ok: boolean, error?: string }`
  - `createEmptyOverlay() -> { addedCodes: [], editedCodes: {}, hiddenCodeIds: [], addedOffers: [], editedOffers: {}, hiddenOfferIds: [] }`
  - `mergeCatalog(baseCatalog, overlay) -> Catalog` (returns new catalog with local additions, shallow-merged overrides, and hidden IDs removed; adds `_source: 'custom' | 'edited' | 'base'` metadata on merged items)
  - `exportMergedCatalog(baseCatalog, overlay, nextVersion?) -> Catalog` (returns clean schema-valid catalog without `_source` internal fields, bumped `updatedAt` to today's ISO date)
  - `createCatalogStore({ storage, fetchImpl, defaultFeedUrl }) -> Store` with methods:
    - `loadInitial(bundledCatalog) -> { catalog, syncMeta, overlay }` (resilient to corrupt/throwing storage)
    - `syncRemote(customUrl?) -> Promise<{ status: 'updated' | 'up-to-date' | 'error', catalog, syncMeta, error?: string }>`
    - `saveCode(entry, isNew) -> Catalog`
    - `hideCode(id) -> Catalog`
    - `saveOffer(entry, isNew) -> Catalog`
    - `hideOffer(id) -> Catalog`
    - `importCatalog(jsonString) -> { ok: boolean, catalog?: Catalog, error?: string }`
    - `exportCatalogJson() -> string`
    - `resetLocalOverrides() -> Catalog`
    - `setFeedUrl(url) -> void` / `getFeedUrl() -> string`
    - `getState() -> { baseCatalog, overlay, mergedCatalog, syncMeta, feedUrl }`

- [ ] **Step 1: Write failing unit tests in `tests/store.test.mjs`**

Test:
1. `validateCatalog` accepts valid catalog and rejects missing `operators`/`codes`/`offers`, non-object payloads, or invalid JSON strings.
2. `mergeCatalog` applies `addedOffers`, `editedOffers`, and `hiddenOfferIds` (and same for codes) without mutating inputs.
3. **Review Focus — Remote sync preserves local edits:** When `syncRemote` fetches a newer version (`version: "2026.12.31.1"`) with a new remote offer, the merged catalog includes the new remote offer AND preserves previously saved local custom offers, local edits, and hidden IDs.
4. **Review Focus — Corrupt JSON / blocked storage resilience:** Passing a storage whose `getItem`/`setItem` throws or returns `"{bad json"` falls back cleanly to the bundled catalog; `importCatalog("{invalid")` or `importCatalog('{"foo":1}')` returns `{ ok: false, error }` without altering the existing working catalog.
5. `exportMergedCatalog` strips `_source` flags, updates `updatedAt`, and produces valid catalog JSON accepted by `validateCatalog`.
6. `resetLocalOverrides` restores exact base catalog.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/store.test.mjs`
Expected: FAIL (`ERR_MODULE_NOT_FOUND` for `../js/store.js`).

- [ ] **Step 3: Implement `js/store.js`**

Implement pure validation, overlay merge, export stripping, and `createCatalogStore` with cache-busted `fetch(url, { cache: 'no-store' })` on remote sync and safe `try/catch` storage wrappers.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS (all catalog and store tests pass).

- [ ] **Step 5: Commit**

```bash
git add js/store.js tests/store.test.mjs
git commit -m "feat: add offline catalog store with remote sync and local overlay"
```

---

### Task 3: Cross-Language Search & Filter Engine

**Files:**
- Create: `js/search.js`
- Test: `tests/search.test.mjs`

**Interfaces:**
- Consumes: `Catalog`, `CodeEntry`, `OfferEntry` from Task 1/2.
- Produces (exported from `js/search.js`):
  - `normalizeQuery(text) -> string` (lowercases, strips French diacritics via NFD, normalizes Arabic diacritics/tashkeel, `أ/إ/آ` -> `ا`, `ى` -> `ي`, `ة` -> `ه`, collapses whitespace)
  - `filterCatalog(catalog, { operatorId, query, section, codeCategory }) -> { codes: CodeEntry[], offers: OfferEntry[], matchedAllOperators: boolean }`
    - When `query` is empty: filters strictly to `operatorId` (and optional `codeCategory`).
    - When `query` is non-empty and `scope === 'all'` (or `operatorId === 'all'`): searches across all operators; otherwise filters within `operatorId`.
    - Matches codes against normalized `code` (both with and without `*`/`#` symbols), `title.{ar,fr,en}`, `description.{ar,fr,en}`, and `tags`.
    - Matches offers against normalized `name.{ar,fr,en}`, `family`, `priceDa` string, `data.{ar,fr,en}`, `calls.{ar,fr,en}`, `bonuses.{ar,fr,en}`, `activationCode` (with and without `*`/`#`).

- [ ] **Step 1: Write failing tests in `tests/search.test.mjs`**

Test:
1. **Review Focus — Arabic normalization:** `normalizeQuery("إرسال رَصيد")` equals `normalizeQuery("ارسال رصيد")`; searching `"رصيد"` matches Mobilis `*222#`.
2. **Review Focus — French accent folding:** searching `"credit"` matches `"Crédit"` and `"Forfait"` matches `"forfaits"`.
3. **Review Focus — Bare digit USSD matching:** searching `"222"` matches `"*222#"` and `"*710#"` matches `"710"`.
4. Price matching: searching `"1500"` returns `1500 DA` offers across the selected operator (or all operators when `operatorId: 'all'`).
5. Category & section filtering: filtering `codeCategory: 'essentials'` excludes `'technical'` entries; filtering `operatorId: 'djezzy'` returns only Djezzy items.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/search.test.mjs`
Expected: FAIL (`ERR_MODULE_NOT_FOUND` for `../js/search.js`).

- [ ] **Step 3: Implement `js/search.js`**

Implement `normalizeQuery` and `filterCatalog` cleanly with zero external dependencies.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/search.js tests/search.test.mjs
git commit -m "feat: add Arabic/French/USSD normalized search and filter engine"
```

---

### Task 4: Trilingual i18n & RTL Helper

**Files:**
- Create: `js/i18n.js`
- Test: `tests/i18n.test.mjs`

**Interfaces:**
- Produces (exported from `js/i18n.js`):
  - `SUPPORTED_LANGS`: `['ar', 'fr', 'en']`
  - `MESSAGES`: `{ ar: Record<string,string>, fr: Record<string,string>, en: Record<string,string> }`
  - `getDirection(lang) -> 'rtl' | 'ltr'`
  - `detectInitialLang(savedLang, navigatorLang?) -> 'ar' | 'fr' | 'en'` (defaults to `'fr'` when unknown, respects saved preference first)
  - `t(lang, key, params?) -> string` (replaces `{param}` tokens)
  - `pickLocalized(localizedObj, lang) -> string` (returns `localizedObj[lang]` if non-empty, otherwise falls back through `['fr', 'ar', 'en']` and finally `''`)

- [ ] **Step 1: Write failing tests in `tests/i18n.test.mjs`**

Test:
1. All three locales (`ar`, `fr`, `en`) define the exact same set of UI keys with non-empty strings.
2. `getDirection('ar') === 'rtl'`, `getDirection('fr') === 'ltr'`, `getDirection('en') === 'ltr'`.
3. `detectInitialLang` prioritizes valid saved language, detects `'ar-DZ'` -> `'ar'`, `'fr-FR'` -> `'fr'`, `'en-US'` -> `'en'`, and falls back to `'fr'`.
4. **Review Focus — Partial translation fallback:** `pickLocalized({ ar: '', fr: 'Offre Promo 500', en: '' }, 'ar')` returns `'Offre Promo 500'` instead of `''` or `undefined`; `pickLocalized(null, 'en')` returns `''`.
5. `t('en', 'resultsCount', { count: 12 })` interpolates `{count}`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/i18n.test.mjs`
Expected: FAIL (`ERR_MODULE_NOT_FOUND` for `../js/i18n.js`).

- [ ] **Step 3: Implement `js/i18n.js`**

Write complete, idiomatic Algerian French, Arabic, and English UI copy (header, tabs, search placeholder, category labels, offer detail labels, update status messages, Manage Catalog labels, theme options, offline banner).

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/i18n.js tests/i18n.test.mjs
git commit -m "feat: add trilingual AR/FR/EN i18n and RTL direction helper"
```

---

### Task 5: Read-Only Index UI, Offer Detail Modal & Catalog Manager

**Files:**
- Create: `index.html`
- Create: `css/styles.css`
- Create: `js/render.js`
- Create: `js/app.js`

**Interfaces:**
- Consumes: `js/store.js`, `js/search.js`, `js/i18n.js`, `data/catalog.json`.
- Produces: Complete interactive PWA frontend with:
  - Semantic HTML5 shell (`<header>`, `<nav>` operator tabs, `<main>`, native `<dialog id="offer-dialog" closedby="any">`, native `<dialog id="manage-dialog" closedby="any">`).
  - Inline `<meta name="color-scheme" content="light dark">` + minimal FOUC script before CSS.
  - Operator-themed, high-contrast, clean typography (`IBM Plex Sans Arabic` + `Inter` + `JetBrains Mono` with system font fallbacks for instant offline rendering).
  - Read-only USSD code index rows: large monospace `dir="ltr"` code pill + title + description + fee tag — **zero copy buttons, zero dial links**.
  - Scannable offer rows: offer name, price badge (`DA`), headline data/calls, validity, activation code (`dir="ltr"`), and tap-to-open Offer Detail `<dialog>` showing full structured breakdown (price, validity, data, calls, SMS, bonuses, activation code & steps, eligibility, last-verified date).
  - Tucked-away **Manage Catalog** `<dialog>` (opened via header settings icon) containing:
    - Catalog freshness info (`version`, `updatedAt`, source status) + **Check for updates** button + custom `catalog.json` URL field.
    - **Appearance** 3-state selector (System / Light / Dark) driving `<meta name="color-scheme">` and `localStorage`.
    - **Add / Edit Offer** and **Add / Edit USSD Code** tabs + list of existing items with Edit / Archive actions (clearly marking local custom/edited entries).
    - **Export `catalog.json`**, **Import `catalog.json`**, and **Reset local changes** controls.
  - Mandatory `closedby="any"` pointer-bounds fallback when `!('closedBy' in HTMLDialogElement.prototype)`.

- [ ] **Step 1: Create `index.html`**

Include proper `<title>`, `<meta name="description">`, `<meta name="viewport">`, `<meta name="theme-color">`, `<link rel="manifest" href="./manifest.webmanifest">`, `<link rel="apple-touch-icon" href="./icons/icon-192.png">`, `<meta name="color-scheme" content="light dark">` + FOUC script, single `<h1>`, operator tabs (`role="tablist"`), search input with all-operators scope toggle, category filter pills, read-only index sections, subtle update banner, offline status indicator, and both native `<dialog>` elements (`offer-dialog`, `manage-dialog`) without `role="dialog"` or `aria-modal`.

- [ ] **Step 2: Create `css/styles.css`**

Build a crisp, shop-counter-legible design system:
- `:root { color-scheme: light dark; }` + `:has(> head > meta[name="color-scheme"][content="dark"|"light"])` mapping + `light-dark()` surface/ink/border tokens (warm neutral paper/ink palette for zero eye strain at a bright shop counter, no clichés, no purple-on-dark, no glowing borders).
- Operator accent tokens: Mobilis green (`#00843d`), Djezzy red (`#d9232e`), Ooredoo crimson (`#c8102e`), Algérie Télécom blue (`#0057b8`) used tastefully on active tab indicator, subtle badges, and offer price highlights.
- Strict logical properties (`padding-inline`, `margin-inline`, `border-inline-start`, `inset-inline-end`) for effortless RTL/LTR parity.
- `.ussd-code { direction: ltr; unicode-bidi: isolate; font-family: var(--font-mono); }` with high contrast and generous sizing so codes like `*222#` are unmistakable from across a counter.
- Native dialog styling scoped to `dialog[open]`, `dialog:modal { overscroll-behavior: contain; }`, `dialog::backdrop { overflow: hidden; overscroll-behavior: contain; background: rgba(15, 23, 42, 0.55); backdrop-filter: blur(2px); }`.
- Responsive mobile-first layout (360px phone up to 1024px tablet/desktop counter screen).

- [ ] **Step 3: Create `js/render.js`**

Implement pure DOM builders using `document.createElement` and `textContent` (zero `innerHTML` with catalog/user data):
- `renderOperatorTabs(container, operators, activeOperatorId, lang, onSelect)`
- `renderCodeGroups(container, codes, operatorMap, lang, showOperatorBadge)` — read-only index rows with `dir="ltr"` code span and NO copy/dial buttons.
- `renderOfferList(container, offers, operatorMap, lang, showOperatorBadge, onOpenOffer)` — scannable rows grouped by offer family with tap-to-inspect detail.
- `renderOfferDetail(dialogBody, offer, operator, lang)` — structured full details table/grid + eligibility + last-verified date.
- `renderManagerList(container, items, type, lang, onEdit, onToggleHide)` — clean list inside Manage modal for editing/archiving entries.

- [ ] **Step 4: Create `js/app.js`**

Wire everything together:
- Load bundled `./data/catalog.json`, initialize `createCatalogStore`, apply saved language & RTL direction, render immediately, then trigger background `syncRemote()` when `navigator.onLine`.
- Wire operator tabs, live search input, "All operators" search toggle, section filter (`All` / `Codes` / `Offers`), and code category pills.
- Wire Offer Detail `<dialog>` via `showModal()` and Manage Catalog `<dialog>` via `showModal()` with `closedby="any"` fallback (`pointerdown`/`pointerup` bounds check when `!('closedBy' in HTMLDialogElement.prototype)`).
- Wire Manage forms (add/edit offer, add/edit code, export JSON download, import JSON file picker with clean error feedback, reset local edits, manual check-for-updates, custom feed URL, and 3-state theme selector syncing `<meta name="color-scheme">` and `storage` event).
- Register `./sw.js` and listen for `online`/`offline` events to show a subtle offline indicator.

- [ ] **Step 5: Verify JS syntax and existing unit tests**

Run: `node --check js/render.js && node --check js/app.js && npm test`
Expected: Exit 0, all tests PASS.

- [ ] **Step 6: Commit**

```bash
git add index.html css/styles.css js/render.js js/app.js
git commit -m "feat: build read-only index UI, offer detail modal, and catalog manager"
```

---

### Task 6: Offline-First PWA Layer & Subpath Integrity Tests

**Files:**
- Create: `manifest.webmanifest`
- Create: `sw.js`
- Create: `icons/icon.svg`
- Create: `icons/icon-192.png`
- Create: `icons/icon-512.png`
- Test: `tests/pwa.test.mjs`

**Interfaces:**
- Consumes: All static assets from Tasks 1–5.
- Produces: Installable, subpath-safe PWA manifest, PNG/SVG app icons, and offline-first Service Worker (`sw.js`).

- [ ] **Step 1: Write failing PWA integrity test `tests/pwa.test.mjs`**

Test (**Review Focus — Subpath-safe PWA assets & offline cache coverage**):
1. `manifest.webmanifest` is valid JSON with `name`, `short_name`, `display: "standalone"`, `start_url: "./"`, `scope: "./"`, and relative `icons` paths pointing to files that actually exist on disk (`icons/icon-192.png`, `icons/icon-512.png`).
2. Every precached relative asset path listed in `sw.js` exists on disk and starts with `./` (zero leading `/` root-absolute paths).
3. `index.html` contains no root-absolute `href="/` or `src="/` links, declares `<link rel="manifest" href="./manifest.webmanifest">`, `<meta name="color-scheme" content="light dark">`, and has no `role="dialog"` or `aria-modal` attributes on `<dialog>`.
4. `js/render.js` contains zero `innerHTML` assignments (XSS safety) and zero `navigator.clipboard` or `tel:` links (enforcing the read-only index constraint).

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/pwa.test.mjs`
Expected: FAIL (`ENOENT` on `manifest.webmanifest` and `sw.js`).

- [ ] **Step 3: Create `icons/icon.svg`, generate `icons/icon-192.png` & `icons/icon-512.png`, create `manifest.webmanifest` and `sw.js`**

- Design a crisp, recognizable SIM-card + `#` emblem SVG (`icons/icon.svg`) and render real 192x192 and 512x512 PNG icons (`icons/icon-192.png`, `icons/icon-512.png`) using Python/Pillow or `rsvg-convert`/`sharp`/Canvas (or `generate_image` + resize).
- Write `manifest.webmanifest` with relative `./` scope/start_url and maskable + any icons.
- Write `sw.js`:
  - Versioned cache (`dz-sim-shell-v1`, `dz-sim-data-v1`).
  - `install`: precache all shell assets (`./`, `./index.html`, `./manifest.webmanifest`, `./css/styles.css`, `./js/app.js`, `./js/store.js`, `./js/search.js`, `./js/i18n.js`, `./js/render.js`, `./data/catalog.json`, `./icons/icon.svg`, `./icons/icon-192.png`, `./icons/icon-512.png`) and `skipWaiting()`.
  - `activate`: delete stale caches and `clients.claim()`.
  - `fetch`: network-first with cache fallback for `catalog.json` (so online users always get fresh offers and offline users still get cached offers); cache-first with background refresh for app shell assets; navigation fallback to `./index.html` when offline.

- [ ] **Step 4: Run full test suite**

Run: `npm test`
Expected: PASS (all catalog, store, search, i18n, and PWA tests pass).

- [ ] **Step 5: Commit**

```bash
git add manifest.webmanifest sw.js icons/ tests/pwa.test.mjs
git commit -m "feat: add offline-first Service Worker, PWA manifest, and app icons"
```

---

### Task 7: End-to-End Local Verification & Live GitHub Pages Deployment

**Files:**
- Create: `README.md` (short guide explaining how to update `data/catalog.json` on GitHub so the live PWA updates automatically)

- [ ] **Step 1: Start local static server and verify in headless browser**

Serve `/home/antigravity/dz-sim-codes` locally (testing subpath compatibility too, e.g., mounted at `/dz-sim-codes/`), and use the `browser` subagent to verify:
- Page loads cleanly with zero console/page errors.
- All 4 operator tabs (`Mobilis`, `Djezzy`, `Ooredoo`, `Idoom 4G`) render codes and offers cleanly with **no copy/dial buttons**.
- Switching to **Arabic (`AR`)** flips layout to `dir="rtl"` while USSD codes (`*222#`, `*600#`, etc.) stay cleanly LTR.
- Tapping an offer opens the native `<dialog>` with complete offer details and closes via close button / Escape / backdrop click.
- Search filters live (e.g., `500`, `222`, `رصيد`).
- Opening **Manage Catalog** allows adding a custom offer, persisting across reload, switching theme (Light/Dark/System), and triggering **Check for updates**.
- Service Worker registers cleanly.

- [ ] **Step 2: Write concise `README.md` and commit**

Document the live URL, PWA install instructions (Android Chrome / iOS Safari), and the 2-step workflow for publishing new operator offers by editing `data/catalog.json`. Commit to `main`.

- [ ] **Step 3: Create public GitHub repository & enable GitHub Pages**

Create public repository `Djaleledine/dz-sim-codes` via `gh repo create` (or `create_github_repository`), push `main`, and enable GitHub Pages on `main` root (`/`).

- [ ] **Step 4: Verify live HTTPS GitHub Pages URL**

Wait for GitHub Pages build to report `built`, then verify via browser/fetch that `https://djaleledine.github.io/dz-sim-codes/` returns HTTP 200, loads `data/catalog.json`, registers `sw.js`, and renders cleanly with zero console errors. Create a UserFacing `.url.json` artifact bookmarking the live PWA link for the user.
