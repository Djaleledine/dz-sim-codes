export const STORAGE_KEYS = Object.freeze({
  cachedCatalog: 'dz_sim_cached_catalog_v1',
  overlay: 'dz_sim_local_overlay_v1',
  syncMeta: 'dz_sim_sync_meta_v1',
  feedUrl: 'dz_sim_feed_url_v1',
  lang: 'dz_sim_lang_v1',
  theme: 'color-scheme',
});

const VALID_CATEGORIES = new Set(['essentials', 'services', 'support', 'technical']);
const VALID_STATUSES = new Set(['active', 'promo', 'archived']);

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function hasAnyLocalizedText(obj) {
  if (typeof obj === 'string') return obj.trim().length > 0;
  if (!isPlainObject(obj)) return false;
  return ['ar', 'fr', 'en'].some((k) => typeof obj[k] === 'string' && obj[k].trim().length > 0);
}

export function compareVersions(a, b) {
  const partsA = String(a || '').split('.');
  const partsB = String(b || '').split('.');
  const maxLen = Math.max(partsA.length, partsB.length);
  for (let i = 0; i < maxLen; i += 1) {
    const segA = partsA[i] ?? '0';
    const segB = partsB[i] ?? '0';
    const numA = /^\d+$/.test(segA) ? Number(segA) : null;
    const numB = /^\d+$/.test(segB) ? Number(segB) : null;
    if (numA !== null && numB !== null) {
      if (numA !== numB) return numA > numB ? 1 : -1;
    } else if (segA !== segB) {
      return segA > segB ? 1 : -1;
    }
  }
  return 0;
}

function compareCatalogRecency(a, b) {
  const verDiff = compareVersions(a.version, b.version);
  if (verDiff !== 0) return verDiff;
  if (a.updatedAt !== b.updatedAt) {
    return a.updatedAt > b.updatedAt ? 1 : -1;
  }
  return 0;
}

export function createEmptyOverlay() {
  return {
    addedCodes: [],
    editedCodes: {},
    hiddenCodeIds: [],
    addedOffers: [],
    editedOffers: {},
    hiddenOfferIds: [],
  };
}

function sanitizeAddedList(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((item) => isPlainObject(item) && typeof item.id === 'string' && item.id.trim().length > 0);
}

function sanitizeEditedMap(map) {
  if (!isPlainObject(map)) return {};
  const clean = {};
  for (const [key, val] of Object.entries(map)) {
    if (isPlainObject(val)) {
      clean[key] = val;
    }
  }
  return clean;
}

function normalizeOverlay(raw) {
  const empty = createEmptyOverlay();
  if (!isPlainObject(raw)) return empty;
  return {
    addedCodes: sanitizeAddedList(raw.addedCodes),
    editedCodes: sanitizeEditedMap(raw.editedCodes),
    hiddenCodeIds: Array.isArray(raw.hiddenCodeIds) ? raw.hiddenCodeIds.filter((x) => typeof x === 'string') : [],
    addedOffers: sanitizeAddedList(raw.addedOffers),
    editedOffers: sanitizeEditedMap(raw.editedOffers),
    hiddenOfferIds: Array.isArray(raw.hiddenOfferIds) ? raw.hiddenOfferIds.filter((x) => typeof x === 'string') : [],
  };
}

