// Every building, in thatch and in snow, plus the small overlays drawn on them.
//
// Buildings are too big to type as string grids by hand, so each is painted onto a
// little cell grid with a few helpers (parts that outline themselves in their own
// ramp, a thatch roof from a ridge profile) and then written out as a string grid.
// A paint carries two colours, its usual one and its winter one, so one grid gives
// both `bld_x` and `bld_x_snow`: same strings, two palettes.
import {
  FLAME,
  FOREST,
  GOLDLEAF,
  IRON,
  MADDER,
  MEADOW,
  OAK,
  ROCK,
  SNOW,
  THATCH,
  VELLUM,
  WATER,
  WATTLE,
  WIGHT,
  WOAD,
  snes,
  type ColorRamp,
} from '../gfx/palette';
import { defineSprite, gridRows, type Anchor } from '../gfx/sprite';

interface Paint {
  /** Usual colour. */
  n: string;
  /** Colour in the `_snow` variant. */
  s: string;
  /** What this paint becomes on a part's silhouette: the darkest step of its ramp. */
  edge: Paint;
}

interface Mat {
  o: Paint;
  d: Paint;
  b: Paint;
  l: Paint;
  h: Paint;
}

type Steps = readonly [string, string, string, string, string];

function mat(n: Steps, s: Steps = n): Mat {
  const o = { n: n[0], s: s[0] } as Paint;
  o.edge = o;
  const step = (i: 1 | 2 | 3 | 4): Paint => ({ n: n[i], s: s[i], edge: o });
  return { o, d: step(1), b: step(2), l: step(3), h: step(4) };
}

const steps = (r: ColorRamp): Steps => [r.outline, r.dark, r.base, r.light, r.hot];
// Snow lies a step brighter than the ramp it covers, or a white roof reads as grey.
const SNOWCAP: Steps = [SNOW.outline, SNOW.base, SNOW.light, SNOW.hot, SNOW.hot];
/** A material that is under snow in the `_snow` variant: roof tops only. */
const capped = (r: ColorRamp): Mat => mat(steps(r), SNOWCAP);

const ROOF = capped(THATCH);
const STRAW = mat(steps(THATCH));
const OK = mat(steps(OAK));
const OKC = capped(OAK);
const WA = mat(steps(WATTLE));
const RK = mat(steps(ROCK));
const RKC = capped(ROCK);
const MD = mat(steps(MADDER));
const MDC = capped(MADDER);
const WD = mat(steps(WOAD));
const IR = mat(steps(IRON));
const GL = mat(steps(GOLDLEAF));
const MW = mat(steps(MEADOW));
const FO = mat(steps(FOREST));
const FL = mat(steps(FLAME));
const WT = mat(steps(WATER));
const WI = mat(steps(WIGHT));
const SN = mat(SNOWCAP);
const TURF = capped(FOREST);
const VELLUM_STEPS: Steps = [WATTLE.outline, VELLUM.edge, VELLUM.shade, VELLUM.base, VELLUM.light];
const VL = mat(VELLUM_STEPS);
const VLC = mat(VELLUM_STEPS, SNOWCAP);
// Burnt timber: darker than oak, but never pure black.
const CHAR = mat([snes('#181010'), OAK.outline, ROCK.outline, ROCK.dark, ROCK.base]);

type Key = Readonly<Record<string, Paint>>;
const key = (m: Mat, extra: Key = {}): Key => ({
  o: m.o,
  d: m.d,
  b: m.b,
  l: m.l,
  h: m.h,
  ...extra,
});

class Grid {
  readonly cells: (Paint | null)[];

  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.cells = new Array<Paint | null>(w * h).fill(null);
  }

  get(x: number, y: number): Paint | null {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    return this.cells[y * this.w + x] as Paint | null;
  }

  set(x: number, y: number, p: Paint | null): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.cells[y * this.w + x] = p;
  }

  rect(x: number, y: number, w: number, h: number, p: Paint | null): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, p);
  }

  /** Single pixels: `px(paint, x0, y0, x1, y1, ...)`. */
  px(p: Paint, ...xy: number[]): void {
    for (let i = 0; i + 1 < xy.length; i += 2) this.set(xy[i] as number, xy[i + 1] as number, p);
  }

  /** A straight run of pixels from (x0, y0) to (x1, y1), `t` px thick sideways. */
  line(x0: number, y0: number, x1: number, y1: number, p: Paint, t = 1): void {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n);
      const y = Math.round(y0 + ((y1 - y0) * i) / n);
      for (let k = 0; k < t; k++) this.set(x + k, y, p);
    }
  }

  /** Fills each column from its top to its bottom; `fn` gets the depth from the top and from the bottom. */
  cols(
    x0: number,
    tops: readonly number[],
    bots: number | readonly number[],
    fn: (i: number, d: number, r: number, x: number, y: number) => Paint | null,
  ): void {
    tops.forEach((top, i) => {
      const bot = typeof bots === 'number' ? bots : (bots[i] as number);
      for (let y = top; y <= bot; y++) this.set(x0 + i, y, fn(i, y - top, bot - y, x0 + i, y));
    });
  }

  /** Stamps a little hand-drawn patch. `.` leaves the cell alone; other chars look up `k`. */
  art(x: number, y: number, src: string, k: Key, flip = false): void {
    gridRows(src).forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const ch = row[flip ? row.length - 1 - i : i] as string;
        if (ch === '.') continue;
        const p = k[ch];
        if (!p) throw new Error(`building art: unknown char "${ch}"`);
        this.set(x + i, y + j, p);
      }
    });
  }

  /** Draws a part on its own layer, outlines its silhouette in its own ramp, and lays it on top. */
  part(draw: (g: Grid) => void, flip = false): void {
    const layer = new Grid(this.w, this.h);
    draw(layer);
    layer.outline();
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const p = layer.get(flip ? this.w - 1 - x : x, y);
        if (p) this.set(x, y, p);
      }
    }
  }

  outline(): void {
    const edge: number[] = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (!this.get(x, y)) continue;
        if (
          !this.get(x - 1, y) ||
          !this.get(x + 1, y) ||
          !this.get(x, y - 1) ||
          !this.get(x, y + 1)
        )
          edge.push(y * this.w + x);
      }
    }
    for (const i of edge) this.cells[i] = (this.cells[i] as Paint).edge;
  }

  /** Repaints a filled silhouette by how deep each cell sits inside it: `shades[0]` is the rim. */
  shadeByDepth(shades: readonly Paint[]): void {
    const depth = new Array<number>(this.w * this.h).fill(-1);
    let left = this.cells.filter(Boolean).length;
    for (let d = 0; left > 0; d++) {
      const ring: number[] = [];
      for (let y = 0; y < this.h; y++) {
        for (let x = 0; x < this.w; x++) {
          const i = y * this.w + x;
          if (!this.cells[i] || depth[i] !== -1) continue;
          const open = (ax: number, ay: number): boolean => {
            if (!this.get(ax, ay)) return true;
            const dd = depth[ay * this.w + ax] as number;
            return dd !== -1 && dd < d;
          };
          if (open(x - 1, y) || open(x + 1, y) || open(x, y - 1) || open(x, y + 1)) ring.push(i);
        }
      }
      for (const i of ring) depth[i] = d;
      left -= ring.length;
    }
    this.cells.forEach((c, i) => {
      if (c) this.cells[i] = shades[Math.min(depth[i] as number, shades.length - 1)] as Paint;
    });
  }
}

