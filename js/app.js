import { createCatalogStore, isValidFeedUrl, STORAGE_KEYS } from './store.js';
import { filterCatalog } from './search.js';
import { detectInitialLang, getDirection, pickLocalized, t } from './i18n.js';
import {
  CREDITS_STORAGE_KEY,
  NOTES_STORAGE_KEY,
  filterCredits,
  loadCredits,
  summarizeCredits,
  toggleCreditPaid,
  validateCreditEntry,
} from './credits.js';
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
  activeView: 'sim',
  activeOperatorId: 'mobilis',
  query: '',
  searchAll: false,
  section: 'all',
  codeCategory: 'all',
  priceFilter: 'all',
  manageTab: 'sync',
  manageOperatorId: 'mobilis',
  editingOfferId: null,
  editingCodeId: null,
  credits: [],
  creditFilter: 'all',
  creditQuery: '',
  editingCreditId: null,
  notes: [],
  loaded: false,
};

const store = createCatalogStore({ defaultFeedUrl: DEFAULT_FEED_URL });
const els = {};
let bannerHideTimer = null;
let deferredInstallPrompt = null;

function cacheElements() {
  const ids = [
    'app-title', 'app-subtitle', 'install-app-btn', 'install-app-label',
    'open-manage-btn', 'main-tabs', 'nav-sim-label', 'nav-credits-label',
    'nav-credits-badge', 'nav-notes-label', 'nav-calc-label',
    'operator-tabs-wrap', 'operator-tabs',
    'view-sim', 'view-credits', 'view-notes', 'view-calc',
    'offline-banner', 'update-banner', 'search-input', 'search-all-toggle',
    'search-all-label', 'section-pills', 'sec-all-btn', 'sec-codes-btn',
    'sec-offers-btn', 'results-count', 'catalog-freshness', 'quick-sync-btn',
    'operator-summary', 'codes-section', 'codes-heading', 'category-pills',
    'cat-all-btn', 'cat-essentials-btn', 'cat-services-btn', 'cat-support-btn',
    'cat-technical-btn', 'codes-container', 'offers-section', 'offers-heading',
    'price-pills', 'price-all-btn', 'price-le-300-btn', 'price-ge-3000-btn',
    'offers-container', 'empty-state', 'empty-title', 'empty-hint',
    'search-other-ops-btn', 'reset-filters-btn',
    'credits-heading', 'credits-subtitle', 'add-credit-btn',
    'credits-unpaid-label', 'credits-unpaid-total', 'credits-paid-label',
    'credits-paid-total', 'credits-open-label', 'credits-open-count',
    'credits-search-input', 'credits-filter-pills',
    'cr-filter-all', 'cr-filter-unpaid', 'cr-filter-paid',
    'credits-list', 'credits-export-btn', 'credits-import-label',
    'credits-import-input', 'credits-feedback',
    'credit-dialog', 'credit-dialog-title', 'credit-dialog-close',
    'credit-form', 'credit-customer-label', 'credit-customer-input',
    'credit-phone-label', 'credit-phone-input', 'credit-amount-label',
    'credit-amount-input', 'credit-date-label', 'credit-date-input',
    'credit-note-label', 'credit-note-input', 'credit-status-label',
    'credit-status-select', 'credit-opt-unpaid', 'credit-opt-paid',
    'credit-form-error', 'credit-save-btn', 'credit-cancel-btn',
    'fab-add-credit', 'credit-customers-datalist', 'credit-quick-amounts',
    'notes-heading', 'notes-subtitle', 'notes-clear-done-btn',
    'notes-form', 'notes-input', 'notes-add-btn', 'notes-list',
    'calc-heading', 'calc-subtitle', 'calc-reset-btn',
    'calc-mode-keypad-btn', 'calc-mode-change-btn',
    'calc-panel-keypad', 'calc-panel-change',
    'calc-expr', 'calc-display', 'calc-keypad-bills', 'calc-keypad',
    'calc-paid-with-label', 'calc-paid-bills',
    'calc-total-label', 'calc-total-input', 'calc-paid-label',
    'calc-paid-input', 'calc-result-box', 'calc-result-label',
    'calc-result-value', 'calc-quick-label', 'calc-tally-grid',
    'toast-region',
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
  els['nav-sim-label'].textContent = t(lang, 'navSim');
  els['nav-credits-label'].textContent = t(lang, 'navCredits');
  els['nav-notes-label'].textContent = t(lang, 'navNotes');
  els['nav-calc-label'].textContent = t(lang, 'navCalc');
  els['install-app-label'].textContent = t(lang, 'installApp');
  els['install-app-btn'].setAttribute('aria-label', t(lang, 'installDialogTitle'));
  els['install-app-btn'].setAttribute('title', t(lang, 'installDialogTitle'));
  els['install-dialog-title'].textContent = t(lang, 'installDialogTitle');
  els['install-dialog-close'].setAttribute('aria-label', t(lang, 'close'));
  els['install-ready-text'].textContent = t(lang, 'installReadyText');
  els['install-steps-text'].textContent = t(lang, isIos() ? 'installIosSteps' : 'installGenericSteps');
  els['install-got-it-btn'].textContent = t(lang, 'installGotIt');
  els['credits-heading'].textContent = t(lang, 'creditsHeading');
  els['credits-subtitle'].textContent = t(lang, 'creditsSubtitle');
  els['add-credit-btn'].textContent = t(lang, 'creditsAddBtn');
  els['credits-unpaid-label'].textContent = t(lang, 'creditsUnpaidTotal');
  els['credits-paid-label'].textContent = t(lang, 'creditsPaidTotal');
  els['credits-open-label'].textContent = t(lang, 'creditsOpenClients');
  els['credits-search-input'].placeholder = t(lang, 'creditsSearchPlaceholder');
  els['cr-filter-all'].textContent = t(lang, 'creditsFilterAll');
  els['cr-filter-unpaid'].textContent = t(lang, 'creditsFilterUnpaid');
  els['cr-filter-paid'].textContent = t(lang, 'creditsFilterPaid');
  els['credits-export-btn'].textContent = t(lang, 'creditsExportBtn');
  els['credits-import-label'].textContent = t(lang, 'creditsImportBtn');
  els['credit-dialog-title'].textContent = t(lang, 'creditsAddBtn').replace(/^\+\s*/, '');
  els['credit-dialog-close'].setAttribute('aria-label', t(lang, 'close'));
  els['credit-customer-label'].textContent = t(lang, 'creditsCustomerLabel');
  els['credit-phone-label'].textContent = t(lang, 'creditsPhoneLabel');
  els['credit-amount-label'].textContent = t(lang, 'creditsAmountLabel');
  els['credit-date-label'].textContent = t(lang, 'creditsDateLabel');
  els['credit-note-label'].textContent = t(lang, 'creditsNoteLabel');
  els['credit-status-label'].textContent = t(lang, 'creditsStatusLabel');
  els['credit-opt-unpaid'].textContent = t(lang, 'creditsStatusUnpaid');
  els['credit-opt-paid'].textContent = t(lang, 'creditsStatusPaid');
  els['credit-save-btn'].textContent = t(lang, 'saveBtn');
  els['credit-cancel-btn'].textContent = t(lang, 'cancelBtn');
  els['notes-heading'].textContent = t(lang, 'notesHeading');
  els['notes-subtitle'].textContent = t(lang, 'notesSubtitle');
  els['notes-input'].placeholder = t(lang, 'notesPlaceholder');
  els['notes-add-btn'].textContent = t(lang, 'notesAddBtn');
  els['notes-clear-done-btn'].textContent = t(lang, 'notesClearDone');
  els['calc-heading'].textContent = t(lang, 'calcHeading');
  els['calc-subtitle'].textContent = t(lang, 'calcSubtitle');
  els['calc-mode-keypad-btn'].textContent = t(lang, 'calcModeKeypad');
  els['calc-mode-change-btn'].textContent = t(lang, 'calcModeChange');
  els['calc-paid-with-label'].textContent = t(lang, 'calcPaidWith');
  els['calc-reset-btn'].textContent = t(lang, 'calcResetBtn');
  els['calc-total-label'].textContent = t(lang, 'calcTotalLabel');
  els['calc-paid-label'].textContent = t(lang, 'calcPaidLabel');
  els['calc-quick-label'].textContent = t(lang, 'calcQuickTallyLabel');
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
  els['price-pills'].setAttribute('aria-label', t(lang, 'priceFilterLabel'));
  els['price-all-btn'].textContent = t(lang, 'priceAll');
  els['price-le-300-btn'].textContent = t(lang, 'priceLe300');
  els['price-ge-3000-btn'].textContent = t(lang, 'priceGe3000');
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
  for (const pill of els['price-pills'].querySelectorAll('.pill')) {
    const active = pill.dataset.price === state.priceFilter;
    pill.classList.toggle('active', active);
    pill.setAttribute('aria-pressed', String(active));
  }
  els['category-pills'].hidden = state.section === 'offers' || state.priceFilter !== 'all';
  els['price-pills'].hidden = state.section === 'codes';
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
      if (state.searchAll) {
        state.searchAll = false;
        els['search-all-toggle'].checked = false;
      }
      renderAll();
    }
  );

  const effectiveOpId = state.searchAll ? 'all' : state.activeOperatorId;
  const showOperatorBadge = effectiveOpId === 'all';

  renderOperatorSummary(els['operator-summary'], showOperatorBadge ? null : activeOp, state.lang);

  const filtered = filterCatalog(mergedCatalog, {
    operatorId: effectiveOpId,
    query: state.query,
    section: state.section,
    codeCategory: state.codeCategory,
    priceFilter: state.priceFilter,
  });

  const totalCount = filtered.codes.length + filtered.offers.length;
  els['results-count'].textContent = t(state.lang, 'resultsCount', { count: totalCount });
  els['catalog-freshness'].textContent = t(state.lang, 'lastUpdatedLabel', {
    date: mergedCatalog.updatedAt,
  });

  const showCodes =
    (state.section === 'all' || state.section === 'codes') &&
    state.priceFilter === 'all' &&
    filtered.codes.length > 0;
  const showOffers =
    (state.section === 'all' || state.section === 'offers') &&
    filtered.offers.length > 0;

  els['codes-section'].hidden = !showCodes;
  els['offers-section'].hidden = !showOffers;
  els['empty-state'].hidden = totalCount > 0;
  els['reset-filters-btn'].hidden = totalCount > 0;

  const searchOtherBtn = els['search-other-ops-btn'];
  if (totalCount === 0 && (state.query.trim() || state.priceFilter !== 'all') && !showOperatorBadge) {
    const cross = filterCatalog(mergedCatalog, {
      operatorId: 'all',
      query: state.query,
      section: state.section,
      codeCategory: state.codeCategory,
      priceFilter: state.priceFilter,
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
      renderCredits();
      renderNotes();
      updateCalcDisplay();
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
    if (state.section === 'offers') {
      state.searchAll = true;
      els['search-all-toggle'].checked = true;
    }
    renderAll();
  });

  els['category-pills'].addEventListener('click', (e) => {
    const btn = e.target.closest('[data-category]');
    if (!btn) return;
    state.codeCategory = btn.dataset.category;
    renderAll();
  });

  els['price-pills'].addEventListener('click', (e) => {
    const btn = e.target.closest('[data-price]');
    if (!btn) return;
    state.priceFilter = btn.dataset.price;
    if (state.priceFilter !== 'all') {
      state.searchAll = true;
      els['search-all-toggle'].checked = true;
      if (state.section === 'codes') state.section = 'offers';
    }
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
    state.priceFilter = 'all';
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

function showToast(message) {
  const region = els['toast-region'];
  if (!region || !message) return;
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  region.replaceChildren(toast);
  setTimeout(() => {
    toast.classList.add('is-leaving');
    setTimeout(() => toast.remove(), 200);
  }, 2200);
}

function setActiveView(view) {
  state.activeView = view;
  for (const btn of els['main-tabs'].querySelectorAll('.main-tab')) {
    const active = btn.dataset.view === view;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  }
  els['operator-tabs-wrap'].hidden = view !== 'sim';
  const viewMap = {
    sim: els['view-sim'],
    credits: els['view-credits'],
    notes: els['view-notes'],
    calc: els['view-calc'],
  };
  for (const [key, node] of Object.entries(viewMap)) {
    const show = key === view;
    node.hidden = !show;
    if (show) {
      node.classList.remove('view-animate');
      void node.offsetWidth;
      node.classList.add('view-animate');
    }
  }

  if (view === 'credits') renderCredits();
  if (view === 'notes') renderNotes();
  if (view === 'calc') updateCalcDisplay();
}

function loadShopData() {
  state.credits = loadCredits(safeStorageGet(CREDITS_STORAGE_KEY));
  try {
    const rawNotes = safeStorageGet(NOTES_STORAGE_KEY);
    const parsed = rawNotes ? JSON.parse(rawNotes) : [];
    state.notes = Array.isArray(parsed)
      ? parsed.filter((n) => n && typeof n.id === 'string' && typeof n.text === 'string')
      : [];
  } catch {
    state.notes = [];
  }
}

function saveCredits() {
  safeStorageSet(CREDITS_STORAGE_KEY, JSON.stringify(state.credits));
}

function saveNotes() {
  safeStorageSet(NOTES_STORAGE_KEY, JSON.stringify(state.notes));
}

function formatDa(amount) {
  return `${Math.round(Number(amount) || 0)} ${t(state.lang, 'currencyDa')}`;
}

function renderCredits() {
  const stats = summarizeCredits(state.credits);
  els['credits-unpaid-total'].textContent = formatDa(stats.unpaidTotal);
  els['credits-paid-total'].textContent = formatDa(stats.paidTotal);
  els['credits-open-count'].textContent = String(stats.unpaidCount);

  const badge = els['nav-credits-badge'];
  if (stats.unpaidCount > 0) {
    badge.textContent = String(stats.unpaidCount);
    badge.hidden = false;
  } else {
    badge.hidden = true;
  }

  const names = [...new Set(state.credits.map((c) => c.customer.trim()).filter(Boolean))].sort();
  els['credit-customers-datalist'].replaceChildren(
    ...names.map((n) => {
      const opt = document.createElement('option');
      opt.value = n;
      return opt;
    })
  );

  for (const pill of els['credits-filter-pills'].querySelectorAll('.pill')) {
    const active = pill.dataset.creditFilter === state.creditFilter;
    pill.classList.toggle('active', active);
    pill.setAttribute('aria-pressed', String(active));
  }

  const visible = filterCredits(state.credits, {
    status: state.creditFilter,
    query: state.creditQuery,
  });

  if (!visible.length) {
    const box = document.createElement('div');
    box.className = 'empty-state';
    const h = document.createElement('h3');
    h.textContent = t(state.lang, 'creditsEmptyTitle');
    const p = document.createElement('p');
    p.textContent = t(state.lang, 'creditsEmptyHint');
    box.append(h, p);
    els['credits-list'].replaceChildren(box);
    return;
  }

  const rows = visible.map((item) => {
    const row = document.createElement('div');
    row.className = item.paid ? 'credit-row is-paid' : 'credit-row';

    const main = document.createElement('div');
    main.className = 'credit-main';

    const titleLine = document.createElement('div');
    titleLine.className = 'credit-title-line';
    const nameEl = document.createElement('span');
    nameEl.className = 'credit-customer';
    nameEl.dir = 'auto';
    nameEl.textContent = item.customer;

    const statusBadge = document.createElement('span');
    statusBadge.className = item.paid ? 'tag-badge tag-badge-local' : 'tag-badge tag-badge-promo';
    statusBadge.textContent = t(state.lang, item.paid ? 'creditsStatusPaid' : 'creditsStatusUnpaid');
    titleLine.append(nameEl, statusBadge);
    main.append(titleLine);

    if (item.note) {
      const noteEl = document.createElement('p');
      noteEl.className = 'credit-note';
      noteEl.dir = 'auto';
      noteEl.textContent = item.note;
      main.append(noteEl);
    }

    const meta = document.createElement('div');
    meta.className = 'credit-meta';
    const dateSpan = document.createElement('span');
    dateSpan.textContent = item.date;
    meta.append(dateSpan);
    if (item.phone) {
      const phoneSpan = document.createElement('span');
      phoneSpan.dir = 'ltr';
      phoneSpan.textContent = item.phone;
      meta.append(phoneSpan);
    }
    if (item.paid && item.paidAt) {
      const paidSpan = document.createElement('span');
      paidSpan.textContent = t(state.lang, 'creditsPaidOn', { date: item.paidAt });
      meta.append(paidSpan);
    }
    main.append(meta);

    const aside = document.createElement('div');
    aside.className = 'credit-aside';

    const amountEl = document.createElement('strong');
    amountEl.className = 'credit-amount';
    amountEl.textContent = formatDa(item.amountDa);

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = item.paid ? 'mini-btn' : 'primary-btn';
    toggleBtn.textContent = t(state.lang, item.paid ? 'creditsMarkUnpaid' : 'creditsMarkPaid');
    toggleBtn.addEventListener('click', () => {
      const wasPaid = item.paid;
      state.credits = toggleCreditPaid(state.credits, item.id);
      saveCredits();
      renderCredits();
      showToast(t(state.lang, wasPaid ? 'toastCreditUnpaid' : 'toastCreditPaid', { customer: item.customer }));
    });

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'mini-btn';
    editBtn.textContent = t(state.lang, 'editBtn');
    editBtn.addEventListener('click', () => openCreditModal(item));

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'mini-btn mini-btn-danger';
    delBtn.textContent = t(state.lang, 'creditsDeleteBtn');
    delBtn.addEventListener('click', () => {
      if (!window.confirm(t(state.lang, 'creditsDeleteConfirm', { customer: item.customer }))) return;
      state.credits = state.credits.filter((c) => c.id !== item.id);
      saveCredits();
      renderCredits();
      showToast(t(state.lang, 'toastCreditDeleted'));
    });

    aside.append(amountEl, toggleBtn, editBtn, delBtn);
    row.append(main, aside);
    return row;
  });

  els['credits-list'].replaceChildren(...rows);
}

function openCreditModal(existing = null) {
  state.editingCreditId = existing ? existing.id : null;
  els['credit-form-error'].textContent = '';
  const today = new Date().toISOString().slice(0, 10);
  els['credit-customer-input'].value = existing ? existing.customer : '';
  els['credit-phone-input'].value = existing ? existing.phone : '';
  els['credit-amount-input'].value = existing ? String(existing.amountDa) : '';
  els['credit-date-input'].value = existing ? existing.date : today;
  els['credit-note-input'].value = existing ? existing.note : '';
  els['credit-status-select'].value = existing?.paid ? 'paid' : 'unpaid';
  els['credit-dialog'].showModal();
  els['credit-customer-input'].focus();
}

function renderNotes() {
  if (!state.notes.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    const p = document.createElement('p');
    p.textContent = t(state.lang, 'notesEmpty');
    empty.append(p);
    els['notes-list'].replaceChildren(empty);
    return;
  }

  const rows = state.notes.map((note) => {
    const row = document.createElement('div');
    row.className = note.done ? 'note-row is-done' : 'note-row';

    const label = document.createElement('label');
    label.className = 'note-check-label';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = Boolean(note.done);
    cb.addEventListener('change', () => {
      note.done = cb.checked;
      saveNotes();
      renderNotes();
    });
    const textSpan = document.createElement('span');
    textSpan.className = 'note-text';
    textSpan.dir = 'auto';
    textSpan.textContent = note.text;
    label.append(cb, textSpan);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'mini-btn mini-btn-danger';
    delBtn.textContent = t(state.lang, 'creditsDeleteBtn');
    delBtn.addEventListener('click', () => {
      state.notes = state.notes.filter((n) => n.id !== note.id);
      saveNotes();
      renderNotes();
    });

    row.append(label, delBtn);
    return row;
  });

  els['notes-list'].replaceChildren(...rows);
}

function updateCalcDisplay() {
  const total = Number(els['calc-total-input'].value) || 0;
  const paid = Number(els['calc-paid-input'].value) || 0;
  const diff = paid - total;
  if (diff < 0) {
    els['calc-result-box'].classList.add('is-short');
    els['calc-result-label'].textContent = t(state.lang, 'calcShortLabel');
    els['calc-result-value'].textContent = formatDa(Math.abs(diff));
  } else {
    els['calc-result-box'].classList.remove('is-short');
    els['calc-result-label'].textContent = t(state.lang, 'calcChangeLabel');
    els['calc-result-value'].textContent = formatDa(diff);
  }
}

function evaluateCalcExpression(expr) {
  const tokens = String(expr || '').match(/\d+(?:\.\d+)?|[+\-*/]/g);
  if (!tokens || tokens.length === 0) return null;
  const nums = [];
  const ops = [];
  const prec = { '+': 1, '-': 1, '*': 2, '/': 2 };
  const apply = () => {
    const op = ops.pop();
    const b = nums.pop();
    const a = nums.pop();
    if (a === undefined || b === undefined) return;
    if (op === '+') nums.push(a + b);
    else if (op === '-') nums.push(a - b);
    else if (op === '*') nums.push(a * b);
    else if (op === '/') nums.push(b === 0 ? 0 : a / b);
  };
  for (const tok of tokens) {
    if (tok in prec) {
      while (ops.length && prec[ops[ops.length - 1]] >= prec[tok]) apply();
      ops.push(tok);
    } else {
      nums.push(Number(tok));
    }
  }
  while (ops.length) apply();
  const result = nums[0];
  if (!Number.isFinite(result)) return null;
  return Math.round(result * 100) / 100;
}

function wireTabacTools() {
  els['main-tabs'].addEventListener('click', (e) => {
    const btn = e.target.closest('[data-view]');
    if (!btn) return;
    setActiveView(btn.dataset.view);
  });

  els['add-credit-btn'].addEventListener('click', () => openCreditModal(null));
  els['fab-add-credit'].addEventListener('click', () => openCreditModal(null));
  els['credit-cancel-btn'].addEventListener('click', () => els['credit-dialog'].close());

  els['credit-quick-amounts'].addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cr-amt]');
    if (!btn) return;
    els['credit-amount-input'].value = btn.dataset.crAmt;
  });

  els['credit-form'].addEventListener('submit', (e) => {
    e.preventDefault();
    const isEdit = Boolean(state.editingCreditId);
    const res = validateCreditEntry({
      id: state.editingCreditId || undefined,
      customer: els['credit-customer-input'].value,
      phone: els['credit-phone-input'].value,
      amountDa: els['credit-amount-input'].value,
      date: els['credit-date-input'].value,
      note: els['credit-note-input'].value,
      paid: els['credit-status-select'].value === 'paid',
    });
    if (!res.ok) {
      els['credit-form-error'].textContent = t(state.lang, 'creditsSaveError');
      return;
    }
    if (isEdit) {
      state.credits = state.credits.map((c) => (c.id === state.editingCreditId ? res.entry : c));
    } else {
      state.credits = [res.entry, ...state.credits];
    }
    saveCredits();
    state.editingCreditId = null;
    els['credit-dialog'].close();
    renderCredits();
    showToast(
      isEdit
        ? t(state.lang, 'toastCreditUpdated')
        : t(state.lang, 'toastCreditAdded', { customer: res.entry.customer })
    );
  });

  els['credits-search-input'].addEventListener('input', (e) => {
    state.creditQuery = e.target.value;
    renderCredits();
  });

  els['credits-filter-pills'].addEventListener('click', (e) => {
    const btn = e.target.closest('[data-credit-filter]');
    if (!btn) return;
    state.creditFilter = btn.dataset.creditFilter;
    renderCredits();
  });

  els['credits-export-btn'].addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ credits: state.credits }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tabac-dz-credits.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  els['credits-import-input'].addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = loadCredits(text);
      if (!imported.length) {
        els['credits-feedback'].textContent = t(state.lang, 'creditsImportErr');
      } else {
        const byId = new Map(state.credits.map((c) => [c.id, c]));
        for (const item of imported) byId.set(item.id, item);
        state.credits = [...byId.values()];
        saveCredits();
        renderCredits();
        els['credits-feedback'].textContent = t(state.lang, 'creditsImportOk', { count: imported.length });
      }
    } catch {
      els['credits-feedback'].textContent = t(state.lang, 'creditsImportErr');
    }
    e.target.value = '';
  });

  els['notes-form'].addEventListener('submit', (e) => {
    e.preventDefault();
    const text = els['notes-input'].value.trim();
    if (!text) return;
    state.notes = [{ id: `note-${Date.now()}`, text, done: false }, ...state.notes];
    els['notes-input'].value = '';
    saveNotes();
    renderNotes();
    showToast(t(state.lang, 'toastNoteAdded'));
  });

  els['notes-clear-done-btn'].addEventListener('click', () => {
    state.notes = state.notes.filter((n) => !n.done);
    saveNotes();
    renderNotes();
  });

  // Calculator mode switch
  const setCalcMode = (mode) => {
    const isKeypad = mode === 'keypad';
    els['calc-mode-keypad-btn'].classList.toggle('active', isKeypad);
    els['calc-mode-keypad-btn'].setAttribute('aria-selected', String(isKeypad));
    els['calc-mode-change-btn'].classList.toggle('active', !isKeypad);
    els['calc-mode-change-btn'].setAttribute('aria-selected', String(!isKeypad));
    els['calc-panel-keypad'].hidden = !isKeypad;
    els['calc-panel-change'].hidden = isKeypad;
  };
  els['calc-mode-keypad-btn'].addEventListener('click', () => setCalcMode('keypad'));
  els['calc-mode-change-btn'].addEventListener('click', () => setCalcMode('change'));

  // Keypad calculator state
  let kpExpr = '';
  let kpJustEvaluated = false;

  const formatExprVisual = (raw) =>
    raw.replaceAll('*', '×').replaceAll('/', '÷').replaceAll('-', '−');

  const syncKpScreen = () => {
    const live = kpExpr && !/[+\-*/]$/.test(kpExpr) ? evaluateCalcExpression(kpExpr) : null;
    els['calc-expr'].textContent = formatExprVisual(kpExpr);
    if (!kpExpr) {
      els['calc-display'].textContent = '0';
    } else if (live !== null) {
      els['calc-display'].textContent = String(live);
    } else {
      els['calc-display'].textContent = formatExprVisual(kpExpr);
    }
  };

  els['calc-keypad-bills'].addEventListener('click', (e) => {
    const btn = e.target.closest('[data-bill]');
    if (!btn) return;
    const val = btn.dataset.bill;
    if (!kpExpr) {
      kpExpr = val;
    } else if (/[+\-*/]$/.test(kpExpr)) {
      kpExpr += val;
    } else {
      kpExpr += `+${val}`;
    }
    kpJustEvaluated = false;
    syncKpScreen();
  });

  els['calc-keypad'].addEventListener('click', (e) => {
    const btn = e.target.closest('[data-kp]');
    if (!btn) return;
    const key = btn.dataset.kp;
    if (key === 'C') {
      kpExpr = '';
      kpJustEvaluated = false;
      syncKpScreen();
      return;
    }
    if (key === 'BACK') {
      kpExpr = kpJustEvaluated ? '' : kpExpr.slice(0, -1);
      kpJustEvaluated = false;
      syncKpScreen();
      return;
    }
    if (key === '=') {
      const cleaned = kpExpr.replace(/[+\-*/]+$/, '');
      const val = evaluateCalcExpression(cleaned);
      if (val !== null) {
        els['calc-expr'].textContent = `${formatExprVisual(cleaned)} =`;
        els['calc-display'].textContent = String(val);
        els['calc-total-input'].value = String(Math.max(0, Math.round(val)));
        updateCalcDisplay();
        kpExpr = String(val);
        kpJustEvaluated = true;
      }
      return;
    }
    if (/[+\-*/]/.test(key)) {
      if (!kpExpr) return;
      kpExpr = kpExpr.replace(/[+\-*/]+$/, '') + key;
      kpJustEvaluated = false;
      syncKpScreen();
      return;
    }
    if (kpJustEvaluated) {
      kpExpr = key === '.' ? '0.' : key;
      kpJustEvaluated = false;
    } else {
      if (key === '.') {
        const lastNum = kpExpr.split(/[+\-*/]/).pop() || '';
        if (lastNum.includes('.')) return;
        kpExpr += lastNum ? '.' : '0.';
      } else {
        kpExpr += key;
      }
    }
    syncKpScreen();
  });

  els['calc-paid-bills'].addEventListener('click', (e) => {
    const btn = e.target.closest('[data-paid]');
    if (!btn) return;
    els['calc-paid-input'].value = btn.dataset.paid;
    updateCalcDisplay();
  });

  els['calc-total-input'].addEventListener('input', updateCalcDisplay);
  els['calc-paid-input'].addEventListener('input', updateCalcDisplay);
  els['calc-tally-grid'].addEventListener('click', (e) => {
    const btn = e.target.closest('[data-add]');
    if (!btn) return;
    const cur = Number(els['calc-total-input'].value) || 0;
    els['calc-total-input'].value = String(cur + Number(btn.dataset.add));
    updateCalcDisplay();
  });
  els['calc-reset-btn'].addEventListener('click', () => {
    els['calc-total-input'].value = '';
    els['calc-paid-input'].value = '';
    updateCalcDisplay();
  });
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
  loadShopData();
  setupDialogLightDismissFallback();
  wireEvents();
  wireTabacTools();
  setupInstallPrompt();
  registerServiceWorker();

  const initialLang = detectInitialLang(safeStorageGet(STORAGE_KEYS.lang), navigator.language);
  applyLanguage(initialLang);
  syncThemeControlUI();
  updateOfflineUI();
  renderCredits();
  renderNotes();
  updateCalcDisplay();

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
  renderCredits();
  renderNotes();
  updateCalcDisplay();

  if (navigator.onLine) {
    runRemoteSync({ manual: false, showFeedbackBanner: true });
  }
}

init();
