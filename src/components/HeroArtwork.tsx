import { useState, type CSSProperties } from 'react';
import { sheetFor } from './heroAssets';
import { getAssetUrl } from '../assetUrl';

export default function HeroArtwork({ image, alt }: { image: string; alt: string }) {
  const [error, setError] = useState(false);
  const sheet = sheetFor(image);
  if (!sheet || error) return (
    <span className={'poster-frame' + (image.includes('/happiness-market-backdrop.webp') ? ' is-wide' : '')}>
      <img src={image} alt={alt} draggable={false} decoding="async" fetchPriority="high" />
    </span>
  );

  // All figures in the scene share one versioned WebP request. The last is the lead.
  const src = getAssetUrl(sheet.src);
  return (
    <span className="paper-scene" role="img" aria-label={alt}>
      {sheet.layers.map(({x, y, r, left, width, height}, i) => (
        <span key={i} className="paper-figure" style={{
          left: (x - width / 2) / 12 + '%', top: (y - height / 2) / 10 + '%',
          width: width / 12 + '%', height: height / 10 + '%', rotate: r + 'deg',
          '--delay': (i === sheet.layers.length - 1 ? 40 : 85 + i * 18) + 'ms',
          '--tilt': (x < 600 ? -1 : 1) * 2.5 + 'deg',
        } as CSSProperties}>
          <span className="figure-window">
            <img src={src} alt="" draggable={false} decoding="async" fetchPriority="high"
              onError={() => setError(true)} style={{
                width: 100 * sheet.width / width + '%', height: 100 * sheet.height / height + '%',
                left: -100 * left / width + '%',
              }} />
          </span>
          <span className="figure-hit" />
        </span>
      ))}
    </span>
  );
}
