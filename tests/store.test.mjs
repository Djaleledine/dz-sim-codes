import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  STORAGE_KEYS,
  validateCatalog,
  createEmptyOverlay,
  mergeCatalog,
  exportMergedCatalog,
  createCatalogStore,
} from '../js/store.js';

const BUNDLED = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '..', 'data', 'catalog.json'), 'utf8')
);

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); },
  };
}

test('validateCatalog accepts valid catalog and rejects invalid payloads', () => {
  assert.equal(validateCatalog(BUNDLED).ok, true);
  assert.equal(validateCatalog(null).ok, false);
  assert.equal(validateCatalog({}).ok, false);
  assert.equal(validateCatalog({ version: '1', updatedAt: '2026-12-30', operators: [], codes: 'bad', offers: [] }).ok, false);
});

test('mergeCatalog applies additions, edits, and hides without mutating inputs', () => {
  const overlay = createEmptyOverlay();
  overlay.addedOffers.push({
    id: 'custom-promo-1',
    operatorId: 'mobilis',
    family: 'Promo',
    name: { ar: 'عرض خاص', fr: 'Promo 300', en: 'Promo 300' },
    priceDa: 300,
    validity: { ar: '7 أيام', fr: '7 jours', en: '7 days' },
    data: { ar: '10 جيغا', fr: '10 Go', en: '10 GB' },
    calls: { ar: 'غير محدود', fr: 'Illimité', en: 'Unlimited' },
    sms: { ar: '-', fr: '-', en: '-' },
    bonuses: { ar: '-', fr: '-', en: '-' },
    activationCode: '*600#',
    activationSteps: { ar: '*600#', fr: '*600#', en: '*600#' },
    eligibility: { ar: 'الكل', fr: 'Tous', en: 'All' },
    status: 'promo',
    lastVerified: '2026-12-30',
  });
  overlay.editedOffers['mob-pixx-500'] = { priceDa: 550 };
  overlay.hiddenOfferIds.push('mob-pixx-50');
  overlay.hiddenCodeIds.push('mob-balance-voice');

  const merged = mergeCatalog(BUNDLED, overlay);

  assert.equal(merged.offers.some((o) => o.id === 'custom-promo-1' && o._source === 'custom'), true);
  const edited = merged.offers.find((o) => o.id === 'mob-pixx-500');
  assert.equal(edited.priceDa, 550);
  assert.equal(edited._source, 'edited');
  assert.equal(merged.offers.some((o) => o.id === 'mob-pixx-50'), false);
  assert.equal(merged.codes.some((c) => c.id === 'mob-balance-voice'), false);

  // Original bundled catalog must remain untouched
  assert.equal(BUNDLED.offers.find((o) => o.id === 'mob-pixx-500').priceDa, 500);
  assert.equal(BUNDLED.offers.some((o) => o.id === 'mob-pixx-50'), true);
});

test('remote sync updates base catalog while preserving local additions, edits, and hides', async () => {
  const storage = createMemoryStorage();
  const remoteCatalog = structuredClone(BUNDLED);
  remoteCatalog.version = '2026.12.31.1';
  remoteCatalog.updatedAt = '2026-12-31';
  remoteCatalog.offers.push({
    ...BUNDLED.offers[0],
    id: 'remote-new-offer',
    name: { ar: 'عرض جديد', fr: 'Nouvelle Offre', en: 'New Remote Offer' },
    priceDa: 750,
  });

  const store = createCatalogStore({
    storage,
    defaultFeedUrl: './data/catalog.json',
    fetchImpl: async () => ({
      ok: true,
      json: async () => remoteCatalog,
    }),
  });

  store.loadInitial(BUNDLED);
  store.saveOffer({
    ...BUNDLED.offers[0],
    id: 'local-shop-offer',
    name: { ar: 'عرض المحل', fr: 'Offre Boutique', en: 'Shop Offer' },
    priceDa: 400,
  }, true);
  store.saveOffer({ ...BUNDLED.offers[1], priceDa: 120 }, false);
  store.hideOffer('mob-pixx-500');

  const syncResult = await store.syncRemote();
  assert.equal(syncResult.status, 'updated');
  assert.equal(syncResult.catalog.version, '2026.12.31.1');
  assert.equal(syncResult.catalog.offers.some((o) => o.id === 'remote-new-offer'), true);
  assert.equal(syncResult.catalog.offers.some((o) => o.id === 'local-shop-offer'), true);
  assert.equal(syncResult.catalog.offers.find((o) => o.id === BUNDLED.offers[1].id).priceDa, 120);
  assert.equal(syncResult.catalog.offers.some((o) => o.id === 'mob-pixx-500'), false);
});

