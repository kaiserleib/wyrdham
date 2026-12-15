// Interface furniture: the interlace knot, the round shield, the menu arrow and the
// helmet over the title. The big round pieces are painted from a rule per pixel
// (`paint`), which is easier to keep symmetrical than 2,000 typed characters.
// The scaffold's `ui_cursor` is defined in gfx/ui; importing it first means the ink
// version below always wins, whatever order the art kit is loaded in.
import '../gfx/ui';
import { GOLDLEAF, INK, IRON, MADDER, MEADOW, WOAD } from '../gfx/palette';
import { defineSprite, gridRows } from '../gfx/sprite';
import { paint } from './grid';

// Two linked rings, gold over madder over gold. Frame 0 is the top-left corner of a
// panel; frame 1 is the same knot upside down for the bottom-left (the renderer can
// only flip in x). Its anchor is the top-left pixel, so a flipped draw at x covers
// x-9..x-1: pass the panel's right edge.
const KNOT = `
  kkkkkkk..
  kyggggk..
  kgkkkgkkk
  kgkrrgrrk
  kgkrkGkRk
  kgGrgGkRk
  kkkrkkkRk
  ..krRRRRk
  ..kkkkkkk`;

defineSprite('ui_knot', {
  palette: {
    k: INK,
    y: GOLDLEAF.light,
    g: GOLDLEAF.base,
    G: GOLDLEAF.dark,
    r: MADDER.base,
    R: MADDER.dark,
  },
  frames: [KNOT, gridRows(KNOT).reverse().join('\n')],
  anchor: { x: 0, y: 0 },
});

defineSprite('ui_cursor', {
  palette: { o: INK, w: MADDER.base, g: MADDER.dark },
  frames: [
    `
    oo.....
    owo....
    owwo...
    owwgo..
    owgo...
    ogo....
    oo.....`,
  ],
  anchor: { x: 5, y: 3 },
});

// --- ui_shield: a round shield, 52×52. Frames: 0 madder, 1 woad, 2 green boards. -----------

const SHIELD = 52;
const SHIELD_PAL = {
  k: INK,
  y: GOLDLEAF.light,
  g: GOLDLEAF.base,
  G: GOLDLEAF.dark,
  S: IRON.hot,
  s: IRON.light,
  i: IRON.base,
  I: IRON.dark,
  p: MADDER.light,
  r: MADDER.base,
  R: MADDER.dark,
  c: WOAD.light,
  b: WOAD.base,
  B: WOAD.dark,
  n: MEADOW.light,
  m: MEADOW.base,
  M: MEADOW.dark,
};
/** light, base, dark board chars per frame. */
const BOARDS = ['prR', 'cbB', 'nmM'] as const;

function shield(boards: string): string {
  const c = (SHIELD - 1) / 2;
  return paint(SHIELD, SHIELD, (x, y) => {
    const dx = x - c;
    const dy = y - c;
    const d = Math.hypot(dx, dy);
    // Light from the top-left: positive faces the light.
    const lit = -(dx + dy) / (d + 0.001);
    if (d > 25.6) return '.';
    if (d > 24.4) return 'k';
    if (d > 21.4) return lit > 0.75 ? 'y' : lit < -0.75 ? 'G' : 'g';
    if (d > 20.4) return 'k';
    if (d <= 8.6) {
      // The iron boss: a dome with a flange.
      if (d > 7.5) return 'k';
      if (d > 5.4) return lit > 0.5 ? 's' : lit < -0.5 ? 'I' : 'i';
      const h = Math.hypot(dx + 1.5, dy + 1.5);
      return h < 1.6 ? 'S' : h < 3.6 ? 's' : lit < -0.6 ? 'I' : 'i';
    }
    // Eight gold rivets around the boards.
    for (let a = 0; a < 8; a++) {
      const ang = (a + 0.5) * (Math.PI / 4);
      const rx = Math.round(c + Math.cos(ang) * 15 - 0.5);
      const ry = Math.round(c + Math.sin(ang) * 15 - 0.5);
      if ((x === rx || x === rx + 1) && (y === ry || y === ry + 1)) {
        return x === rx && y === ry ? 'y' : 'G';
      }
    }
    // Planks, with the seams a step darker.
    if (x % 9 === 3) return boards[2] as string;
    const shade = -(dx + dy) / 21;
    return shade > 0.75
      ? (boards[0] as string)
      : shade < -0.6
        ? (boards[2] as string)
        : (boards[1] as string);
  });
}

defineSprite('ui_shield', { palette: SHIELD_PAL, frames: BOARDS.map(shield) });

