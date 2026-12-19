// The Wyrdmark's land: value noise thresholded into terrain, then the sea, the hall, the
// lairs and the landings, checked and re-drawn from the same rng until it is fit to rule.
import { WYRD_LAND as LAND } from '../content/wyrd';
import type { Rng } from '../engine/rng';
import { MAP_COLS, MAP_ROWS, type LairKind } from '../sim/types';

const W = MAP_COLS;
const H = MAP_ROWS;
const N = W * H;

export type Edge = 'n' | 'e' | 's' | 'w';

/** What the seed decided before any land was drawn. Every draw of the land keeps to it. */
export interface LandPlan {
  sea: Edge | null;
  landings: 1 | 2;
  lairs: readonly LairKind[];
}

export interface Land {
  map: string[];
  /** Draws it took; 0 for the fallback layout. */
  attempts: number;
}

const LAIR_CHAR: Readonly<Record<LairKind, string>> = { den: 'D', barrow: 'B', cave: 'C' };
/** The terrain each lair sits on. */
const LAIR_ON: Readonly<Record<LairKind, string>> = { den: 'f', barrow: '.', cave: '^' };

const isWater = (ch: string | undefined): boolean => ch === '~' || ch === 'L';
const isForest = (ch: string | undefined): boolean => ch === 'f' || ch === 'D';

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Two-octave value noise over the map, each octave on its own randomly shifted lattice. */
function noise(rng: Rng): number[] {
  const out = new Array<number>(N).fill(0);
  let amp = 1;
  for (const cell of LAND.cells) {
    const lw = Math.ceil(W / cell) + 2;
    const lh = Math.ceil(H / cell) + 2;
    const lat: number[] = [];
    for (let i = 0; i < lw * lh; i++) lat.push(rng.next());
    const ox = rng.next();
    const oy = rng.next();
    for (let ty = 0; ty < H; ty++) {
      for (let tx = 0; tx < W; tx++) {
        const fx = tx / cell + ox;
        const fy = ty / cell + oy;
        const x0 = Math.floor(fx);
        const y0 = Math.floor(fy);
        const sx = smooth(fx - x0);
        const sy = smooth(fy - y0);
        const a = lat[y0 * lw + x0] as number;
        const b = lat[y0 * lw + x0 + 1] as number;
        const c = lat[(y0 + 1) * lw + x0] as number;
        const d = lat[(y0 + 1) * lw + x0 + 1] as number;
        const top = a + (b - a) * sx;
        const bottom = c + (d - c) * sx;
        out[ty * W + tx] = (out[ty * W + tx] as number) + amp * (top + (bottom - top) * sy);
      }
    }
    amp *= 0.5;
  }
  return out;
}

/** The value below which `share` of `values` lie. */
function quantile(values: readonly number[], share: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((p, q) => p - q);
  const k = Math.max(0, Math.min(sorted.length - 1, Math.floor(sorted.length * share)));
  return sorted[k] as number;
}

function share(rng: Rng, s: { min: number; span: number }): number {
  const r = rng.next();
  return s.min + s.span * r * r;
}

/** Chebyshev distance from (tx, ty) to the nearest plot of the 2×2 hall at (hx, hy). */
function fromHall(tx: number, ty: number, hx: number, hy: number): number {
  const dx = tx < hx ? hx - tx : tx > hx + 1 ? tx - hx - 1 : 0;
  const dy = ty < hy ? hy - ty : ty > hy + 1 ? ty - hy - 1 : 0;
  return Math.max(dx, dy);
}

function shuffle<T>(rng: Rng, arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    const t = arr[i] as T;
    arr[i] = arr[j] as T;
    arr[j] = t;
  }
  return arr;
}

/** Counts plots matching `is` among the 4 (or 8, with `diag`) neighbours of plot `i`. */
function beside(
  g: readonly string[],
  i: number,
  is: (ch: string) => boolean,
  diag: boolean,
): number {
  const tx = i % W;
  const ty = (i - tx) / W;
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if ((!dx && !dy) || (!diag && dx && dy)) continue;
      const x = tx + dx;
      const y = ty + dy;
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      if (is(g[y * W + x] as string)) n++;
    }
  }
  return n;
}

const isMeadow = (ch: string): boolean => ch === '.';
const isLand = (ch: string): boolean => !isWater(ch);

