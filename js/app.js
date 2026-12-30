import { createCatalogStore, isValidFeedUrl, STORAGE_KEYS } from './store.js';
import { filterCatalog } from './search.js';
import { detectInitialLang, getDirection, pickLocalized, t } from './i18n.js';
import {
  renderCodeGroups,
  renderManagerList,
  renderOfferDetail,
  renderOfferList,
  renderOperatorSummary,
  renderOperatorTabs,
} from './render.js';

const DEFAULT_FEED_URL = './data/catalog.json';

const state = {
  lang: 'fr',
  activeOperatorId: 'mobilis',
  query: '',
  searchAll: false,
  section: 'all',
  codeCategory: 'all',
  manageTab: 'sync',
  manageOperatorId: 'mobilis',
  editingOfferId: null,
  editingCodeId: null,
  loaded: false,
};

const store = createCatalogStore({ defaultFeedUrl: DEFAULT_FEED_URL });
const els = {};
let bannerHideTimer = null;
let deferredInstallPrompt = null;

function cacheElements() {
  const ids = [
    'app-title', 'app-subtitle', 'install-app-btn', 'install-app-label',
    'open-manage-btn', 'operator-tabs',
    'offline-banner', 'update-banner', 'search-input', 'search-all-toggle',
    'search-all-label', 'section-pills', 'sec-all-btn', 'sec-codes-btn',
    'sec-offers-btn', 'results-count', 'catalog-freshness', 'quick-sync-btn',
    'operator-summary', 'codes-section', 'codes-heading', 'category-pills',
    'cat-all-btn', 'cat-essentials-btn', 'cat-services-btn', 'cat-support-btn',
    'cat-technical-btn', 'codes-container', 'offers-section', 'offers-heading',
    'offers-container', 'empty-state', 'empty-title', 'empty-hint',
    'search-other-ops-btn', 'reset-filters-btn',
    'install-dialog', 'install-dialog-title', 'install-dialog-close',
    'install-ready-text', 'install-steps-text', 'install-got-it-btn',
    'offer-dialog', 'offer-dialog-operator', 'offer-dialog-title',
    'offer-dialog-close', 'offer-dialog-body',
    'manage-dialog', 'manage-dialog-title', 'manage-dialog-close',
    'mtab-sync', 'mtab-offers', 'mtab-codes',
    'manage-panel-sync', 'manage-panel-offers', 'manage-panel-codes',
    'sync-version-line', 'sync-status-line', 'manage-sync-btn',
    'feed-url-form', 'feed-url-label', 'feed-url-input', 'feed-url-save-btn',
    'theme-label', 'theme-control', 'theme-system-btn', 'theme-light-btn', 'theme-dark-btn',
    'export-json-btn', 'import-json-label', 'import-json-input', 'reset-overrides-btn',
    'import-feedback', 'manage-offers-operator', 'add-offer-btn', 'offer-form',
    'manage-offers-list', 'manage-codes-operator', 'add-code-btn', 'code-form',
    'manage-codes-list',
  ];
  for (const id of ids) {
    els[id] = document.getElementById(id);
  }
}

function safeStorageGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key, val) {
  try {
    localStorage.setItem(key, val);
  } catch {
    // Ignore storage quota/privacy restrictions
  }
}

function safeStorageRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage restrictions
  }
}

