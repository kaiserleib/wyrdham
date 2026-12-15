import { drawText, getFont, measure } from '../gfx/font';
import { GOLDLEAF, INK, MADDER, PINK, VELLUM, WHITE, WOAD, type ColorRamp } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import { getCompiled } from '../gfx/spriteCache';
import { button, GOLD_TEXT, INK_FAINT, INK_TEXT, panel, text } from './kit';
import type { MenuItem } from './menu';

// Text on vellum. The scaffold scenes draw these through `r.text` with its default
// black drop shadow, which smears a lighter colour, so DIM is full ink until the menus
// ticket draws with `kit.text` (no shadow) and can use `kit.INK_SOFT`.
export const TEXT = INK_TEXT;
export const DIM = INK_TEXT;
export const GOLD = GOLD_TEXT;
export const ITEM = INK_TEXT;

/** Darkens everything drawn so far (overlays over a frozen scene). */
export function dim(r: Renderer, alpha = 0.6): void {
  const ctx = r.ctx;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, r.width, r.height);
  ctx.globalAlpha = 1;
}

/**
 * Overlay window: a vellum panel with knots at the corners. (x, y, w, h) is the outer
 * box. `accent` is kept for the scaffold scenes that pass one; vellum has no accents.
 */
export function drawPanel(
  r: Renderer,
  x: number,
  y: number,
  w: number,
  h: number,
  _accent?: ColorRamp,
): void {
  panel(r, x, y, w, h);
}

/** The keyboard highlight: a 1 px madder frame just outside (x, y, w, h). */
export function drawSelectBar(
  r: Renderer,
  x: number,
  y: number,
  w: number,
  h: number,
  _t: number,
): void {
  r.rect(x, y - 1, w, 1, MADDER.base);
  r.rect(x, y + h, w, 1, MADDER.base);
  r.rect(x - 1, y, 1, h, MADDER.base);
  r.rect(x + w, y, 1, h, MADDER.base);
}

export interface ButtonOpts {
  focused: boolean;
  pressed?: boolean;
  /** Seconds; unused on vellum (nothing pulses), kept for the scenes that pass it. */
  t: number;
  color?: string;
  disabled?: boolean;
  /** Drawn right-aligned inside the button (settings rows). */
  value?: string;
  valueColor?: string;
  /** No plate behind an unfocused item (lists drawn straight on a backdrop). */
  bare?: boolean;
}

/** Vertical position of ui-font text centred in a box `h` tall. */
export function textY(y: number, h: number): number {
  return y + Math.floor((h - 8) / 2);
}

// The scaffold scenes mark destructive rows with a neon pink; on vellum that is madder.
function inkFor(color: string | undefined, fallback: string): string {
  if (color === undefined) return fallback;
  return color === PINK.light || color === PINK.base ? MADDER.dark : color;
}

const plateOpts = { pressed: false, focus: false };

/**
 * A menu item: a vellum button, gilded with a madder frame when focused, 1 px down
 * when pressed. With `value`, the label sits left and the value right.
 */
export function drawButton(r: Renderer, it: MenuItem, label: string, o: ButtonOpts): void {
  const color = o.disabled ? INK_FAINT : inkFor(o.color, INK_TEXT);
  if (o.bare && !o.focused) {
    text(r, label, it.x + it.w / 2, textY(it.y, it.h), color, 'center');
    return;
  }
  plateOpts.pressed = o.pressed === true;
  plateOpts.focus = o.focused;
  const state = o.disabled ? 'disabled' : o.focused ? 'primary' : 'normal';
  button(r, it, '', state, plateOpts);
  // The face is the plate above its 2 px lip.
  const ty = it.y + (o.pressed ? 1 : 0) + 1 + Math.floor((it.h - 4 - 8) / 2);
  if (o.value === undefined) {
    text(r, label, it.x + Math.floor(it.w / 2), ty, color, 'center');
    return;
  }
  text(r, label, it.x + 8, ty, color);
  text(r, o.value, it.x + it.w - 8, ty, inkFor(o.valueColor, color), 'right');
}

/** Where a slider row's pips sit: the right part of the item. */
export function pipRect(it: MenuItem, total: number): { x: number; w: number; pw: number } {
  const pw = 9;
  const w = total * pw + (total - 1) * 2;
  return { x: it.x + it.w - 8 - w, w, pw };
}

/** A settings row whose value is `lit` of `total` pips. */
export function drawPipRow(
  r: Renderer,
  it: MenuItem,
  label: string,
  lit: number,
  total: number,
  o: ButtonOpts,
): void {
  drawButton(r, it, label, { ...o, value: '' });
  const p = o.pressed ? 1 : 0;
  const s = pipRect(it, total);
  const y = it.y + p + 1 + Math.floor((it.h - 4 - 8) / 2);
  for (let i = 0; i < total; i++) {
    const x = s.x + i * (s.pw + 2);
    r.rect(x, y, s.pw, 8, INK);
    if (i >= lit) {
      r.rect(x + 1, y + 1, s.pw - 2, 6, o.focused ? GOLDLEAF.dark : VELLUM.shade);
      continue;
    }
    r.rect(x + 1, y + 1, s.pw - 2, 6, MADDER.base);
    r.rect(x + 1, y + 1, s.pw - 2, 1, MADDER.light);
    r.rect(x + 1, y + 6, s.pw - 2, 1, MADDER.dark);
  }
}

