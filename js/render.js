import { pickLocalized, t } from './i18n.js';

const CATEGORY_ORDER = ['essentials', 'services', 'support', 'technical'];
const CATEGORY_KEY_MAP = {
  essentials: 'catEssentials',
  services: 'catServices',
  support: 'catSupport',
  technical: 'catTechnical',
};

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, val] of Object.entries(attrs)) {
    if (val === undefined || val === null) continue;
    if (key === 'className') {
      node.className = val;
    } else if (key === 'textContent') {
      node.textContent = val;
    } else if (key === 'style' && typeof val === 'object') {
      for (const [prop, sVal] of Object.entries(val)) {
        node.style.setProperty(prop, sVal);
      }
    } else {
      node.setAttribute(key, String(val));
    }
  }
  for (const child of children) {
    if (child !== null && child !== undefined) {
      node.append(child);
    }
  }
  return node;
}

function makeSourceBadge(item, lang) {
  if (item._source === 'custom') {
    return el('span', { className: 'tag-badge tag-badge-local', textContent: t(lang, 'badgeCustom') });
  }
  if (item._source === 'edited') {
    return el('span', { className: 'tag-badge tag-badge-local', textContent: t(lang, 'badgeEdited') });
  }
  return null;
}

function makeOperatorBadge(operator, lang) {
  if (!operator) return null;
  return el('span', {
    className: 'tag-badge tag-badge-op',
    style: { 'background-color': operator.brandColor },
    textContent: pickLocalized(operator.name, lang),
  });
}

export function renderOperatorTabs(container, operators, activeOperatorId, lang, onSelect) {
  const nodes = operators.map((op) => {
    const isActive = op.id === activeOperatorId;
    const btn = el(
      'button',
      {
        type: 'button',
        role: 'tab',
        id: `tab-op-${op.id}`,
        className: isActive ? 'operator-tab active' : 'operator-tab',
        'aria-selected': String(isActive),
        style: { '--tab-color': op.brandColor },
      },
      [
        el('span', { className: 'operator-dot', 'aria-hidden': 'true' }),
        el('span', { textContent: pickLocalized(op.name, lang) }),
        el('span', { className: 'operator-prefix', dir: 'ltr', textContent: op.prefix }),
      ]
    );
    btn.addEventListener('click', () => onSelect(op.id));
    return btn;
  });
  container.replaceChildren(...nodes);
}

export function renderOperatorSummary(container, operator, lang) {
  if (!operator) {
    container.hidden = true;
    container.replaceChildren();
    return;
  }
  container.hidden = false;
  const chips = [
    el('span', { className: 'summary-chip' }, [
      el('span', { className: 'summary-label', textContent: `${t(lang, 'operatorPrefix')}:` }),
      el('span', { className: 'summary-value', dir: 'ltr', textContent: operator.prefix }),
    ]),
    el('span', { className: 'summary-chip' }, [
      el('span', { className: 'summary-label', textContent: `${t(lang, 'operatorSupport')}:` }),
      el('span', { className: 'summary-value', dir: 'ltr', textContent: operator.supportNumber }),
    ]),
    el('span', { className: 'summary-chip' }, [
      el('span', { className: 'summary-label', textContent: `${t(lang, 'operatorApn')}:` }),
      el('span', { className: 'summary-value', dir: 'ltr', textContent: operator.apn }),
    ]),
  ];
  container.replaceChildren(...chips);
}

