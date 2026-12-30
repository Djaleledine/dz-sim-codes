import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterCredits,
  loadCredits,
  summarizeCredits,
  toggleCreditPaid,
  validateCreditEntry,
} from '../js/credits.js';

test('validateCreditEntry rejects empty customer or non-positive amount and normalizes valid entries', () => {
  assert.equal(validateCreditEntry({ customer: '', amountDa: 200 }).ok, false);
  assert.equal(validateCreditEntry({ customer: 'Karim', amountDa: 0 }).ok, false);
  assert.equal(validateCreditEntry({ customer: 'Karim', amountDa: -50 }).ok, false);

  const res = validateCreditEntry({
    id: 'cr-1',
    customer: '  Karim Benali ',
    phone: '0550112233',
    note: 'Marlboro + Flexy 500',
    amountDa: '950.4',
    date: '2026-12-30',
    paid: false,
  });
  assert.equal(res.ok, true);
  assert.equal(res.entry.customer, 'Karim Benali');
  assert.equal(res.entry.amountDa, 950);
  assert.equal(res.entry.paid, false);
  assert.equal(res.entry.paidAt, null);
});

test('summarizeCredits, filterCredits, and toggleCreditPaid handle paid/unpaid state cleanly', () => {
  const raw = JSON.stringify({
    credits: [
      { id: 'c1', customer: 'Karim', phone: '0550', note: 'Flexy 500', amountDa: 500, date: '2026-12-28', paid: false },
      { id: 'c2', customer: 'Yacine', phone: '0661', note: 'Marlboro', amountDa: 450, date: '2026-12-29', paid: true, paidAt: '2026-12-29' },
      { id: 'c3', customer: 'أحمد', phone: '0770', note: 'تعبئة موبيليس', amountDa: 1000, date: '2026-12-30', paid: false },
    ],
  });
  const credits = loadCredits(raw);
  assert.equal(credits.length, 3);

  const stats = summarizeCredits(credits);
  assert.equal(stats.unpaidTotal, 1500);
  assert.equal(stats.paidTotal, 450);
  assert.equal(stats.unpaidCount, 2);
  assert.equal(stats.paidCount, 1);

  assert.equal(filterCredits(credits, { status: 'unpaid' }).length, 2);
  assert.equal(filterCredits(credits, { status: 'paid' }).length, 1);
  assert.equal(filterCredits(credits, { query: 'احمد' }).length, 1);
  assert.equal(filterCredits(credits, { query: 'flexy' })[0].id, 'c1');

  const updated = toggleCreditPaid(credits, 'c1', '2026-12-30');
  const toggled = updated.find((c) => c.id === 'c1');
  assert.equal(toggled.paid, true);
  assert.equal(toggled.paidAt, '2026-12-30');
  assert.equal(summarizeCredits(updated).unpaidTotal, 1000);
});