export function validateCatalog(data) {
  if (!isPlainObject(data)) {
    return { ok: false, error: 'Catalog root must be a JSON object.' };
  }
  if (typeof data.version !== 'string' || !data.version.trim()) {
    return { ok: false, error: 'Catalog version must be a non-empty string.' };
  }
  if (typeof data.updatedAt !== 'string' || !data.updatedAt.trim()) {
    return { ok: false, error: 'Catalog updatedAt must be a non-empty date string.' };
  }
  if (!Array.isArray(data.operators) || data.operators.length === 0) {
    return { ok: false, error: 'Catalog operators must be a non-empty array.' };
  }
  if (!Array.isArray(data.codes)) {
    return { ok: false, error: 'Catalog codes must be an array.' };
  }
  if (!Array.isArray(data.offers)) {
    return { ok: false, error: 'Catalog offers must be an array.' };
  }

  const opIds = new Set();
  for (const op of data.operators) {
    if (!isPlainObject(op) || typeof op.id !== 'string' || !op.id.trim()) {
      return { ok: false, error: 'Each operator must have a valid id.' };
    }
    if (!hasAnyLocalizedText(op.name)) {
      return { ok: false, error: `Operator ${op.id} must have a localized name.` };
    }
    opIds.add(op.id);
  }

  for (const code of data.codes) {
    if (!isPlainObject(code) || typeof code.id !== 'string' || !code.id.trim()) {
      return { ok: false, error: 'Each code entry must have a valid id.' };
    }
    if (!opIds.has(code.operatorId)) {
      return { ok: false, error: `Code ${code.id} references unknown operatorId.` };
    }
    if (typeof code.code !== 'string' || !code.code.trim()) {
      return { ok: false, error: `Code ${code.id} must have a non-empty code string.` };
    }
    if (code.category && !VALID_CATEGORIES.has(code.category)) {
      return { ok: false, error: `Code ${code.id} has invalid category.` };
    }
    if (!hasAnyLocalizedText(code.title)) {
      return { ok: false, error: `Code ${code.id} must have a title.` };
    }
  }

  for (const offer of data.offers) {
    if (!isPlainObject(offer) || typeof offer.id !== 'string' || !offer.id.trim()) {
      return { ok: false, error: 'Each offer entry must have a valid id.' };
    }
    if (!opIds.has(offer.operatorId)) {
      return { ok: false, error: `Offer ${offer.id} references unknown operatorId.` };
    }
    if (typeof offer.family !== 'string' || !offer.family.trim()) {
      return { ok: false, error: `Offer ${offer.id} must have a non-empty family.` };
    }
    if (!hasAnyLocalizedText(offer.name)) {
      return { ok: false, error: `Offer ${offer.id} must have a name.` };
    }
    if (typeof offer.priceDa !== 'number' || !Number.isFinite(offer.priceDa) || offer.priceDa < 0) {
      return { ok: false, error: `Offer ${offer.id} must have a valid numeric priceDa.` };
    }
    if (typeof offer.activationCode !== 'string' || !offer.activationCode.trim()) {
      return { ok: false, error: `Offer ${offer.id} must have an activationCode.` };
    }
    if (offer.status && !VALID_STATUSES.has(offer.status)) {
      return { ok: false, error: `Offer ${offer.id} has invalid status.` };
    }
  }

  return { ok: true };
}

function applyPatch(baseItem, patch) {
  const merged = structuredClone(baseItem);
  for (const [key, val] of Object.entries(patch)) {
    if (key === 'id' || key === '_source') continue;
    if (isPlainObject(val) && isPlainObject(merged[key])) {
      merged[key] = { ...merged[key], ...structuredClone(val) };
    } else {
      merged[key] = structuredClone(val);
    }
  }
  return merged;
}

function computeFieldDiff(baseItem, editedItem) {
  const diff = {};
  for (const [key, nextVal] of Object.entries(editedItem)) {
    if (key === 'id' || key === '_source') continue;
    const prevVal = baseItem[key];
    if (isPlainObject(nextVal) && isPlainObject(prevVal)) {
      const subDiff = {};
      for (const [subKey, subVal] of Object.entries(nextVal)) {
        if (prevVal[subKey] !== subVal) {
          subDiff[subKey] = subVal;
        }
      }
      if (Object.keys(subDiff).length > 0) {
        diff[key] = subDiff;
      }
    } else if (JSON.stringify(prevVal) !== JSON.stringify(nextVal)) {
      diff[key] = structuredClone(nextVal);
    }
  }
  return diff;
}