function applyLanguage(lang) {
  state.lang = lang;
  document.documentElement.lang = lang;
  document.documentElement.dir = getDirection(lang);
  safeStorageSet(STORAGE_KEYS.lang, lang);

  document.title = `${t(lang, 'appTitle')} — ${t(lang, 'appSubtitle')}`;
  els['app-title'].textContent = t(lang, 'appTitle');
  els['app-subtitle'].textContent = t(lang, 'appSubtitle');
  els['install-app-label'].textContent = t(lang, 'installApp');
  els['install-app-btn'].setAttribute('aria-label', t(lang, 'installDialogTitle'));
  els['install-app-btn'].setAttribute('title', t(lang, 'installDialogTitle'));
  els['install-dialog-title'].textContent = t(lang, 'installDialogTitle');
  els['install-dialog-close'].setAttribute('aria-label', t(lang, 'close'));
  els['install-ready-text'].textContent = t(lang, 'installReadyText');
  els['install-steps-text'].textContent = t(lang, isIos() ? 'installIosSteps' : 'installGenericSteps');
  els['install-got-it-btn'].textContent = t(lang, 'installGotIt');
  els['open-manage-btn'].setAttribute('aria-label', t(lang, 'manageCatalog'));
  els['open-manage-btn'].setAttribute('title', t(lang, 'manageCatalog'));
  els['search-input'].placeholder = t(lang, 'searchPlaceholder');
  els['search-all-label'].textContent = t(lang, 'searchAllOperators');
  els['sec-all-btn'].textContent = t(lang, 'sectionAll');
  els['sec-codes-btn'].textContent = t(lang, 'sectionCodes');
  els['sec-offers-btn'].textContent = t(lang, 'sectionOffers');
  els['codes-heading'].textContent = t(lang, 'codesHeading');
  els['offers-heading'].textContent = t(lang, 'offersHeading');
  els['cat-all-btn'].textContent = t(lang, 'catAll');
  els['cat-essentials-btn'].textContent = t(lang, 'catEssentials');
  els['cat-services-btn'].textContent = t(lang, 'catServices');
  els['cat-support-btn'].textContent = t(lang, 'catSupport');
  els['cat-technical-btn'].textContent = t(lang, 'catTechnical');
  els['empty-title'].textContent = t(lang, state.loaded ? 'emptyTitle' : 'loadErrorTitle');
  els['empty-hint'].textContent = t(lang, state.loaded ? 'emptyHint' : 'loadErrorHint');
  els['reset-filters-btn'].textContent = t(lang, 'resetFilters');
  els['offline-banner'].textContent = t(lang, 'offlineNotice');
  els['quick-sync-btn'].textContent = t(lang, 'checkUpdates');
  els['offer-dialog-close'].setAttribute('aria-label', t(lang, 'close'));
  els['manage-dialog-title'].textContent = t(lang, 'manageCatalog');
  els['manage-dialog-close'].setAttribute('aria-label', t(lang, 'close'));
  els['mtab-sync'].textContent = t(lang, 'manageTabSync');
  els['mtab-offers'].textContent = t(lang, 'manageTabOffers');
  els['mtab-codes'].textContent = t(lang, 'manageTabCodes');
  els['manage-sync-btn'].textContent = t(lang, 'checkUpdates');
  els['feed-url-label'].textContent = t(lang, 'feedUrlLabel');
  els['feed-url-save-btn'].textContent = t(lang, 'feedUrlSave');
  els['theme-label'].textContent = t(lang, 'themeLabel');
  els['theme-system-btn'].textContent = t(lang, 'themeSystem');
  els['theme-light-btn'].textContent = t(lang, 'themeLight');
  els['theme-dark-btn'].textContent = t(lang, 'themeDark');
  els['export-json-btn'].textContent = t(lang, 'exportJson');
  els['import-json-label'].textContent = t(lang, 'importJson');
  els['reset-overrides-btn'].textContent = t(lang, 'resetOverrides');
  els['add-offer-btn'].textContent = t(lang, 'addOfferBtn');
  els['add-code-btn'].textContent = t(lang, 'addCodeBtn');

  for (const btn of document.querySelectorAll('.lang-btn')) {
    const active = btn.dataset.lang === lang;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
}

function applyThemePreference(pref) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (pref === 'light' || pref === 'dark') {
    safeStorageSet(STORAGE_KEYS.theme, pref);
    if (meta) meta.content = pref;
  } else {
    safeStorageRemove(STORAGE_KEYS.theme);
    if (meta) meta.content = 'light dark';
  }
  syncThemeControlUI();
}

function syncThemeControlUI() {
  const saved = safeStorageGet(STORAGE_KEYS.theme);
  const current = saved === 'light' || saved === 'dark' ? saved : 'system';
  for (const btn of els['theme-control'].querySelectorAll('.seg-btn')) {
    const active = btn.dataset.theme === current;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  }
}

function syncFilterPillsUI() {
  for (const pill of els['section-pills'].querySelectorAll('.pill')) {
    const active = pill.dataset.section === state.section;
    pill.classList.toggle('active', active);
    pill.setAttribute('aria-pressed', String(active));
  }
  for (const pill of els['category-pills'].querySelectorAll('.pill')) {
    const active = pill.dataset.category === state.codeCategory;
    pill.classList.toggle('active', active);
    pill.setAttribute('aria-pressed', String(active));
  }
  els['category-pills'].hidden = state.section === 'offers';
}

