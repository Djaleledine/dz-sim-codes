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

function buildCodeHaystack(entry) {
  const parts = [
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

function buildOfferHaystack(offer) {
  const priceStr = offer.priceDa != null ? `${offer.priceDa} ${offer.priceDa}da ${offer.priceDa} da` : '';
  const parts = [
    offer.family,
    priceStr,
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

function matchesTokens(haystack, tokens) {
  const strippedHaystack = stripUssdSymbols(haystack);
  return tokens.every((tok) => {
    const bare = stripUssdSymbols(tok);
    return haystack.includes(tok) || (bare.length > 0 && strippedHaystack.includes(bare));
  });
}

export function filterCatalog(
  catalog,
  { operatorId = 'mobilis', query = '', section = 'all', codeCategory = 'all' } = {}
) {
  const normalizedQuery = normalizeQuery(query);
  const tokens = normalizedQuery ? normalizedQuery.split(' ').filter(Boolean) : [];
  const searchAllOperators = operatorId === 'all';

  let codes = [];
  if (section === 'all' || section === 'codes') {
    codes = (catalog.codes || []).filter((entry) => {
      if (!searchAllOperators && entry.operatorId !== operatorId) return false;
      if (codeCategory !== 'all' && entry.category !== codeCategory) return false;
      if (tokens.length === 0) return true;
      return matchesTokens(buildCodeHaystack(entry), tokens);
    });
  }

  let offers = [];
  if (section === 'all' || section === 'offers') {
    offers = (catalog.offers || []).filter((offer) => {
      if (offer.status === 'archived') return false;
      if (!searchAllOperators && offer.operatorId !== operatorId) return false;
      if (tokens.length === 0) return true;
      return matchesTokens(buildOfferHaystack(offer), tokens);
    });
  }

  return {
    codes,
    offers,
    matchedAllOperators: searchAllOperators,
  };
}
