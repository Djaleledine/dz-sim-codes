# Index SIM DZ — Algeria SIM USSD Codes & Offers PWA

Offline-first, trilingual (**Arabic / French / English**) Progressive Web App serving as a clean, read-only reference index of USSD codes and detailed mobile offers for Algerian SIM cards:

- **Mobilis (06)** — USSD codes, PixX, Sama, Win offers
- **Djezzy (07)** — USSD codes, Legend, Internet Speed offers
- **Ooredoo (05)** — USSD codes, La Gold, Dima+, N'YOOZ, Internet & Calls offers
- **Algérie Télécom — Idoom 4G LTE** — Recharge codes, portals, support & 4G recharge tiers

## Install as a PWA

1. Open the hosted HTTPS link on your phone: **https://djaleledine.github.io/dz-sim-codes/**
2. **Android (Chrome):** Tap the menu (`⋮`) → **Add to Home screen** / **Install app**.
3. **iPhone (Safari):** Tap **Share** → **Add to Home Screen**.

Once opened once, the app and its full catalog work **100% offline** in the store.

## Updating Offers When Operators Launch New Plans

You have two ways to update offers at any time:

1. **Right inside the app (instant, works offline):**
   - Tap the **Settings / Manage** gear icon in the top bar.
   - Add a new offer/code or edit/archive an existing one.
   - Local changes stay safely layered on top of remote updates.
2. **Publish to the live feed (syncs to any device):**
   - Export `catalog.json` from **Manage → Updates & Settings → Export catalog.json** (or edit [`data/catalog.json`](./data/catalog.json) directly on GitHub), bump `version` and `updatedAt`, and commit to `main`.
   - Opening the PWA while online (or tapping **Check for updates**) automatically pulls the updated catalog.

## Local Tests

```bash
npm test
```