function updateOperatorAccent(operator) {
  if (operator?.brandColor) {
    document.documentElement.style.setProperty('--op-color', operator.brandColor);
  }
}

function updateOfflineUI() {
  els['offline-banner'].hidden = navigator.onLine;
}

function renderAll() {
  if (!state.loaded) return;

  const { mergedCatalog, syncMeta, feedUrl } = store.getState();
  const operatorMap = new Map(mergedCatalog.operators.map((op) => [op.id, op]));
  const activeOp = operatorMap.get(state.activeOperatorId) || mergedCatalog.operators[0];
  state.activeOperatorId = activeOp.id;

  updateOperatorAccent(activeOp);
  syncFilterPillsUI();

  renderOperatorTabs(
    els['operator-tabs'],
    mergedCatalog.operators,
    state.activeOperatorId,
    state.lang,
    (opId) => {
      state.activeOperatorId = opId;
      state.manageOperatorId = opId;
      renderAll();
    }
  );

  const effectiveOpId = state.searchAll && state.query.trim() ? 'all' : state.activeOperatorId;
  const showOperatorBadge = effectiveOpId === 'all';

  renderOperatorSummary(els['operator-summary'], showOperatorBadge ? null : activeOp, state.lang);

  const filtered = filterCatalog(mergedCatalog, {
    operatorId: effectiveOpId,
    query: state.query,
    section: state.section,
    codeCategory: state.codeCategory,
  });

  const totalCount = filtered.codes.length + filtered.offers.length;
  els['results-count'].textContent = t(state.lang, 'resultsCount', { count: totalCount });
  els['catalog-freshness'].textContent = t(state.lang, 'lastUpdatedLabel', {
    date: mergedCatalog.updatedAt,
  });

  const showCodes = (state.section === 'all' || state.section === 'codes') && filtered.codes.length > 0;
  const showOffers = (state.section === 'all' || state.section === 'offers') && filtered.offers.length > 0;

  els['codes-section'].hidden = !showCodes;
  els['offers-section'].hidden = !showOffers;
  els['empty-state'].hidden = totalCount > 0;
  els['reset-filters-btn'].hidden = totalCount > 0;

  const searchOtherBtn = els['search-other-ops-btn'];
  if (totalCount === 0 && state.query.trim() && !showOperatorBadge) {
    const cross = filterCatalog(mergedCatalog, {
      operatorId: 'all',
      query: state.query,
      section: state.section,
      codeCategory: state.codeCategory,
    });
    const otherTotal = cross.codes.length + cross.offers.length;
    if (otherTotal > 0) {
      searchOtherBtn.textContent = t(state.lang, 'searchOtherNetworks', { count: otherTotal });
      searchOtherBtn.hidden = false;
    } else {
      searchOtherBtn.hidden = true;
    }
  } else {
    searchOtherBtn.hidden = true;
  }

  renderCodeGroups(els['codes-container'], filtered.codes, operatorMap, state.lang, showOperatorBadge);
  renderOfferList(
    els['offers-container'],
    filtered.offers,
    operatorMap,
    state.lang,
    showOperatorBadge,
    (offer) => openOfferModal(offer, operatorMap.get(offer.operatorId))
  );

  els['sync-version-line'].textContent = `v${mergedCatalog.version} · ${mergedCatalog.updatedAt}`;
  els['feed-url-input'].value = feedUrl;
  if (syncMeta.status === 'updated') {
    els['sync-status-line'].textContent = t(state.lang, 'statusUpdated');
  } else if (syncMeta.status === 'up-to-date') {
    els['sync-status-line'].textContent = t(state.lang, 'statusUpToDate');
  } else if (syncMeta.status === 'error') {
    els['sync-status-line'].textContent = t(state.lang, 'statusSyncError', { error: syncMeta.error || 'network' });
  } else {
    els['sync-status-line'].textContent = t(state.lang, 'lastUpdatedLabel', { date: mergedCatalog.updatedAt });
  }

  populateOperatorSelects(mergedCatalog.operators);
  renderManageLists(mergedCatalog);
}

function openOfferModal(offer, operator) {
  if (operator?.brandColor) {
    els['offer-dialog'].style.setProperty('--op-color', operator.brandColor);
  }
  renderOfferDetail(
    els['offer-dialog-body'],
    els['offer-dialog-operator'],
    els['offer-dialog-title'],
    offer,
    operator,
    state.lang
  );
  els['offer-dialog'].showModal();
}

