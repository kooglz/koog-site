// Verify the generated worker, rather than matching strings in Vite's source config.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { checkWorker } from './test-pwa-worker.mjs';
import sharp from 'sharp';

const worker = readFileSync(process.argv[2] || 'dist/sw.js', 'utf8');
const revisions = JSON.parse(readFileSync('src/generated/media-revisions.json', 'utf8'));
// injectManifest inserts a JSON array into the bundled worker after minification.
const injected = worker.match(/\[\{"(?:revision|url)":.*?\}\]/)?.[0];
const precache = injected && JSON.parse(injected);
assert.ok(precache?.length, 'Generated worker has no precache manifest');
assert.ok(Object.keys(revisions).length, 'No versioned media found');
assert.ok(!precache.some(entry => /(^|\/)admin\//.test(entry.url)), 'Admin editor must not be precached');

const digest = (algorithm, bytes) => createHash(algorithm).update(bytes).digest('hex');
// Apple launch PNGs are emitted by Vite, outside the public media catalogue.
const html = readFileSync('dist/index.html', 'utf8');
const launches = new Map();
const selectors = new Set();
for (const [tag] of html.matchAll(/<link\b[^>]*rel="apple-touch-startup-image"[^>]*>/g)) {
  const [, path, version] = tag.match(/href="[^"]*?\/(startup\/[^"]+\.png)\?v=([a-f0-9]{12})"/) || [];
  assert.ok(path && !launches.has(path), `Missing or duplicate startup image: ${tag}`);
  const png = readFileSync(`dist/${path}`);
  assert.equal(version, digest('sha256', png).slice(0, 12), `Stale startup version: ${path}`);
  const entry = precache.find(e => e.url === path);
  assert.equal(entry?.revision, digest('md5', png), `Missing or stale startup precache: ${path}`);
  assert.equal(entry.version, version, `Missing startup fetch version: ${path}`);
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
  assert.equal(path, `startup/${width}x${height}-star-dark.png`);
  const media = tag.match(/media="([^"]+)"/)?.[1];
  assert.ok(media && !selectors.has(media), `Missing or ambiguous launch selector: ${tag}`);
  selectors.add(media);
  const scale = Number(media.match(/-webkit-device-pixel-ratio: (\d+)/)?.[1]);
  const deviceWidth = Math.min(width, height) / scale;
  const deviceHeight = Math.max(width, height) / scale;
  assert.ok(media.includes(`(device-width: ${deviceWidth}px)`));
  assert.ok(media.includes(`(orientation: ${height > width ? 'portrait' : 'landscape'})`));
  if (media.includes('device-height')) assert.ok(media.includes(`(device-height: ${deviceHeight}px)`));
  if (deviceWidth === 440 && scale === 3) assert.ok(!media.includes('device-height'), 'iOS 27 launch height regression');
  const sample = await sharp(png).resize(160,160,{fit:'fill'}).greyscale().raw().toBuffer();
  assert.ok(sample[0] < 5 && sample.some(value => value > 140), `Missing startup star: ${path}`);
  launches.set(path, version);
}
assert.equal(launches.size, 46, 'Expected one black launch screen per device size and orientation');
assert.ok([...launches.keys()].every(path => path.endsWith('-dark.png')), 'Unexpected light startup image');
assert.equal(html.match(/id="splash-screen"/g)?.length, 1, 'Expected one splash screen');
assert.equal(html.match(/id="koog-opening"/g)?.length, 1, 'Expected one KOOG opening');
assert.ok(!html.includes('id="koog-dawn"'), 'Unexpected light launch animation');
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
assert.equal(manifest.start_url, '/?v=1.1.1');
assert.equal(manifest.id, 'koogdesign-v1');
const basePath = html.includes('href="/koog-site/manifest.webmanifest"') ? '/koog-site/' : '/';
const iconUrl = path => basePath + path + '?v=' + revisions[path];
for (const path of ['icons/favicon-16x16.png', 'icons/favicon-32x32.png', 'icons/favicon.ico',
  'apple-touch-icon.png', 'apple-touch-icon-precomposed.png', 'icons/pinned-tab.svg']) {
  assert.ok(html.includes('href="' + iconUrl(path) + '"'), 'Stale browser icon: ' + path);
}
for (const [path, size, purpose] of [
  ['icons/pwa-192x192.png', 192, 'any'], [logo, 512, 'any'], ['icons/maskable-icon-512x512.png', 512, 'maskable'],
]) {
  const icon = manifest.icons.find(item => item.src === iconUrl(path));
  assert.equal(icon?.sizes, size + 'x' + size, 'Missing or stale manifest icon: ' + path);
  assert.equal(icon.purpose || 'any', purpose);
  const image = await sharp('dist/' + path).metadata();
  assert.ok(image.width === size && image.height === size && !image.hasAlpha, 'Invalid PWA icon: ' + path);
}
const glass = readFileSync('dist/koog-glass.svg', 'utf8');
const light = readFileSync('src/components/NavLogoLight.tsx', 'utf8');
const pinned = readFileSync('dist/icons/pinned-tab.svg', 'utf8');
const faces = [...glass.matchAll(/<path id="face-[^"]+" d="([^"]+)"/g)].map(m => m[1]);
assert.equal(faces.length, 4);
assert.ok(faces.every(d => light.includes(d)), 'Navigation glint differs from the KOOG mark');
const star = glass.match(/<path fill="white" d="([^"]+)"/)?.[1];
assert.ok(star && [...faces, star].every(d => html.includes(d) && pinned.includes(d)),
  'Opening or pinned tab differs from the KOOG mark');
console.log(`Verified ${launches.size} versioned, precached black launch screens.`);
for (const base of ['https://cache-check.invalid/', 'https://cache-check.invalid/koog-site/']) {
  const entries = new Map(precache.map(entry => [new URL(entry.url, base).href, entry]));
  await checkWorker(worker, base, precache, revisions);
  for (const [path, version] of Object.entries(revisions)) {
    const source = readFileSync(`public/${path}`);
    const built = readFileSync(`dist/${path}`);
    assert.equal(version, digest('sha256', source).slice(0, 12), `Stale image URL version: ${path}`);
    assert.ok(source.equals(built), `Published image differs from the versioned source: ${path}`);
    const requested = new URL(path, base);
    requested.searchParams.set('v', version);
    const entry = entries.get(new URL(path, base).href);
    assert.ok(entry, `Versioned image misses precache: ${requested}`);
    if (/^(?:icons\/|apple-touch-icon|favicon\.ico$|koog-glass\.svg$|new-logo\.png$)/.test(path)) {
      assert.equal(entry.version, version, 'Missing icon fetch version: ' + path);
    }
    if (entry.revision !== null) assert.equal(entry.revision, digest('md5', built), `Stale precache revision: ${path}`);
  }
}

console.log(`Image cache check passed: ${Object.keys(revisions).length} versioned media, root/subpath precache and new-upload CacheFirst routes.`);
