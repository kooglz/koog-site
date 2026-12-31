// Verify the generated worker, rather than matching strings in Vite's source config.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import sharp from 'sharp';

const worker = readFileSync(process.argv[2] || 'dist/sw.js', 'utf8');
const revisions = JSON.parse(readFileSync('src/generated/media-revisions.json', 'utf8'));
const routes = [];
let precache, parameters;
const policy = kind => class {
  constructor(options = {}) { this.kind = kind; this.options = options; }
};
const workbox = {
  setCacheNameDetails() {}, clientsClaim() {}, cleanupOutdatedCaches() {},
  precacheAndRoute(entries, options) { precache = entries; parameters = options?.ignoreURLParametersMatching || []; },
  registerRoute(match, handler) { routes.push({ match, handler }); },
  createHandlerBoundToURL() { return () => {}; },
  NavigationRoute: policy('NavigationRoute'),
  CacheFirst: policy('CacheFirst'),
  NetworkOnly: policy('NetworkOnly'),
  StaleWhileRevalidate: policy('StaleWhileRevalidate'),
  ExpirationPlugin: policy('ExpirationPlugin'),
  CacheableResponsePlugin: policy('CacheableResponsePlugin'),
};
// Capture registration calls; no worker imports, fetches or install events execute.
const define = (_dependencies, factory) => factory(workbox);
runInNewContext(worker, { define, self: { define, skipWaiting() {} }, importScripts() {}, URL }, { timeout: 1000 });
assert.ok(precache?.length, 'Generated worker has no precache manifest');
assert.ok(Object.keys(revisions).length, 'No versioned media found');
assert.ok(!precache.some(entry => /(^|\/)admin\//.test(entry.url)), 'Admin editor must not be precached');

const digest = (algorithm, bytes) => createHash(algorithm).update(bytes).digest('hex');
// Apple launch PNGs are emitted by Vite, outside the public media catalogue.
const html = readFileSync('dist/index.html', 'utf8');
const launches = new Map();
for (const [tag] of html.matchAll(/<link\b[^>]*rel="apple-touch-startup-image"[^>]*>/g)) {
  const [, path, version] = tag.match(/href="[^"]*?\/(startup\/[^"]+\.png)\?v=([a-f0-9]{12})"/) || [];
  assert.ok(path && !launches.has(path), `Missing or duplicate startup image: ${tag}`);
  const png = readFileSync(`dist/${path}`);
  assert.equal(version, digest('sha256', png).slice(0, 12), `Stale startup version: ${path}`);
  const entry = precache.find(e => e.url === path);
  assert.equal(entry?.revision, digest('md5', png), `Missing or stale startup precache: ${path}`);
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
  assert.equal(path, `startup/${width}x${height}-star-dark.png`);
  const sample = await sharp(png).resize(160,160,{fit:'fill'}).greyscale().raw().toBuffer();
  assert.ok(sample[0] < 5 && sample.some(value => value > 140), `Missing startup star: ${path}`);
  launches.set(path, version);
}
assert.equal(launches.size, 46, 'Expected one black launch screen per device size and orientation');
assert.ok([...launches.keys()].every(path => path.endsWith('-dark.png')), 'Unexpected light startup image');
assert.ok(html.includes('id="koog-opening"') && !html.includes('id="koog-dawn"'), 'Unexpected launch animation');
assert.match(html, /<link [^>]*data-app-css[^>]*media="print"/, 'App CSS must not block launch');
const logo = 'icons/pwa-512x512.png';
for (const attr of ['property="og:image"', 'name="twitter:image"', 'itemprop="image"', 'rel="image_src"']) {
  const matches = [...html.matchAll(/<(?:meta|link)\b[^>]*>/g)].filter(([tag]) => tag.includes(attr));
  assert.equal(matches.length, 1, `Unexpected home preview count for ${attr}`);
  assert.ok(matches[0][0].includes('/'+logo+'?v='+revisions[logo]), `Expected black K for ${attr}`);
}
assert.ok(!html.includes('og-share.jpg'), 'Obsolete homepage cover');
const manifest = JSON.parse(readFileSync('dist/manifest.webmanifest', 'utf8'));
assert.equal(manifest.background_color, '#000000');
assert.equal(manifest.theme_color, '#000000');
console.log(`Verified ${launches.size} versioned, precached black launch screens.`);
const normalize = url => {
  url = new URL(url);
  url.hash = '';
  for (const name of [...url.searchParams.keys()]) {
    if (parameters.some(pattern => pattern.test(name))) url.searchParams.delete(name);
  }
  return url.href;
};
for (const base of ['https://cache-check.invalid/', 'https://cache-check.invalid/koog-site/']) {
  const entries = new Map(precache.map(entry => [new URL(entry.url, base).href, entry]));
  for (const [path, version] of Object.entries(revisions)) {
    const source = readFileSync(`public/${path}`);
    const built = readFileSync(`dist/${path}`);
    assert.equal(version, digest('sha256', source).slice(0, 12), `Stale image URL version: ${path}`);
    assert.ok(source.equals(built), `Published image differs from the versioned source: ${path}`);
    const requested = new URL(path, base);
    requested.searchParams.set('v', version);
    const entry = entries.get(normalize(requested));
    assert.ok(entry, `Versioned image misses precache: ${requested}`);
    if (entry.revision !== null) assert.equal(entry.revision, digest('md5', built), `Stale precache revision: ${path}`);
  }
}

const routeFor = url => routes.find(({ match }) => typeof match === 'function'
  ? match({ url, sameOrigin: true, request: { method: 'GET', destination: 'image' } })
  : typeof match?.test === 'function' && match.test(url.href));
for (const ext of ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg', 'ico', 'JPG']) {
  const url = new URL(`https://cache-check.invalid/works/new-upload.${ext}?v=content-hash`);
  const route = routeFor(url);
  assert.equal(route?.handler?.kind, 'CacheFirst', `New ${ext} upload misses runtime image cache`);
  assert.equal(route.handler.options.cacheName, 'images-cache', 'Existing runtime image cache must be reused');
}
assert.equal(routeFor(new URL('https://cache-check.invalid/admin/test.png?v=x'))?.handler?.kind, 'NetworkOnly', 'Admin requests must bypass image cache');
console.log(`Image cache check passed: ${Object.keys(revisions).length} versioned media, root/subpath precache and new-upload CacheFirst routes.`);
