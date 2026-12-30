const SHELL_CACHE = 'tabac-dz-shell-v10';
const DATA_CACHE = 'tabac-dz-data-v10';

const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css',
  './js/app.js',
  './js/store.js',
  './js/search.js',
  './js/i18n.js',
  './js/render.js',
  './js/credits.js',
  './data/catalog.json',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== SHELL_CACHE && key !== DATA_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function handleCatalogRequest(request, url) {
  const cacheKey = `${url.origin}${url.pathname}`;
  const dataCache = await caches.open(DATA_CACHE);

  try {
    const response = await fetch(request);
    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (response.ok && (contentType.includes('application/json') || contentType.includes('+json') || contentType.includes('text/plain'))) {
      // Validate JSON before writing to DATA_CACHE (prevents caching captive portal HTML)
      await response.clone().json();
      await dataCache.put(cacheKey, response.clone());
      return response;
    }
    throw new Error(`Invalid catalog response: ${response.status}`);
  } catch {
    // Check DATA_CACHE first so freshly synced offers are never shadowed by SHELL_CACHE
    const freshCached = await dataCache.match(cacheKey);
    if (freshCached) return freshCached;
    const shellCache = await caches.open(SHELL_CACHE);
    const bundledCached = (await shellCache.match(cacheKey)) || (await shellCache.match('./data/catalog.json'));
    return bundledCached || Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.endsWith('/catalog.json') || url.pathname.endsWith('catalog.json')) {
    event.respondWith(handleCatalogRequest(request, url));
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(() => caches.open(SHELL_CACHE).then((cache) => cache.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.open(SHELL_CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      const networkFetch = fetch(request)
        .then((response) => {
          if (response.ok) {
            cache.put(request, response.clone());
          }
          return response;
        })
        .catch(() => cached || Response.error());

      return cached || networkFetch;
    })
  );
});