const CHARS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ!#$%&*+,-/:;<=>?@^~|';

/** Writes the frames out as string grids and registers the sprite, and its snow twin if asked. */
function define(id: string, frames: Grid[], snow: boolean, anchor: Anchor = 'bottom'): void {
  const chars = new Map<string, string>();
  const normal: Record<string, string> = {};
  const winter: Record<string, string> = {};
  const grids = frames.map((g) => {
    const rows: string[] = [];
    for (let y = 0; y < g.h; y++) {
      let row = '';
      for (let x = 0; x < g.w; x++) {
        const p = g.get(x, y);
        if (!p) {
          row += '.';
          continue;
        }
        const k = `${p.n}/${p.s}`;
        let ch = chars.get(k);
        if (!ch) {
          ch = CHARS[chars.size];
          if (!ch) throw new Error(`sprite "${id}": too many paints`);
          chars.set(k, ch);
          normal[ch] = p.n;
          winter[ch] = p.s;
        }
        row += ch;
      }
      rows.push(row);
    }
    return rows.join('\n');
  });
  defineSprite(id, { palette: normal, frames: grids, anchor });
  if (snow) defineSprite(`${id}_snow`, { palette: winter, frames: grids, anchor });
}

// ---------------------------------------------------------------------------
// Shared pieces.

interface ThatchOpts {
  /** Roof material; its top surfaces are what the snow covers. */
  m?: Mat;
  /** The eave keeps its own colour under snow, so a white roof still has a gold lip. */
  eave?: Mat;
  /** Scalloped courses every `bands` rows, for big roofs. */
  bands?: number;
}

/** A thatch roof from a ridge profile: lit along the top and left, dark under the eave. */
function thatch(
  g: Grid,
  x0: number,
  tops: readonly number[],
  bots: number | readonly number[],
  opts: ThatchOpts = {},
): void {
  const m = opts.m ?? ROOF;
  const eave = opts.eave ?? STRAW;
  const n = tops.length;
  g.part((L) =>
    L.cols(x0, tops, bots, (i, d, r, x, y) => {
      if (r <= 1) return eave.d;
      if (d <= 1) return i < n * 0.45 ? m.h : m.l;
      if (d === 2) return i < n * 0.7 ? m.l : m.b;
      if (i >= n - 2 || r === 2) return m.d;
      if (opts.bands && d % opts.bands === opts.bands - 1 && (x + d) % 4 !== 0) return m.d;
      if ((x * 5 + y * 3) % 11 === 0) return m.d;
      if ((x * 3 + y * 7) % 13 === 0 && i < n * 0.6) return m.l;
      return m.b;
    }),
  );
}

interface WallOpts {
  m?: Mat;
  /** Vertical staves every `planks` px. */
  planks?: number;
  /** Horizontal logs every `logs` px. */
  logs?: number;
}

function wall(g: Grid, x: number, y: number, w: number, h: number, opts: WallOpts = {}): void {
  const m = opts.m ?? WA;
  g.part((L) => {
    L.rect(x, y, w, h, m.b);
    if (opts.planks)
      for (let i = opts.planks; i < w - 1; i += opts.planks) L.rect(x + i, y, 1, h, m.d);
    if (opts.logs) {
      for (let j = opts.logs - 1; j < h - 1; j += opts.logs) {
        L.rect(x, y + j, w, 1, m.d);
        L.rect(x, y + j + 1, w, 1, m.l);
      }
    }
    L.rect(x + 1, y, 1, h, m.l);
    L.rect(x + w - 2, y, 1, h, m.d);
    // The eave's shadow.
    L.rect(x, y, w, 2, m.d);
  });
}

/** A plank door that leans: its top half sits `lean` px to the side. */
function door(g: Grid, x: number, y: number, w: number, h: number, lean = 1, m: Mat = OK): void {
  g.part((L) => {
    for (let j = 0; j < h; j++) {
      const dx = j < h / 2 ? lean : 0;
      L.rect(x + dx, y + j, w, 1, m.d);
      L.set(x + dx + 1, y + j, m.b);
    }
  });
  g.px(GL.b, x + w - 2, y + Math.floor(h / 2) + 1);
}

/** A dark doorway, for huts and sheds with no door to speak of. */
function doorway(g: Grid, x: number, y: number, w: number, h: number, lean = 1): void {
  g.part((L) => {
    for (let j = 0; j < h; j++) L.rect(x + (j < h / 2 ? lean : 0), y + j, w, 1, OK.o);
  });
}