/** Draws a sprite frame scaled by an integer, centred on its anchor. */
export function drawSpriteScaled(
  r: Renderer,
  id: string,
  x: number,
  y: number,
  scale: number,
  frame = 0,
): void {
  const c = getCompiled(id);
  if (!c) return;
  const f = ((Math.floor(frame) % c.frames) + c.frames) % c.frames;
  const dx = Math.round(x + r.shakeX) - c.ox * scale;
  const dy = Math.round(y + r.offsetY + r.shakeY) - c.oy * scale;
  r.ctx.drawImage(c.sheet, f * c.w, 0, c.w, c.h, dx, dy, c.w * scale, c.h * scale);
}

const bigCache = new Map<string, HTMLCanvasElement>();

/**
 * Top-to-bottom color bands for headings, as a scribe would letter them: gold leaf,
 * woad blue (the scaffold's "cyan" headings) and madder red (its "pink" ones).
 */
export const BANDS_GOLD: readonly string[] = [
  GOLDLEAF.hot,
  GOLDLEAF.light,
  GOLDLEAF.base,
  GOLDLEAF.dark,
];
export const BANDS_CYAN: readonly string[] = [WOAD.base, WOAD.base, WOAD.dark, WOAD.dark];
export const BANDS_PINK: readonly string[] = [MADDER.base, MADDER.base, MADDER.dark, MADDER.dark];
/** Pass as `outline` for lettering with no outline: the default, as ink on vellum needs none. */
export const NO_OUTLINE = '';

export function rampBands(a: ColorRamp): readonly string[] {
  return [WHITE, a.hot, a.light, a.base];
}

/**
 * `str` scaled up with banded colors and an optional 1 px outline, cached. The canvas is
 * 1 px larger than the text all round either way.
 */
export function bigTextCanvas(
  str: string,
  scale: number,
  bands: readonly string[],
  outline: string = NO_OUTLINE,
): HTMLCanvasElement {
  const key = `${str}|${scale}|${outline}|${bands.join()}`;
  let c = bigCache.get(key);
  if (c) return c;
  const f = getFont('ui');
  const w = Math.max(1, measure(str) * scale);
  const h = f.cellH * scale;
  const face = document.createElement('canvas');
  face.width = w;
  face.height = h;
  const fctx = face.getContext('2d');
  c = document.createElement('canvas');
  c.width = w + 2;
  c.height = h + 2;
  const ctx = c.getContext('2d');
  if (!fctx || !ctx) return c;
  fctx.imageSmoothingEnabled = false;
  ctx.imageSmoothingEnabled = false;
  for (let oy = 0; outline && oy <= 2; oy++) {
    for (let ox = 0; ox <= 2; ox++) {
      if (ox === 1 && oy === 1) continue;
      drawText(ctx, str, ox, oy, { scale, shadow: false, color: outline });
    }
  }
  drawText(fctx, str, 0, 0, { scale, shadow: false, color: '#ffffff' });
  // source-atop, not source-in: the latter erases everything outside each band's rect.
  fctx.globalCompositeOperation = 'source-atop';
  // Caps sit in rows 1..6 of the 8 px cell; band across those.
  const top = scale;
  const capH = 6 * scale;
  for (let i = 0; i < bands.length; i++) {
    const y0 = i === 0 ? 0 : top + Math.floor((i * capH) / bands.length);
    const y1 = i === bands.length - 1 ? h : top + Math.floor(((i + 1) * capH) / bands.length);
    fctx.fillStyle = bands[i] as string;
    fctx.fillRect(0, y0, w, y1 - y0);
  }
  ctx.drawImage(face, 1, 1);
  if (bigCache.size > 64) bigCache.clear();
  bigCache.set(key, c);
  return c;
}

/** Scaled-up heading with a banded vertical gradient (and an outline if one is given), centred on `cx`. */
export function drawBigText(
  r: Renderer,
  str: string,
  cx: number,
  y: number,
  scale: number,
  bands: readonly string[],
  outline: string = NO_OUTLINE,
): void {
  const c = bigTextCanvas(str, scale, bands, outline);
  r.ctx.drawImage(c, Math.round(cx - c.width / 2), Math.round(y + r.offsetY) - 1);
}

export function bigTextWidth(str: string, scale: number): number {
  return measure(str) * scale + 2;
}

/** Height of the ink strip left under the page (the title's version tag sits on it). */
const PAGE_FOOT = 12;

// Foxing: a fixed scatter of faint specks, so the page is not a flat fill.
const SPECKS: readonly (readonly [number, number])[] = Array.from(
  { length: 90 },
  (_, i) => [(i * 97 + 13) % 223, (i * 151 + 40) % 499] as const,
);

/**
 * Menu backdrop: a page of vellum on the ink ground, framed, with a madder rule inside
 * the frame. Nothing moves; `t` is kept for the scenes that pass it.
 */
export function drawBackdrop(r: Renderer, _t: number): void {
  const w = r.width;
  const h = r.height - PAGE_FOOT;
  r.rect(0, 0, r.width, r.height, INK);
  panel(r, 3, 3, w - 6, h - 3);
  for (let i = 0; i < SPECKS.length; i++) {
    const s = SPECKS[i]!;
    const x = 9 + s[0];
    const y = 9 + s[1];
    if (y < h - 9) r.rect(x, y, 1, 1, i % 3 === 0 ? VELLUM.shade : VELLUM.light);
  }
  // The rubricator's rule, broken at the corners where the knots sit.
  const m = 8;
  r.rect(3 + m + 6, 3 + m, w - 6 - (m + 6) * 2, 1, MADDER.base);
  r.rect(3 + m + 6, h - 1 - m, w - 6 - (m + 6) * 2, 1, MADDER.base);
  r.rect(3 + m, 3 + m + 6, 1, h - 3 - (m + 6) * 2, MADDER.base);
  r.rect(w - 4 - m, 3 + m + 6, 1, h - 3 - (m + 6) * 2, MADDER.base);
}