function populateOperatorSelects(operators) {
  for (const select of [els['manage-offers-operator'], els['manage-codes-operator']]) {
    const opts = operators.map((op) => {
      const opt = document.createElement('option');
      opt.value = op.id;
      opt.textContent = pickLocalized(op.name, state.lang);
      if (op.id === state.manageOperatorId) opt.selected = true;
      return opt;
    });
    select.replaceChildren(...opts);
  }
}

function renderManageLists(catalog) {
  const opOffers = catalog.offers.filter(
    (o) => o.operatorId === state.manageOperatorId && o.status !== 'archived'
  );
  renderManagerList(
    els['manage-offers-list'],
    opOffers,
    'offer',
    state.lang,
    (offer) => openOfferEditor(offer),
    (id) => {
      store.hideOffer(id);
      renderAll();
    }
  );

  const opCodes = catalog.codes.filter((c) => c.operatorId === state.manageOperatorId);
  renderManagerList(
    els['manage-codes-list'],
    opCodes,
    'code',
    state.lang,
    (code) => openCodeEditor(code),
    (id) => {
      store.hideCode(id);
      renderAll();
    }
  );
}

function makeField(labelText, inputEl) {
  const wrap = document.createElement('div');
  wrap.className = 'field-group';
  const label = document.createElement('label');
  label.textContent = labelText;
  label.append(inputEl);
  wrap.append(label);
  return wrap;
}

function makeInput(name, value = '', { type = 'text', required = false, dir, placeholder } = {}) {
  const input = document.createElement('input');
  input.name = name;
  input.type = type;
  input.value = value ?? '';
  if (required) input.required = true;
  if (dir) input.dir = dir;
  if (placeholder) input.placeholder = placeholder;
  return input;
}

function makeLocalizedObject(existing, newValue, lang) {
  const text = String(newValue || '').trim();
  if (existing && typeof existing === 'object') {
    return {
      ar: existing.ar || text,
      fr: existing.fr || text,
      en: existing.en || text,
      [lang]: text,
    };
  }
  return { ar: text, fr: text, en: text };
}

function openOfferEditor(existing = null) {
  state.editingOfferId = existing ? existing.id : null;
  const form = els['offer-form'];
  form.hidden = false;

  const lang = state.lang;
  const grid = document.createElement('div');
  grid.className = 'form-grid';

  const statusSel = document.createElement('select');
  statusSel.name = 'status';
  for (const [val, labelKey] of [['active', 'statusActive'], ['promo', 'statusPromo']]) {
    const opt = document.createElement('option');
    opt.value = val;
    opt.textContent = t(lang, labelKey);
    if ((existing?.status || 'active') === val) opt.selected = true;
    statusSel.append(opt);
  }

  grid.append(
    makeField(t(lang, 'formFamily'), makeInput('family', existing?.family || '', { required: true })),
    makeField(t(lang, 'formName'), makeInput('name', pickLocalized(existing?.name, lang), { required: true })),
    makeField(t(lang, 'formPriceDa'), makeInput('priceDa', existing ? String(existing.priceDa) : '', { type: 'number', required: true })),
    makeField(t(lang, 'formValidity'), makeInput('validity', pickLocalized(existing?.validity, lang), { required: true })),
    makeField(t(lang, 'formData'), makeInput('data', pickLocalized(existing?.data, lang), { required: true })),
    makeField(t(lang, 'formCalls'), makeInput('calls', pickLocalized(existing?.calls, lang), { required: true })),
    makeField(t(lang, 'formSms'), makeInput('sms', pickLocalized(existing?.sms, lang) || '-')),
    makeField(t(lang, 'formBonuses'), makeInput('bonuses', pickLocalized(existing?.bonuses, lang) || '-')),
    makeField(t(lang, 'formActivationCode'), makeInput('activationCode', existing?.activationCode || '', { required: true, dir: 'ltr' })),
    makeField(t(lang, 'formActivationSteps'), makeInput('activationSteps', pickLocalized(existing?.activationSteps, lang), { required: true })),
    makeField(t(lang, 'formEligibility'), makeInput('eligibility', pickLocalized(existing?.eligibility, lang) || '-')),
    makeField(t(lang, 'formStatus'), statusSel)
  );

  const hint = document.createElement('p');
  hint.className = 'muted-text';
  hint.textContent = t(lang, 'formHintLang');

  const actions = document.createElement('div');
  actions.className = 'action-row';
  const saveBtn = document.createElement('button');
  saveBtn.type = 'submit';
  saveBtn.className = 'primary-btn';
  saveBtn.textContent = t(lang, 'saveBtn');

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'secondary-btn';
  cancelBtn.textContent = t(lang, 'cancelBtn');
  cancelBtn.addEventListener('click', () => {
    form.hidden = true;
    state.editingOfferId = null;
  });

  actions.append(saveBtn, cancelBtn);
  form.replaceChildren(grid, hint, actions);

  form.onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const today = new Date().toISOString().slice(0, 10);
    const id = existing ? existing.id : `custom-offer-${Date.now()}`;
    const entry = {
      id,
      operatorId: existing ? existing.operatorId : state.manageOperatorId,
      family: String(fd.get('family') || '').trim(),
      name: makeLocalizedObject(existing?.name, fd.get('name'), lang),
      priceDa: Math.max(0, Number(fd.get('priceDa')) || 0),
      validity: makeLocalizedObject(existing?.validity, fd.get('validity'), lang),
      data: makeLocalizedObject(existing?.data, fd.get('data'), lang),
      calls: makeLocalizedObject(existing?.calls, fd.get('calls'), lang),
      sms: makeLocalizedObject(existing?.sms, fd.get('sms') || '-', lang),
      bonuses: makeLocalizedObject(existing?.bonuses, fd.get('bonuses') || '-', lang),
      activationCode: String(fd.get('activationCode') || '').trim(),
      activationSteps: makeLocalizedObject(existing?.activationSteps, fd.get('activationSteps'), lang),
      eligibility: makeLocalizedObject(existing?.eligibility, fd.get('eligibility') || '-', lang),
      status: String(fd.get('status') || 'active'),
      lastVerified: today,
    };
    store.saveOffer(entry, !existing);
    form.hidden = true;
    state.editingOfferId = null;
    renderAll();
  };
}