/** The crossed ridge sticks every house wears, so the three levels read as one house. */
function ridgeSticks(g: Grid, x: number, y: number): void {
  g.px(OK.o, x, y, x + 1, y + 1, x + 4, y, x + 3, y + 1);
  g.px(OK.d, x + 2, y + 2, x + 1, y + 2);
}

const SHIELD = `
  .oooo.
  ollbbo
  olHLbo
  obLDdo
  obbddo
  .oooo.`;

function shield(g: Grid, x: number, y: number, m: Mat): void {
  g.art(x, y, SHIELD, key(m, { H: IR.h, L: IR.l, D: IR.d }));
}

function post(g: Grid, x: number, y: number, h: number, m: Mat = OK): void {
  g.rect(x, y, 1, h, m.b);
  g.rect(x + 1, y, 1, h, m.o);
}

/** Round ridge profile: `ends` drops at each side, a sagging middle between them. */
function ridge(n: number, ends: readonly number[], top: number, sag: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const e = Math.min(i, n - 1 - i);
    const drop = e < ends.length ? (ends[e] as number) : 0;
    out.push(top + drop + Math.round(sag * Math.sin((Math.PI * i) / (n - 1))));
  }
  return out;
}

// ---------------------------------------------------------------------------
// Houses: one house growing. Same roof, same door, same ridge sticks.

function cot(): Grid {
  const g = new Grid(24, 24);
  thatch(g, 2, [14, 10, 7, 5, 4, 3, 3, 2, 2, 2, 2, 2, 3, 3, 4, 5, 6, 8, 11, 15], 23);
  // A rope holds the thatch down.
  for (let x = 5; x <= 18; x++) if (x % 4 !== 1) g.set(x, x < 8 || x > 15 ? 12 : 11, ROOF.d);
  doorway(g, 9, 14, 5, 10);
  ridgeSticks(g, 8, 0);
  return g;
}

function croft(): Grid {
  const g = new Grid(24, 28);
  // The fenced patch.
  g.px(MW.d, 17, 27, 20, 27, 21, 27, 23, 27);
  g.px(MW.h, 17, 26, 20, 26, 23, 26);
  g.px(MW.l, 21, 26, 20, 25);
  for (const y of [21, 24]) {
    g.rect(16, y, 8, 1, OK.l);
    g.rect(16, y + 1, 8, 1, OK.o);
  }
  post(g, 18, 19, 9);
  post(g, 22, 19, 9);

  wall(g, 2, 16, 14, 12);
  door(g, 4, 19, 5, 9);
  g.part((L) => L.rect(11, 20, 3, 3, OK.o));
  thatch(
    g,
    0,
    [13, 10, 8, 6, 5, 4, 4, 3, 3, 3, 3, 4, 4, 5, 6, 7, 9, 13],
    [17, 17, 18, 18, 18, 18, 17, 17, 17, 17, 17, 18, 18, 18, 18, 17, 17, 17],
  );
  ridgeSticks(g, 6, 1);
  return g;
}

function longhouse(): Grid {
  const g = new Grid(24, 32);
  wall(g, 2, 18, 20, 14);
  // Carved door posts.
  for (const x of [2, 19]) {
    g.part((L) => L.rect(x, 18, 3, 14, OK.l));
    g.px(GL.b, x + 1, 22, x + 1, 26);
    g.px(OK.d, x + 1, 24, x + 1, 28);
  }
  door(g, 9, 21, 6, 11);
  g.part((L) => L.rect(6, 23, 2, 4, OK.o));
  g.part((L) => L.rect(16, 23, 2, 4, OK.o));
  thatch(
    g,
    0,
    [15, 12, 9, 7, 6, 5, 4, 3, 3, 2, 2, 2, 2, 3, 3, 3, 4, 4, 5, 6, 7, 9, 12, 15],
    [
      19, 19, 19, 20, 20, 20, 20, 19, 19, 19, 19, 19, 19, 19, 20, 20, 20, 20, 20, 19, 19, 19, 19,
      19,
    ],
    { bands: 6 },
  );
  shield(g, 9, 15, MD);
  ridgeSticks(g, 9, 0);
  return g;
}

// ---------------------------------------------------------------------------
// The hall.

const DRAGON = `
  .oooo..
  ollhbo.
  olelbbo
  ohooobo
  orr.obo
  .oo.obo`;

function gableHorns(L: Grid): void {
  // Two crossed beams, each ending in a dragon's head looking outward.
  L.part((B) => {
    B.line(4, 18, 12, 6, OK.b, 3);
    B.line(12, 18, 4, 6, OK.b, 3);
  });
  L.line(5, 17, 12, 6, OK.l);
  // Gilded, so they read as finials and not as more beam.
  L.art(0, 0, DRAGON, key(GL, { e: MD.d, r: MD.b }));
  L.art(12, 0, DRAGON, key(GL, { e: MD.d, r: MD.b }), true);
}

function hall(glow: boolean): Grid {
  const g = new Grid(48, 54);
  wall(g, 3, 33, 42, 21, { m: OK, planks: 4 });
  for (const x of [3, 18, 27, 42]) g.part((L) => L.rect(x, 34, 3, 20, OK.l));
  shield(g, 6, 39, MD);
  shield(g, 12, 39, WD);
  shield(g, 30, 39, GL);
  shield(g, 36, 39, MD);
  // The great door, arched, with the hearth behind it.
  g.part((L) => {
    L.rect(20, 40, 8, 14, OK.l);
    L.rect(21, 39, 6, 1, OK.l);
  });
  g.rect(22, 41, 4, 13, glow ? FL.b : FL.o);
  g.rect(21, 43, 6, 11, glow ? FL.b : FL.o);
  if (glow) {
    g.rect(22, 44, 4, 10, FL.l);
    g.rect(23, 46, 2, 8, GL.h);
  } else {
    g.rect(22, 47, 4, 7, FL.d);
    g.rect(23, 50, 2, 4, FL.b);
  }
  g.part((L) => L.rect(18, 52, 12, 2, RK.b));

  thatch(g, 1, ridge(46, [12, 8, 5, 3, 2, 1], 12, 2), ridge(46, [0, 0, 1, 1, 1, 0], 34, 1), {
    bands: 6,
  });
  const horns = new Grid(48, 54);
  gableHorns(horns);
  for (let y = 0; y < 54; y++) {
    for (let x = 0; x < 48; x++) {
      const a = horns.get(x, y);
      const b = horns.get(47 - x, y);
      if (a) g.set(x + 1, y, a);
      if (b) g.set(x - 1, y, b);
    }
  }
  return g;
}

