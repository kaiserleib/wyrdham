// The title logo: the game's name in hand-drawn insular capitals (a glyph table of its
// own, nothing to do with the UI font), gilded and outlined in ink, under the helmet.
// `logoCanvas()` returns one canvas because the ad tools compose with it.
import '../art';
import { GAME_TITLE } from '../config';
import { GOLDLEAF, INK } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import { getCompiled } from '../gfx/spriteCache';
import { BANDS_GOLD, bigTextCanvas } from './draw';

/** Each lettering pixel, and each helmet pixel, is this many buffer pixels. */
export const LOGO_SCALE = 2;
const LINE_GAP = 2;
const GLYPH_H = 14;
/** Columns between letters, in glyph pixels. */
const TRACKING = 2;
/** Buffer pixels of the helmet's chin that the lettering covers. */
const HELM_OVERLAP = 4;

/**
 * Insular display capitals, 14 rows: wedge serifs, a round-shouldered M and W, the
 * flat-topped A. Only the letters the name needs; any other name falls back to the
 * UI font scaled up (see `lettering`).
 */
export const LOGO_GLYPHS: Readonly<Record<string, readonly string[]>> = {
  W: [
    '###...###...###',
    '###...###...###',
    '.##...###...##.',
    '.##...###...##.',
    '.##...###...##.',
    '.##...###...##.',
    '.##...###...##.',
    '.##...###...##.',
    '.##...###...##.',
    '.##..#####..##.',
    '.###.##.##.###.',
    '.#####...#####.',
    '..####...####..',
    '...##.....##...',
  ],
  Y: [
    '###.....###.',
    '###.....###.',
    '.##.....##..',
    '.###...###..',
    '..##...##...',
    '..###.###...',
    '...#####....',
    '....###.....',
    '....###.....',
    '....###.....',
    '....###.....',
    '...###......',
    '.####.......',
    '###.........',
  ],
  R: [
    '########...',
    '#########..',
    '.###..####.',
    '.###...###.',
    '.###...###.',
    '.###..####.',
    '.########..',
    '.#######...',
    '.###.###...',
    '.###..###..',
    '.###..###..',
    '.###...###.',
    '.###...####',
    '#####...###',
  ],
  D: [
    '########....',
    '##########..',
    '.###...####.',
    '.###....###.',
    '.###.....###',
    '.###.....###',
    '.###.....###',
    '.###.....###',
    '.###.....###',
    '.###.....###',
    '.###....###.',
    '.###...####.',
    '##########..',
    '########....',
  ],
  H: [
    '####....####',
    '####....####',
    '.###....###.',
    '.###....###.',
    '.###....###.',
    '.###....###.',
    '.##########.',
    '.##########.',
    '.###....###.',
    '.###....###.',
    '.###....###.',
    '.###....###.',
    '####....####',
    '####....####',
  ],
  A: [
    '..#########..',
    '..#########..',
    '.....###.....',
    '....#####....',
    '....##.##....',
    '...###.###...',
    '...##...##...',
    '..###...###..',
    '..#########..',
    '.###########.',
    '.###.....###.',
    '.##.......##.',
    '###.......###',
    '####.....####',
  ],
  M: [
    '..####...####..',
    '.######.######.',
    '###..#####..###',
    '###...###...###',
    '###...###...###',
    '###...###...###',
    '###...###...###',
    '###...###...###',
    '###...###...###',
    '###...###...###',
    '###...###...###',
    '###...###...###',
    '###...###...###',
    '###...###...###',
  ],
};

/** One line per word, so a two-word name stacks instead of overflowing 240 px. */
export function logoLines(title: string = GAME_TITLE): string[] {
  return title.split(/\s+/).filter((w) => w.length > 0);
}

/** `text` as rows of '#' and '.' in the logo's capitals, or null if a letter is missing. */
export function logoMask(text: string): string[] | null {
  const rows: string[] = Array.from({ length: GLYPH_H }, () => '');
  for (let i = 0; i < text.length; i++) {
    const g = LOGO_GLYPHS[text[i] as string];
    if (!g) return null;
    for (let y = 0; y < GLYPH_H; y++) {
      rows[y] += (i > 0 ? '.'.repeat(TRACKING) : '') + (g[y] as string);
    }
  }
  return rows;
}