function mergeList(baseItems, addedItems, editedMap, hiddenIds) {
  const hiddenSet = new Set(hiddenIds);
  const result = [];

  for (const item of baseItems) {
    if (!isPlainObject(item) || hiddenSet.has(item.id)) continue;
    const patch = editedMap[item.id];
    if (isPlainObject(patch) && Object.keys(patch).length > 0) {
      result.push({ ...applyPatch(item, patch), id: item.id, _source: 'edited' });
    } else {
      result.push({ ...structuredClone(item), _source: 'base' });
    }
  }

  for (const added of addedItems) {
    if (!isPlainObject(added) || typeof added.id !== 'string' || hiddenSet.has(added.id)) continue;
    const patch = editedMap[added.id];
    const merged = isPlainObject(patch) ? applyPatch(added, patch) : structuredClone(added);
    result.push({ ...merged, id: added.id, _source: 'custom' });
  }

  return result;
}

export function mergeCatalog(baseCatalog, overlay) {
  const safeOverlay = normalizeOverlay(overlay);
  return {
    version: baseCatalog.version,
    updatedAt: baseCatalog.updatedAt,
    operators: structuredClone(baseCatalog.operators),
    codes: mergeList(baseCatalog.codes, safeOverlay.addedCodes, safeOverlay.editedCodes, safeOverlay.hiddenCodeIds),
    offers: mergeList(baseCatalog.offers, safeOverlay.addedOffers, safeOverlay.editedOffers, safeOverlay.hiddenOfferIds),
  };
}

function stripInternalFields(item) {
  const copy = structuredClone(item);
  delete copy._source;
  return copy;
}

export function exportMergedCatalog(baseCatalog, overlay, nextVersion) {
  const merged = mergeCatalog(baseCatalog, overlay);
  const today = new Date().toISOString().slice(0, 10);
  return {
    version: nextVersion || `${today.replaceAll('-', '.')}.custom`,
    updatedAt: today,
    operators: merged.operators,
    codes: merged.codes.map(stripInternalFields),
    offers: merged.offers.map(stripInternalFields),
  };
}

