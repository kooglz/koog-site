import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import sharp from 'sharp';
import { checkCarouselMotion, checkHeroMotion, checkHeroSheet } from './check-hero-sheets.mjs';

// Two figures, one transparent gutter, and a barely visible pixel on the last row.
const alpha = [
  255, 255, 0, 255, 255,
  255,   0, 0,   0, 255,
    0,   1, 0,   0,   0,
];
const pixels = Buffer.from(alpha.flatMap(a => [24, 80, 120, a]));
const bytes = await sharp(pixels, { raw: { width: 5, height: 3, channels: 4 } })
  .webp({ lossless: true }).toBuffer();
const pathFor = data => '/works/motion-test-' + createHash('sha256').update(data).digest('hex').slice(0, 12) + '.webp';
const left = { left: 0, width: 2, height: 3 };
const right = { left: 3, width: 2, height: 2 };
const sheet = { src: pathFor(bytes), width: 5, height: 3, layers: [right, left] };

test('carousel WebP loops keep transparency and match the scene timing', async () => {
  const motion = {src: '/works/toy.webp', bounds: [-5, -8, 110, 116]};
  const frames = await sharp(Buffer.from([240, 80, 90, 245, 110, 180, 220, 120]), {
    raw: { width: 1, height: 2, pageHeight: 1, channels: 4 },
  }).webp({ lossless: true, delay: [50, 50], loop: 0 }).toBuffer();
  await checkCarouselMotion(motion, 100, frames);
  await assert.rejects(checkCarouselMotion(motion, 100, bytes), /looping WebP/);
  await assert.rejects(checkCarouselMotion(motion, 120, frames), /cycleMs/);
  await assert.rejects(checkCarouselMotion({...motion, bounds: [0, 0, 1, 0]}, 100, frames), /bounds/);
});

test('valid strips may be listed in drawing order without changing that order', async () => {
  await checkHeroSheet(sheet, bytes);
  assert.deepEqual(sheet.layers, [right, left]);
});

test('a swaying layer must have its own complete strip and a valid pivot', async () => {
  const paired = (leftOffset, origin) => checkHeroSheet({
    ...sheet, layers: [{ ...left, sway: { left: leftOffset, origin } }],
  }, bytes);
  await paired(3, [45, 60]);
  await assert.rejects(paired(1, [45, 60]), /overlapping/);
  await assert.rejects(paired(4, [45, 60]), /out-of-bounds/);
  await assert.rejects(paired(3, [45, 105]), /invalid sway pivot/);
});

test('rejects stale bytes even at matching dimensions, and replaced legacy files', async () => {
  const old = await sharp(bytes).negate({ alpha: false }).webp({ lossless: true }).toBuffer();
  assert.notEqual(pathFor(old), sheet.src);
  await assert.rejects(checkHeroSheet(sheet, old), /new filename/);
  for (const src of ['/works/motion-test.webp', '/works/editions-26/motion-warm-snow.webp']) {
    await assert.rejects(checkHeroSheet({ ...sheet, src }, bytes), /new filename/);
  }
});

test('requires the declared sheet dimensions and an alpha channel', async () => {
  for (const size of [{ width: 6 }, { height: 4 }]) {
    await assert.rejects(checkHeroSheet({ ...sheet, ...size }, bytes), /expected transparent/);
  }
  const opaque = await sharp(bytes).removeAlpha().webp({ lossless: true }).toBuffer();
  await assert.rejects(checkHeroSheet({ ...sheet, src: pathFor(opaque) }, opaque), /expected transparent/);
});

test('rejects overlapping, off-sheet, zero-size and fractional crops', async () => {
  for (const crop of [
    { left: 1 }, { left: -1 }, { width: 3 }, { height: 4 },
    { width: 0 }, { height: 0 }, { left: 2.5 },
  ]) {
    const layers = [{ ...right, ...crop }, left];
    await assert.rejects(checkHeroSheet({ ...sheet, layers }, bytes), /overlapping or out-of-bounds/);
  }
});

test('rejects a missing figure or even one clipped translucent pixel', async () => {
  await assert.rejects(checkHeroSheet({ ...sheet, layers: [] }, bytes), /no figure crops/);
  for (const layers of [[left], [right, { ...left, height: 2 }]]) {
    await assert.rejects(checkHeroSheet({ ...sheet, layers }, bytes), /artwork outside crop/);
  }
});

test('rejects a crop covering only the transparent gutter', async () => {
  const layers = [left, { left: 2, width: 1, height: 3 }, right];
  await assert.rejects(checkHeroSheet({ ...sheet, layers }, bytes), /empty crop at 2/);
});

test('motion allows transparent margins and requires versioned, self-contained SVG loops', () => {
  const loop = '<animate attributeName="opacity" dur="3s" repeatCount="indefinite" values="0;1;0"/>';
  const svg = content => Buffer.from(`<svg viewBox="0 0 10 10">${content}</svg>`);
  const asset = data => ({src: pathFor(data).replace('.webp', '.svg'), bounds: [-5, -10, 110, 120]});
  const data = svg(loop);
  checkHeroMotion(asset(data), 3000, data);
  assert.throws(() => checkHeroMotion(asset(data), 3000, svg('')), /new filename/);
  assert.throws(() => checkHeroMotion({...asset(data), bounds: [0, 0, 0, 1]}, 3000, data), /bounds/);
  assert.throws(() => checkHeroMotion(asset(data), 6000, data), /cycleMs/);
  const still = svg('<path d="M0 0"/>');
  assert.throws(() => checkHeroMotion(asset(still), 3000, still), /animation/);
  const external = svg(loop + '<use href="other.svg#ram"/>');
  assert.throws(() => checkHeroMotion(asset(external), 3000, external), /self-contained/);
});
