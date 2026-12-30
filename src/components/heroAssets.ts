import sheets from './illustration-layers.json';
import { getAssetUrl } from '../assetUrl';

export type MotionAsset = { src: string; bounds: number[] };

interface FigureSheet {
  src: string;
  cycleMs?: number;
  width: number;
  height: number;
  layers: {
    x: number; y: number; r: number; left: number; width: number; height: number;
    name: string[];
    focus?: string;
    // A second strip shares the figure's bounds and pivots behind it.
    sway?: { left: number; origin: number[] };
    svgMotion?: MotionAsset;
    carouselMotion?: MotionAsset;
    loop?: MotionAsset & { position?: { x: number; y: number; r: number } };
  }[];
}

export function sheetFor(image: string): FigureSheet | undefined {
  const key = image.split('?')[0].split('/').pop() as keyof typeof sheets;
  if (!Object.hasOwn(sheets, key)) return undefined;
  // A replacement in the CMS must supersede the hand-arranged scene.
  const sheet = sheets[key];
  return image.endsWith('?v=' + sheet.revision) ? sheet : undefined;
}
export const isLayered = (image: string) => !!sheetFor(image);
export const artworkSource = (image: string) => {
  const sheet = sheetFor(image);
  return sheet ? getAssetUrl(sheet.src) : image;
};
