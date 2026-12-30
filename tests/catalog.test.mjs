import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const CATALOG_PATH = resolve(import.meta.dirname, '..', 'data', 'catalog.json');
const REQUIRED_OPERATORS = ['mobilis', 'djezzy', 'ooredoo', 'idoom4g'];
const VALID_CATEGORIES = new Set(['essentials', 'services', 'support', 'technical']);
const VALID_STATUSES = new Set(['active', 'promo', 'archived']);

function loadCatalog() {
  return JSON.parse(readFileSync(CATALOG_PATH, 'utf8'));
}

function assertLocalized(obj, label) {
  assert.equal(typeof obj, 'object', `${label} must be an object`);
  assert.ok(obj !== null, `${label} must not be null`);
  for (const lang of ['ar', 'fr', 'en']) {
    assert.equal(typeof obj[lang], 'string', `${label}.${lang} must be a string`);
    assert.ok(obj[lang].trim().length > 0, `${label}.${lang} must be non-empty`);
  }
}

test('catalog metadata and required operators are present and valid', () => {
  const catalog = loadCatalog();
  assert.equal(typeof catalog.version, 'string');
  assert.ok(catalog.version.trim().length > 0);
  assert.match(catalog.updatedAt, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(Array.isArray(catalog.operators));

  const operatorIds = catalog.operators.map((op) => op.id);
  for (const required of REQUIRED_OPERATORS) {
    assert.ok(operatorIds.includes(required), `Missing required operator: ${required}`);
  }

  for (const op of catalog.operators) {
    assertLocalized(op.name, `operator ${op.id} name`);
    assert.equal(typeof op.prefix, 'string');
    assert.match(op.brandColor, /^#[0-9a-fA-F]{6}$/);
    assert.equal(typeof op.supportNumber, 'string');
    assert.ok(op.supportNumber.length > 0);
    assert.match(op.officialUrl, /^https:\/\//);
    assert.equal(typeof op.apn, 'string');
    assert.ok(op.apn.length > 0);
  }
});

test('all USSD/service codes have unique IDs, valid categories, and trilingual copy', () => {
  const catalog = loadCatalog();
  assert.ok(Array.isArray(catalog.codes));
  const operatorIds = new Set(catalog.operators.map((op) => op.id));
  const seenIds = new Set();

  for (const entry of catalog.codes) {
    assert.ok(entry.id && !seenIds.has(entry.id), `Duplicate or empty code id: ${entry.id}`);
    seenIds.add(entry.id);
    assert.ok(operatorIds.has(entry.operatorId), `Unknown operatorId on code ${entry.id}`);
    assert.ok(VALID_CATEGORIES.has(entry.category), `Invalid category on code ${entry.id}: ${entry.category}`);
    assert.equal(typeof entry.code, 'string');
    assert.ok(entry.code.trim().length > 0);
    assertLocalized(entry.title, `code ${entry.id} title`);
    assertLocalized(entry.description, `code ${entry.id} description`);
    assertLocalized(entry.fee, `code ${entry.id} fee`);
    assert.ok(Array.isArray(entry.tags) && entry.tags.length > 0, `code ${entry.id} must have tags`);
  }

  for (const opId of REQUIRED_OPERATORS) {
    const opCodes = catalog.codes.filter((c) => c.operatorId === opId);
    assert.ok(opCodes.length >= 4, `Expected at least 4 codes for ${opId}, got ${opCodes.length}`);
  }

  // Verify core canonical Algerian codes are included
  const codesByOp = (opId) => new Set(catalog.codes.filter((c) => c.operatorId === opId).map((c) => c.code));
  assert.ok(codesByOp('mobilis').has('*222#'), 'Mobilis must include *222#');
  assert.ok(codesByOp('mobilis').has('*600#'), 'Mobilis must include *600#');
  assert.ok(codesByOp('mobilis').has('*101#'), 'Mobilis must include *101#');
  assert.ok(codesByOp('djezzy').has('*710#'), 'Djezzy must include *710#');
  assert.ok(codesByOp('djezzy').has('*720#'), 'Djezzy must include *720#');
  assert.ok(codesByOp('djezzy').has('#99#'), 'Djezzy must include #99#');
  assert.ok(codesByOp('ooredoo').has('*200#'), 'Ooredoo must include *200#');
  assert.ok(codesByOp('ooredoo').has('*500#'), 'Ooredoo must include *500#');
  assert.ok(codesByOp('ooredoo').has('*151#'), 'Ooredoo must include *151#');
  assert.ok(codesByOp('idoom4g').has('1500'), 'Idoom 4G must include 1500');
});

test('all offers have unique IDs, complete details, and trilingual copy', () => {
  const catalog = loadCatalog();
  assert.ok(Array.isArray(catalog.offers));
  const operatorIds = new Set(catalog.operators.map((op) => op.id));
  const seenIds = new Set();

  for (const offer of catalog.offers) {
    assert.ok(offer.id && !seenIds.has(offer.id), `Duplicate or empty offer id: ${offer.id}`);
    seenIds.add(offer.id);
    assert.ok(operatorIds.has(offer.operatorId), `Unknown operatorId on offer ${offer.id}`);
    assert.equal(typeof offer.family, 'string');
    assert.ok(offer.family.trim().length > 0);
    assertLocalized(offer.name, `offer ${offer.id} name`);
    assert.equal(typeof offer.priceDa, 'number');
    assert.ok(offer.priceDa >= 0);
    assertLocalized(offer.validity, `offer ${offer.id} validity`);
    assertLocalized(offer.data, `offer ${offer.id} data`);
    assertLocalized(offer.calls, `offer ${offer.id} calls`);
    assertLocalized(offer.sms, `offer ${offer.id} sms`);
    assertLocalized(offer.bonuses, `offer ${offer.id} bonuses`);
    assert.equal(typeof offer.activationCode, 'string');
    assert.ok(offer.activationCode.trim().length > 0);
    assertLocalized(offer.activationSteps, `offer ${offer.id} activationSteps`);
    assertLocalized(offer.eligibility, `offer ${offer.id} eligibility`);
    assert.ok(VALID_STATUSES.has(offer.status), `Invalid status on offer ${offer.id}`);
    assert.match(offer.lastVerified, /^\d{4}-\d{2}-\d{2}$/);
  }

  for (const opId of REQUIRED_OPERATORS) {
    const opOffers = catalog.offers.filter((o) => o.operatorId === opId);
    assert.ok(opOffers.length >= 4, `Expected at least 4 offers for ${opId}, got ${opOffers.length}`);
  }

  assert.ok(catalog.offers.length >= 125, `Expected at least 125 offers in expanded catalog, got ${catalog.offers.length}`);
  assert.ok(catalog.offers.some((o) => o.operatorId === 'mobilis' && o.family === 'Révolution'), 'Mobilis must include Révolution offers');
  assert.ok(catalog.offers.some((o) => o.operatorId === 'djezzy' && o.family === 'DjezzyNet'), 'Djezzy must include DjezzyNet offers');
  assert.ok(catalog.offers.some((o) => o.operatorId === 'djezzy' && o.family === 'Hayla Bezzef'), 'Djezzy must include Hayla Bezzef offers');
  assert.ok(catalog.offers.some((o) => o.operatorId === 'ooredoo' && o.family === 'Roaming Europe'), 'Ooredoo must include Roaming Europe offers');
});