function openCodeEditor(existing = null) {
  state.editingCodeId = existing ? existing.id : null;
  const form = els['code-form'];
  form.hidden = false;

  const lang = state.lang;
  const grid = document.createElement('div');
  grid.className = 'form-grid';

  const catSel = document.createElement('select');
  catSel.name = 'category';
  for (const [val, key] of [
    ['essentials', 'catEssentials'],
    ['services', 'catServices'],
    ['support', 'catSupport'],
    ['technical', 'catTechnical'],
  ]) {
    const opt = document.createElement('option');
    opt.value = val;
    opt.textContent = t(lang, key);
    if ((existing?.category || 'essentials') === val) opt.selected = true;
    catSel.append(opt);
  }

  grid.append(
    makeField(t(lang, 'formCodeValue'), makeInput('code', existing?.code || '', { required: true, dir: 'ltr' })),
    makeField(t(lang, 'formCodeCategory'), catSel),
    makeField(t(lang, 'formCodeTitle'), makeInput('title', pickLocalized(existing?.title, lang), { required: true })),
    makeField(t(lang, 'formCodeDesc'), makeInput('description', pickLocalized(existing?.description, lang), { required: true })),
    makeField(t(lang, 'formCodeFee'), makeInput('fee', pickLocalized(existing?.fee, lang), { placeholder: 'Free / 5 DA' }))
  );

  const actions = document.createElement('div');
  actions.className = 'action-row';
  const saveBtn = document.createElement('button');
  saveBtn.type = 'submit';
  saveBtn.className = 'primary-btn';
  saveBtn.textContent = t(lang, 'saveBtn');

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'secondary-btn';
  cancelBtn.textContent = t(lang, 'cancelBtn');
  cancelBtn.addEventListener('click', () => {
    form.hidden = true;
    state.editingCodeId = null;
  });

  actions.append(saveBtn, cancelBtn);
  form.replaceChildren(grid, actions);

  form.onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const id = existing ? existing.id : `custom-code-${Date.now()}`;
    const codeVal = String(fd.get('code') || '').trim();
    const entry = {
      id,
      operatorId: existing ? existing.operatorId : state.manageOperatorId,
      category: String(fd.get('category') || 'essentials'),
      code: codeVal,
      title: makeLocalizedObject(existing?.title, fd.get('title'), lang),
      description: makeLocalizedObject(existing?.description, fd.get('description'), lang),
      fee: makeLocalizedObject(existing?.fee, fd.get('fee') || '-', lang),
      tags: Array.isArray(existing?.tags) && existing.tags.length ? existing.tags : [codeVal],
    };
    store.saveCode(entry, !existing);
    form.hidden = true;
    state.editingCodeId = null;
    renderAll();
  };
}