// ---------------------------------------------------------------------------
// Works.

const STOOK = `
  ..o..
  .oho.
  .olo.
  oltbo
  olbbo
  ooooo`;

function farm(season: 0 | 1 | 2 | 3): Grid {
  const g = new Grid(24, 24);
  const winter = season === 3;
  const soil = winter ? SN : OK;
  const top = season === 1 ? 9 : 11;
  g.part((L) => {
    for (let x = 0; x < 24; x++) {
      const t = top + (x > 8 && x < 16 ? 1 : 0) + (season === 1 && x % 3 === 0 ? 1 : 0);
      for (let y = t; y < 24; y++) {
        if (season === 1) {
          // Tall wheat: bright ears over darker stalks.
          const ear = (y + (x % 2)) % 4 === 0;
          L.set(
            x,
            y,
            ear ? (x % 3 === 0 ? STRAW.h : STRAW.l) : (x + y) % 3 === 0 ? STRAW.d : STRAW.b,
          );
        } else if (winter) {
          L.set(x, y, y % 3 === 1 ? soil.d : y % 3 === 2 ? soil.b : soil.l);
        } else {
          L.set(x, y, y % 3 === 1 ? soil.d : soil.b);
        }
      }
    }
  });
  if (season === 0) {
    for (let y = 14; y < 23; y += 3) {
      for (let x = 2 + (y % 2); x < 23; x += 3) {
        g.set(x, y, MW.l);
        g.set(x, y - 1, MW.h);
      }
    }
  } else if (season === 2) {
    for (let y = 14; y < 23; y += 3) for (let x = 1 + (y % 2); x < 23; x += 2) g.set(x, y, STRAW.b);
    g.art(13, 12, STOOK, key(STRAW, { t: OK.d }));
    g.art(4, 16, STOOK, key(STRAW, { t: OK.d }));
    g.art(17, 17, STOOK, key(STRAW, { t: OK.d }));
  } else if (winter) {
    g.px(OK.d, 4, 16, 5, 16, 13, 19, 18, 13, 19, 13, 9, 22, 20, 22);
  }
  // A rail fence along the back of the field.
  g.rect(12, 8, 12, 1, OK.l);
  g.rect(12, 9, 12, 1, OK.o);
  post(g, 15, 6, 6);
  post(g, 21, 6, 6);
  // The byre.
  wall(g, 2, 9, 9, 5, { m: OK });
  doorway(g, 5, 10, 3, 4, 0);
  thatch(g, 1, [8, 6, 4, 3, 2, 2, 2, 3, 4, 6, 8], 9, winter ? { m: SN } : {});
  return g;
}

// Hung by the tail.
const FISH = `
  o..o
  obbo
  .oo.
  olho
  olbo
  olbo
  oebo
  .oo.`;

const FISH_SMALL = `
  o..o
  .oo.
  olho
  olbo
  oebo
  .oo.`;

const BASKET = `
  o....o
  oppppo
  obdbdo
  odbdbo
  .oooo.`;

function fisher(): Grid {
  const g = new Grid(24, 26);
  // Water under the stilts.
  g.part((L) => L.rect(0, 23, 14, 3, WT.b));
  g.px(WT.l, 2, 24, 3, 24, 8, 24, 9, 24, 12, 24);
  for (const x of [2, 10]) g.part((L) => L.rect(x, 19, 3, 6, OK.b));
  g.line(5, 23, 9, 20, OK.d);
  wall(g, 2, 10, 10, 9, { m: OK, planks: 3 });
  doorway(g, 5, 12, 3, 6, 0);
  g.part((L) => L.rect(0, 18, 14, 3, OK.l));
  thatch(g, 0, [11, 8, 6, 4, 3, 2, 2, 2, 3, 4, 6, 8, 11], 11);
  // The drying rack.
  g.rect(13, 5, 1, 21, OK.d);
  g.rect(23, 5, 1, 21, OK.d);
  g.rect(13, 6, 11, 1, OK.l);
  g.rect(13, 7, 11, 1, OK.o);
  g.art(14, 8, FISH, key(IR, { e: IR.o }));
  g.art(19, 8, FISH_SMALL, key(IR, { e: IR.o }));
  g.art(16, 21, BASKET, key(STRAW, { p: STRAW.l }));
  return g;
}

const LOG = `
  .oo.
  olho
  oldo
  .oo.`;

const AXE = `
  ......hh
  .....hh.
  .oo.hh..
  oLHhh...
  oLBo....
  .oo.....`;

function woodcutter(): Grid {
  const g = new Grid(24, 26);
  post(g, 1, 9, 17);
  post(g, 14, 11, 15);
  const logs = key(OK);
  for (const [x, y] of [
    [3, 22],
    [6, 22],
    [9, 22],
    [4, 19],
    [8, 19],
    [6, 16],
  ] as const)
    g.art(x, y, LOG, logs);
  thatch(
    g,
    0,
    [6, 4, 3, 3, 2, 2, 3, 3, 3, 4, 4, 5, 5, 6, 6, 7, 8],
    [10, 10, 10, 10, 10, 11, 11, 11, 11, 11, 12, 12, 12, 12, 13, 13, 13],
  );
  // The chopping stump, with the axe left in it.
  g.part((L) => L.rect(17, 20, 6, 6, OK.b));
  g.rect(18, 20, 4, 1, OK.o);
  g.rect(18, 21, 4, 1, OK.h);
  g.px(OK.d, 19, 23, 21, 24, 21, 22);
  g.art(16, 15, AXE, { o: IR.o, L: IR.l, H: IR.h, B: IR.b, h: OK.h });
  g.px(OK.o, 22, 16, 21, 17, 20, 18);
  return g;
}

