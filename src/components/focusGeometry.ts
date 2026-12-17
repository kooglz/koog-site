import { getAssetUrl } from '../assetUrl';
import { sheetFor } from './heroAssets';
import regions from './illustration-areas.json';

type Item = {
  src: string;
  ratio: number;
  label?: string[];
  crop?: number[];
  upgrade?: string;
  transparent?: boolean;
  rotation?: number;
  bounds: () => DOMRect;
};
export type Selection = { items: Item[]; index: number };

const panelLabels: Record<string, string[][]> = {
  'happiness-market-backdrop.webp': [['左幅 · 幸福好物集', 'Left · Market name'], ['中幅 · 幸福开市！', 'Center · Opening'], ['右幅 · 好物相逢', 'Right · Welcome']],
};
const seasons = [
  ['春 · 玉兰', 'Spring · Magnolia', 'opening'],
  ['夏 · 荷叶', 'Summer · Lotus', '01'],
  ['秋 · 银杏', 'Autumn · Ginkgo', '02'],
  ['冬 · 红梅', 'Winter · Plum blossom', '03'],
];

function area(element: HTMLElement, box: number[]) {
  const a = element.getBoundingClientRect();
  const [x, y, w, h] = box;
  return new DOMRect(a.x + x * a.width / 100, a.y + y * a.height / 100, w * a.width / 100, h * a.height / 100);
}

export function selectArtwork(root: HTMLElement, target: HTMLElement, url: string,
  point?: { clientX: number; clientY: number }): Selection {
  const figures = Array.from(root.querySelectorAll<HTMLElement>('.paper-figure'));
  const sheet = sheetFor(url);
  if (figures.length && sheet) {
    const items = sheet.layers.map((part, i) => ({
      src: getAssetUrl(sheet.src), ratio: part.width / part.height, transparent: true,
      upgrade: 'focus' in part && part.focus ? getAssetUrl(part.focus) : undefined,
      label: part.name, rotation: part.r,
      crop: [100 * part.left / sheet.width, 0, 100 * part.width / sheet.width, 100 * part.height / sheet.height],
      bounds: () => figures[i].getBoundingClientRect(),
    }));
    const hit = target.closest<HTMLElement>('.paper-figure');
    if (hit) return { items, index: figures.indexOf(hit) };
    // Include horns and wings beyond each elliptical pointer target.
    if (point) {
      for (let i = items.length - 1; i >= 0; --i) {
        const rect = items[i].bounds();
        if (point.clientX >= rect.left && point.clientX <= rect.right &&
            point.clientY >= rect.top && point.clientY <= rect.bottom) return {items, index: i};
      }
    }
    return {items, index: items.length - 1};
  }

  const img = root.querySelector('img')!;
  const src = img.src;
  const ratio = img.naturalWidth / img.naturalHeight || .75;
  const name = decodeURIComponent(src.split('?')[0].split('/').pop() || '');
  const main = img.getBoundingClientRect();
  const x = point ? (point.clientX - main.left) / main.width : -1;
  const y = point ? (point.clientY - main.top) / main.height : -1;
  const items: Item[] = [{src, ratio, bounds: () => img.getBoundingClientRect(),
    transparent: name.startsWith('hero-')}];
  let index = 0;
  if (Object.hasOwn(regions, name)) {
    const boxes = regions[name as keyof typeof regions];
    boxes.forEach((box,i) => {
      const [l,t,w,h] = box;
      if (x*100 >= l && x*100 <= l+w && y*100 >= t && y*100 <= t+h) index = items.length;
      const season = name === 'four-seasons-cover.webp' && seasons[i];
      items.push(season ? {
        src: getAssetUrl('/works/editions-26/four-seasons-' + season[2] + '.webp'),
        label: season, ratio: .75, bounds: () => area(img, box),
      } : {
        src, crop: box, ratio: ratio*w/h, bounds: () => area(img, box),
        label: panelLabels[name]?.[i],
      });
    });
  }
  return { items, index };
}
