export const STORAGE_KEYS = Object.freeze({
  cachedCatalog: 'dz_sim_cached_catalog_v1',
  overlay: 'dz_sim_local_overlay_v1',
  syncMeta: 'dz_sim_sync_meta_v1',
  feedUrl: 'dz_sim_feed_url_v1',
  lang: 'dz_sim_lang_v1',
  theme: 'color-scheme',
});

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

function normalizeOverlay(raw) {
  const empty = createEmptyOverlay();
  if (!raw || typeof raw !== 'object') return empty;
  return {
    addedCodes: Array.isArray(raw.addedCodes) ? raw.addedCodes : [],
    editedCodes: raw.editedCodes && typeof raw.editedCodes === 'object' && !Array.isArray(raw.editedCodes) ? raw.editedCodes : {},
    hiddenCodeIds: Array.isArray(raw.hiddenCodeIds) ? raw.hiddenCodeIds : [],
    addedOffers: Array.isArray(raw.addedOffers) ? raw.addedOffers : [],
    editedOffers: raw.editedOffers && typeof raw.editedOffers === 'object' && !Array.isArray(raw.editedOffers) ? raw.editedOffers : {},
    hiddenOfferIds: Array.isArray(raw.hiddenOfferIds) ? raw.hiddenOfferIds : [],
  };
}

export function validateCatalog(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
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
  for (const op of data.operators) {
    if (!op || typeof op.id !== 'string' || !op.id.trim()) {
      return { ok: false, error: 'Each operator must have a valid id.' };
    }
  }
  for (const code of data.codes) {
    if (!code || typeof code.id !== 'string' || typeof code.operatorId !== 'string' || typeof code.code !== 'string') {
      return { ok: false, error: 'Each code entry must have id, operatorId, and code.' };
    }
  }
  for (const offer of data.offers) {
    if (!offer || typeof offer.id !== 'string' || typeof offer.operatorId !== 'string') {
      return { ok: false, error: 'Each offer entry must have id and operatorId.' };
    }
  }
  return { ok: true };
}

function mergeList(baseItems, addedItems, editedMap, hiddenIds) {
  const hiddenSet = new Set(hiddenIds);
  const result = [];

  for (const item of baseItems) {
    if (hiddenSet.has(item.id)) continue;
    const patch = editedMap[item.id];
    if (patch && typeof patch === 'object') {
      result.push({ ...structuredClone(item), ...structuredClone(patch), id: item.id, _source: 'edited' });
    } else {
      result.push({ ...structuredClone(item), _source: 'base' });
    }
  }

  for (const added of addedItems) {
    if (!added || hiddenSet.has(added.id)) continue;
    const patch = editedMap[added.id];
    const merged = patch ? { ...structuredClone(added), ...structuredClone(patch), id: added.id } : structuredClone(added);
    result.push({ ...merged, _source: 'custom' });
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
    if (savedFeed && savedFeed.trim()) {
      feedUrl = savedFeed.trim();
    }

    const cached = safeReadJson(storage, STORAGE_KEYS.cachedCatalog);
    if (cached && validateCatalog(cached).ok) {
      // Prefer whichever catalog has the lexicographically newer version or updatedAt
      const useCached = cached.version > bundledCatalog.version || cached.updatedAt > bundledCatalog.updatedAt;
      baseCatalog = structuredClone(useCached ? cached : bundledCatalog);
      syncMeta = safeReadJson(storage, STORAGE_KEYS.syncMeta) || {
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

  async function syncRemote(customUrl) {
    const targetUrl = (customUrl || feedUrl || defaultFeedUrl).trim();
    const checkedAt = new Date().toISOString();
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

      const prevFingerprint = `${baseCatalog.version}|${baseCatalog.updatedAt}|${baseCatalog.offers.length}|${baseCatalog.codes.length}`;
      const nextFingerprint = `${remoteData.version}|${remoteData.updatedAt}|${remoteData.offers.length}|${remoteData.codes.length}`;
      const changed = prevFingerprint !== nextFingerprint;

      if (changed) {
        baseCatalog = structuredClone(remoteData);
        safeWrite(storage, STORAGE_KEYS.cachedCatalog, baseCatalog);
      }

      syncMeta = {
        lastCheckedAt: checkedAt,
        source: 'remote',
        status: changed ? 'updated' : 'up-to-date',
        error: null,
      };
      persistSyncMeta();

      return {
        status: changed ? 'updated' : 'up-to-date',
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
      overlay.editedCodes[clean.id] = clean;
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
      overlay.editedOffers[clean.id] = clean;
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
    feedUrl = cleaned;
    if (cleaned === defaultFeedUrl) {
      safeRemove(storage, STORAGE_KEYS.feedUrl);
    } else {
      safeWrite(storage, STORAGE_KEYS.feedUrl, cleaned);
    }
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
