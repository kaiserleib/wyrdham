// The vellum interface kit: panels, buttons, bars and text helpers. Everything draws
// through the Renderer in whatever coordinates it is set to; callers that work in
// buffer coordinates (menus, the play UI, sheets) zero `offsetY` and the shake first.
// Nothing here needs a DOM, so layouts can be unit-tested with a recording renderer.
import { measure } from '../gfx/font';
import { GOLDLEAF, INK, MADDER, MEADOW, mix, VELLUM, WOAD } from '../gfx/palette';
import type { Renderer, SpriteOpts, TextOpts } from '../gfx/renderer';
import { getSpriteEntry } from '../gfx/sprite';

// --- Colours ---------------------------------------------------------------------------------

/** Text and frames on vellum. */
export const INK_TEXT = INK;
/** Secondary text on vellum (captions, costs). */
export const INK_SOFT = mix(INK, VELLUM.base, 0.35);
/** "Ink at 40%": text and frames of anything disabled. */
export const INK_FAINT = mix(INK, VELLUM.base, 0.6);
/** Text on dark or madder grounds. */
export const LIGHT_TEXT = VELLUM.light;
/** Gilded text that still reads on vellum. */
export const GOLD_TEXT = GOLDLEAF.dark;
/** Bad news, and a number the player can't afford. */
export const RED_TEXT = MADDER.base;
/** Good news. */
export const GREEN_TEXT = MEADOW.dark;
export const BLUE_TEXT = WOAD.base;

export const PANEL_FILL = VELLUM.base;
export const PANEL_LINE = VELLUM.edge;
export const BUTTON_FILL = VELLUM.light;
export const BUTTON_LIP = VELLUM.edge;
export const BAR_BACK = VELLUM.shade;
export const FOCUS = MADDER.base;

const OFF_FILL = mix(VELLUM.light, VELLUM.shade, 0.5);
const OFF_INK = mix(INK, OFF_FILL, 0.6);
const OFF_LIP = mix(VELLUM.edge, VELLUM.shade, 0.5);

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

// --- Text ------------------------------------------------------------------------------------

const textOpts: TextOpts = { color: INK_TEXT, align: 'left', shadow: false, font: 'ui' };

/** Text for vellum: ink, and never a drop shadow. */
export function text(
  r: Renderer,
  str: string,
  x: number,
  y: number,
  color: string = INK_TEXT,
  align: 'left' | 'center' | 'right' = 'left',
  font: 'ui' | 'small' = 'ui',
): void {
  textOpts.color = color;
  textOpts.align = align;
  textOpts.font = font;
  r.text(str, x, y, textOpts);
}

/**
 * Breaks `str` into lines of at most `maxChars` characters at spaces. A word longer
 * than a line is cut; a newline in `str` always starts a new line.
 */
export function wrapText(str: string, maxChars: number): string[] {
  const max = Math.max(1, Math.floor(maxChars));
  const out: string[] = [];
  for (const para of str.split('\n')) {
    let line = '';
    for (let word of para.split(' ')) {
      if (word.length === 0) continue;
      while (word.length > max) {
        if (line.length > 0) {
          out.push(line);
          line = '';
        }
        out.push(word.slice(0, max));
        word = word.slice(max);
      }
      if (line.length === 0) line = word;
      else if (line.length + 1 + word.length <= max) line += ` ${word}`;
      else {
        out.push(line);
        line = word;
      }
    }
    out.push(line);
  }
  return out;
}

// --- Sprites by their top-left ---------------------------------------------------------------

const spriteOpts: SpriteOpts = { alpha: 1, frame: 0, flipX: false };

function spriteW(id: string): number {
  return getSpriteEntry(id)?.w ?? 0;
}

function spriteH(id: string): number {
  return getSpriteEntry(id)?.h ?? 0;
}

/** Draws a centre-anchored sprite (every icon) with its top-left pixel at (x, y). */
export function icon(r: Renderer, id: string, x: number, y: number, alpha = 1): void {
  const e = getSpriteEntry(id);
  if (!e) return;
  spriteOpts.alpha = alpha;
  spriteOpts.frame = 0;
  spriteOpts.flipX = false;
  r.sprite(id, x + Math.floor(e.w / 2), y + Math.floor(e.h / 2), spriteOpts);
}

/**
 * An icon with its top-left at (x, y) and text beside it, centred on the icon's
 * height. Returns the x just past the text, for laying out a row.
 */
