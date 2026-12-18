import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import HeroArtwork from './HeroArtwork';
import { sceneFor, sceneStyle } from './heroScenes';
import { sheetFor } from './heroAssets';
import type { HeroSlide } from './HeroCarousel';

export default function CharacterShowcase({slides, cn, obscured}: {
  slides: HeroSlide[]; cn: boolean; obscured: boolean;
}) {
  const choices = slides.filter(slide => sheetFor(slide.image)?.layers.some(part => part.loop));
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const panel = useRef<HTMLElement>(null);
  const selected = choices[index] ?? choices[0];
  useEffect(() => {
    const node = panel.current;
    if (!node) return;
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    const preference = () => setPaused(query.matches);
    let inView = false;
    const sync = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    observer.observe(node);
    document.addEventListener('visibilitychange', sync);
    query.addEventListener('change', preference);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      query.removeEventListener('change', preference);
    };
  }, [selected]);
  if (!selected) return null;
  const scene = sceneFor(selected.project_id, selected.image);
  return (
    <section className="character-showcase" ref={panel} style={sceneStyle(scene)}
      aria-label={cn ? '角色动图' : 'Animated characters'}>
      <div className="character-stage">
        <HeroArtwork key={selected.image} image={selected.image} alt={(cn ? selected.alt : selected.alt_en) || ''}
          showcase={visible && !obscured && !paused ? 'playing' : 'paused'}/>
      </div>
      <div className="character-controls">
        {choices.length > 1 ? choices.map((item,i) =>
          <button type="button" key={item.image} aria-pressed={selected === item} onClick={()=>setIndex(i)}>
            {sceneFor(item.project_id,item.image)==='frost' ? (cn ? '入冬篇' : 'Winter') : (cn ? '兴趣班' : 'Hobbies')}
          </button>) : <strong>{cn ? '馆藏动起来' : 'Objects in motion'}</strong>}
        <button type="button" aria-label={paused ? (cn ? '播放动图' : 'Play animation') : (cn ? '暂停动图' : 'Pause animation')}
          onClick={()=>setPaused(value=>!value)}>
          {paused ? <Play size={16}/> : <Pause size={16}/>}
        </button>
      </div>
    </section>
  );
}