function safeReadJson(storage, key) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function safeReadString(storage, key) {
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeWrite(storage, key, value) {
  if (!storage) return false;
  try {
    storage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function safeRemove(storage, key) {
  if (!storage) return false;
  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function isValidFeedUrl(url) {
  const trimmed = String(url || '').trim();
  if (!trimmed) return true;
  return trimmed.startsWith('./') || trimmed.startsWith('https://') || trimmed.startsWith('http://');
}

export function createCatalogStore({
  storage = globalThis.localStorage,
  fetchImpl = globalThis.fetch?.bind(globalThis),
  defaultFeedUrl = './data/catalog.json',
} = {}) {
  let baseCatalog = null;
  let overlay = createEmptyOverlay();
  let syncMeta = { lastCheckedAt: null, source: 'bundled', status: 'idle', error: null };
  let feedUrl = defaultFeedUrl;

  function computeMerged() {
    return mergeCatalog(baseCatalog, overlay);
  }

  function persistOverlay() {
    safeWrite(storage, STORAGE_KEYS.overlay, overlay);
  }

  function persistSyncMeta() {
    safeWrite(storage, STORAGE_KEYS.syncMeta, syncMeta);
  }

  function loadInitial(bundledCatalog) {
    const savedFeed = safeReadString(storage, STORAGE_KEYS.feedUrl);
    if (savedFeed && isValidFeedUrl(savedFeed)) {
      feedUrl = savedFeed.trim();
    }

    const cached = safeReadJson(storage, STORAGE_KEYS.cachedCatalog);
    const savedMeta = safeReadJson(storage, STORAGE_KEYS.syncMeta);

    if (cached && validateCatalog(cached).ok) {
      const keepImported = savedMeta?.source === 'imported';
      const cachedNotOlder = compareCatalogRecency(cached, bundledCatalog) >= 0;
      const useCached = keepImported || cachedNotOlder;
      baseCatalog = structuredClone(useCached ? cached : bundledCatalog);
      syncMeta = isPlainObject(savedMeta)
        ? savedMeta
        : {
            lastCheckedAt: null,
            source: useCached ? 'cached' : 'bundled',
            status: 'idle',
            error: null,
          };
    } else {
      baseCatalog = structuredClone(bundledCatalog);
      syncMeta = { lastCheckedAt: null, source: 'bundled', status: 'idle', error: null };
    }

    overlay = normalizeOverlay(safeReadJson(storage, STORAGE_KEYS.overlay));

    return {
      catalog: computeMerged(),
      syncMeta: { ...syncMeta },
      overlay: structuredClone(overlay),
    };
  }

  function loadFromCacheOnly() {
    const cached = safeReadJson(storage, STORAGE_KEYS.cachedCatalog);
    if (!cached || !validateCatalog(cached).ok) {
      return null;
    }
    return loadInitial(cached);
  }

  async function syncRemote(customUrl, { manual = true } = {}) {
    const targetUrl = (customUrl || feedUrl || defaultFeedUrl).trim();
    const checkedAt = new Date().toISOString();

    // Protect imported catalogs from being silently clobbered by background auto-sync
    if (!manual && syncMeta.source === 'imported') {
      return {
        status: 'up-to-date',
        catalog: computeMerged(),
        syncMeta: { ...syncMeta },
      };
    }

    try {
      if (typeof fetchImpl !== 'function') {
        throw new Error('Fetch API is unavailable.');
      }
      const sep = targetUrl.includes('?') ? '&' : '?';
      const response = await fetchImpl(`${targetUrl}${sep}_ts=${Date.now()}`, { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const remoteData = await response.json();
      const validation = validateCatalog(remoteData);
      if (!validation.ok) {
        throw new Error(validation.error);
      }

      const recency = compareCatalogRecency(remoteData, baseCatalog);
      const isDowngrade = recency < 0;
      const contentChanged = JSON.stringify(remoteData) !== JSON.stringify(baseCatalog);
      const shouldApply = !isDowngrade && (recency > 0 || contentChanged);

      if (shouldApply) {
        baseCatalog = structuredClone(remoteData);
        safeWrite(storage, STORAGE_KEYS.cachedCatalog, baseCatalog);
      }

      syncMeta = {
        lastCheckedAt: checkedAt,
        source: shouldApply ? 'remote' : syncMeta.source,
        status: shouldApply ? 'updated' : 'up-to-date',
        error: null,
      };
      persistSyncMeta();

      return {
        status: shouldApply ? 'updated' : 'up-to-date',
        catalog: computeMerged(),
        syncMeta: { ...syncMeta },
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      syncMeta = {
        ...syncMeta,
        lastCheckedAt: checkedAt,
        status: 'error',
        error: errorMessage,
      };
      persistSyncMeta();
      return {
        status: 'error',
        catalog: computeMerged(),
        syncMeta: { ...syncMeta },
        error: errorMessage,
      };
    }
  }

  function saveCode(entry, isNew) {
    const clean = stripInternalFields(entry);
    if (isNew) {
      overlay.addedCodes = [...overlay.addedCodes.filter((c) => c.id !== clean.id), clean];
    } else if (overlay.addedCodes.some((c) => c.id === clean.id)) {
      overlay.addedCodes = overlay.addedCodes.map((c) => (c.id === clean.id ? { ...c, ...clean } : c));
    } else {
      const baseItem = baseCatalog.codes.find((c) => c.id === clean.id);
      const diff = baseItem ? computeFieldDiff(baseItem, clean) : clean;
      if (Object.keys(diff).length > 0) {
        overlay.editedCodes[clean.id] = diff;
      } else {
        delete overlay.editedCodes[clean.id];
      }
    }
    overlay.hiddenCodeIds = overlay.hiddenCodeIds.filter((id) => id !== clean.id);
    persistOverlay();
    return computeMerged();
  }

  function hideCode(id) {
    if (overlay.addedCodes.some((c) => c.id === id)) {
      overlay.addedCodes = overlay.addedCodes.filter((c) => c.id !== id);
    } else if (!overlay.hiddenCodeIds.includes(id)) {
      overlay.hiddenCodeIds = [...overlay.hiddenCodeIds, id];
    }
    delete overlay.editedCodes[id];
    persistOverlay();
    return computeMerged();
  }

  function saveOffer(entry, isNew) {
    const clean = stripInternalFields(entry);
    if (isNew) {
      overlay.addedOffers = [...overlay.addedOffers.filter((o) => o.id !== clean.id), clean];
    } else if (overlay.addedOffers.some((o) => o.id === clean.id)) {
      overlay.addedOffers = overlay.addedOffers.map((o) => (o.id === clean.id ? { ...o, ...clean } : o));
    } else {
      const baseItem = baseCatalog.offers.find((o) => o.id === clean.id);
      const diff = baseItem ? computeFieldDiff(baseItem, clean) : clean;
      if (Object.keys(diff).length > 0) {
        overlay.editedOffers[clean.id] = diff;
      } else {
        delete overlay.editedOffers[clean.id];
      }
    }
    overlay.hiddenOfferIds = overlay.hiddenOfferIds.filter((id) => id !== clean.id);
    persistOverlay();
    return computeMerged();
  }

  function hideOffer(id) {
    if (overlay.addedOffers.some((o) => o.id === id)) {
      overlay.addedOffers = overlay.addedOffers.filter((o) => o.id !== id);
    } else if (!overlay.hiddenOfferIds.includes(id)) {
      overlay.hiddenOfferIds = [...overlay.hiddenOfferIds, id];
    }
    delete overlay.editedOffers[id];
    persistOverlay();
    return computeMerged();
  }

  function importCatalog(jsonString) {
    let parsed;
    try {
      parsed = JSON.parse(jsonString);
    } catch {
      return { ok: false, error: 'Invalid JSON syntax.' };
    }
    const validation = validateCatalog(parsed);
    if (!validation.ok) {
      return { ok: false, error: validation.error };
    }
    baseCatalog = structuredClone(parsed);
    overlay = createEmptyOverlay();
    safeWrite(storage, STORAGE_KEYS.cachedCatalog, baseCatalog);
    safeRemove(storage, STORAGE_KEYS.overlay);
    syncMeta = {
      lastCheckedAt: new Date().toISOString(),
      source: 'imported',
      status: 'updated',
      error: null,
    };
    persistSyncMeta();
    return { ok: true, catalog: computeMerged() };
  }

  function exportCatalogJson() {
    return JSON.stringify(exportMergedCatalog(baseCatalog, overlay), null, 2);
  }

  function resetLocalOverrides() {
    overlay = createEmptyOverlay();
    safeRemove(storage, STORAGE_KEYS.overlay);
    return computeMerged();
  }

  function setFeedUrl(url) {
    const cleaned = (url || '').trim() || defaultFeedUrl;
    if (!isValidFeedUrl(cleaned)) {
      return { ok: false, error: 'Feed URL must start with ./, https://, or http://' };
    }
    feedUrl = cleaned;
    if (cleaned === defaultFeedUrl) {
      safeRemove(storage, STORAGE_KEYS.feedUrl);
    } else {
      safeWrite(storage, STORAGE_KEYS.feedUrl, cleaned);
    }
    return { ok: true };
  }

  function getFeedUrl() {
    return feedUrl;
  }

  function getState() {
    return {
      baseCatalog: structuredClone(baseCatalog),
      overlay: structuredClone(overlay),
      mergedCatalog: computeMerged(),
      syncMeta: { ...syncMeta },
      feedUrl,
    };
  }

  return {
    loadInitial,
    loadFromCacheOnly,
    syncRemote,
    saveCode,
    hideCode,
    saveOffer,
    hideOffer,
    importCatalog,
    exportCatalogJson,
    resetLocalOverrides,
    setFeedUrl,
    getFeedUrl,
    getState,
  };
}
