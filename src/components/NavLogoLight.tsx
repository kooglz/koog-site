import { useId } from 'react';

// Match koog-glass.svg in its own coordinates. Both clips stay fixed as the light moves.
export default function NavLogoLight() {
  const id = useId();
  return (
    <svg className="brand-light" viewBox="-23 -102 840 840" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={id + '-glass'}>
          <rect x="-23" y="-102" width="840" height="840" rx="252"/>
        </clipPath>
        <clipPath id={id + '-faces'}>
          <path d="M237 338 C442 211 410 85 274 90 L237 338Z"/>
          <path d="M237 338 Q263 322 284 305 C308 308 345 319 350 330 C357 343 359 375 358 400 C358 494 285 533 207 536Z"/>
          <path d="M480 305 Q478 274 501 244 L620 90 C446 80 393 151 395 230 Q394 274 405 283 C417 293 451 301 480 305Z"/>
          <path d="M480 305 Q479 333 497 359 L601 536 C512 536 457 531 423 484 C392 437 396 350 461 305Z"/>
        </clipPath>
        <linearGradient id={id + '-sheen'}>
          <stop stopColor="white" stopOpacity="0"/>
          <stop offset=".14" stopColor="white" stopOpacity=".78"/>
          <stop offset=".59" stopColor="white" stopOpacity=".69"/>
          <stop offset="1" stopColor="white" stopOpacity="0"/>
        </linearGradient>
        <linearGradient id={id + '-reflection'}>
          <stop stopColor="white" stopOpacity="0"/>
          <stop offset=".22" stopColor="white" stopOpacity=".04"/>
          <stop offset=".44" stopColor="white" stopOpacity=".16"/>
          <stop offset=".73" stopColor="white" stopOpacity=".05"/>
          <stop offset="1" stopColor="white" stopOpacity="0"/>
        </linearGradient>
        <radialGradient id={id + '-halo'}>
          <stop stopColor="white"/>
          <stop offset=".32" stopColor="white" stopOpacity=".35"/>
          <stop offset="1" stopColor="white" stopOpacity="0"/>
        </radialGradient>
      </defs>
      <g clipPath={`url(#${id}-glass)`}>
        <rect className="logo-sweep" x="-55" y="-102" width="300" height="840" fill={`url(#${id}-reflection)`}/>
        <g clipPath={`url(#${id}-faces)`}>
          <rect className="logo-sweep" y="-102" width="190" height="840" fill={`url(#${id}-sheen)`}/>
        </g>
        <g className="logo-sparks" fill={`url(#${id}-halo)`}>
          <path className="logo-orbit" d="M245 289 C95 382 75 461 260 426 C363 406 487 349 560 300 C689 216 691 154 556 174"
            fill="none" stroke="white" strokeWidth="18" strokeLinecap="round" pathLength="100" strokeDasharray="15 100"/>
          <g className="logo-left">
            <circle cx="145" cy="421" r="115"/><ellipse cx="145" cy="421" rx="145" ry="10"/>
          </g>
          <g className="logo-right">
            <circle cx="652" cy="219" r="115"/><ellipse cx="652" cy="219" rx="145" ry="10"/>
          </g>
        </g>
      </g>
    </svg>
  );
}
