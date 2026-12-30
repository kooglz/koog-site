import { useState, type CSSProperties } from 'react';
import { sheetFor, type MotionAsset } from './heroAssets';
import { getAssetUrl } from '../assetUrl';

interface ArtworkProps {
  image: string;
  alt: string;
  playMotion?: boolean;
  onSheetReady?: (image: string) => void;
  showcase?: 'playing' | 'paused';
}

// Register each transparent loop against the static figure's visible bounds.
// Keep the high-resolution sprite in place until the motion file has decoded.
function CharacterLoop({src, bounds}: MotionAsset) {
  const [left, top, width, height] = bounds;
  return <img className="figure-loop" src={getAssetUrl(src)} alt="" draggable={false}
    decoding="async" fetchPriority={src.endsWith('.svg') ? 'auto' : 'low'}
    style={{left:left+'%',top:top+'%',width:width+'%',height:height+'%'}}
    onLoad={e=>e.currentTarget.classList.add('is-ready')}
    onError={e=>e.currentTarget.classList.remove('is-ready')}/>;
}

export default function HeroArtwork({ image, alt, showcase, playMotion, onSheetReady }: ArtworkProps) {
  const [error, setError] = useState(false);
  const sheet = sheetFor(image);
  if (!sheet || error) return (
    <span className={'poster-frame' + (image.includes('/happiness-market-backdrop.webp') ? ' is-wide' : '')}>
      <img src={image} alt={alt} draggable={false} decoding="async" fetchPriority="high" />
    </span>
  );

  const src = getAssetUrl(sheet.src);
  // Project loops have a separate layout from homepage animation.
  const layers = showcase ? sheet.layers.filter(layer => layer.loop) : sheet.layers;
  return (
    <span className="paper-scene" role="img" aria-label={alt}>
      {layers.map((layer, i) => {
        const {left,width,height,sway} = layer;
        const {x,y,r} = (showcase && layer.loop?.position) || layer;
        const motion = showcase === 'playing' ? layer.loop
          : playMotion ? layer.carouselMotion ?? layer.svgMotion : undefined;
        const lead = i === layers.length - 1;
        return (
          <span key={i} className="paper-figure" style={{
            left: (x - width / 2) / 12 + '%', top: (y - height / 2) / 10 + '%',
            width: width / 12 + '%', height: height / 10 + '%', rotate: r + 'deg',
            '--delay': (lead ? 40 : 85 + i * 18) + 'ms',
            '--phase': -(i * .37) + 's',
            '--tilt': (x < 600 ? -1 : 1) * 2.5 + 'deg',
            '--origin-x': ((600-x)/32) + '%',
            '--origin-y': ((500-y)/28) + '%',
          } as CSSProperties}>
            <span className="figure-media">
              {motion && <CharacterLoop {...motion}/>}
              {(sway ? [sway.left, left] : [left]).map(offset => (
                <span key={offset} className="figure-window"
                  style={sway && offset === sway.left ? { transformOrigin: sway.origin.join('% ') + '%' } : undefined}>
                  <img src={src} alt="" draggable={false} decoding="async" fetchPriority="high"
                    onLoad={({ currentTarget: img }) => {
                      // Never expose a crop until the decoded atlas fits this layout.
                      if (img.naturalWidth !== sheet.width || img.naturalHeight !== sheet.height) {
                        setError(true);
                        return;
                      }
                      img.classList.add('is-ready');
                      if (lead) onSheetReady?.(image);
                    }}
                    onError={() => setError(true)} style={{
                      width: 100 * sheet.width / width + '%', height: 100 * sheet.height / height + '%',
                      left: -100 * offset / width + '%',
                    }} />
                </span>
              ))}
            </span>
            <span className="figure-hit" />
          </span>
        );
      })}
    </span>
  );
}