const USSD_TOKEN_RE = /([*#][\dA-Za-z\u0600-\u06FF_*#]+#)/g;

function appendTextWithLtrUssd(container, text) {
  const str = String(text || '');
  let lastIndex = 0;
  for (const match of str.matchAll(USSD_TOKEN_RE)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      container.append(document.createTextNode(str.slice(lastIndex, start)));
    }
    container.append(el('bdi', { dir: 'ltr', className: 'ussd-inline', textContent: match[0] }));
    lastIndex = start + match[0].length;
  }
  if (lastIndex < str.length) {
    container.append(document.createTextNode(str.slice(lastIndex)));
  }
}

export function renderCodeGroups(container, codes, operatorMap, lang, showOperatorBadge) {
  if (!codes.length) {
    container.replaceChildren();
    return;
  }

  const grouped = new Map();
  for (const cat of CATEGORY_ORDER) grouped.set(cat, []);
  for (const entry of codes) {
    const bucket = grouped.get(entry.category) || grouped.get('essentials');
    bucket.push(entry);
  }

  const blocks = [];
  for (const cat of CATEGORY_ORDER) {
    const items = grouped.get(cat);
    if (!items || items.length === 0) continue;

    const rows = items.map((entry) => {
      const op = operatorMap.get(entry.operatorId);
      const titleChildren = [
        el('span', { className: 'code-title', textContent: pickLocalized(entry.title, lang) }),
      ];
      if (showOperatorBadge) titleChildren.push(makeOperatorBadge(op, lang));
      const srcBadge = makeSourceBadge(entry, lang);
      if (srcBadge) titleChildren.push(srcBadge);

      const descEl = el('p', { className: 'code-desc' });
      appendTextWithLtrUssd(descEl, pickLocalized(entry.description, lang));

      return el('div', { className: 'code-row' }, [
        el('code', { className: 'ussd-code', dir: 'ltr', textContent: entry.code }),
        el('div', { className: 'code-info' }, [
          el('div', { className: 'code-title-line' }, titleChildren),
          descEl,
        ]),
        el('span', { className: 'code-fee', textContent: pickLocalized(entry.fee, lang) }),
      ]);
    });

    blocks.push(
      el('div', { className: 'category-block' }, [
        el('h3', { className: 'category-title', textContent: t(lang, CATEGORY_KEY_MAP[cat]) }),
        ...rows,
      ])
    );
  }

  container.replaceChildren(...blocks);
}

export function renderOfferList(container, offers, operatorMap, lang, showOperatorBadge, onOpenOffer) {
  if (!offers.length) {
    container.replaceChildren();
    return;
  }

  const byFamily = new Map();
  for (const offer of offers) {
    const op = operatorMap.get(offer.operatorId);
    const key = showOperatorBadge
      ? `${pickLocalized(op?.name, lang)} — ${offer.family}`
      : offer.family;
    if (!byFamily.has(key)) byFamily.set(key, []);
    byFamily.get(key).push(offer);
  }

  const blocks = [];
  for (const [familyLabel, items] of byFamily.entries()) {
    const sorted = [...items].sort((a, b) => a.priceDa - b.priceDa);
    const rows = sorted.map((offer) => {
      const op = operatorMap.get(offer.operatorId);
      const titleChildren = [
        el('span', { className: 'offer-name', dir: 'auto', textContent: pickLocalized(offer.name, lang) }),
      ];
      if (showOperatorBadge) titleChildren.push(makeOperatorBadge(op, lang));
      if (offer.status === 'promo') {
        titleChildren.push(
          el('span', { className: 'tag-badge tag-badge-promo', textContent: t(lang, 'badgePromo') })
        );
      }
      const srcBadge = makeSourceBadge(offer, lang);
      if (srcBadge) titleChildren.push(srcBadge);

      const priceText = `${offer.priceDa} ${t(lang, 'currencyDa')}`;
      const btn = el(
        'button',
        {
          type: 'button',
          className: 'offer-row',
          'aria-label': `${pickLocalized(offer.name, lang)} — ${priceText} (${t(lang, 'tapForDetails')})`,
          style: op ? { '--op-color': op.brandColor } : {},
        },
        [
          el('div', { className: 'offer-main' }, [
            el('div', { className: 'offer-title-line' }, titleChildren),
            el('div', { className: 'offer-highlights' }, [
              el('span', { textContent: pickLocalized(offer.data, lang) }),
              el('span', { textContent: `· ${pickLocalized(offer.validity, lang)}` }),
            ]),
          ]),
          el('div', { className: 'offer-aside' }, [
            el('div', { className: 'offer-price-col' }, [
              el('span', { className: 'offer-price', textContent: priceText }),
              el('code', { className: 'offer-activation-mini', dir: 'ltr', textContent: offer.activationCode }),
            ]),
            el('span', { className: 'offer-chevron', 'aria-hidden': 'true', textContent: '▸' }),
          ]),
        ]
      );
      btn.addEventListener('click', () => onOpenOffer(offer));
      return btn;
    });

    blocks.push(
      el('div', { className: 'offer-family-block' }, [
        el('h3', { className: 'category-title', dir: 'auto', textContent: familyLabel }),
        ...rows,
      ])
    );
  }

  container.replaceChildren(...blocks);
}

export function renderOfferDetail(bodyEl, kickerEl, titleEl, offer, operator, lang) {
  kickerEl.textContent = `${pickLocalized(operator?.name, lang)} · ${offer.family}`;
  titleEl.textContent = pickLocalized(offer.name, lang);

  const priceText = `${offer.priceDa} ${t(lang, 'currencyDa')}`;
  const hero = el('div', { className: 'detail-hero' }, [
    el('div', {}, [
      el('div', { className: 'detail-price-big', textContent: priceText }),
      el('div', { className: 'detail-validity', textContent: `${t(lang, 'detailValidity')}: ${pickLocalized(offer.validity, lang)}` }),
    ]),
    el('code', { className: 'ussd-code', dir: 'ltr', textContent: offer.activationCode }),
  ]);

  const rowsData = [
    [t(lang, 'detailData'), pickLocalized(offer.data, lang)],
    [t(lang, 'detailCalls'), pickLocalized(offer.calls, lang)],
    [t(lang, 'detailSms'), pickLocalized(offer.sms, lang)],
    [t(lang, 'detailBonuses'), pickLocalized(offer.bonuses, lang)],
    [t(lang, 'detailHowToActivate'), pickLocalized(offer.activationSteps, lang)],
    [t(lang, 'detailEligibility'), pickLocalized(offer.eligibility, lang)],
  ];

  const grid = el(
    'div',
    { className: 'detail-grid' },
    rowsData.map(([label, value]) => {
      const valEl = el('div', { className: 'detail-val' });
      appendTextWithLtrUssd(valEl, value);
      return el('div', { className: 'detail-row' }, [
        el('div', { className: 'detail-label', textContent: label }),
        valEl,
      ]);
    })
  );

  const footerChildren = [
    el('span', { textContent: `${t(lang, 'detailVerified')}: ${offer.lastVerified || '-'}` }),
  ];

  if (operator?.officialUrl && operator.officialUrl.startsWith('https://')) {
    footerChildren.push(
      el('a', {
        href: operator.officialUrl,
        target: '_blank',
        rel: 'noopener noreferrer',
        textContent: t(lang, 'detailOfficialSite'),
      })
    );
  }

  const footer = el('div', { className: 'detail-footer' }, footerChildren);
  bodyEl.replaceChildren(hero, grid, footer);
}

export function renderManagerList(container, items, type, lang, onEdit, onHide) {
  if (!items.length) {
    container.replaceChildren(
      el('div', { className: 'manage-item' }, [
        el('span', { className: 'muted-text', textContent: t(lang, 'emptyTitle') }),
      ])
    );
    return;
  }

  const rows = items.map((item) => {
    const titleEl = el('div', { className: 'manage-item-title' });
    const subEl = el('div', { className: 'manage-item-sub' });

    if (type === 'offer') {
      titleEl.append(
        el('bdi', { dir: 'auto', textContent: pickLocalized(item.name, lang) }),
        document.createTextNode(` (${item.priceDa} ${t(lang, 'currencyDa')})`)
      );
      subEl.append(
        el('bdi', { dir: 'auto', textContent: item.family }),
        document.createTextNode(` · ${pickLocalized(item.data, lang)} · `),
        el('code', { className: 'ussd-inline', dir: 'ltr', textContent: item.activationCode })
      );
    } else {
      titleEl.append(
        el('code', { className: 'ussd-inline', dir: 'ltr', textContent: item.code }),
        document.createTextNode(` — ${pickLocalized(item.title, lang)}`)
      );
      subEl.textContent = `${item.category} · ${pickLocalized(item.fee, lang)}`;
    }

    const editBtn = el('button', { type: 'button', className: 'mini-btn', textContent: t(lang, 'editBtn') });
    editBtn.addEventListener('click', () => onEdit(item));

    const hideBtn = el('button', {
      type: 'button',
      className: 'mini-btn mini-btn-danger',
      textContent: t(lang, 'hideBtn'),
    });
    hideBtn.addEventListener('click', () => onHide(item.id));

    return el('div', { className: 'manage-item' }, [
      el('div', { className: 'manage-item-info' }, [titleEl, subEl]),
      el('div', { className: 'manage-item-actions' }, [editBtn, hideBtn]),
    ]);
  });

  container.replaceChildren(...rows);
}