// --- ui_logo_helm: a Sutton-Hoo-style helmet, 48×44, seen from the front. ------------------

const HELM_W = 48;
const HELM_H = 44;

/** Outer half-width below the brow: the cheek guards hang straight, then taper. */
function helmOuter(y: number): number {
  return y <= 31 ? 17.5 : 17.5 - (y - 31) * 0.5;
}

/** Half-width of the face mask, rounding in to the chin. */
function maskHalf(y: number): number {
  return y <= 33 ? 9.5 : 9.5 - (y - 33) * 1.3;
}

/** Inner edge of a cheek guard; they curl in under the jaw. */
function guardInner(y: number): number {
  return y <= 34 ? 10.5 : 10.5 - (y - 34) * 0.55;
}

function helmInside(x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= HELM_W || y >= HELM_H) return false;
  const ax = Math.abs(x - 23.5);
  // The crest's head, poking over the crown.
  if (y < 3) return ax <= 1.5 && y >= 1;
  if (y <= 21) return (ax / 16.5) ** 2 + ((Math.min(y, 20) - 20) / 18) ** 2 <= 1;
  if (y > 42) return false;
  if (ax > helmOuter(y) - (y === 42 ? 1 : 0)) return false;
  // Open under the chin, between the cheek guards.
  if (y >= 40 && ax < 1.5 + (y - 39) * 1.5) return false;
  return true;
}

function helmPixel(x: number, y: number): string {
  if (!helmInside(x, y)) return '.';
  if (
    !helmInside(x - 1, y) ||
    !helmInside(x + 1, y) ||
    !helmInside(x, y - 1) ||
    !helmInside(x, y + 1)
  ) {
    return 'k';
  }
  const dx = x - 23.5;
  const ax = Math.abs(dx);
  const left = dx < 0;

  if (y < 3) return left ? 'y' : 'G';
  if (y <= 20) {
    // Crest: a gold ridge over the crown, banded with garnets.
    if (ax <= 1) return y % 4 === 1 ? 'r' : left ? 'y' : 'g';
    // The crown: light from the top-left, with the seams of its riveted panels.
    let v = -(dx / 16.5) * 0.6 - ((y - 20) / 18) * 0.7;
    if (Math.floor(ax) === 2) v -= 0.5;
    if (Math.floor(ax) === 9 || y === 11) v -= 0.45;
    return v > 0.85 ? 'S' : v > 0.3 ? 's' : v > -0.2 ? 'i' : 'I';
  }
  // The brow rim, in shadow under the crown.
  if (y === 21) return 'k';

  if (y <= 38 && ax <= maskHalf(y)) {
    // Eyebrows, arched and drooping at the ends.
    const brow = ax > 7 ? 23 : 22;
    if (ax >= 1.5 && (y === brow || y === brow + 1)) return y === brow ? 'y' : 'G';
    // Eye holes.
    const eyeIn = y === 24 || y === 27 ? 3.5 : 2.5;
    const eyeOut = y === 27 ? 7.5 : 8.5;
    if (y >= 24 && y <= 27 && ax >= eyeIn && ax <= eyeOut) return 'k';
    // Nose, flaring at the tip, over a moustache and a small grim mouth.
    if (y <= 31 && ax <= (y >= 30 ? 2 : 1)) return left ? 'y' : 'g';
    if (y === 32 && ax <= 5.5) return 'y';
    if (y === 33 && ax >= 2.5 && ax <= 7.5) return 'G';
    if (y === 35 && ax <= 2.5) return 'k';
    if (ax > maskHalf(y) - 1) return left ? 'i' : 'I';
    const v = -(dx / 9.5) * 0.5 + 0.35 - (y - 22) / 30;
    return v > 0.55 ? 'S' : v > -0.1 ? 's' : 'i';
  }
  if (ax >= guardInner(y) && ax <= helmOuter(y)) {
    // Cheek guards, each with three gold rivets.
    if (Math.floor(ax) === 14 && (y === 25 || y === 31 || y === 37)) return 'g';
    if (ax < guardInner(y) + 1) return left ? 's' : 'i';
    return left ? (y > 36 ? 'I' : 'i') : 'I';
  }
  // The gap between mask and cheek guard is in shadow.
  return 'k';
}

defineSprite('ui_logo_helm', {
  palette: {
    k: INK,
    y: GOLDLEAF.light,
    g: GOLDLEAF.base,
    G: GOLDLEAF.dark,
    r: MADDER.base,
    S: IRON.hot,
    s: IRON.light,
    i: IRON.base,
    I: IRON.dark,
  },
  frames: [paint(HELM_W, HELM_H, helmPixel)],
});
