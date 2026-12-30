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

test('render.js enforces read-only index and XSS-safe DOM rendering', () => {
  const renderSrc = readFileSync(resolve(ROOT, 'js', 'render.js'), 'utf8');
  assert.equal(renderSrc.includes('innerHTML'), false, 'render.js must never use innerHTML');
  assert.equal(renderSrc.includes('navigator.clipboard'), false, 'render.js must not include copy buttons');
  assert.equal(renderSrc.includes('tel:'), false, 'render.js must not include dialer tel: links');
});
