// The land: seasonal terrain tiles, the shore lip and the plot cursor
// (docs/art-direction.md → "Land (T01)"). Every tile is drawn once as a grid of ramp
// chars; a season is that same grid under another palette. Winter's snow caps are a
// stamp on the same shapes, not a redraw.
import {
  FOREST,
  GOLDLEAF,
  MADDER,
  MEADOW,
  OAK,
  ROCK,
  SNOW,
  WATER,
  WATTLE,
  WHITE,
  mix,
  snes,
  type ColorRamp,
} from '../gfx/palette';
import { defineSprite } from '../gfx/sprite';
import { SEASONS, TILE, type SeasonName } from '../sim/types';
import { rampPal } from './grid';

function ramp(outline: string, dark: string, base: string, light: string, hot: string): ColorRamp {
  return {
    outline: snes(outline),
    dark: snes(dark),
    base: snes(base),
    light: snes(light),
    hot: snes(hot),
  };
}

/** Autumn grass. */
export const OCHRE = ramp('#604818', '#987028', '#c8a040', '#e0c060', '#f0e098');
/** Autumn crowns. */
export const RUST = ramp('#501808', '#883818', '#c06828', '#e09040', '#f0c070');
/** Snow as ground: brighter than any other land, so winter can't be mistaken. */
const SNOWFIELD = ramp(SNOW.outline, SNOW.base, SNOW.light, SNOW.hot, SNOW.hot);
/** Winter crowns: evergreen, a step darker under the snow. */
const PINE = ramp('#082818', FOREST.outline, FOREST.dark, FOREST.base, FOREST.light);
const ICE = ramp(WATER.dark, WATER.light, '#a8d0e8', SNOW.light, SNOW.hot);

type Pal = Record<string, string>;

// Ground chars beyond the ramp: f, m are spring's flowers. Elsewhere they sink back
// into the grass (or lie there as fallen leaves in autumn).
const GROUND: Readonly<Record<SeasonName, Pal>> = {
  spring: { ...rampPal(MEADOW), f: WHITE, m: MADDER.light },
  summer: {
    ...rampPal(MEADOW),
    b: mix(MEADOW.base, GOLDLEAF.base, 0.12),
    l: mix(MEADOW.light, GOLDLEAF.light, 0.5),
    f: mix(MEADOW.light, GOLDLEAF.light, 0.5),
    m: MEADOW.dark,
  },
  autumn: { ...rampPal(OCHRE), f: OCHRE.light, m: RUST.base },
  winter: { ...rampPal(SNOWFIELD), f: SNOW.hot, m: SNOW.base },
};

