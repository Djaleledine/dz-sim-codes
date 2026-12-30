import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { normalizeQuery, filterCatalog } from '../js/search.js';

const CATALOG = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '..', 'data', 'catalog.json'), 'utf8')
);

test('normalizeQuery folds Arabic alef/taa/tashkeel and French accents', () => {
  assert.equal(normalizeQuery('إرسال رَصيد'), normalizeQuery('ارسال رصيد'));
  assert.equal(normalizeQuery('تعبئة بطاقة'), normalizeQuery('تعبئه بطاقه'));
  assert.equal(normalizeQuery('Crédit Prépayé'), 'credit prepaye');
  assert.equal(normalizeQuery('  *222#  '), '*222#');
});

test('filterCatalog matches Arabic queries with normalization', () => {
  const res = filterCatalog(CATALOG, { operatorId: 'mobilis', query: 'رصيد' });
  assert.ok(res.codes.some((c) => c.code === '*222#'));
});

test('filterCatalog matches French queries without accents', () => {
  const res = filterCatalog(CATALOG, { operatorId: 'mobilis', query: 'credit' });
  assert.ok(res.codes.some((c) => c.id === 'mob-arselli' || c.id === 'mob-balance'));
});

test('filterCatalog matches bare digits against USSD codes and vice versa', () => {
  const res1 = filterCatalog(CATALOG, { operatorId: 'mobilis', query: '222' });
  assert.ok(res1.codes.some((c) => c.code === '*222#'));

  const res2 = filterCatalog(CATALOG, { operatorId: 'djezzy', query: '*710#' });
  assert.ok(res2.codes.some((c) => c.code === '*710#'));
});

test('filterCatalog matches offer prices and supports cross-operator search', () => {
  const singleOp = filterCatalog(CATALOG, { operatorId: 'ooredoo', query: '1500' });
  assert.ok(singleOp.offers.length > 0);
  assert.equal(singleOp.offers.every((o) => o.operatorId === 'ooredoo'), true);

  const allOps = filterCatalog(CATALOG, { operatorId: 'all', query: '1500' });
  const opsFound = new Set(allOps.offers.map((o) => o.operatorId));
  assert.ok(opsFound.size >= 3, `Expected matches across multiple operators, got ${[...opsFound]}`);
  assert.equal(allOps.matchedAllOperators, true);
});

test('filterCatalog filters by codeCategory and section cleanly', () => {
  const essentialsOnly = filterCatalog(CATALOG, {
    operatorId: 'mobilis',
    query: '',
    codeCategory: 'essentials',
  });
  assert.ok(essentialsOnly.codes.length > 0);
  assert.equal(essentialsOnly.codes.every((c) => c.category === 'essentials'), true);

  const offersOnly = filterCatalog(CATALOG, {
    operatorId: 'djezzy',
    query: '',
    section: 'offers',
  });
  assert.equal(offersOnly.codes.length, 0);
  assert.ok(offersOnly.offers.length > 0);
});

test('filterCatalog matches operator names combined with offer names or prices', () => {
  const scholar = filterCatalog(CATALOG, { operatorId: 'all', query: 'ooredoo scholar' });
  assert.ok(scholar.offers.length >= 1, 'Expected Ooredoo Scholar matches');
  assert.equal(scholar.offers.every((o) => o.operatorId === 'ooredoo'), true);

  const at3500 = filterCatalog(CATALOG, { operatorId: 'all', query: 'algerie telecom 3500' });
  assert.ok(at3500.offers.some((o) => o.operatorId === 'idoom4g' && o.priceDa === 3500));

  const mobRev = filterCatalog(CATALOG, { operatorId: 'all', query: 'mobilis revolution' });
  assert.ok(mobRev.offers.length >= 8, `Expected Mobilis Révolution offers, got ${mobRev.offers.length}`);
  assert.equal(mobRev.offers.every((o) => o.operatorId === 'mobilis'), true);

  const dzNet = filterCatalog(CATALOG, { operatorId: 'djezzy', query: 'djezzynet' });
  assert.ok(dzNet.offers.length >= 8, `Expected DjezzyNet offers, got ${dzNet.offers.length}`);
});

test('filterCatalog supports quick price filters across all operators', () => {
  const allOffers = filterCatalog(CATALOG, { operatorId: 'all', section: 'offers', priceFilter: 'all' });
  assert.equal(allOffers.offers.length, 131);

  const le300 = filterCatalog(CATALOG, { operatorId: 'all', section: 'offers', priceFilter: 'lte-300' });
  assert.ok(le300.offers.length >= 20);
  assert.equal(le300.offers.every((o) => o.priceDa <= 300), true);

  const exact1500 = filterCatalog(CATALOG, { operatorId: 'all', section: 'all', priceFilter: '1500' });
  assert.equal(exact1500.codes.length, 0, 'Codes should be hidden when filtering by price');
  assert.ok(exact1500.offers.length >= 15);
  assert.equal(exact1500.offers.every((o) => o.priceDa === 1500), true);
  assert.ok(new Set(exact1500.offers.map((o) => o.operatorId)).size === 4, 'Expected 1500 DA offers from all 4 operators');

  const ge3000 = filterCatalog(CATALOG, { operatorId: 'all', section: 'offers', priceFilter: 'gte-3000' });
  assert.ok(ge3000.offers.length >= 10);
  assert.equal(ge3000.offers.every((o) => o.priceDa >= 3000), true);

  const promoOnly = filterCatalog(CATALOG, { operatorId: 'all', section: 'offers', query: 'promo' });
  assert.ok(promoOnly.offers.length >= 5);
});
