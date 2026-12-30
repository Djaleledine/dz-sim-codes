import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SUPPORTED_LANGS,
  MESSAGES,
  getDirection,
  detectInitialLang,
  t,
  pickLocalized,
} from '../js/i18n.js';

test('all three locales define identical non-empty UI message keys', () => {
  assert.deepEqual(SUPPORTED_LANGS, ['ar', 'fr', 'en']);
  const baseKeys = Object.keys(MESSAGES.en).sort();
  assert.ok(baseKeys.length >= 25, 'Expected full UI dictionary');

  for (const lang of SUPPORTED_LANGS) {
    assert.deepEqual(Object.keys(MESSAGES[lang]).sort(), baseKeys, `Key mismatch for locale: ${lang}`);
    for (const key of baseKeys) {
      assert.equal(typeof MESSAGES[lang][key], 'string', `${lang}.${key} must be string`);
      assert.ok(MESSAGES[lang][key].trim().length > 0, `${lang}.${key} must be non-empty`);
    }
  }
});

test('getDirection returns rtl for Arabic and ltr for French and English', () => {
  assert.equal(getDirection('ar'), 'rtl');
  assert.equal(getDirection('fr'), 'ltr');
  assert.equal(getDirection('en'), 'ltr');
});

test('detectInitialLang honors saved language, detects browser locale, and defaults to fr', () => {
  assert.equal(detectInitialLang('ar', 'en-US'), 'ar');
  assert.equal(detectInitialLang('en', 'fr-FR'), 'en');
  assert.equal(detectInitialLang(null, 'ar-DZ'), 'ar');
  assert.equal(detectInitialLang(null, 'fr-DZ'), 'fr');
  assert.equal(detectInitialLang(null, 'en-GB'), 'en');
  assert.equal(detectInitialLang(null, 'de-DE'), 'fr');
  assert.equal(detectInitialLang('invalid', ''), 'fr');
});

test('pickLocalized falls back cleanly for partially translated custom offers', () => {
  assert.equal(pickLocalized({ ar: '', fr: 'Offre Promo 500', en: '' }, 'ar'), 'Offre Promo 500');
  assert.equal(pickLocalized({ ar: 'عرض خاص', fr: '', en: '' }, 'en'), 'عرض خاص');
  assert.equal(pickLocalized({ ar: 'أ', fr: 'F', en: 'E' }, 'en'), 'E');
  assert.equal(pickLocalized(null, 'fr'), '');
  assert.equal(pickLocalized('plain string', 'ar'), 'plain string');
});

test('t interpolates placeholders and falls back gracefully', () => {
  assert.equal(t('en', 'resultsCount', { count: 12 }), '12 results');
  assert.equal(t('fr', 'resultsCount', { count: 12 }), '12 résultats');
  assert.ok(t('ar', 'resultsCount', { count: 12 }).includes('12'));
});