/** Why a finished grid is not fit to rule, or null. The fallback layout passes by construction. */
export function landFault(g: readonly string[], plan: LandPlan): string | null {
  let hx = -1;
  let hy = -1;
  for (let i = 0; i < N && hx < 0; i++) {
    if (g[i] === 'H') {
      hx = i % W;
      hy = (i - hx) / W;
    }
  }
  if (hx < 0) return 'no hall';
  let meadow = 0;
  let near = 0;
  let forestEdge = 0;
  let waterEdge = 0;
  let shoreMeadow = 0;
  let woodMeadow = 0;
  let lairs = 0;
  let landings = 0;
  for (let i = 0; i < N; i++) {
    const ch = g[i] as string;
    const tx = i % W;
    const ty = (i - tx) / W;
    if (ch === '.') {
      meadow++;
      if (fromHall(tx, ty, hx, hy) <= LAND.nearRange) near++;
      if (beside(g, i, isWater, false) > 0) shoreMeadow++;
      if (beside(g, i, isForest, true) >= 3) woodMeadow++;
    } else if (isForest(ch)) {
      if (beside(g, i, isMeadow, false) > 0) forestEdge++;
    } else if (isWater(ch)) {
      if (beside(g, i, isMeadow, false) > 0) waterEdge++;
    }
    if (ch === 'D' || ch === 'B' || ch === 'C' || ch === 'L') {
      if (fromHall(tx, ty, hx, hy) < LAND.lairFromHall) return 'too near the hall';
      if (ch === 'L') {
        landings++;
        if (beside(g, i, isLand, false) === 0) return 'landing at sea';
      } else lairs++;
    }
  }
  if (meadow < LAND.minMeadow) return 'little meadow';
  if (near < LAND.nearHall) return 'no room by the hall';
  if (forestEdge < LAND.minForestEdge) return 'no wood';
  if (waterEdge < LAND.minWaterEdge) return 'no water';
  if (shoreMeadow < LAND.minShoreMeadow) return 'no shore';
  if (woodMeadow < LAND.minWoodMeadow) return 'no woodcutting';
  if (lairs !== plan.lairs.length) return 'lairs';
  if (plan.sea ? landings < 1 : landings > 0) return 'landings';
  return null;
}

/** True if no plot marked in `taken` is within `LAND.apart` of plot `i`. */
function clearOf(taken: readonly number[], i: number): boolean {
  const tx = i % W;
  const ty = (i - tx) / W;
  for (const t of taken) {
    const x = t % W;
    const y = (t - x) / W;
    if (Math.max(Math.abs(x - tx), Math.abs(y - ty)) < LAND.apart) return false;
  }
  return true;
}

/** One draw of the land. Null if something had nowhere to go or a check failed. */
function draw(rng: Rng, plan: LandPlan): string[] | null {
  const height = noise(rng);
  const damp = noise(rng);
  const low = quantile(height, share(rng, LAND.water));
  const high = quantile(height, 1 - share(rng, LAND.rock));
  const g = new Array<string>(N).fill('.');
  const dry: number[] = [];
  for (let i = 0; i < N; i++) {
    const h = height[i] as number;
    if (h < low) g[i] = '~';
    else if (h > high) g[i] = '^';
    else dry.push(damp[i] as number);
  }
  const wet = quantile(dry, 1 - share(rng, LAND.forest));
  for (let i = 0; i < N; i++) if (g[i] === '.' && (damp[i] as number) > wet) g[i] = 'f';

  const sea: number[] = [];
  if (plan.sea) {
    const along = plan.sea === 'n' || plan.sea === 's' ? W : H;
    let depth = rng.int(1, 2);
    for (let k = 0; k < along; k++) {
      if (rng.chance(LAND.seaWobble)) depth = 3 - depth;
      for (let d = 0; d < depth; d++) {
        const tx = plan.sea === 'w' ? d : plan.sea === 'e' ? W - 1 - d : k;
        const ty = plan.sea === 'n' ? d : plan.sea === 's' ? H - 1 - d : k;
        g[ty * W + tx] = '~';
        sea.push(ty * W + tx);
      }
    }
  }

  // The hall: any of the middle plots whose four are meadow.
  const halls: number[] = [];
  for (let y: number = LAND.hallRows[0]; y <= LAND.hallRows[1]; y++) {
    for (let x: number = LAND.hallCols[0]; x <= LAND.hallCols[1]; x++) halls.push(y * W + x);
  }
  shuffle(rng, halls);
  let hall = -1;
  for (const i of halls) {
    if (g[i] === '.' && g[i + 1] === '.' && g[i + W] === '.' && g[i + W + 1] === '.') {
      hall = i;
      break;
    }
  }
  if (hall < 0) return null;
  const hx = hall % W;
  const hy = (hall - hx) / W;
  g[hall] = g[hall + 1] = g[hall + W] = g[hall + W + 1] = 'H';

  const taken: number[] = [];
  const place = (from: readonly number[], fits: (i: number) => boolean, ch: string): boolean => {
    const spots: number[] = [];
    for (const i of from) {
      const tx = i % W;
      const ty = (i - tx) / W;
      if (fromHall(tx, ty, hx, hy) < LAND.lairFromHall) continue;
      if (fits(i) && clearOf(taken, i)) spots.push(i);
    }
    if (spots.length === 0) return false;
    const at = rng.pick(spots);
    g[at] = ch;
    taken.push(at);
    return true;
  };

  if (plan.sea) {
    const ashore = (i: number): boolean => beside(g, i, isLand, false) > 0;
    if (!place(sea, ashore, 'L')) return null;
    // A second landing is welcome, not owed: a short shore may have room for one.
    if (plan.landings === 2) place(sea, ashore, 'L');
  }
  const all: number[] = [];
  for (let i = 0; i < N; i++) all.push(i);
  for (const kind of plan.lairs) {
    const on = LAIR_ON[kind];
    if (!place(all, (i) => g[i] === on, LAIR_CHAR[kind])) return null;
  }
  return landFault(g, plan) === null ? g : null;
}

