import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');

test('manifest.webmanifest is valid, subpath-safe, and points to existing icons', () => {
  const manifestPath = resolve(ROOT, 'manifest.webmanifest');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

  assert.ok(manifest.name && manifest.short_name);
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2);

  for (const icon of manifest.icons) {
    assert.ok(icon.src.startsWith('./'), `Icon src must be relative: ${icon.src}`);
    const fullPath = resolve(ROOT, icon.src.replace(/^\.\//, ''));
    assert.equal(existsSync(fullPath), true, `Missing icon file: ${icon.src}`);
  }
});

test('sw.js precaches existing relative assets with zero root-absolute paths', () => {
  const swText = readFileSync(resolve(ROOT, 'sw.js'), 'utf8');
  const arrayMatch = swText.match(/const SHELL_ASSETS = \[([\s\S]*?)\];/);
  assert.ok(arrayMatch, 'sw.js must define SHELL_ASSETS array');

  const entries = [...arrayMatch[1].matchAll(/['"]([^'"]+)['"]/g)].map((m) => m[1]);
  assert.ok(entries.length >= 10, `Expected full precache list, got ${entries.length}`);

  for (const asset of entries) {
    assert.ok(asset.startsWith('./'), `Precache asset must be relative: ${asset}`);
    if (asset === './') continue;
    const fullPath = resolve(ROOT, asset.replace(/^\.\//, ''));
    assert.equal(existsSync(fullPath), true, `Precached asset does not exist: ${asset}`);
  }
});

test('index.html uses relative URLs, modern color-scheme, and native dialog semantics', () => {
  const html = readFileSync(resolve(ROOT, 'index.html'), 'utf8');
  assert.equal(/\b(?:href|src)="\/(?!\/)/.test(html), false, 'index.html must not contain root-absolute / paths');
  assert.ok(html.includes('<link rel="manifest" href="./manifest.webmanifest">'));
  assert.ok(html.includes('<meta name="color-scheme" content="light dark">'));
  assert.equal(html.includes('role="dialog"'), false, 'Native <dialog> must not set role="dialog"');
  assert.equal(html.includes('aria-modal='), false, 'Native <dialog> must not set aria-modal');
});

test('render.js and app.js enforce read-only index, XSS safety, and LTR isolation', () => {
  const renderSrc = readFileSync(resolve(ROOT, 'js', 'render.js'), 'utf8');
  const appSrc = readFileSync(resolve(ROOT, 'js', 'app.js'), 'utf8');
  assert.equal(renderSrc.includes('innerHTML'), false, 'render.js must never use innerHTML');
  assert.equal(appSrc.includes('innerHTML'), false, 'app.js must never use innerHTML');
  assert.equal(renderSrc.includes('navigator.clipboard'), false, 'render.js must not include copy buttons');
  assert.equal(renderSrc.includes('tel:'), false, 'render.js must not include dialer tel: links');
  assert.equal(appSrc.includes("t(lang, 'statusActive')"), false, 'code editor must not default fee to statusActive');
});

test('C3: sw.js checks DATA_CACHE before SHELL_CACHE and validates JSON before caching catalog', () => {
  const swText = readFileSync(resolve(ROOT, 'sw.js'), 'utf8');
  assert.ok(swText.includes('caches.open(DATA_CACHE)'), 'sw.js must explicitly open DATA_CACHE');
  assert.ok(swText.includes('application/json') || swText.includes('.json()'), 'sw.js must validate JSON before caching catalog');
  assert.ok(swText.includes('Response.error()'), 'sw.js cache-first fallback must return Response.error() rather than undefined');
});

test('I7, I12, I13: feed-url input allows relative path, ARIA roles complete, and maskable icons separated', () => {
  const html = readFileSync(resolve(ROOT, 'index.html'), 'utf8');
  assert.equal(html.includes('type="url" id="feed-url-input"'), false, 'feed-url-input must not use type="url" which rejects ./data/catalog.json');
  assert.ok(html.includes('role="tab"'), 'Manage tabs must include role="tab"');
  assert.ok(html.includes('role="radio"'), 'Theme segmented controls must include role="radio"');
  assert.equal(html.includes('id="import-json-input" accept="application/json,.json" hidden'), false, 'File input must use sr-only instead of hidden for keyboard access');

  const manifest = JSON.parse(readFileSync(resolve(ROOT, 'manifest.webmanifest'), 'utf8'));
  assert.equal(
    manifest.icons.some((i) => i.purpose === 'any maskable'),
    false,
    'Manifest must separate "any" and "maskable" icon purposes'
  );
  assert.equal(
    manifest.icons.some((i) => i.purpose === 'maskable'),
    true,
    'Manifest must include dedicated maskable icons'
  );
});

test('install button and native install dialog are present in index.html and wired in app.js', () => {
  const html = readFileSync(resolve(ROOT, 'index.html'), 'utf8');
  const appSrc = readFileSync(resolve(ROOT, 'js', 'app.js'), 'utf8');
  assert.ok(html.includes('id="install-app-btn"'), 'index.html must include #install-app-btn');
  assert.ok(html.includes('<dialog id="install-dialog"'), 'index.html must include native #install-dialog');
  assert.ok(appSrc.includes('beforeinstallprompt'), 'app.js must handle beforeinstallprompt');
  assert.ok(appSrc.includes('appinstalled'), 'app.js must handle appinstalled');
  assert.ok(html.includes('id="search-other-ops-btn"'), 'index.html must include #search-other-ops-btn');
});