export function iconText(
  r: Renderer,
  iconId: string,
  str: string,
  x: number,
  y: number,
  color: string = INK_TEXT,
  font: 'ui' | 'small' = 'ui',
): number {
  const w = spriteW(iconId);
  const h = spriteH(iconId);
  icon(r, iconId, x, y);
  const tx = x + w + (w > 0 ? 2 : 0);
  const th = font === 'ui' ? 8 : 6;
  text(r, str, tx, y + Math.floor((h - th) / 2), color, 'left', font);
  return tx + measure(str, font);
}

// --- Panels ----------------------------------------------------------------------------------

export const KNOT_TL = 1;
export const KNOT_TR = 2;
export const KNOT_BL = 4;
export const KNOT_BR = 8;
export const KNOT_ALL = 15;
const KNOT = 9;

function frame(r: Renderer, x: number, y: number, w: number, h: number, color: string): void {
  r.rect(x, y, w, 1, color);
  r.rect(x, y + h - 1, w, 1, color);
  r.rect(x, y + 1, 1, h - 2, color);
  r.rect(x + w - 1, y + 1, 1, h - 2, color);
}

/**
 * A vellum panel: ink frame, a fine inner rule, interlace knots at the corners.
 * (x, y, w, h) is the outer box. `knots` picks the corners (`KNOT_*` flags); panels
 * too small to hold them get none.
 */
export function panel(
  r: Renderer,
  x: number,
  y: number,
  w: number,
  h: number,
  knots: number = KNOT_ALL,
): void {
  x = Math.round(x);
  y = Math.round(y);
  w = Math.round(w);
  h = Math.round(h);
  r.rect(x, y, w, h, INK);
  r.rect(x + 1, y + 1, w - 2, h - 2, PANEL_FILL);
  if (w < 8 || h < 8) return;
  frame(r, x + 2, y + 2, w - 4, h - 4, PANEL_LINE);
  if (w < KNOT * 2 + 4 || h < KNOT * 2 + 4) return;
  spriteOpts.alpha = 1;
  spriteOpts.frame = 0;
  spriteOpts.flipX = false;
  if (knots & KNOT_TL) r.sprite('ui_knot', x, y, spriteOpts);
  spriteOpts.frame = 1;
  if (knots & KNOT_BL) r.sprite('ui_knot', x, y + h - KNOT, spriteOpts);
  spriteOpts.flipX = true;
  if (knots & KNOT_BR) r.sprite('ui_knot', x + w, y + h - KNOT, spriteOpts);
  spriteOpts.frame = 0;
  if (knots & KNOT_TR) r.sprite('ui_knot', x + w, y, spriteOpts);
}

/** A thin rule across a panel with a small diamond at its middle. */
export function rule(r: Renderer, x: number, y: number, w: number): void {
  const cx = x + Math.floor(w / 2);
  r.rect(x, y, w, 1, PANEL_LINE);
  r.rect(cx - 1, y - 1, 3, 3, PANEL_LINE);
  r.rect(cx, y - 2, 1, 5, PANEL_LINE);
  r.rect(cx - 2, y, 5, 1, PANEL_LINE);
  r.rect(cx, y, 1, 1, GOLDLEAF.base);
}

// --- Buttons ---------------------------------------------------------------------------------

/**
 * `pressed` and `focus` are the plain button pressed or with the keyboard highlight;
 * to press or highlight a `primary` or `danger` button, use `ButtonOpts`.
 */
export type ButtonState = 'normal' | 'pressed' | 'disabled' | 'primary' | 'danger' | 'focus';

export interface ButtonOpts {
  pressed?: boolean;
  /** The keyboard highlight: a 1 px madder frame outside the button. */
  focus?: boolean;
  /** Sprite id drawn left of the label (or centred when the label is empty). */
  icon?: string;
  /** A second, smaller line under the label (a cost). */
  sub?: string;
  subColor?: string;
}

const LABEL_H = 8;
const SUB_H = 6;

/**
 * A button: vellum-light plate, ink frame, 2 px lip along the bottom. Pressed, the lip
 * goes and the face drops 1 px. A label too wide for the plate falls back to the small font.
 */