test('corrupt storage and malformed imports fail safely without breaking active catalog', () => {
  const brokenStorage = {
    getItem() { return '{corrupt json'; },
    setItem() { throw new Error('QuotaExceededError'); },
    removeItem() { throw new Error('SecurityError'); },
  };

  const store = createCatalogStore({ storage: brokenStorage, defaultFeedUrl: './data/catalog.json' });
  const initial = store.loadInitial(BUNDLED);
  assert.equal(initial.catalog.operators.length, 4);

  const badSyntax = store.importCatalog('{not valid json');
  assert.equal(badSyntax.ok, false);
  assert.ok(badSyntax.error);

  const badSchema = store.importCatalog(JSON.stringify({ hello: 'world' }));
  assert.equal(badSchema.ok, false);
  assert.ok(badSchema.error);

  // Active catalog remains intact
  assert.equal(store.getState().mergedCatalog.offers.length, BUNDLED.offers.length);
});

test('exportMergedCatalog strips internal _source flags and resetLocalOverrides restores base', () => {
  const storage = createMemoryStorage();
  const store = createCatalogStore({ storage, defaultFeedUrl: './data/catalog.json' });
  store.loadInitial(BUNDLED);
  store.saveOffer({ ...BUNDLED.offers[0], id: 'custom-export-test', priceDa: 999 }, true);

  const exportedJson = store.exportCatalogJson();
  const parsed = JSON.parse(exportedJson);
  assert.equal(validateCatalog(parsed).ok, true);
  assert.equal(parsed.offers.every((o) => !('_source' in o)), true);
  assert.equal(parsed.codes.every((c) => !('_source' in c)), true);
  assert.equal(parsed.offers.some((o) => o.id === 'custom-export-test'), true);

  const resetCatalog = store.resetLocalOverrides();
  assert.equal(resetCatalog.offers.some((o) => o.id === 'custom-export-test'), false);
  assert.equal(storage.getItem(STORAGE_KEYS.overlay), null);
});

test('C1: remote sync does not silently overwrite an imported catalog or downgrade to an older version', async () => {
  const storage = createMemoryStorage();
  const imported = structuredClone(BUNDLED);
  imported.version = '2026.12.30.custom';
  imported.offers.push({
    ...BUNDLED.offers[0],
    id: 'imported-exclusive-offer',
    name: { ar: 'عرض مستورد', fr: 'Offre Importée', en: 'Imported Offer' },
    priceDa: 850,
  });

  const store = createCatalogStore({
    storage,
    defaultFeedUrl: './data/catalog.json',
    fetchImpl: async () => ({
      ok: true,
      json: async () => BUNDLED,
    }),
  });

  store.loadInitial(BUNDLED);
  assert.equal(store.importCatalog(JSON.stringify(imported)).ok, true);

  // Automatic background sync must NOT wipe imported catalog
  const autoSync = await store.syncRemote(undefined, { manual: false });
  assert.equal(autoSync.status, 'up-to-date');
  assert.equal(autoSync.catalog.offers.some((o) => o.id === 'imported-exclusive-offer'), true);

  // Reloading from storage must still retain the imported catalog over bundled
  const store2 = createCatalogStore({ storage, defaultFeedUrl: './data/catalog.json' });
  const reloaded = store2.loadInitial(BUNDLED);
  assert.equal(reloaded.catalog.offers.some((o) => o.id === 'imported-exclusive-offer'), true);
});

