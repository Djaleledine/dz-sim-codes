const ARABIC_DIACRITICS = /[\u064B-\u065F\u0670\u0640]/g;
const LATIN_DIACRITICS = /[\u0300-\u036f]/g;

export function normalizeQuery(text) {
  if (text == null) return '';
  return String(text)
    .normalize('NFD')
    .replace(LATIN_DIACRITICS, '')
    .replace(ARABIC_DIACRITICS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function stripUssdSymbols(text) {
  return text.replace(/[*#]/g, '');
}

function localizedValues(obj) {
  if (!obj || typeof obj !== 'object') return [];
  return [obj.ar, obj.fr, obj.en].filter((v) => typeof v === 'string' && v.trim());
}

function operatorTerms(operatorMap, operatorId) {
  const op = operatorMap?.get(operatorId);
  if (!op) return [operatorId || ''];
  const extra = operatorId === 'idoom4g' ? ['algerie telecom', 'at', 'idoom'] : [];
  return [op.id, op.prefix, ...localizedValues(op.name), ...extra];
}

function buildCodeHaystack(entry, operatorMap) {
  const parts = [
    ...operatorTerms(operatorMap, entry.operatorId),
    entry.code,
    stripUssdSymbols(entry.code || ''),
    entry.category,
    ...localizedValues(entry.title),
    ...localizedValues(entry.description),
    ...localizedValues(entry.fee),
    ...(Array.isArray(entry.tags) ? entry.tags : []),
  ];
  return normalizeQuery(parts.join(' '));
}

function buildOfferHaystack(offer, operatorMap) {
  const priceStr =
    offer.priceDa != null
      ? `${offer.priceDa} ${offer.priceDa}da ${offer.priceDa} da ${offer.priceDa}دج ${offer.priceDa} دج`
      : '';
  const statusTerms =
    offer.status === 'promo' ? 'promo promotion ترويجي' : '';
  const parts = [
    ...operatorTerms(operatorMap, offer.operatorId),
    offer.family,
    priceStr,
    statusTerms,
    offer.activationCode,
    stripUssdSymbols(offer.activationCode || ''),
    ...localizedValues(offer.name),
    ...localizedValues(offer.validity),
    ...localizedValues(offer.data),
    ...localizedValues(offer.calls),
    ...localizedValues(offer.sms),
    ...localizedValues(offer.bonuses),
    ...localizedValues(offer.activationSteps),
    ...localizedValues(offer.eligibility),
  ];
  return normalizeQuery(parts.join(' '));
}

export function matchesPriceFilter(priceDa, priceFilter = 'all') {
  if (!priceFilter || priceFilter === 'all') return true;
  const price = Number(priceDa);
  if (!Number.isFinite(price)) return false;
  if (priceFilter === 'lte-300') return price <= 300;
  if (priceFilter === 'gte-3000') return price >= 3000;
  const exact = Number(priceFilter);
  if (Number.isFinite(exact)) return price === exact;
  return true;
}

function matchesTokens(haystack, tokens) {
  const strippedHaystack = stripUssdSymbols(haystack);
  return tokens.every((tok) => {
    const bare = stripUssdSymbols(tok);
    return haystack.includes(tok) || (bare.length > 0 && strippedHaystack.includes(bare));
  });
}

export function filterCatalog(
  catalog,
  { operatorId = 'mobilis', query = '', section = 'all', codeCategory = 'all', priceFilter = 'all' } = {}
) {
  const normalizedQuery = normalizeQuery(query);
  const tokens = normalizedQuery ? normalizedQuery.split(' ').filter(Boolean) : [];
  const searchAllOperators = operatorId === 'all';
  const operatorMap = new Map((catalog.operators || []).map((op) => [op.id, op]));

  let codes = [];
  if ((section === 'all' || section === 'codes') && priceFilter === 'all') {
    codes = (catalog.codes || []).filter((entry) => {
      if (!searchAllOperators && entry.operatorId !== operatorId) return false;
      if (codeCategory !== 'all' && entry.category !== codeCategory) return false;
      if (tokens.length === 0) return true;
      return matchesTokens(buildCodeHaystack(entry, operatorMap), tokens);
    });
  }

  let offers = [];
  if (section === 'all' || section === 'offers') {
    offers = (catalog.offers || []).filter((offer) => {
      if (offer.status === 'archived') return false;
      if (!searchAllOperators && offer.operatorId !== operatorId) return false;
      if (!matchesPriceFilter(offer.priceDa, priceFilter)) return false;
      if (tokens.length === 0) return true;
      return matchesTokens(buildOfferHaystack(offer, operatorMap), tokens);
    });
  }

  return {
    codes,
    offers,
    matchedAllOperators: searchAllOperators,
  };
}
