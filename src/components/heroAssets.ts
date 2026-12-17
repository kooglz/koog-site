import sheets from './illustration-layers.json';
import { getAssetUrl } from '../assetUrl';

export function sheetFor(image: string) {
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