async function runRemoteSync({ manual = true, showFeedbackBanner = true } = {}) {
  if (!state.loaded) return;
  els['quick-sync-btn'].textContent = t(state.lang, 'checkingUpdates');
  els['manage-sync-btn'].textContent = t(state.lang, 'checkingUpdates');
  els['quick-sync-btn'].disabled = true;
  els['manage-sync-btn'].disabled = true;

  const result = await store.syncRemote(undefined, { manual });

  els['quick-sync-btn'].disabled = false;
  els['manage-sync-btn'].disabled = false;
  els['quick-sync-btn'].textContent = t(state.lang, 'checkUpdates');
  els['manage-sync-btn'].textContent = t(state.lang, 'checkUpdates');

  renderAll();

  if (showFeedbackBanner && result.status === 'updated') {
    els['update-banner'].textContent = t(state.lang, 'catalogUpdatedBanner', {
      version: result.catalog.version,
      date: result.catalog.updatedAt,
    });
    els['update-banner'].hidden = false;
    clearTimeout(bannerHideTimer);
    bannerHideTimer = setTimeout(() => {
      els['update-banner'].hidden = true;
    }, 6000);
  }
}

function setupDialogLightDismissFallback() {
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.addEventListener('close', () => {
      dialog.returnValue = '';
    });
  }

  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const isOutside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = isOutside(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && isOutside(e, dialog)) {
          dialog.close();
        }
      });
    }
  }
}

function wireEvents() {
  for (const btn of document.querySelectorAll('.lang-btn')) {
    btn.addEventListener('click', () => {
      applyLanguage(btn.dataset.lang);
      renderAll();
    });
  }

  els['search-input'].addEventListener('input', (e) => {
    state.query = e.target.value;
    renderAll();
  });

  els['search-all-toggle'].addEventListener('change', (e) => {
    state.searchAll = e.target.checked;
    renderAll();
  });

  els['section-pills'].addEventListener('click', (e) => {
    const btn = e.target.closest('[data-section]');
    if (!btn) return;
    state.section = btn.dataset.section;
    renderAll();
  });

  els['category-pills'].addEventListener('click', (e) => {
    const btn = e.target.closest('[data-category]');
    if (!btn) return;
    state.codeCategory = btn.dataset.category;
    renderAll();
  });

  els['search-other-ops-btn'].addEventListener('click', () => {
    state.searchAll = true;
    els['search-all-toggle'].checked = true;
    renderAll();
  });

  els['reset-filters-btn'].addEventListener('click', () => {
    state.query = '';
    state.searchAll = false;
    state.section = 'all';
    state.codeCategory = 'all';
    els['search-input'].value = '';
    els['search-all-toggle'].checked = false;
    renderAll();
  });

  els['quick-sync-btn'].addEventListener('click', () => runRemoteSync({ manual: true, showFeedbackBanner: true }));
  els['manage-sync-btn'].addEventListener('click', () => runRemoteSync({ manual: true, showFeedbackBanner: true }));

  els['open-manage-btn'].addEventListener('click', () => {
    if (!state.loaded) return;
    state.manageOperatorId = state.activeOperatorId;
    els['import-feedback'].textContent = '';
    els['offer-form'].hidden = true;
    els['code-form'].hidden = true;
    syncThemeControlUI();
    renderAll();
    els['manage-dialog'].showModal();
  });

  for (const tabBtn of document.querySelectorAll('.manage-tab')) {
    tabBtn.addEventListener('click', () => {
      state.manageTab = tabBtn.dataset.manageTab;
      for (const b of document.querySelectorAll('.manage-tab')) {
        const active = b === tabBtn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      }
      els['manage-panel-sync'].hidden = state.manageTab !== 'sync';
      els['manage-panel-offers'].hidden = state.manageTab !== 'offers';
      els['manage-panel-codes'].hidden = state.manageTab !== 'codes';
    });
  }

  els['feed-url-form'].addEventListener('submit', (e) => {
    e.preventDefault();
    const rawUrl = els['feed-url-input'].value.trim();
    if (!isValidFeedUrl(rawUrl)) {
      els['import-feedback'].textContent = t(state.lang, 'feedUrlInvalid');
      return;
    }
    els['import-feedback'].textContent = '';
    store.setFeedUrl(rawUrl);
    runRemoteSync({ manual: true, showFeedbackBanner: true });
  });

  els['theme-control'].addEventListener('click', (e) => {
    const btn = e.target.closest('[data-theme]');
    if (!btn) return;
    applyThemePreference(btn.dataset.theme);
  });

  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEYS.theme) {
      const meta = document.querySelector('meta[name="color-scheme"]');
      if (meta) meta.content = e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : 'light dark';
      syncThemeControlUI();
    }
  });

  els['export-json-btn'].addEventListener('click', () => {
    const json = store.exportCatalogJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'catalog.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  els['import-json-input'].addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = store.importCatalog(text);
      if (res.ok) {
        els['import-feedback'].textContent = t(state.lang, 'importSuccess', {
          offers: res.catalog.offers.length,
          codes: res.catalog.codes.length,
        });
        renderAll();
      } else {
        els['import-feedback'].textContent = t(state.lang, 'importError', { error: res.error });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      els['import-feedback'].textContent = t(state.lang, 'importError', { error: msg });
    }
    e.target.value = '';
  });

  els['reset-overrides-btn'].addEventListener('click', () => {
    if (!window.confirm(t(state.lang, 'resetConfirm'))) return;
    store.resetLocalOverrides();
    els['import-feedback'].textContent = '';
    renderAll();
  });

  els['manage-offers-operator'].addEventListener('change', (e) => {
    state.manageOperatorId = e.target.value;
    els['offer-form'].hidden = true;
    renderAll();
  });

  els['manage-codes-operator'].addEventListener('change', (e) => {
    state.manageOperatorId = e.target.value;
    els['code-form'].hidden = true;
    renderAll();
  });

  els['add-offer-btn'].addEventListener('click', () => openOfferEditor(null));
  els['add-code-btn'].addEventListener('click', () => openCodeEditor(null));

  window.addEventListener('online', () => {
    updateOfflineUI();
    runRemoteSync({ manual: false, showFeedbackBanner: false });
  });
  window.addEventListener('offline', updateOfflineUI);
}