test('I5: numeric version comparison handles multi-digit segments and detects content-only fixes', async () => {
  const storage = createMemoryStorage();
  const v2 = structuredClone(BUNDLED);
  v2.version = '2026.12.30.2';
  const v10 = structuredClone(BUNDLED);
  v10.version = '2026.12.30.10';
  v10.offers[0].priceDa = 65;

  const store = createCatalogStore({
    storage,
    defaultFeedUrl: './data/catalog.json',
    fetchImpl: async () => ({ ok: true, json: async () => v10 }),
  });
  store.loadInitial(v2);

  // v10 must be treated as newer than v2 (lexicographic '2' > '10' would fail!)
  const res = await store.syncRemote();
  assert.equal(res.status, 'updated');
  assert.equal(res.catalog.version, '2026.12.30.10');
  assert.equal(res.catalog.offers[0].priceDa, 65);

  // Downgrade attempt (remote serving v2 while cached has v10) must NOT downgrade
  const downgradeStore = createCatalogStore({
    storage,
    defaultFeedUrl: './data/catalog.json',
    fetchImpl: async () => ({ ok: true, json: async () => v2 }),
  });
  downgradeStore.loadInitial(v2);
  const downRes = await downgradeStore.syncRemote();
  assert.equal(downRes.status, 'up-to-date');
  assert.equal(downRes.catalog.version, '2026.12.30.10');

  // Same version with a content fix must still update
  const v10Fixed = structuredClone(v10);
  v10Fixed.offers[0].priceDa = 70;
  const fixStore = createCatalogStore({
    storage,
    defaultFeedUrl: './data/catalog.json',
    fetchImpl: async () => ({ ok: true, json: async () => v10Fixed }),
  });
  fixStore.loadInitial(v2);
  const fixRes = await fixStore.syncRemote();
  assert.equal(fixRes.status, 'updated');
  assert.equal(fixRes.catalog.offers[0].priceDa, 70);
});

test('I4: validateCatalog rejects malformed offers and mergeCatalog ignores corrupt overlay entries', () => {
  const badOfferCatalog = structuredClone(BUNDLED);
  badOfferCatalog.offers[0] = { id: 'broken', operatorId: 'mobilis' };
  assert.equal(validateCatalog(badOfferCatalog).ok, false);

  const corruptOverlay = {
    addedCodes: ['not-an-object', null, { noId: true }],
    editedCodes: { 'mob-balance': 'oops-string' },
    hiddenCodeIds: [],
    addedOffers: [123, []],
    editedOffers: { 'mob-pixx-50': ['bad-array'] },
    hiddenOfferIds: [],
  };
  const merged = mergeCatalog(BUNDLED, corruptOverlay);
  assert.equal(merged.codes.find((c) => c.id === 'mob-balance').code, '*222#');
  assert.equal(merged.offers.find((o) => o.id === 'mob-pixx-50').priceDa, 50);
  assert.equal(merged.offers.length, BUNDLED.offers.length);
});

test('I10: local edit stores field-level diff so future remote updates to untouched fields flow through', async () => {
  const storage = createMemoryStorage();
  const updatedRemote = structuredClone(BUNDLED);
  updatedRemote.version = '2026.12.31.1';
  const targetRemote = updatedRemote.offers.find((o) => o.id === 'mob-pixx-500');
  targetRemote.data = { ar: '10 جيغا', fr: '10 Go Internet 4G', en: '10 GB 4G Data' };

  const store = createCatalogStore({
    storage,
    defaultFeedUrl: './data/catalog.json',
    fetchImpl: async () => ({ ok: true, json: async () => updatedRemote }),
  });

  store.loadInitial(BUNDLED);
  // Clerk locally edits only priceDa of mob-pixx-500 from 500 to 520
  const baseOffer = store.getState().mergedCatalog.offers.find((o) => o.id === 'mob-pixx-500');
  store.saveOffer({ ...baseOffer, priceDa: 520 }, false);

  const syncRes = await store.syncRemote();
  const after = syncRes.catalog.offers.find((o) => o.id === 'mob-pixx-500');
  assert.equal(after.priceDa, 520, 'Local price override must remain');
  assert.equal(after.data.en, '10 GB 4G Data', 'Remote data update on untouched field must come through');
});

