import { useId, type ReactNode } from 'react';
import type { Scene } from './heroScenes';
import './hero-atmosphere.css';

function radial(n: number, ray: ReactNode) {
  return Array.from({length:n}, (_,i) => <g key={i} transform={'rotate(' + (i*360/n) + ')'}>{ray}</g>);
}

// Small vectors in a common 100-unit frame, with the origin at the centre.
// 卷卷来 · art.py flower(): four folded petals and a square at the centre.
// Reuse the same silhouette in the fine engraving and the full-colour accents.
const haitangPetal = 'M0 0C-4-6-19-10-17-19C-15-29-5-24 0-30C5-24 15-29 17-19C19-10 4-6 0 0Z';
const motifs = {
  star: <path d="M0-50Q4-5 39 0Q4 5 0 50Q-4 5-39 0Q-4-5 0-50Z"/>,
  haitang: <g transform="scale(1.58)" stroke="var(--thread)" strokeWidth="1.5">
    {radial(4, <>
      <path d={haitangPetal}/>
      <path d="M0-5Q-9-13 0-22Q9-13 0-5Z" fill="var(--core)" stroke="none"/>
    </>)}
    <circle r="7.5" fill="var(--core)"/>
    <rect x="-3" y="-3" width="6" height="6" fill="var(--thread)" stroke="none"/>
  </g>,
  bloom: <g stroke="var(--thread)" strokeWidth="3">
    {radial(5, <path d="M0 0C-16-6-33-41-12-46Q-6-48 0-41Q6-48 12-46C33-41 16-6 0 0ZM0 0V-22"/>)}
    <circle r="10" fill="#ffce57"/>
  </g>,
  firework: <g>
    {radial(8, <><path d="M0-9Q-5-34 0-41Q5-34 0-9"/><circle cy="-47" r="2"/>
      <path fill="var(--thread)" transform="rotate(22.5)" d="M0-8Q-4-20 0-30Q4-20 0-8"/></>)}
    <circle r="5" fill="var(--thread)"/>
  </g>,
  petal: <path d="M-24 39C-41 0-10-43 32-40L25-26L38-25Q29 22-15 32Q8 7 10-9Q0 9-24 39"/>,
  leaf: <path d="M-39 36Q-51-22 41-39Q34 30-25 36L14-15Z"/>,
  heart: <path d="M0 39C-95-18-18-64 0-26C22-64 92-18 0 39Z"/>,
  note: <path d="M-24-26L33-40V16C33 38 0 40 0 23Q1 10 23 10V-17L-14-7V30C-14 51-47 52-47 36Q-46 22-24 24Z"/>,
  drum: <g fill="none" stroke="currentColor" strokeWidth="5">
    <circle r="40"/><circle r="31" strokeDasharray="1 11"/>
    {radial(4,<path d="M-7-6V-20H8L18-9V5H9V-4"/>)}
  </g>,
  knot: <g fill="none" stroke="currentColor" strokeWidth="5">
    {radial(4,<path d="M-26 0L3-29Q20-46 0-46C-17-46-18-35-5-22L15-2L0 13L-10 3"/>)}
  </g>,
  paw: <><ellipse cy="16" rx="27" ry="20"/><circle cx="-33" cy="-6" r="10"/><circle cx="-11" cy="-24" r="11"/><circle cx="15" cy="-24" r="11"/><circle cx="35" cy="-4" r="9"/></>,
  crescent: <path d="M11-44A45 45 0 1 0 43 19Q-24 28 11-44Z"/>,
  tiles: <><path d="M-42-42H-2V-2H-42ZM5-2L42-42V-2Z"/><circle cx="22" cy="22" r="20" fill="var(--thread)"/><path d="M-42 36V4H-9Z" fill="var(--thread)"/></>,
  steam: <path d="M10 46C-68 21 33-6-7-49C46-10-44 14 10 46ZM25 23Q49 2 23-18Q37 1 25 23Z"/>,
  silk: <g>
    <path d="M-38 47C-65 6 48-11 19-48C68-11-48 14-38 47"/>
    <path fill="var(--thread)" d="M-22 47C-51 9 47 14 39-35C64 17-40 23-22 47"/>
  </g>,
  jade: <g fill="none" stroke="currentColor" strokeWidth="4.5">
    {radial(6,<path d="M0-4Q-19-32 0-45Q19-32 0-4"/>)}
    <circle r="8" fill="var(--thread)"/>
  </g>,
};
type Mark = keyof typeof motifs;
type Accent = [Mark, number, number, number]; // centre x/y and width, as percentages of the art cell
const accents: Record<Exclude<Scene, 'snow'|'frost'|'koi'|'meadow'>, Accent[]> = {
  rams: [['haitang',10,46,6],['firework',69,87,8],['bloom',89,45,5],['star',34,13,4]],
  fortune: [['firework',85,24,12],['haitang',16,84,6],['bloom',65,12,5],['knot',10,53,4]],
  dragon: [['haitang',10,22,7],['haitang',90,74,6],['bloom',17,80,4],['knot',79,12,5]],
  spring: [['firework',10,45,14],['firework',85,16,13],['haitang',12,85,6],['haitang',92,60,5]],
  flower: [['jade',10,43,9],['petal',35,9,5],['petal',87,38,6],['petal',76,87,4],['petal',13,80,4]],
  market: [['heart',23,13,6],['star',75,11,8],['heart',83,88,5],['star',17,88,7]],
  music: [['note',11,50,6],['note',87,64,5],['note',42,13,4],['note',21,87,4]],
  museum: [['drum',9,36,9],['firework',86,37,11],['drum',88,69,6],['star',52,84,7]],
  zodiac: [['knot',10,43,8],['haitang',89,49,7],['knot',83,89,6],['haitang',17,87,5]],
  animals: [['leaf',8,48,6],['leaf',88,45,7],['paw',21,88,6],['paw',79,87,5],['leaf',50,11,5]],
  portrait: [['bloom',20,16,9],['petal',89,32,7],['bloom',80,81,8],['petal',14,77,6],['petal',36,90,4]],
  tea: [['steam',46,15,10],['steam',54,13,6],['leaf',10,72,5],['leaf',83,17,7],['leaf',26,12,4]],
  geometry: [['tiles',9,44,8],['tiles',59,12,7],['tiles',87,51,8],['tiles',32,86,5]],
  cats: [['paw',13,75,7],['crescent',19,21,10],['paw',87,44,6],['star',65,84,8]],
  wings: [['haitang',12,40,7],['haitang',87,68,6],['haitang',70,12,4],['petal',27,86,3]],
  ink: [['haitang',11,48,6],['haitang',87,52,5],['drum',52,86,7],['drum',36,9,6]],
  opera: [['silk',11,55,13],['bloom',14,22,8],['silk',88,37,15],['petal',73,13,6],['bloom',86,79,7]],
  horses: [['haitang',10,54,7],['haitang',90,44,6],['bloom',43,10,4],['haitang',29,87,4],['knot',87,78,6]],
};

