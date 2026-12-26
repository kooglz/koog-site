// CSS pixel coordinates. A bank stays tied to its own DOM edge as the page scrolls.
export type Edge = {
  kind: 'bar' | 'hero' | 'card';
  index: number;
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;
  banks: Bank[];
};
type Patch = { start: number; end: number; depth: number };
type Bank = Patch & { day: Patch; fill: number };
type Particle = {
  x: number;
  y: number;
  r: number;
  speed: number;
  phase: number;
};
type Puff = { x: number; y: number; vx: number; vy: number; life: number };

// Each triplet sets the horizontal start, end and maximum depth in CSS pixels.
// Leave gaps between patches so the original corners and titles remain legible.
const toolbarPatches = {
  phone: [[0.03, 0.26, 4], [0.5, 0.6, 2.5], [0.75, 0.96, 3.5]],
  desktop: [[0.012, 0.137, 5], [0.245, 0.31, 3], [0.44, 0.59, 4.5], [0.76, 0.813, 3], [0.89, 0.99, 5]],
};
const heroPatches = {
  phone: [[0.02, 0.24, 4], [0.33, 0.4, 2.5], [0.55, 0.86, 5]],
  desktop: [[0.01, 0.185, 7], [0.21, 0.27, 3.5], [0.55, 0.65, 4.5], [0.82, 0.986, 6.5]],
};
const cardPatches = [
  [[0.016, 0.46, 8], [0.7, 0.83, 3.5]],
  [[0.13, 0.28, 4], [0.5, 0.985, 7]],
  [[0.02, 0.25, 5], [0.32, 0.71, 7.5], [0.83, 0.97, 4]],
];

// A slightly wider footprint keeps the thin white edge legible on light backgrounds.
const daylightHero = {
  phone: [[0.032, 0.3, 5.5], [0.38, 0.49, 3.5], [0.63, 0.965, 6]],
  desktop: [[0.014, 0.224, 9], [0.274, 0.36, 5], [0.51, 0.654, 7], [0.784, 0.986, 8.5]],
};
const daylightCards = [
  [[0.02, 0.54, 9.5], [0.7, 0.94, 5]],
  [[0.04, 0.3, 6], [0.46, 0.98, 10]],
  [[0.022, 0.25, 7], [0.34, 0.73, 9.5], [0.83, 0.967, 5]],
];

export function snowBanks(kind: Edge['kind'], index: number, small: boolean): Bank[] {
  const size = small ? 'phone' : 'desktop';
  const patches = kind === 'card' ? cardPatches[index % cardPatches.length]
    : kind === 'bar' ? toolbarPatches[size] : heroPatches[size];
  const dayPatches = kind === 'card' ? daylightCards[index % daylightCards.length]
    : kind === 'bar' ? patches : daylightHero[size];
  const scale = small && kind === 'card' ? 0.72 : 1;
  return patches.map(([start, end, depth], i) => ({
    day: {
      start: dayPatches[i][0],
      end: dayPatches[i][1],
      depth: dayPatches[i][2] * scale * (kind === 'bar' ? 1.1 : 1),
    },
    start,
    end,
    depth: depth * scale,
    // Start with a visible layer, then let each patch build up independently.
    fill: 0.64 + ((index + i) % 3) * 0.07,
  }));
}

const tau = Math.PI * 2;
const random = Math.random;