// Deterministic speckle: the art must compile to the same pixels everywhere.
function hash(a: number, b: number, c: number): number {
  let n = Math.imul(a + 1, 374761393) ^ Math.imul(b + 1, 668265263) ^ Math.imul(c + 1, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

class Grid {
  readonly px: string[][];
  constructor(
    readonly w: number,
    readonly h: number,
    fill = '.',
  ) {
    this.px = [];
    for (let y = 0; y < h; y++) this.px.push(new Array<string>(w).fill(fill));
  }
  set(x: number, y: number, ch: string): void {
    const row = this.px[y];
    if (row && x >= 0 && x < this.w) row[x] = ch;
  }
  toString(): string {
    return this.px.map((r) => r.join('')).join('\n');
  }
}

// --- Meadow -------------------------------------------------------------------------------

function meadow(variant: number): string {
  const g = new Grid(TILE, TILE, 'b');
  const at = (i: number, salt: number, lo: number, hi: number): number =>
    lo + Math.floor(hash(i, variant, salt) * (hi - lo + 1));
  // Tufts: a little v of darker grass.
  for (let i = 0; i < 5; i++) {
    const x = at(i, 1, 1, 20);
    const y = at(i, 2, 2, 22);
    g.set(x, y - 1, 'd');
    g.set(x + 1, y, 'd');
    g.set(x + 2, y - 1, 'd');
  }
  // Lighter flecks, one or two px.
  for (let i = 0; i < 7; i++) {
    const x = at(i, 3, 1, 21);
    const y = at(i, 4, 1, 22);
    g.set(x, y, 'l');
    if (hash(i, variant, 5) < 0.5) g.set(x + 1, y, 'l');
  }
  for (let i = 0; i < 3; i++) g.set(at(i, 6, 2, 21), at(i, 7, 2, 21), 'f');
  for (let i = 0; i < 2; i++) g.set(at(i, 8, 2, 21), at(i, 9, 2, 21), 'm');
  return g.toString();
}

// --- Forest -------------------------------------------------------------------------------

const FOREST_H = 30;

interface Crown {
  x: number;
  y: number;
  r: number;
}

// Back pair first, then the front crown that hides their trunks.
const CROWNS: readonly (readonly Crown[])[] = [
  [
    { x: 6, y: 8, r: 6 },
    { x: 17, y: 7, r: 6 },
    { x: 12, y: 17, r: 7.5 },
  ],
  [
    { x: 17.5, y: 9, r: 6 },
    { x: 6.5, y: 7, r: 6.5 },
    { x: 11, y: 18, r: 7 },
  ],
];

function crown(g: Grid, c: Crown, salt: number, snow: boolean): void {
  const r2 = c.r * c.r;
  for (let y = Math.floor(c.y - c.r); y <= Math.ceil(c.y + c.r); y++) {
    for (let x = Math.floor(c.x - c.r); x <= Math.ceil(c.x + c.r); x++) {
      const dx = x + 0.5 - c.x;
      const dy = y + 0.5 - c.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;
      // Lit from the top-left: t runs from -1 (lit rim) to 1 (shaded rim).
      const t = (dx + dy) / (c.r * 1.4142);
      const rim = d2 > (c.r - 1.2) * (c.r - 1.2);
      const n = hash(x, y, salt);
      let ch = 'b';
      if (rim && t > 0.15) ch = 'o';
      else if (t > 0.38) ch = 'd';
      else if (t < -0.62) ch = n < 0.25 ? 'h' : 'l';
      else if (t < -0.3) ch = n < 0.45 ? 'l' : 'b';
      else if (n < 0.12) ch = 'd';
      else if (n > 0.9) ch = 'l';
      if (snow) {
        // The cap sits on the crown's upper third with a ragged, shaded lower edge.
        const edge = -c.r * 0.3 + (hash(x, salt, 77) < 0.5 ? 0 : 1) + dx * 0.25;
        if (dy < edge - 1) ch = t < -0.55 ? 'W' : 's';
        else if (dy < edge) ch = 'S';
      }
      g.set(x, y, ch);
    }
  }
}

function forest(variant: number, snow: boolean): string {
  const g = new Grid(TILE, FOREST_H);
  const crowns = CROWNS[variant] as readonly Crown[];
  crowns.forEach((c, i) => {
    const foot = i === 2 ? 28 : Math.round(c.y + c.r) + 3;
    const tx = Math.round(c.x) - 1;
    // A dab of shade on the ground under the trunk.
    for (let x = tx - 2; x <= tx + 4; x++) g.set(x, foot, 'g');
    for (let x = tx - 1; x <= tx + 3; x++) g.set(x, foot + 1, 'g');
    for (let y = Math.round(c.y); y <= foot; y++) {
      g.set(tx, y, 'T');
      g.set(tx + 1, y, 't');
    }
    crown(g, c, variant * 10 + i, snow);
  });
  return g.toString();
}

function forestPal(season: SeasonName): Pal {
  const leaf = season === 'autumn' ? RUST : season === 'winter' ? PINE : FOREST;
  const ground = GROUND[season];
  return {
    ...rampPal(leaf),
    // Spring crowns are a fresher green.
    ...(season === 'spring' ? { l: mix(FOREST.light, MEADOW.light, 0.5), h: MEADOW.hot } : {}),
    ...(season === 'summer' ? { h: mix(FOREST.hot, GOLDLEAF.light, 0.35) } : {}),
    t: OAK.dark,
    T: OAK.base,
    g: season === 'winter' ? SNOW.base : (ground.d as string),
    s: SNOW.light,
    S: SNOW.base,
    W: SNOW.hot,
  };
}

// --- Rock ---------------------------------------------------------------------------------

interface Peak {
  x: number;
  y: number;
  /** Half-width gained per row going down, left and right. */
  l: number;
  r: number;
  foot: number;
}

const PEAKS: readonly (readonly Peak[])[] = [
  [
    { x: 16, y: 5, l: 0.55, r: 0.45, foot: 21 },
    { x: 7, y: 2, l: 0.4, r: 0.6, foot: 22 },
    { x: 14, y: 14, l: 0.9, r: 0.8, foot: 23 },
  ],
  [
    { x: 6, y: 7, l: 0.45, r: 0.6, foot: 21 },
    { x: 15, y: 1, l: 0.55, r: 0.42, foot: 22 },
    { x: 9, y: 15, l: 0.8, r: 0.9, foot: 23 },
  ],
];

/** `cap` is how many rows of snow the peak carries (0 = none). */
function peak(g: Grid, p: Peak, salt: number, cap: number): void {
  for (let y = p.y; y <= p.foot; y++) {
    const dy = y - p.y;
    // Crags, not cones: each row's edges jitter by a pixel.
    const jl = hash(y, salt, 1) < 0.3 ? 1 : 0;
    const jr = hash(y, salt, 2) < 0.3 ? 1 : 0;
    const x0 = Math.round(p.x - dy * p.l) - jl;
    const x1 = Math.round(p.x + dy * p.r) + jr;
    // The ridge leans right as it falls, so the lit face is the bigger one.
    const ridge = Math.round(p.x + dy * 0.18);
    for (let x = Math.max(0, x0); x <= Math.min(TILE - 1, x1); x++) {
      const n = hash(x, y, salt);
      let ch: string;
      if (y === p.foot) ch = x > ridge ? 'o' : 'd';
      else if (x === x1 && x > ridge) ch = 'o';
      else if (x > ridge) ch = n < 0.14 ? 'o' : 'd';
      else if (x === ridge) ch = dy < 3 ? 'h' : 'l';
      else if (x === x0) ch = 'l';
      else ch = n < 0.1 ? 'd' : n > 0.86 ? 'l' : 'b';
      if (cap > 0) {
        // Ragged, and deeper on the lit side.
        const rows = cap + (hash(x, salt, 9) < 0.5 ? 0 : 1) + (x > ridge ? -1 : 1);
        if (dy < rows) ch = x > ridge ? 'S' : dy === 0 || x === ridge ? 'W' : 's';
        else if (dy === rows && x <= ridge) ch = 'S';
      }
      g.set(x, y, ch);
    }
  }
}

function rock(variant: number, snow: boolean): string {
  const g = new Grid(TILE, TILE);
  // The low boulder in front only gets a dusting.
  (PEAKS[variant] as readonly Peak[]).forEach((p, i) =>
    peak(g, p, variant * 10 + i, snow ? (i === 2 ? 1 : 3) : 0),
  );
  return g.toString();
}

function rockPal(): Pal {
  return {
    ...rampPal(ROCK),
    s: SNOW.light,
    S: SNOW.base,
    W: SNOW.hot,
  };
}

// --- Water --------------------------------------------------------------------------------

// x, y, length, char. The second frame slides the glints one way and the troughs the other.
const RIPPLES: readonly (readonly [number, number, number, string])[] = [
  [2, 3, 5, 'l'],
  [14, 6, 4, 'l'],
  [7, 11, 6, 'l'],
  [18, 14, 4, 'l'],
  [3, 18, 5, 'l'],
  [13, 21, 5, 'l'],
  [9, 2, 4, 'd'],
  [19, 9, 4, 'd'],
  [1, 13, 4, 'd'],
  [11, 16, 5, 'd'],
  [20, 19, 3, 'd'],
  [5, 22, 4, 'd'],
  [4, 3, 1, 'h'],
  [9, 11, 2, 'h'],
  [15, 21, 1, 'h'],
];

function water(frame: number): string {
  const g = new Grid(TILE, TILE, 'b');
  for (const [x, y, len, ch] of RIPPLES) {
    const shift = frame === 0 ? 0 : ch === 'd' ? -2 : 3;
    // Wraps, so the pattern runs on across neighbouring plots.
    for (let i = 0; i < len; i++) g.set((x + shift + i + TILE) % TILE, y, ch);
  }
  return g.toString();
}

// --- Shore --------------------------------------------------------------------------------

const SAND = ramp('#685838', '#b8a070', WATTLE.base, WATTLE.light, WATTLE.hot);

/** Frame order of `tile_shore`: the side of the water plot that the land is on. */
function shore(side: number): string {
  const g = new Grid(TILE, TILE);
  for (let i = 0; i < TILE; i++) {
    const depth = 2 + (hash(i, 3, side) < 0.45 ? 1 : 0);
    for (let j = 0; j <= depth; j++) {
      // Sand, a wet line, then a fleck of foam where the water laps it.
      let ch = j === 0 ? 'l' : 'b';
      if (j === depth - 1) ch = 'd';
      if (j === depth) {
        if (hash(i, 5, side) < 0.55) continue;
        ch = 'f';
      }
      if (side === 0) g.set(i, j, ch);
      else if (side === 1) g.set(TILE - 1 - j, i, ch);
      else if (side === 2) g.set(i, TILE - 1 - j, ch);
      else g.set(j, i, ch);
    }
  }
  return g.toString();
}

// --- Cursor -------------------------------------------------------------------------------

const CURSOR = 26;
const ARM = 8;

function cursor(inset: number): string {
  const g = new Grid(CURSOR, CURSOR);
  const lo = inset;
  const hi = CURSOR - 1 - inset;
  for (let y = 0; y < CURSOR; y++) {
    for (let x = 0; x < CURSOR; x++) {
      // Distance in from the bracket square's edge, and along it from the nearest corner.
      const ex = Math.min(x - lo, hi - x);
      const ey = Math.min(y - lo, hi - y);
      if (ex < 0 || ey < 0) continue;
      const ring = Math.min(ex, ey);
      const along = Math.max(ex, ey);
      if (ring > 2 || along >= ARM) continue;
      // Gold between two dark lines, so it reads on grass, snow and thatch alike.
      let ch = ring === 1 ? (along < 2 ? 'h' : 'b') : 'o';
      if (along === ARM - 1) ch = 'o';
      g.set(x, y, ch);
    }
  }
  return g.toString();
}

// --- Definitions --------------------------------------------------------------------------

for (const season of SEASONS) {
  defineSprite(`tile_meadow_${season}`, {
    palette: GROUND[season],
    frames: [meadow(0), meadow(1)],
  });
  const snow = season === 'winter';
  defineSprite(`tile_forest_${season}`, {
    palette: forestPal(season),
    frames: [forest(0, snow), forest(1, snow)],
    anchor: 'bottom',
  });
  defineSprite(`tile_rock_${season}`, {
    palette: rockPal(),
    frames: [rock(0, snow), rock(1, snow)],
    anchor: 'bottom',
  });
  defineSprite(`tile_water_${season}`, {
    palette: rampPal(snow ? ICE : WATER),
    // Ice doesn't shimmer.
    frames: snow ? [water(0)] : [water(0), water(1)],
  });
}

defineSprite('tile_shore', {
  palette: { ...rampPal(SAND), f: WATER.hot },
  frames: [0, 1, 2, 3].map(shore),
});

defineSprite('fx_cursor', {
  palette: rampPal(GOLDLEAF),
  frames: [cursor(0), cursor(1)],
});