function ornament([name,x,y,size]: Accent, i: number) {
  return <svg key={i} className={'ornament mark-'+name} viewBox="-50 -50 100 100" fill="currentColor"
    strokeLinecap="round" strokeLinejoin="round"
    style={{left:x+'%', top:y+'%', width:size+'%', animationDelay:-(i*.69+.28)+'s'}}>
    {motifs[name]}
  </svg>;
}

// A 32-unit swatch per project. Pitch is measured in the dial's 404-unit
// viewBox, so the number of repeats stays the same on phones and desktops.
function plate(scene: Scene, id: string) {
  const print = (pitch: number, swatch: ReactNode, angle = -15) => <>
    <defs>
      <pattern id={id} patternUnits="userSpaceOnUse" width={pitch} height={pitch}
        viewBox="-16 -16 32 32" patternTransform={`rotate(${angle})`}>
        {swatch}
      </pattern>
    </defs>
    <circle r="200" fill={`url(#${id})`}/>
  </>;
  const lozenge = <path d="M11 7L14 11L11 15L8 11Z"/>;
  const haitang = <>
    {radial(4, <path transform="scale(.34)" d={haitangPetal} />)}
    <rect x="-2.5" y="-2.5" width="5" height="5" fill="var(--thread)"/>
  </>;

  switch (scene) {
    case 'rams': // Square-holed coins on the peach ram
      return print(27, <>
        <path fillRule="evenodd" d="M-10 0a10 10 0 1 0 20 0a10 10 0 1 0-20 0M-4-4h8v8h-8Z"/>
        {lozenge}
      </>, 20);
    case 'fortune':
      return print(30, <>
        {radial(8, <path d="M0-4Q-7-9 0-14Q7-9 0-4Z"/>)}
        <circle r="2.6"/>{lozenge}
      </>, -10);
    case 'dragon': // Glazed tile ends along a roof ridge
      return print(24, <>
        <path fill="none" stroke="currentColor" strokeWidth="2.6"
          d="M-11 0V-2A11 11 0 0 1 11-2V0M-8 3H8L6 12H-6Z"/>
        <circle cy="-4" r="3.4"/>
        <circle cx="13" cy="10" r="1.8"/>
      </>, -9);
    case 'flower':
      return print(31, <>
        {radial(12, <path d="M0-2C-2-5-2-10 0-13C2-10 2-5 0-2Z"/>)}
        <circle r="2"/>
      </>);
    case 'wings':
      return print(28, <>
        <g stroke="currentColor" strokeWidth="5" fill="none">{haitang}</g>
        {lozenge}
      </>, 45);
    case 'spring':
      return <>
        {print(34, <>{haitang}{lozenge}</>, 12)}
        <g opacity=".38">{radial(48, <path d="M-3-199L0-35L3-199Z"/>)}</g>
      </>;
    case 'zodiac':
      return print(28, <>
        <path fillRule="evenodd" d="M-13-5L-9-11L-5-7L0-13L5-7L9-11L13-5L9 8H-9ZM0-6L-5 0L0 5L5 0Z"/>
        <path fill="var(--glint)" d="M-6 10H6L0 15Z"/>
      </>, -10);
    case 'portrait': // Strings of beads
      return print(24, <>
        <path fill="none" stroke="currentColor" strokeWidth="2" d="M-16 3Q0 13 16 3M0 2V8"/>
        <path d="M0-13Q12 2 0 2Q-12 2 0-13Z"/>
        <circle cx="11" cy="-4" r="2.5"/><circle cx="-11" cy="-4" r="2.5"/>
        <circle cy="12" r="3" fill="var(--inlay)"/>
      </>, 6);
    case 'tea': // Lattice with a square opening
      return print(32, <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="miter"
        d="M-16-11H16M-16 11H16M-11-11V11M11-11V11M0-16V-6M0 6V16M-16 0H-6M6 0H16M-6-6H6V6H-6Z"/>, 45);
    case 'ink': // Square spirals from the rubbing
      return print(26, <>
        <path d="M-11 9V-11H9V6H-4V-5H3V0" stroke="currentColor" strokeWidth="2.9" fill="none" strokeLinejoin="miter"/>
        {lozenge}
      </>, -8);
    case 'opera':
      return print(32, <g transform="translate(0 10)">
        <path opacity=".45" d="M-14-14A20 20 0 0 1 14-14L3-3A4 4 0 0 0-3-3Z"/>
        {Array.from({length:7}, (_,i) => <path key={i} transform={`rotate(${(i-3)*14})`} d="M-1-20H1L0-2Z"/>)}
        <circle r="1.8"/>
      </g>);
    case 'horses': // Curled saddle embroidery and studs
      return print(27, <>
        <path d="M-12 10C-8-5-14-13-2-13C12-13 13 2 4 3C-5 5-6-7 1-6C-3-4 1 2 4-3C8-10-7-13-7-4Q-6 6-12 10Z"/>
        <circle cx="11" cy="9" r="2.5" fill="var(--inlay)"/>
        <path d="M-7 11Q5 9 6 4Q5 14-7 11Z"/>
      </>, 18);
    default:
      // Contemporary illustration, 3D work and character stickers use the
      // unprinted gradient beneath the artwork. Floating accents stay separate.
      return null;
  }
}