export function winterScene(width: number, height: number) {
  const small = width < 768;
  const flakes: Particle[] = [];
  const puffs: Puff[] = [];
  let time = 0;
  let daylight = true;
  const shape = (bank: Bank) => daylight ? bank.day : bank;
  // Share the same geometry for landing, brushing and drawing the snow.
  function profile(kind: Edge['kind'], bank: Bank, top: number) {
    const depth = shape(bank).depth;
    const fill = daylight ? bank.fill * (1.6 - 0.6 * bank.fill) : bank.fill;
    const h = (kind === 'bar' ? Math.min(depth, Math.max(0, top * 0.85)) : depth) * fill;
    const lip = daylight ? h * 0.22 : 0;
    return { h, y: top + 0.6 + lip };
  }
  const cap = new Path2D(
    'M0 0 Q3 -4 10 -4 Q16 -11 27 -8 Q37 -15 50 -9 Q58 -10 64 -6 Q69 -7 74 -5 Q84 -8 91 -3 Q98 -3 100 0 Q100 3 92 3 Q84 2 81 4 Q78 6 76 3 Q72 1 66 2 Q57 5 47 3 Q37 1 29 4 Q27 6 24 4 Q22 2 16 3 Q0 5 0 0Z'
  );
  // More small, softly lit grains instead of large line-drawn crystals.
  const count = Math.min(460, Math.max(90, Math.round((width * height) / (small ? 2150 : 3200))));
  for (let i = 0; i < count; i++) {
    const r = 0.55 + random() ** 1.6 * (small ? 1.2 : 1.65);
    flakes.push({
      x: random() * width,
      y: random() * height,
      r,
      phase: random() * tau,
      speed: (small ? 0.9 : 1) * (22 + r * 23 + random() * 20),
    });
  }

  function scatter(x: number, y: number, count: number) {
    for (let i = 0; i < count && puffs.length < 70; i++) {
      puffs.push({ x, y, vx: (random() - 0.5) * 112, vy: -15 - random() * 58, life: 0.55 + random() * 0.45 });
    }
  }

  function brush(edges: Edge[], x: number, y: number) {
    for (const { rect, banks } of edges) {
      if (Math.abs(y - rect.top) > 10) continue;
      const u = (x - rect.left) / rect.width;
      for (const bank of banks) {
        const { start, end } = shape(bank);
        if (bank.fill < 0.42 || u < start || u > end) continue;
        bank.fill = 0.12;
        scatter(x, rect.top, 14);
      }
    }
  }

  function frame(ctx: CanvasRenderingContext2D, edges: Edge[], dark: boolean, dt: number) {
    daylight = !dark;
    time += dt;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#fff';
    const bar = edges.find((e) => e.kind === 'bar')?.rect;
    const barBottom = bar ? bar.top + bar.height : 0;
    for (const p of flakes) {
      const before = p.y;
      p.y += dt * p.speed;
      p.x += dt * (7 + 15 * Math.sin(time * 0.72 + p.phase) + 11 * Math.sin(time * 1.44 + p.y * 0.006));
      if (p.x > width + 14) p.x = -12;
      if (p.x < -14) p.x = width + 12;
      let fade = 1, landed = false;
      for (const { kind, rect, banks } of edges) {
        const u = (p.x - rect.left) / rect.width;
        if (u < 0 || u > 1) continue;
        const dy = p.y - rect.top;
        if (dy >= 0 && dy <= rect.height) {
          if (kind === 'bar') fade = 0.09;
          else {
            const copy =
              kind === 'hero' && (small ? dy > rect.height - 108 : u < 0.43 && dy > 56 && dy < rect.height - 55);
            fade = Math.min(fade, copy ? 0.12 : kind === 'card' ? 0.28 : 0.65);
          }
        }
        if (dy > 3 || dy < -15 || (kind !== 'bar' && rect.top < barBottom + 4)) continue;
        const bank = banks.find((b) => u >= shape(b).start && u <= shape(b).end);
        if (!bank) continue;
        const { h, y } = profile(kind, bank, rect.top);
        const top = y - h * 0.7;
        if (before <= top && p.y >= top) {
          bank.fill = Math.min(1, bank.fill + 0.035 * p.r);
          if (p.r > (small ? 1.55 : 1.9)) scatter(p.x, top, 3);
          landed = true;
          break;
        }
      }
      if (landed || p.y > height + 14) {
        p.y = -p.r - 2;
        p.x = random() * width;
        continue;
      }
      const opacity = dark ? 0.35 + p.r * 0.19 : 0.82;
      ctx.globalAlpha = fade * opacity;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, tau);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Canvas shadows use device pixels, independent of the patch transform.
    const pixelRatio = (ctx.canvas.width / width) || 1;
    for (const { kind, rect, banks, index } of edges) {
      if (kind !== 'bar' && rect.top < barBottom + 4) continue;
      for (const [i, b] of banks.entries()) {
        b.fill = Math.min(1, b.fill + dt * (0.065 + 0.02 * ((index + i) % 3)));
        const { start, end } = shape(b);
        const w = rect.width * (end - start);
        const { h, y } = profile(kind, b, rect.top);
        const x = rect.left + rect.width * start;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(w / 100, h / 10);
        if ((i + index) % 2) {
          ctx.translate(100, 0);
          ctx.scale(-1, 1);
        }
        const ice = ctx.createLinearGradient(0, -6, 0, 5);
        ice.addColorStop(0, '#ffffff');
        ice.addColorStop(0.58, dark ? '#fcfbfa' : '#ffffff');
        ice.addColorStop(1, dark ? '#ebe9ed' : '#f1e9e8');
        if (!dark) {
          ctx.shadowColor = 'rgba(73, 42, 52, 0.29)';
          ctx.shadowBlur = 2.6 * pixelRatio;
          ctx.shadowOffsetY = 1.3 * pixelRatio;
        }
        ctx.fillStyle = ice;
        ctx.fill(cap);
        ctx.restore();
      }
    }
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.life -= dt * 1.45;
      if (p.life <= 0) {
        puffs.splice(i, 1);
        continue;
      }
      p.vy += dt * 232;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.globalAlpha = p.life;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.9 * p.life, 0, tau);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  return { frame, brush };
}