const BUCKET = `
  o...o
  ooooo
  olbdo
  oIIIo
  .ooo.`;

function well(): Grid {
  const g = new Grid(24, 24);
  post(g, 5, 8, 8);
  post(g, 17, 8, 8);
  g.part((L) => {
    L.rect(4, 15, 16, 9, RK.b);
    L.px(RK.o, 4, 15, 19, 15, 4, 23, 19, 23);
    L.set(4, 15, null);
    L.set(19, 15, null);
    L.set(4, 23, null);
    L.set(19, 23, null);
    L.rect(5, 16, 14, 1, RK.h);
    L.rect(5, 17, 14, 1, RK.l);
    // Courses of stone.
    L.rect(5, 19, 14, 1, RK.d);
    L.rect(5, 21, 14, 1, RK.d);
    L.px(RK.d, 8, 18, 13, 18, 17, 18, 6, 20, 11, 20, 15, 20, 9, 22, 14, 22);
    L.px(RK.l, 6, 18, 10, 20, 12, 22);
  });
  g.rect(7, 16, 10, 2, WT.o);
  g.px(WT.b, 14, 17, 15, 17);
  g.rect(6, 11, 12, 1, OK.l);
  g.rect(6, 12, 12, 1, OK.o);
  g.rect(11, 12, 1, 2, WA.d);
  g.art(9, 13, BUCKET, key(OK, { I: IR.l }));
  thatch(g, 3, [8, 6, 5, 4, 3, 3, 2, 2, 2, 2, 2, 3, 3, 3, 4, 5, 6, 8], 9);
  return g;
}

const BARREL = `
  .ooooo.
  olllbdo
  oIIIIIo
  olhlbdo
  ollbbdo
  ollbbdo
  oIIIIIo
  olbbbdo
  .ooooo.`;

function alehouse(): Grid {
  const g = new Grid(24, 30);
  wall(g, 2, 17, 16, 13);
  // Timber framing.
  g.rect(3, 23, 14, 1, OK.b);
  for (const x of [2, 16]) g.part((L) => L.rect(x, 17, 3, 13, OK.b));
  door(g, 5, 20, 5, 10);
  g.part((L) => L.rect(11, 19, 4, 4, GL.l));
  g.px(GL.h, 12, 20);
  g.px(OK.o, 13, 20, 13, 21, 12, 21);
  thatch(
    g,
    0,
    [14, 11, 9, 7, 6, 5, 5, 4, 4, 4, 4, 4, 5, 5, 5, 6, 7, 8, 11, 14],
    [18, 18, 18, 19, 19, 19, 18, 18, 18, 18, 18, 19, 19, 19, 19, 18, 18, 18, 18, 18],
  );
  // The ale-stake: a bush on a pole says "ale sold here".
  g.line(15, 15, 20, 10, OK.o, 2);
  g.line(15, 15, 20, 10, OK.l);
  g.part((L) => {
    L.rect(17, 4, 7, 5, FO.b);
    L.rect(18, 3, 5, 7, FO.b);
    L.rect(20, 2, 2, 1, FO.b);
  });
  g.px(FO.l, 19, 4, 20, 4, 18, 5, 21, 5, 19, 7);
  g.px(FO.h, 19, 5, 20, 3);
  g.px(FO.d, 22, 6, 21, 8, 22, 7, 20, 7);
  g.art(17, 21, BARREL, key(OK, { I: IR.l }));
  ridgeSticks(g, 7, 2);
  return g;
}

const BASKET_FULL = `
  .pPp.
  opPpo
  obdbo
  odbdo
  .ooo.`;

function market(): Grid {
  const g = new Grid(24, 26);
  post(g, 1, 10, 16);
  post(g, 21, 10, 16);
  // The stall: a board on trestles with a cloth front.
  g.part((L) => {
    L.rect(3, 19, 18, 7, OK.d);
    for (let x = 6; x < 20; x += 4) L.rect(x, 19, 1, 7, OK.b);
  });
  g.part((L) => L.rect(2, 17, 20, 3, OK.l));
  g.rect(3, 18, 18, 1, OK.h);
  g.art(4, 13, BASKET_FULL, key(STRAW, { p: MD.b, P: MD.l }));
  g.art(10, 13, BASKET_FULL, key(STRAW, { p: MW.b, P: MW.h }));
  g.art(15, 13, BASKET_FULL, key(STRAW, { p: GL.b, P: GL.h }));
  // The awning: madder and vellum stripes, scalloped, sagging in the middle.
  const tops = [4, 3, 3, 2, 2, 2, 2, 3, 3, 3, 4, 4, 4, 4, 3, 3, 3, 2, 2, 2, 2, 3, 3, 4];
  g.part((L) =>
    L.cols(0, tops, 11, (i, d, r) => {
      const red = Math.floor(i / 3) % 2 === 0;
      if (r === 0 && i % 3 !== 1) return null;
      if (d <= 2) return red ? MDC.l : VLC.h;
      if (r <= 2) return red ? MD.d : VL.b;
      return red ? MD.b : VL.l;
    }),
  );
  return g;
}

const ROSE = `
  .ooo.
  owgwo
  oghgo
  owgwo
  .ooo.`;