export function button(
  r: Renderer,
  rect: Readonly<Rect>,
  label: string,
  state: ButtonState = 'normal',
  o?: ButtonOpts,
): void {
  const x = Math.round(rect.x);
  const y = Math.round(rect.y);
  const w = Math.round(rect.w);
  const h = Math.round(rect.h);
  const off = state === 'disabled';
  const pressed = !off && (state === 'pressed' || o?.pressed === true);
  const focus = state === 'focus' || o?.focus === true;

  let fill = BUTTON_FILL;
  let lip = BUTTON_LIP;
  let ink = INK;
  let label1 = INK_TEXT;
  let label2 = o?.subColor ?? INK_SOFT;
  let shine = '';
  if (off) {
    fill = OFF_FILL;
    lip = OFF_LIP;
    ink = OFF_INK;
    label1 = OFF_INK;
    label2 = OFF_INK;
  } else if (state === 'primary') {
    fill = GOLDLEAF.base;
    lip = GOLDLEAF.dark;
    shine = GOLDLEAF.light;
    label2 = o?.subColor ?? GOLDLEAF.outline;
  } else if (state === 'danger') {
    fill = MADDER.base;
    lip = MADDER.dark;
    shine = MADDER.light;
    label1 = LIGHT_TEXT;
    label2 = o?.subColor ?? MADDER.hot;
  }

  const p = pressed ? 1 : 0;
  const top = y + p;
  const hh = h - p;
  // Frame with the corner pixels cut.
  r.rect(x + 1, top, w - 2, hh, ink);
  r.rect(x, top + 1, w, hh - 2, ink);
  r.rect(x + 1, top + 1, w - 2, hh - 2, fill);
  if (shine) r.rect(x + 2, top + 1, w - 4, 1, shine);
  if (!pressed) r.rect(x + 1, y + h - 3, w - 2, 2, lip);
  if (focus) {
    r.rect(x, y - 1, w, 1, FOCUS);
    r.rect(x, y + h, w, 1, FOCUS);
    r.rect(x - 1, y, 1, h, FOCUS);
    r.rect(x + w, y, 1, h, FOCUS);
    r.rect(x, y, 1, 1, FOCUS);
    r.rect(x + w - 1, y, 1, 1, FOCUS);
    r.rect(x, y + h - 1, 1, 1, FOCUS);
    r.rect(x + w - 1, y + h - 1, 1, 1, FOCUS);
  }

  // The face is what is left above the lip.
  const faceY = y + 1 + p;
  const faceH = h - 4;
  const iconId = o?.icon;
  const iw = iconId ? spriteW(iconId) : 0;
  const ih = iconId ? spriteH(iconId) : 0;
  const sub = o?.sub ?? '';
  const hasText = label.length > 0 || sub.length > 0;
  const gap = iw > 0 && hasText ? 3 : 0;
  const room = w - 6 - iw - gap;
  const font = measure(label) > room ? 'small' : 'ui';
  const lh = font === 'ui' ? LABEL_H : SUB_H;
  const tw = Math.max(measure(label, font), measure(sub, 'small'));
  const th = sub ? lh + 1 + SUB_H : lh;
  const cx = x + Math.floor((w - (iw + gap + tw)) / 2);
  if (iconId && iw > 0) {
    icon(r, iconId, cx, faceY + Math.floor((faceH - ih) / 2), off ? 0.4 : 1);
  }
  if (!hasText) return;
  const ty = faceY + Math.floor((faceH - th) / 2);
  if (iw > 0) {
    text(r, label, cx + iw + gap, ty, label1, 'left', font);
    if (sub) text(r, sub, cx + iw + gap, ty + lh + 1, label2, 'left', 'small');
  } else {
    const mid = x + Math.floor(w / 2);
    text(r, label, mid, ty, label1, 'center', font);
    if (sub) text(r, sub, mid, ty + lh + 1, label2, 'center', 'small');
  }
}

// --- Bars ------------------------------------------------------------------------------------

/** A meter: ink frame, shaded trough, `frac` (0..1) of it filled with `color`. */
export function bar(
  r: Renderer,
  x: number,
  y: number,
  w: number,
  h: number,
  frac: number,
  color: string,
): void {
  r.rect(x, y, w, h, INK);
  r.rect(x + 1, y + 1, w - 2, h - 2, BAR_BACK);
  const f = frac > 1 ? 1 : frac > 0 ? frac : 0;
  let fw = Math.round((w - 2) * f);
  // Anything above nothing shows at least a sliver.
  if (fw === 0 && f > 0) fw = 1;
  if (fw > 0) r.rect(x + 1, y + 1, fw, h - 2, color);
}