function DialPrint({scene}: {scene:Scene}) {
  const id = useId();
  const print = plate(scene, id);
  if (!print) return null;
  return <svg className="medallion" data-pattern={scene} viewBox="-202 -202 404 404"
    fill="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
    {print}
  </svg>;
}

// Two repeating fields drift at different speeds. Their tiles meet exactly at the loop boundary.
function Powder({near}: {near:boolean}) {
  const count = near ? 18 : 44;
  const specks = Array.from({length:count}, (_,i) => {
    const n = i + (near ? 73 : 0);
    const x = 9 + ((n*127 + n*n*13) % 584), y = (n*83 + n*n*7) % 400;
    const r = near ? 2.4 + n%3 : .95 + n%4*.4;
    return <g key={i} transform={'translate('+x+' '+y+')'} opacity={.48+(n%6)*.09}>
      {near && i%4===0 && <circle r={r*3.25} opacity=".16"/>}
      <circle r={r}/>
    </g>;
  });
  return <svg className={'powder '+(near ? 'near' : 'far')} viewBox="0 0 600 800" preserveAspectRatio="none">
    {specks}<g transform="translate(0 400)">{specks}</g>
  </svg>;
}
const crystals = [
  [8,20,7.5,5.6],[89,62,8,4.5],[18,82,4.5,7.4],[72,10,4.3,6.7],
  [4,61,3.4,7],[81,37,3,7.8],[32,11,5.2,6.3],[94,83,3.5,7.2],
];
function Snow() {
  return <>
    <Powder near={false}/><Powder near/>
    {crystals.map(([x,y,size,speed],i) => (
      <svg className="crystal" key={i} viewBox="-50 -50 100 100" fill="none" stroke="currentColor" strokeLinecap="round"
        strokeLinejoin="round" strokeWidth={size>5 ? 4.2 : 6}
        style={{left:x+'%',top:y+'%',width:size+'%',animationDuration:speed+'s',animationDelay:-speed*y/100+'s'}}>
        {radial(6,i%2 ?
          <path d="M0-45V0M-10-36L0-26L10-36M-9-23L0-15L9-23"/> :
          <path d="M0-43V0M-9-35L0-27L9-35M-13-29L0-17L13-29M-8-13H8M0-48L-3-43L0-38L3-43Z"/>)}
      </svg>
    ))}
  </>;
}

const glints: Accent[] = [['star',6,29,3.5],['star',69,7,3.4],['star',91,54,4.7],['star',22,72,4.6],['star',12,65,2],['star',75,89,3]];
export default function HeroAtmosphere({scene}: {scene:Scene}) {
  return (
    <span className="hero-weather" aria-hidden="true">
      <DialPrint scene={scene}/>
      {scene==='snow' || scene==='frost' ? <Snow/> :
        scene==='meadow' ? (
          <span className="meadow-charms">
            <span className="meadow-cloud" />
            <span className="meadow-cloud" />
            <span className="meadow-orange" />
            <span className="meadow-flower" />
            <span className="meadow-flower" />
          </span>
        ) :
        scene==='koi' ? (
          <span className="koi-garden">
            <span className="koi-plum" />
            <span className="koi-plum" />
            <span className="koi-seals" />
            <span className="koi-bubbles left" />
            <span className="koi-bubbles right" />
            <span className="koi-bubbles upper" />
          </span>
        ) :
        <span className="hero-accents">{accents[scene].map(ornament)}</span>
      }
      <span className="hero-glints">{glints.map(ornament)}</span>
    </span>
  );
}