function minster(): Grid {
  const g = new Grid(24, 34);
  // Stone gable and nave.
  g.part((L) => {
    for (let k = 2; k <= 10; k++) L.rect(12 - k, 12 + k, 2 * k - 1, 1, RK.b);
    L.rect(3, 22, 17, 12, RK.b);
    for (let y = 15; y < 34; y++) {
      const half = y < 22 ? y - 12 : 9;
      L.set(11 - half + 2, y, RK.l);
      L.set(11 + half - 2, y, RK.d);
    }
    for (let y = 24; y < 33; y += 3) {
      for (let x = 5 + (y % 2) * 2; x < 18; x += 4) L.px(RK.d, x, y, x + 1, y);
    }
    L.px(RK.l, 7, 26, 14, 23, 16, 29, 6, 31);
  });
  g.art(9, 17, ROSE, { o: RK.o, w: WD.b, g: GL.b, h: GL.h });
  // The door.
  g.part((L) => {
    L.rect(8, 26, 7, 8, OK.b);
    L.rect(9, 25, 5, 1, OK.b);
    L.rect(11, 26, 1, 8, OK.d);
  });
  g.px(IR.l, 9, 28, 13, 28, 9, 31, 13, 31);
  // The roof, seen end-on: two fat strips of thatch down the gable.
  g.part((L) => {
    for (let k = 0; k <= 10; k++) {
      for (let j = 0; j < 4; j++) {
        const p = k >= 9 ? STRAW.d : j < 2 ? ROOF.l : ROOF.b;
        L.set(9 - k + j, 12 + k, p);
        L.set(10 + k + j, 12 + k, k >= 9 ? STRAW.d : j < 2 ? ROOF.b : ROOF.d);
      }
    }
  });
  // The wooden bell-cote and its bell.
  g.part((L) => {
    L.rect(8, 7, 7, 6, OK.b);
    L.rect(9, 7, 1, 6, OK.l);
  });
  g.rect(10, 8, 3, 4, OK.o);
  g.px(GL.b, 11, 9, 10, 10, 12, 10);
  g.px(GL.h, 11, 10);
  g.px(GL.d, 11, 11);
  g.part((L) => {
    L.rect(7, 6, 9, 2, OKC.b);
    L.rect(7, 6, 5, 1, OKC.l);
  });
  // The cross.
  g.rect(12, 0, 1, 6, GL.o);
  g.rect(9, 3, 5, 1, GL.o);
  g.rect(11, 0, 1, 6, GL.b);
  g.rect(9, 2, 5, 1, GL.b);
  g.px(GL.h, 11, 0, 9, 2, 10, 2);
  return g;
}

const ANVIL = `
  ooooooooo
  ohhllllbo
  .oolbboo.
  ...olbo..
  ..oolboo.
  ..olbbdo.
  ..oooooo.`;

function smithy(hot: boolean): Grid {
  const g = new Grid(24, 28);
  // The dark of the open shed, so the fire shows.
  g.part((L) => {
    L.rect(2, 12, 20, 16, OK.o);
    for (let x = 5; x < 21; x += 4) L.rect(x, 12, 1, 16, OK.d);
  });
  post(g, 0, 13, 15);
  post(g, 22, 13, 15);
  // The forge.
  g.part((L) => {
    L.rect(2, 16, 9, 12, RK.b);
    L.rect(3, 16, 7, 1, RK.l);
    L.px(RK.d, 4, 25, 5, 25, 8, 26, 3, 23, 9, 24);
  });
  g.rect(4, 18, 5, 5, FL.o);
  g.rect(4, 20, 5, 3, hot ? FL.b : FL.d);
  g.rect(5, 21, 3, 2, hot ? FL.l : FL.b);
  g.px(hot ? GL.h : FL.l, 6, 22);
  if (hot) {
    g.px(FL.l, 5, 19, 7, 20, 6, 21);
    g.px(GL.h, 6, 22, 11, 15, 13, 17);
    g.px(FL.b, 12, 19);
  }
  // The anvil on its block.
  g.part((L) => L.rect(14, 24, 6, 4, OK.b));
  g.px(OK.l, 15, 25, 15, 26);
  g.art(12, 18, ANVIL, key(IR));
  if (hot) g.px(FL.l, 14, 19, 15, 19);
  thatch(
    g,
    0,
    [14, 11, 9, 7, 6, 6, 5, 5, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 7, 7, 8, 9, 11, 14],
    [
      13, 13, 14, 14, 14, 14, 13, 13, 13, 13, 13, 13, 13, 14, 14, 14, 14, 14, 14, 13, 13, 13, 13,
      13,
    ],
  );
  // The chimney.
  g.part((L) => {
    L.rect(3, 3, 5, 9, RK.b);
    L.rect(2, 1, 7, 3, RKC.l);
    L.rect(4, 4, 1, 8, RK.l);
    L.px(RK.d, 6, 6, 6, 9, 5, 8);
  });
  g.rect(4, 2, 3, 1, hot ? FL.b : RK.o);
  return g;
}

const BRAZIER = `
  ...r....
  ..rfr.r.
  .rflfrfr
  .rfhlffr
  oooooooo
  .olbbdo.
  ..oooo..
  ...oo...`;

function tower(): Grid {
  const g = new Grid(24, 40);
  // Splayed legs, braced.
  for (let seg = 0; seg < 2; seg++) {
    const y0 = 18 + seg * 11;
    g.line(8 - seg, y0, 16 + seg, y0 + 10, OK.d);
    g.line(16 + seg, y0, 7 - seg, y0 + 10, OK.d);
  }
  // The ladder.
  for (let y = 17; y < 40; y++) {
    g.set(10, y, OK.l);
    g.set(13, y, OK.b);
    if (y % 3 === 0) g.rect(11, y, 2, 1, OK.l);
  }
  g.part((L) => {
    for (let y = 16; y < 40; y++) {
      const s = Math.round(((y - 16) * 3) / 23);
      L.rect(5 - s, y, 3, 1, OK.b);
      L.rect(16 + s, y, 3, 1, OK.b);
    }
  });
  // The platform and its parapet.
  g.part((L) => {
    L.rect(3, 8, 18, 8, OK.b);
    for (let x = 6; x < 20; x += 3) L.rect(x, 8, 1, 8, OK.d);
    L.rect(4, 9, 1, 6, OK.l);
    L.rect(3, 8, 18, 2, OKC.l);
    // Crenels.
    L.rect(7, 8, 2, 1, null);
    L.rect(15, 8, 2, 1, null);
  });
  g.part((L) => {
    L.rect(1, 15, 22, 3, OK.l);
    L.rect(1, 15, 22, 1, OKC.h);
  });
  shield(g, 9, 10, MD);
  g.art(8, 0, BRAZIER, { r: FL.d, f: FL.b, l: FL.l, h: GL.h, o: IR.o, b: IR.b, d: IR.d });
  return g;
}

