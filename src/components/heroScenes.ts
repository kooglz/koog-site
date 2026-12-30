import type { CSSProperties } from 'react';
import { getAssetUrl } from '../assetUrl';

// The artwork, its reflection of light and the dark background share a palette.
const palettes = {
  meadow:   ['#dbf4ea', '#153046', '#27797d', '#ffbb59'],
  koi:      ['#fff1dc', '#242041', '#73528c', '#ffc982'],
  snow:     ['#cfe6ff', '#242354', '#507fef', '#ffa8c4'],
  rams:     ['#ffdfdf', '#591333', '#d12657', '#ffcd64'],
  fortune:  ['#ffe5ac', '#581222', '#c43020', '#ffce58'],
  dragon:   ['#ffdb9f', '#591b27', '#d84023', '#ffc25c'],
  spring:   ['#ffe0d4', '#652033', '#db3555', '#ffb136'],
  frost:    ['#cfecee', '#103851', '#1284ab', '#8beaff'],
  flower:   ['#d2eadf', '#0a3b36', '#178777', '#eab257'],
  market:   ['#ffdaed', '#421756', '#b83398', '#ff99d0'],
  music:    ['#ffedb1', '#54234b', '#c85563', '#ffae45'],
  museum:   ['#e6dcff', '#332362', '#7850d3', '#ffd064'],
  zodiac:   ['#ffe4b8', '#63231c', '#e95529', '#ffc44a'],
  animals:  ['#d4f1cd', '#073f3a', '#119473', '#b8eb5d'],
  portrait: ['#ffdcd7', '#59203d', '#be467b', '#ffbabb'],
  tea:      ['#d5ece3', '#083d40', '#0c8c88', '#85e9db'],
  geometry: ['#e0e4ff', '#1b3067', '#405fde', '#ff975c'],
  cats:     ['#ffe0d3', '#681d2a', '#db2f40', '#ffbf86'],
  wings:    ['#ceebe9', '#123d50', '#1f8899', '#ffbe72'],
  ink:      ['#ffebce', '#502337', '#a84944', '#ffdb90'],
  opera:    ['#ffdeed', '#43184f', '#a9438c', '#ff9887'],
  horses:   ['#f4e2ba', '#262959', '#455994', '#eda842'],
};
export type Scene = keyof typeof palettes;
const projects: Record<string, Scene> = {
  'yunmiemie': 'meadow',
  'spring-koi': 'koi',
  'six-rams': 'rams', 'black-ram': 'fortune',
  'warm-snow': 'snow', 'rooftops': 'dragon', 'spring-box': 'spring',
  'winter-blooms': 'flower',
  'happiness-market': 'market', 'tangtouya-ip': 'music', 'museum-showstoppers': 'museum',
  '5': 'zodiac', 'animal-lineup': 'animals', headdresses: 'portrait',
  'tea-windows': 'tea', 'horse-shapes': 'horses', '9': 'cats', '2': 'ink', 'opera-ribbons': 'opera',
};

export function sceneFor(project = '', image = ''): Scene {
  const path = image.split('?')[0];
  if (path.endsWith('/hero-duck.webp')) return 'frost';
  if (path.endsWith('/frame-12522.jpg')) return 'geometry';
  if (path.endsWith('/s2c2ds.jpg')) return 'wings';
  return projects[project] ?? 'museum';
}

export function sceneStyle(scene: Scene) {
  const [paper, night, glow, glint] = palettes[scene];
  const colors = { '--paper': paper, '--night': night, '--glow': glow, '--glint': glint };
  if (scene === 'meadow') {
    const charm = (name: string) => `url("${getAssetUrl('/works/yun-26/' + name + '.webp')}")`;
    return { ...colors, '--cloud': charm('cloud'), '--orange': charm('orange'), '--daisy': charm('flower') } as CSSProperties;
  }
  if (scene !== 'koi') return colors as CSSProperties;
  const motif = (name: string) => `url("${getAssetUrl('/works/koi-26/' + name + '.svg')}")`;
  return {
    ...colors, '--brocade': motif('brocade'), '--corner': motif('corner'),
    '--butterfly': motif('butterfly'), '--plum': motif('plum'),
  } as CSSProperties;
}

// Each small SVG contains outlines for both themes, without an installed typeface.
// Edited or new titles always fall back to the current live text.
export const titleArt: Record<string, string> = {
  "锦鳞迎春": 'koi',
  "羊羊得意": 'rams',
  "黑羊献瑞": 'fortune',
  "故宫屋脊十兽": 'rooftops',
  "四季团花 · 冬": 'flower',
  "好事卷卷来": 'spring',
  "烫头鸭入冬篇": 'frost',
  "幸福好物集": 'market',
  "烫头鸭": 'music',
  "博物馆的显眼包": 'museum',
  "文创生肖插画": 'zodiac',
  "动物点名册": 'animals',
  "头饰的轮廓": 'portrait',
  "窗前一壶茶": 'tea',
  "几何马": 'geometry',
  "大牙猫": 'cats',
  "飞燕与云马": 'wings',
  "汉代拓片重构": 'ink',
  "一袖春色": 'opera',
  "马纹图谱": 'horses',
};
