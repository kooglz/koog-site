import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

// Workbox can fetch an image without its ?v= query. Keep existing cached paths only
// for these exact, unchanged files. A repacked sheet always needs a fresh pathname.
const unchanged = new Map([
  ['/works/editions-26/motion-warm-snow.webp', '1b47cf914694'],
  ['/works/editions-26/motion-museum-showstoppers.webp', '5c5a0dfceab3'],
  ['/works/hero-26/motion-zodiac.webp', '30ae2684cda2'],
  ['/works/hero-26/motion-cats.webp', '64778d001e9f'],
  ['/works/hero-26/motion-horses.webp', 'bce4096afb90'],
  ['/works/hero-26/motion-geometry.webp', 'ce8aef2bab7a'],
  ['/works/hero-26/motion-rubbing.webp', 'c86206c1fb75'],
  ['/works/hero-26/motion-wings.webp', '35fa13356faa'],
  ['/works/hero-26/motion-animals.webp', '1b024a974159'],
  ['/works/hero-26/motion-headdresses.webp', '01a1cc6c3c45'],
  ['/works/hero-26/motion-opera.webp', '7e1f08038d89'],
  ['/works/hero-26/motion-tea.webp', '211a1b26ec2b'],
  ['/works/hero-26/motion-chrysanthemum.webp', 'ad05463c0ee8'],
  ['/works/hero-26/motion-rooftops.webp', '7f38b0cb83b0'],
]);

export async function checkHeroSheet({src, width, height, layers}, bytes) {
  const digest = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
  assert(unchanged.get(src) === digest || src.endsWith(`-${digest}.webp`),
    `${src}: use a new filename ending in -${digest}.webp and update illustration-layers.json`);
  const image = sharp(bytes);
  const meta = await image.metadata();
  assert(meta.hasAlpha && width === meta.width && height === meta.height,
    `${src}: expected transparent ${width}×${height}, got ${meta.width}×${meta.height}`);

  // Each strip starts at y=0. Every visible pixel must belong to exactly one figure.
  const alpha = await image.extractChannel('alpha').raw().toBuffer();
  assert(layers.length > 0, `${src}: no figure crops defined`);
  let end = 0;
  const strips = layers.flatMap(part => {
    if (!part.sway) return [part];
    const { origin, left } = part.sway;
    assert(Array.isArray(origin) && origin.length === 2 && origin.every(n => Number.isFinite(n) && n >= 0 && n <= 100),
      `${src}: invalid sway pivot at ${left}`);
    return [part, { ...part, left }];
  });
  for (const part of strips.sort((a, b) => a.left - b.left)) {
    const {left, width: w, height: h} = part;
    assert([left, w, h].every(Number.isInteger) && left >= end && w > 0 && h > 0
      && left + w <= width && h <= height, `${src}: overlapping or out-of-bounds crop at ${left}`);
    end = left + w;
    let visible = false;
    for (let y = 0; y < h; y++) {
      const row = alpha.subarray(y * width + left, y * width + end);
      visible ||= row.some(value => value > 0);
      row.fill(0);
    }
    assert(visible, `${src}: empty crop at ${left}`);
  }
  assert(!alpha.some(value => value > 0), `${src}: artwork outside crop boundaries`);
}

export function checkHeroMotion({src, bounds}, cycleMs, bytes) {
  const digest = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
  assert(src.endsWith(`-${digest}.svg`), `${src}: use a new filename ending in -${digest}.svg`);
  assert(Array.isArray(bounds) && bounds.length === 4 && bounds.every(Number.isFinite)
    && bounds[2] > 0 && bounds[3] > 0, `${src}: invalid SVG bounds`);
  const svg = bytes.toString('utf8');
  assert(/<svg\b[^>]*\bviewBox=/.test(svg) && !/<(?:script|foreignObject|image)\b|\bhref=["'](?!#)/i.test(svg),
    `${src}: expected a self-contained vector with a viewBox`);
  const loops = svg.match(/<animate(?:Transform|Motion)?\b[^>]*>/g) ?? [];
  assert(Number.isFinite(cycleMs) && cycleMs > 0 && loops.some(tag =>
    tag.includes('repeatCount="indefinite"') && tag.includes(`dur="${cycleMs / 1000}s"`)),
    `${src}: no repeating animation matching cycleMs`);
}

export async function checkCarouselMotion({src, bounds}, cycleMs, bytes) {
  assert(Array.isArray(bounds) && bounds.length === 4 && bounds.every(Number.isFinite)
    && bounds[2] > 0 && bounds[3] > 0, `${src}: invalid animation bounds`);
  const meta = await sharp(bytes, { animated: true }).metadata();
  assert(meta.format === 'webp' && meta.hasAlpha && meta.pages > 1 && meta.loop === 0,
    `${src}: expected a transparent, looping WebP animation`);
  assert(meta.delay?.every(ms => ms > 0) && meta.delay.reduce((a, b) => a + b, 0) === cycleMs,
    `${src}: animation duration does not match cycleMs`);
}

export async function checkHeroSheets() {
  const sheets = JSON.parse(await readFile('src/components/illustration-layers.json', 'utf8'));
  let vectors = 0, animations = 0;
  for (const sheet of Object.values(sheets)) {
    await checkHeroSheet(sheet, await readFile('public' + sheet.src));
    for (const {svgMotion, carouselMotion} of sheet.layers) {
      if (carouselMotion) {
        await checkCarouselMotion(carouselMotion, sheet.cycleMs, await readFile('public' + carouselMotion.src));
        animations++;
      }
      if (!svgMotion) continue;
      checkHeroMotion(svgMotion, sheet.cycleMs, await readFile('public' + svgMotion.src));
      vectors++;
    }
  }
  console.log(`Checked ${Object.keys(sheets).length} hero sheets, ${vectors} SVG loops and ${animations} WebP loops.`);
}