const AXES = `
  .LL......LL.
  LHLh....hLHL
  LHL.h..h.LHL
  .L...hh...L.
  .....hh.....
  ....h..h....
  ...h....h...
  ..h......h..`;

function lodge(): Grid {
  const g = new Grid(24, 30);
  wall(g, 1, 16, 22, 14, { m: OK, logs: 3 });
  thatch(
    g,
    0,
    [15, 12, 10, 8, 7, 6, 6, 5, 5, 5, 5, 5, 5, 5, 5, 5, 6, 6, 6, 7, 8, 10, 12, 15],
    [
      16, 16, 17, 17, 17, 16, 16, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 16, 16, 17, 17, 17, 16,
      16,
    ],
    { bands: 5 },
  );
  // A dark board over the door carries the crossed axes.
  g.part((L) => L.rect(5, 14, 14, 10, OK.d));
  g.art(6, 15, AXES, { H: IR.h, L: IR.l, h: OK.h });
  door(g, 9, 23, 6, 7, 0);
  shield(g, 1, 20, WD);
  shield(g, 17, 20, WD);
  return g;
}

const ANTLERS = `
  a...a.a...a
  .a..a.a..a.
  .aa.a.a.aa.
  ..aaa.aaa..
  ....aaa....
  ....asa....
  .....a.....`;

function hide(): Grid {
  const g = new Grid(24, 26);
  wall(g, 2, 18, 16, 8, { m: OK, logs: 3 });
  doorway(g, 8, 19, 4, 7, 0);
  thatch(g, 0, [17, 14, 12, 11, 10, 9, 9, 8, 8, 8, 8, 8, 9, 9, 10, 10, 11, 12, 14, 17], 19, {
    m: TURF,
    eave: OK,
  });
  // Grass and a flower or two on the turf.
  g.px(MW.l, 4, 9, 9, 7, 14, 8, 16, 10);
  g.px(MW.b, 5, 10, 12, 7, 7, 13, 13, 12, 10, 15);
  g.px(WA.h, 6, 12, 15, 13);
  g.art(5, 1, ANTLERS, { a: WA.o, s: WA.o });
  g.art(4, 1, ANTLERS, { a: WA.h, s: WA.b });
  // The bow rack.
  g.rect(20, 12, 1, 14, WA.h);
  g.px(OK.l, 20, 11, 21, 12, 22, 13, 22, 23, 21, 24, 20, 25);
  g.rect(23, 14, 1, 9, OK.l);
  g.rect(22, 14, 1, 9, OK.o);
  g.px(OK.o, 21, 13, 21, 23);
  return g;
}

function runestone(): Grid {
  const g = new Grid(24, 30);
  const tops = [7, 4, 2, 1, 1, 1, 1, 2, 2, 4, 8];
  g.part((L) =>
    L.cols(7, tops, 28, (i, d) => {
      const m = d <= 2 ? RKC : RK;
      if (i <= 2) return d <= 1 ? m.h : m.l;
      if (i >= 8) return m.d;
      return d <= 1 ? m.l : m.b;
    }),
  );
  // The serpent band.
  g.rect(9, 7, 1, 18, MD.b);
  g.rect(15, 7, 1, 18, MD.b);
  g.px(
    MD.b,
    10,
    6,
    10,
    5,
    11,
    4,
    12,
    4,
    13,
    4,
    14,
    5,
    14,
    6,
    10,
    25,
    11,
    25,
    12,
    25,
    13,
    24,
    14,
    25,
  );
  g.px(MD.l, 9, 9, 9, 13, 9, 17, 9, 21, 11, 4, 15, 11, 15, 19);
  g.px(MD.d, 12, 23, 13, 23);
  g.px(GL.h, 12, 24);
  // Runes down the middle.
  g.px(
    RK.o,
    11,
    8,
    11,
    9,
    11,
    10,
    11,
    11,
    12,
    8,
    13,
    9,
    12,
    10,
    13,
    11,
    12,
    13,
    11,
    14,
    12,
    14,
    13,
    14,
    12,
    15,
    12,
    16,
    11,
    18,
    13,
    18,
    12,
    19,
    11,
    20,
    13,
    20,
    11,
    21,
    13,
    21,
  );
  // The mound it stands on.
  g.part((L) => {
    L.rect(5, 26, 14, 1, MW.l);
    L.rect(3, 27, 18, 1, MW.l);
    L.rect(2, 28, 20, 2, MW.b);
    L.px(MW.d, 6, 29, 12, 28, 17, 29);
  });
  g.px(RK.l, 5, 28, 18, 28);
  g.px(RK.h, 6, 28);
  return g;
}

const PLANKS = `
  .oooooooo
  olhhhhhho
  ooooooooo
  ohhhlhhlo
  ooooooooo`;

function site(step: 0 | 1): Grid {
  const g = new Grid(24, 24);
  g.part((L) => {
    L.rect(1, 21, 22, 3, WA.d);
    L.rect(2, 21, 20, 1, WA.b);
  });
  // Posts and the wall plate.
  for (const x of [3, 19]) g.part((L) => L.rect(x, 9, 3, 14, OK.l));
  g.part((L) => L.rect(1, 8, 22, 3, OK.l));
  // Rafters go up one side, then the other.
  g.part((L) => {
    L.line(3, 8, 10, 1, OK.h, 3);
    if (step === 1) L.line(18, 8, 11, 1, OK.h, 3);
  });
  // The ladder.
  for (let y = 10; y < 23; y++) {
    const x = 11 + Math.round(((22 - y) * 3) / 13);
    g.set(x, y, OK.o);
    g.set(x + 1, y, OK.l);
    g.set(x + 4, y, OK.l);
    g.set(x + 5, y, OK.o);
    if (y % 3 === 0) g.rect(x + 2, y, 2, 1, OK.l);
  }
  g.art(step === 1 ? 2 : 3, 18, PLANKS, key(OK));
  if (step === 1) g.px(WA.h, 21, 19, 22, 20, 20, 20);
  return g;
}