/**
 * The layout of last resort: open meadow with a wood, a crag, a pond and whatever the plan
 * asks for at fixed plots, mirrored by the rng. Every feature sits a plot in from the edge,
 * so a sea along any side leaves it whole.
 */
export function fallbackLand(rng: Rng, plan: LandPlan): string[] {
  const g = new Array<string>(N).fill('.');
  const set = (tx: number, ty: number, ch: string): void => {
    g[ty * W + tx] = ch;
  };
  for (let y = 1; y <= 3; y++) for (let x = 1; x <= 3; x++) set(x, y, 'f');
  for (let y = 1; y <= 2; y++) for (let x = 7; x <= 8; x++) set(x, y, '^');
  for (let y = 8; y <= 9; y++) for (let x = 6; x <= 7; x++) set(x, y, '~');
  for (let y = 5; y <= 6; y++) for (let x = 4; x <= 5; x++) set(x, y, 'H');
  for (const kind of plan.lairs) {
    if (kind === 'den') set(1, 1, 'D');
    else if (kind === 'cave') set(8, 1, 'C');
    else set(1, 10, 'B');
  }
  if (plan.sea) {
    const side = plan.sea === 'n' || plan.sea === 's';
    for (let k = 0; k < (side ? W : H); k++) {
      if (plan.sea === 'n') set(k, 0, '~');
      else if (plan.sea === 's') set(k, H - 1, '~');
      else if (plan.sea === 'w') set(0, k, '~');
      else set(W - 1, k, '~');
    }
    const two = plan.landings === 2;
    if (plan.sea === 'n') {
      set(5, 0, 'L');
      if (two) set(9, 0, 'L');
    } else if (plan.sea === 's') {
      set(3, H - 1, 'L');
      if (two) set(8, H - 1, 'L');
    } else if (plan.sea === 'w') {
      set(0, 6, 'L');
      if (two) set(0, 9, 'L');
    } else {
      set(W - 1, 4, 'L');
      if (two) set(W - 1, 8, 'L');
    }
  }
  if (rng.chance(0.5)) {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W / 2; x++) {
        const a = y * W + x;
        const b = y * W + (W - 1 - x);
        const t = g[a] as string;
        g[a] = g[b] as string;
        g[b] = t;
      }
    }
  }
  return g;
}

function rows(g: readonly string[]): string[] {
  const out: string[] = [];
  for (let y = 0; y < H; y++) out.push(g.slice(y * W, (y + 1) * W).join(''));
  return out;
}

/** The land for a plan: the first draw that passes every check, or the fallback. */
export function generateLand(rng: Rng, plan: LandPlan): Land {
  for (let n = 1; n <= LAND.attempts; n++) {
    const g = draw(rng, plan);
    if (g) return { map: rows(g), attempts: n };
  }
  return { map: rows(fallbackLand(rng, plan)), attempts: 0 };
}

/** The plan: sea or none, how many landings, which lairs. */
export function planLand(rng: Rng): LandPlan {
  const sea = rng.chance(LAND.seaChance) ? rng.pick<Edge>(['n', 'e', 's', 'w']) : null;
  const landings = rng.chance(LAND.twoLandings) ? 2 : 1;
  const r = rng.next();
  let count = r < LAND.lairs[0] ? 1 : r < LAND.lairs[0] + LAND.lairs[1] ? 2 : 3;
  // Two kinds of trouble at least: a lone lair needs the sea or a second lair.
  if (count === 1 && !sea) count = 2;
  const kinds = shuffle<LairKind>(rng, ['den', 'barrow', 'cave']).slice(0, count);
  // Map and threat order never depend on the shuffle.
  const lairs = (['den', 'barrow', 'cave'] as const).filter((k) => kinds.includes(k));
  return { sea, landings, lairs };
}