function isStandalone() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

function isIos() {
  const ua = window.navigator.userAgent || '';
  return (
    /iphone|ipad|ipod/i.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1)
  );
}

function setupInstallPrompt() {
  const btn = els['install-app-btn'];
  if (!btn) return;

  btn.hidden = isStandalone();

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (!isStandalone()) {
      btn.hidden = false;
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    btn.hidden = true;
  });

  btn.addEventListener('click', async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      try {
        const choice = await deferredInstallPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          btn.hidden = true;
        }
      } catch {
        // Ignore dismissed prompt errors
      }
      deferredInstallPrompt = null;
      return;
    }
    els['install-steps-text'].textContent = t(
      state.lang,
      isIos() ? 'installIosSteps' : 'installGenericSteps'
    );
    els['install-dialog'].showModal();
  });
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // Non-fatal if SW registration fails in restricted context
      });
    });
  }
}

async function init() {
  cacheElements();
  setupDialogLightDismissFallback();
  wireEvents();
  setupInstallPrompt();
  registerServiceWorker();

  const initialLang = detectInitialLang(safeStorageGet(STORAGE_KEYS.lang), navigator.language);
  applyLanguage(initialLang);
  syncThemeControlUI();
  updateOfflineUI();

  try {
    const response = await fetch(DEFAULT_FEED_URL);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const bundledCatalog = await response.json();
    store.loadInitial(bundledCatalog);
    state.loaded = true;
  } catch {
    const cached = store.loadFromCacheOnly();
    if (cached) {
      state.loaded = true;
    } else {
      els['codes-section'].hidden = true;
      els['offers-section'].hidden = true;
      els['empty-state'].hidden = false;
      els['search-other-ops-btn'].hidden = true;
      els['reset-filters-btn'].hidden = true;
      els['empty-title'].textContent = t(state.lang, 'loadErrorTitle');
      els['empty-hint'].textContent = t(state.lang, 'loadErrorHint');
      return;
    }
  }

  applyLanguage(state.lang);
  renderAll();

  if (navigator.onLine) {
    runRemoteSync({ manual: false, showFeedbackBanner: true });
  }
}

init();
