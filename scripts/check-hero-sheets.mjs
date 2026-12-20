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
  for (const part of [...layers].sort((a, b) => a.left - b.left)) {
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

export async function checkHeroSheets() {
  const sheets = JSON.parse(await readFile('src/components/illustration-layers.json', 'utf8'));
  for (const sheet of Object.values(sheets)) {
    await checkHeroSheet(sheet, await readFile('public' + sheet.src));
  }
  console.log(`Checked ${Object.keys(sheets).length} hero sheets, versioned paths and crop bounds.`);
}
