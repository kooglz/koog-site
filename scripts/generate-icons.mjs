// Run from the repository root after replacing the two approved black-silver masters.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const source = readFileSync('src/assets/koog-glass.png');
const vector = readFileSync('public/koog-glass.svg', 'utf8');
const { width, height, hasAlpha } = await sharp(source).metadata();
if (width !== 2048 || height !== 2048 || hasAlpha) throw Error('Expected the opaque 2048px KOOG master');

mkdirSync('public/icons', { recursive: true });
const png = new Map();
for (const size of [16, 32, 48, 180, 192, 512]) {
  png.set(size, await sharp(source).resize(size).png({ compressionLevel: 9 }).toBuffer());
}
for (const [file, size] of Object.entries({
  'icons/favicon-16x16.png': 16,
  'icons/favicon-32x32.png': 32,
  'apple-touch-icon.png': 180,
  'apple-touch-icon-precomposed.png': 180,
  'icons/apple-touch-icon.png': 180,
  'new-logo.png': 180,
  'icons/pwa-192x192.png': 192,
  'icons/pwa-512x512.png': 512,
  // The entire K and orbit already fit the central 80% circle. Keep the glass edge to edge.
  'icons/maskable-icon-512x512.png': 512,
})) writeFileSync('public/' + file, png.get(size));

// ICO directory followed by its PNG frames, including the browser's root fallback.
const sizes = [16, 32, 48];
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
for (const [i, size] of sizes.entries()) {
  const entry = 6 + i * 16;
  header[entry] = header[entry + 1] = size;
  header.writeUInt16LE(1, entry + 4);
  header.writeUInt16LE(24, entry + 6);
  header.writeUInt32LE(png.get(size).length, entry + 8);
  header.writeUInt32LE(offset, entry + 12);
  offset += png.get(size).length;
}
const ico = Buffer.concat([header, ...sizes.map(size => png.get(size))]);
for (const file of ['public/favicon.ico', 'public/icons/favicon.ico']) writeFileSync(file, ico);

// Safari pinned tabs use a monochrome silhouette, without the opaque square.
const faces = [...vector.matchAll(/<path id="face-[^"]+" d="([^"]+)"/g)].map(m => m[1]);
const star = vector.match(/<path fill="white" d="([^"]+)"/)?.[1];
const orbit = vector.match(/<path id="koog-orbit" d="([^"]+)"/)?.[1];
if (faces.length !== 4 || !star || !orbit) throw Error('Incomplete KOOG paths');
writeFileSync('public/icons/pinned-tab.svg', [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-23 -102 840 840" fill="black">',
  ...[...faces, star].map(d => '  <path d="' + d + '"/>'),
  '  <path d="' + orbit + '" stroke="black" stroke-width="4" stroke-linejoin="round"/>',
  '</svg>', '',
].join('\n'));

// The static editor is served without Vite transforms, including during local editing.
for (const file of ['public/admin/index.html', 'public/admin/config.yml']) {
  const content = readFileSync(file, 'utf8');
  writeFileSync(file, content.replace(/(new-logo\.png|icons\/favicon-32x32\.png)(?:\?v=[a-f0-9]+)?/g,
    (_, path) => path + '?v=' + createHash('sha256').update(readFileSync('public/' + path)).digest('hex').slice(0, 12)));
}