function rubble(): Grid {
  const g = new Grid(24, 24);
  // What is left of the posts.
  g.part((L) => {
    L.rect(5, 7, 3, 15, CHAR.d);
    L.set(7, 7, null);
    L.rect(12, 12, 3, 10, CHAR.d);
    L.set(12, 12, null);
    L.rect(17, 5, 3, 17, CHAR.d);
    L.set(17, 5, null);
    L.set(17, 6, null);
  });
  g.px(CHAR.b, 6, 10, 6, 14, 13, 15, 18, 9, 18, 13);
  g.part((L) => L.line(6, 18, 17, 13, CHAR.d, 3));
  // The ash heap.
  g.part((L) =>
    L.cols(
      1,
      [22, 21, 20, 19, 19, 18, 18, 19, 18, 17, 17, 18, 18, 19, 18, 18, 19, 20, 20, 21, 22, 22],
      23,
      (_i, d, _r, x, y) => (d <= 1 ? CHAR.h : (x * 3 + y * 5) % 7 === 0 ? CHAR.b : CHAR.l),
    ),
  );
  g.px(CHAR.d, 6, 21, 11, 20, 15, 22, 18, 21, 9, 22);
  g.px(FL.b, 8, 20, 14, 20, 17, 22);
  g.px(FL.l, 13, 21);
  return g;
}

// ---------------------------------------------------------------------------
// Overlays.

const FIRE_HEIGHTS = [
  [3, 5, 8, 6, 10, 13, 9, 7, 5, 3],
  [3, 6, 6, 9, 12, 10, 13, 8, 4, 3],
  [4, 4, 7, 11, 9, 13, 11, 6, 6, 3],
] as const;

function fire(frame: 0 | 1 | 2): Grid {
  const g = new Grid(12, 14);
  FIRE_HEIGHTS[frame].forEach((h, i) => g.rect(1 + i, 14 - h, 1, h, FL.b));
  g.shadeByDepth([FL.o, FL.b, FL.l, GL.h]);
  return g;
}

const SMOKE = [
  `
  ......
  ..ll..
  .lhhl.
  .lhhb.
  ..bb..
  ......`,
  `
  .llll.
  lhhhhl
  lhhhlb
  lhhllb
  blllbb
  .bbbb.`,
  `
  .l.ll.
  l.h..l
  .h.h.b
  l.h.l.
  .l.b.b
  ..b.b.`,
] as const;

const WISP = [
  [1, 6, 9, 2, 5, 10, 3, 4, 11, 4, 4, 11, 5, 4, 11, 6, 4, 11, 7, 5, 11, 8, 5, 10, 9, 6, 10],
  [0, 6, 9, 1, 5, 10, 2, 4, 11, 3, 4, 11, 4, 4, 11, 5, 4, 11, 6, 4, 10, 7, 5, 10, 8, 5, 9],
] as const;
const WISP_TAIL = [
  [10, 6, 9, 11, 7, 10, 12, 8, 11, 13, 9, 12, 14, 11, 13],
  [9, 6, 9, 10, 5, 8, 11, 4, 7, 12, 3, 6, 13, 3, 5, 14, 2, 3],
] as const;

function haunt(frame: 0 | 1): Grid {
  const g = new Grid(16, 16);
  for (const spans of [WISP[frame], WISP_TAIL[frame]]) {
    for (let i = 0; i < spans.length; i += 3) {
      const x0 = spans[i + 1] as number;
      g.rect(x0, spans[i] as number, (spans[i + 2] as number) - x0 + 1, 1, WI.b);
    }
  }
  g.shadeByDepth([WI.d, WI.b, WI.l, WI.h]);
  const y = 4 - frame;
  g.px(WI.o, 6, y, 6, y + 1, 9, y, 9, y + 1, 7, y + 3, 8, y + 3);
  return g;
}

const ZZZ = [
  `
  ......zzz
  .......z.
  ZZZZZ.zzz
  ...Z.....
  ..Z......
  .Z.......
  ZZZZZ....`,
  `
  .....zzz.
  ......z..
  .ZZZZZzzz
  ....Z....
  ...Z.....
  ..Z......
  .ZZZZZ...`,
] as const;

function patch(w: number, h: number, src: string, k: Key): Grid {
  const g = new Grid(w, h);
  g.art(0, 0, src, k);
  return g;
}

// ---------------------------------------------------------------------------

define('bld_hall', [hall(false), hall(true)], true);
define('bld_cot', [cot()], true);
define('bld_cot_2', [croft()], true);
define('bld_cot_3', [longhouse()], true);
// The farm's four frames are its seasons, so it has no snow twin: frame 3 is winter.
define('bld_farm', [farm(0), farm(1), farm(2), farm(3)], false);
define('bld_fisher', [fisher()], true);
define('bld_woodcutter', [woodcutter()], true);
define('bld_well', [well()], true);
define('bld_alehouse', [alehouse()], true);
define('bld_market', [market()], true);
define('bld_minster', [minster()], true);
define('bld_smithy', [smithy(false), smithy(true)], true);
define('bld_tower', [tower()], true);
define('bld_lodge', [lodge()], true);
define('bld_hide', [hide()], true);
define('bld_runestone', [runestone()], true);
define('bld_site', [site(0), site(1)], false);
define('bld_rubble', [rubble()], false);

define('fx_fire', [fire(0), fire(1), fire(2)], false);
define(
  'fx_smoke',
  SMOKE.map((s) => patch(6, 6, s, key(RK))),
  false,
  'center',
);
define('fx_haunt', [haunt(0), haunt(1)], false, 'center');
define(
  'fx_zzz',
  ZZZ.map((s) => patch(9, 7, s, { Z: WD.o, z: WD.d })),
  false,
  'center',
);
