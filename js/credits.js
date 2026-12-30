export const CREDITS_STORAGE_KEY = 'tabac-dz-credits-v1';
export const NOTES_STORAGE_KEY = 'tabac-dz-notes-v1';

export function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim();
}

export function validateCreditEntry(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Entry must be an object' };
  }
  const customer = String(raw.customer || '').trim();
  const amountDa = Number(raw.amountDa);
  if (!customer) {
    return { ok: false, error: 'Customer name is required' };
  }
  if (!Number.isFinite(amountDa) || amountDa <= 0) {
    return { ok: false, error: 'Amount must be greater than 0' };
  }
  const today = new Date().toISOString().slice(0, 10);
  const date = typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date) ? raw.date : today;
  const paid = Boolean(raw.paid);
  const paidAt = paid
    ? typeof raw.paidAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.paidAt)
      ? raw.paidAt
      : today
    : null;
  return {
    ok: true,
    entry: {
      id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `cr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      customer,
      phone: String(raw.phone || '').trim(),
      note: String(raw.note || '').trim(),
      amountDa: Math.round(amountDa),
      date,
      paid,
      paidAt,
    },
  };
}

export function loadCredits(rawJson) {
  if (!rawJson) return [];
  try {
    const parsed = JSON.parse(rawJson);
    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.credits) ? parsed.credits : [];
    const valid = [];
    const seen = new Set();
    for (const item of list) {
      const res = validateCreditEntry(item);
      if (res.ok && !seen.has(res.entry.id)) {
        seen.add(res.entry.id);
        valid.push(res.entry);
      }
    }
    return valid;
  } catch {
    return [];
  }
}

export function summarizeCredits(credits) {
  let unpaidTotal = 0;
  let paidTotal = 0;
  let unpaidCount = 0;
  let paidCount = 0;
  const unpaidCustomers = new Set();

  for (const item of credits) {
    const amt = Number(item.amountDa) || 0;
    if (item.paid) {
      paidTotal += amt;
      paidCount += 1;
    } else {
      unpaidTotal += amt;
      unpaidCount += 1;
      unpaidCustomers.add(normalizeText(item.customer));
    }
  }

  return {
    unpaidTotal,
    paidTotal,
    unpaidCount,
    paidCount,
    totalCount: credits.length,
    unpaidCustomers: unpaidCustomers.size,
  };
}

export function filterCredits(credits, { status = 'all', query = '' } = {}) {
  const normQ = normalizeText(query);
  const terms = normQ ? normQ.split(/\s+/).filter(Boolean) : [];

  return credits
    .filter((item) => {
      if (status === 'unpaid' && item.paid) return false;
      if (status === 'paid' && !item.paid) return false;
      if (terms.length === 0) return true;
      const hay = normalizeText(`${item.customer} ${item.phone} ${item.note} ${item.amountDa} ${item.date}`);
      return terms.every((term) => hay.includes(term));
    })
    .sort((a, b) => {
      if (a.paid !== b.paid) return a.paid ? 1 : -1;
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.id.localeCompare(a.id);
    });
}

export function toggleCreditPaid(credits, id, today = new Date().toISOString().slice(0, 10)) {
  return credits.map((item) => {
    if (item.id !== id) return item;
    const paid = !item.paid;
    return {
      ...item,
      paid,
      paidAt: paid ? today : null,
    };
  });
}
