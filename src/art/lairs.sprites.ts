// The three lairs and their cleared forms (docs/art-direction.md → "Lairs").
// Mounds and crags are painted from a shape function; the details are stamped on.
import { FOREST, GOLDLEAF, IRON, MEADOW, OAK, OUTLINE, ROCK, WHITE, WIGHT } from '../gfx/palette';
import { defineSprite } from '../gfx/sprite';
import { over, paint } from './grid';
import { inked, sized } from './walkers.sprites';

const P: Record<string, string> = {
  o: OUTLINE,
  O: OAK.outline,
  u: OAK.light,
  T: OAK.base,
  t: OAK.dark,
  A: OAK.hot,
  M: MEADOW.base,
  N: FOREST.light,
  n: FOREST.base,
  j: FOREST.dark,
  m: ROCK.light,
  K: ROCK.base,
  k: ROCK.dark,
  H: ROCK.hot,
  w: WHITE,
  e: GOLDLEAF.light,
  i: IRON.dark,
  X: WIGHT.hot,
  x: WIGHT.light,
  V: WIGHT.base,
  v: WIGHT.dark,
};

/** `flat` is stamped after the outline, for marks on the ground that should not be inked. */
function lair(id: string, h: number, grid: string, flat = '', fx = 0, fy = 0): void {
  const frame = over(inked(sized(id, 24, h, grid)), flat, fx, fy);
  defineSprite(id, { palette: P, frames: [frame], anchor: 'bottom' });
}

const speck = (x: number, y: number): number => (x * 7 + y * 13 + x * y * 3) % 5;

/** A lit dome sitting on `baseY`: three chars from light (top-left) to dark. */
function dome(
  x: number,
  y: number,
  baseY: number,
  rx: number,
  ry: number,
  chars: string,
): string | null {
  const dx = (x - 11.5) / rx;
  const dy = (y - baseY) / ry;
  if (y > baseY || dx * dx + dy * dy > 1) return null;
  const v = -dx * 0.6 - dy * 0.8 + (speck(x, y) - 2) * 0.08;
  return (v > 0.72 ? chars[0] : v > 0.2 ? chars[1] : chars[2]) as string;
}

function inEllipse(x: number, y: number, cy: number, rx: number, ry: number): boolean {
  const dx = (x - 11.5) / rx;
  const dy = (y - cy) / ry;
  return dx * dx + dy * dy <= 1;
}

// --- Wolf den: an earth bank under roots, a black hole, eyes, gnawed bones.
const DEN = paint(24, 24, (x, y) => {
  const earth = dome(x, y, 22, 11, 15, 'uTt');
  if (!earth) return '.';
  if (y <= 22 && inEllipse(x, y, 22, 6.2, 9)) return 'O';
  // A grass lip on the crown.
  if (!dome(x, y + 2, 22, 11, 15, 'uTt')) return speck(x, y) > 2 ? 'N' : 'n';
  return earth;
});
const ROOTS = `
  ...u....u.....u...
  ..uT...uT....uTu..
  ..u....u......T.u.
  .u.....T......u...
  .u............u...`;
const BONES = `
  .w.w............ww....
  ..ww.w.......w.w..w...
  .w.w..........ww......`;
lair('lair_den', 24, over(over(over(DEN, ROOTS, 3, 10), 'ee.ee\neO.eO', 9, 17), BONES, 1, 20));
const BOARDS = `
  ..AuuuuuuuuuuuA.
  .iuTTTTuTTTTTuui
  ....A.......u...
  ...AuuuuuuuuuuA.
  .iuTTTTTTuTTTTui
  ......u.....A...
  .AuuuuuuuuuuuuA.
  iuTTTuTTTTTTTTTi`;
lair('lair_den_cleared', 24, over(over(DEN, ROOTS, 3, 10), BOARDS, 4, 14));

// --- Barrow: a turfed mound with a stone doorway. Lit from inside until it is cleared.
const MOUND = paint(24, 24, (x, y) => dome(x, y, 22, 11.4, 14, 'Nnj') ?? '.');
const DOOR = `
  .HmmmmmmmK.
  HmmKmmKmKKk
  .mK.....Kk.
  .mK.....Kk.
  .mK.....Kk.
  .mK.....Kk.
  .HK.....Kk.
  .mK.....Kk.
  .mK.....Kk.
  .mK.....Kk.
  mKK.....KKk`;
const GLOW = `
  vVxVv
  VxXxV
  VxXxV
  VXXXV
  VxXxV
  VxXxV
  vVxVv
  vVxVv
  vvVvv`;
const DARK = `
  OOOOO
  OOOOO
  OOOOO
  OOOOO
  OOOOO
  OOOOO
  OOOOO
  OOOOO
  OOOOO`;
const BARROW = over(over(MOUND, DOOR, 6, 12), 'K.........K.\nmk.m....mKk.', 1, 21);
lair('lair_barrow', 24, over(over(BARROW, GLOW, 9, 14), '.V.\nVxV\n.V.', 10, 9));
const CROSS = `
  .Au.
  .uT.
  AuuT
  uTTt
  .uT.
  .uT.
  .uT.
  .uT.`;
lair('lair_barrow_cleared', 24, over(over(BARROW, DARK, 9, 14), CROSS, 10, 2));

// --- Ettin cave: a crag with a mouth, and a footprint as long as a cow.
const CRAG = [15, 12, 9, 7, 6, 4, 3, 3, 4, 2, 1, 1, 2, 2, 4, 3, 5, 6, 6, 8, 10, 11, 14, 16];
const inMouth = (x: number, y: number): boolean => inEllipse(x - 1.5, y, 20, 5.2, 9);
const cave = (mouth: (x: number, y: number) => string): string =>
  paint(24, 26, (x, y) => {
    const top = CRAG[x] as number;
    if (y < top || y > 20) return '.';
    if (inMouth(x, y)) return mouth(x, y);
    const d = y - top;
    // Facets: light on the left faces and the ledges, dark on the right and in cracks.
    if (speck(x, y) === 0 && d > 2) return 'k';
    if (d < 2 && x < 14) return 'H';
    if (x - d * 0.4 < 7) return 'm';
    return x + d * 0.3 > 19 ? 'k' : 'K';
  });
const FOOTPRINT = `
  tt..ttttt.
  ...ttttttt
  tt.ttttttt
  ...ttttttt
  tt..ttttt.`;
lair(
  'lair_cave',
  26,
  cave(() => 'O'),
  FOOTPRINT,
  0,
  21,
);
// Boulders in courses, like a dry-stone wall thrown up in a hurry.
lair(
  'lair_cave_cleared',
  26,
  cave((x, y) => {
    const course = Math.floor((y - 10) / 3);
    const lx = (x + (course % 2) * 2) % 4;
    const ly = (y - 10) % 3;
    if (lx === 0 || ly === 0) return 'o';
    if (lx === 1 && ly === 1) return 'H';
    return lx === 3 || ly === 2 ? 'k' : 'm';
  }),
);
