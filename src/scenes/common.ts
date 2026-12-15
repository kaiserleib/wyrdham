import type { Renderer } from '../gfx/renderer';
import { BANDS_CYAN, drawBigText, drawButton, type MenuItem } from '../ui';

/** The menus are composed for the 400 px playfield and centred on taller buffers. */
export const PAGE_H = 400;
/** Side margin of full-width buttons and rows. */
export const MARGIN = 12;
/** Every menu button is at least this tall (28 is the floor the design sets). */
export const BTN_H = 30;

/** Top of the 400 px page inside a buffer `h` tall. */
export function pageTop(h: number): number {
  return Math.max(0, Math.floor((h - PAGE_H) / 2));
}

/** A list screen's heading. */
export function drawHeader(r: Renderer, title: string, top: number): void {
  drawBigText(r, title, r.width / 2, top + 16, 2, BANDS_CYAN);
}

/** A new seed for a reign nobody asked a seed for. Menus are outside the sim, so this may be random. */
export function freshSeed(): string {
  return `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
}

/** A plain labelled menu button. */
export function plainButton(
  r: Renderer,
  it: MenuItem,
  label: string,
  focused: boolean,
  pressed: boolean,
  disabled = false,
): void {
  drawButton(r, it, label, { focused: focused && !disabled, pressed, t: 0, disabled });
}