/** Gold leaf: a bright top edge, a dark foot, lighter above the waist than below. */
function gild(mask: readonly string[], x: number, y: number): string {
  const lit = (yy: number): boolean => mask[Math.floor(yy / LOGO_SCALE)]?.[x] === '#';
  if (!lit(y - 1)) return GOLDLEAF.hot;
  if (!lit(y + 1)) return GOLDLEAF.dark;
  return y < GLYPH_H * LOGO_SCALE * 0.45 ? GOLDLEAF.light : GOLDLEAF.base;
}

function lettering(text: string): HTMLCanvasElement {
  const mask = logoMask(text);
  if (!mask) return bigTextCanvas(text, 3, BANDS_GOLD, INK);
  const s = LOGO_SCALE;
  const mw = (mask[0] as string).length;
  const face = document.createElement('canvas');
  face.width = mw * s;
  face.height = GLYPH_H * s;
  const fctx = face.getContext('2d');
  const ink = document.createElement('canvas');
  ink.width = face.width;
  ink.height = face.height;
  const ictx = ink.getContext('2d');
  const c = document.createElement('canvas');
  // 1 px of ink all round, and a second under and to the right: the letters stand proud.
  c.width = face.width + 3;
  c.height = face.height + 3;
  const ctx = c.getContext('2d');
  if (!fctx || !ictx || !ctx) return c;
  ictx.fillStyle = INK;
  for (let gy = 0; gy < GLYPH_H; gy++) {
    for (let gx = 0; gx < mw; gx++) {
      if ((mask[gy] as string)[gx] !== '#') continue;
      ictx.fillRect(gx * s, gy * s, s, s);
      for (let py = gy * s; py < gy * s + s; py++) {
        fctx.fillStyle = gild(mask, gx, py);
        fctx.fillRect(gx * s, py, s, 1);
      }
    }
  }
  for (let oy = 0; oy <= 3; oy++) {
    for (let ox = 0; ox <= 3; ox++) {
      // Skip the far corner so the shadow reads as a bevel, not a blob.
      if (ox === 3 && oy === 0) continue;
      if (ox === 0 && oy === 3) continue;
      ctx.drawImage(ink, ox, oy);
    }
  }
  ctx.drawImage(face, 1, 1);
  return c;
}

let cached: HTMLCanvasElement | null = null;

/** The whole logo on a transparent canvas (needs a DOM): the helmet, the name over its chin. */
export function logoCanvas(): HTMLCanvasElement {
  if (cached) return cached;
  const lines = logoLines().map(lettering);
  const helm = getCompiled('ui_logo_helm');
  const hw = helm ? helm.w * LOGO_SCALE : 0;
  const hh = helm ? helm.h * LOGO_SCALE : 0;
  const textTop = Math.max(0, hh - HELM_OVERLAP);
  const c = document.createElement('canvas');
  c.width = Math.max(1, hw, ...lines.map((l) => l.width));
  c.height = Math.max(
    1,
    lines.reduce((h, l) => h + l.height + LINE_GAP, textTop - LINE_GAP),
  );
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.imageSmoothingEnabled = false;
  if (helm) {
    ctx.drawImage(helm.sheet, 0, 0, helm.w, helm.h, Math.round((c.width - hw) / 2), 0, hw, hh);
  }
  let y = textTop;
  for (const l of lines) {
    ctx.drawImage(l, Math.round((c.width - l.width) / 2), y);
    y += l.height + LINE_GAP;
  }
  cached = c;
  return c;
}

/** Draws the logo with its top at buffer `y`, centred on `cx`. */
export function drawLogo(r: Renderer, cx: number, y: number): void {
  const c = logoCanvas();
  r.ctx.drawImage(c, Math.round(cx - c.width / 2), Math.round(y));
}
