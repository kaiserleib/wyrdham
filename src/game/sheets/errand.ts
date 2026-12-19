// The errand sheet: Wuffa's order in full when an errand starts, so it is not missed on the
// one-line strip. Like any sheet it stops the reign while it is open; RIGHT or a tap
// outside sends it away. The Charter keeps the errand afterwards.
import { BUILDINGS } from '../../content/buildings';
import { measure } from '../../gfx/font';
import { GOLDLEAF } from '../../gfx/palette';
import type { Renderer } from '../../gfx/renderer';
import type { Errand } from '../../sim/types';
import { kit, type Sheet, type SheetButton } from '../../ui';
import { effectParts } from './effects';

export const ERRAND_ID = 'errand';
export const ERRAND_OK_ID = 'errandok';
export const ERRAND_TEXT = {
  title: 'AN ERRAND FROM WUFFA',
  ok: 'RIGHT',
  unlocks: 'New to build: ',
  reward: 'For it: ',
  hold: 'The calendar waits for this one.',
} as const;

const X = 12;
const W = 216;
const LINE_H = 10;
const OK_H = 30;
/** Px Wuffa's words may take on the errand sheet and on the Charter. */
export const SAY_W = W - 8;

/** `str` broken at spaces into lines no wider than `maxW` px. Allocates: not for a draw call. */
export function wrapPx(str: string, maxW: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of str.split(' ')) {
    if (word.length === 0) continue;
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next) > maxW) {
      out.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) out.push(line);
  return out;
}

/** A gold lozenge at (x, y): the UI font has no ◆. */
export function lozenge(r: Renderer, x: number, y: number): void {
  r.rect(x + 2, y, 1, 5, GOLDLEAF.dark);
  r.rect(x + 1, y + 1, 3, 3, GOLDLEAF.dark);
  r.rect(x, y + 2, 5, 1, GOLDLEAF.dark);
}

/** "+25 wood, +30 renown": what doing the errand pays, or '' for nothing. */
export function errandReward(e: Errand): string {
  const parts = e.reward ? effectParts(e.reward) : [];
  if (e.renown) parts.push(`+${e.renown} renown`);
  return parts.join(', ');
}

/** "Well, Market": the buildings the errand brings into the drawer, or ''. */
export function errandUnlocks(e: Errand): string {
  const kinds = e.unlocks;
  if (!kinds || kinds.length === 0) return '';
  return kinds.map((k) => BUILDINGS[k].name).join(', ');
}

export interface ErrandSheet {
  sheet: Sheet;
  /** Lays the sheet out for this errand. */
  show(e: Errand): void;
}

export function createErrandSheet(close: () => void): ErrandSheet {
  const ok: SheetButton = {
    id: ERRAND_OK_ID,
    x: X,
    y: 0,
    w: W,
    h: OK_H,
    label: ERRAND_TEXT.ok,
    state: 'primary',
  };
  let order = '';
  let say: string[] = [];
  /** Lines under Wuffa's words, each with its colour. */
  let notes: { text: string; color: string }[] = [];

  function show(e: Errand): void {
    order = e.text;
    say = e.say ? wrapPx(e.say, SAY_W) : [];
    notes = [];
    const unlocks = errandUnlocks(e);
    if (unlocks) {
      for (const line of wrapPx(ERRAND_TEXT.unlocks + unlocks, W)) {
        notes.push({ text: line, color: kit.BLUE_TEXT });
      }
    }
    const reward = errandReward(e);
    if (reward) {
      for (const line of wrapPx(ERRAND_TEXT.reward + reward, W)) {
        notes.push({ text: line, color: kit.GOLD_TEXT });
      }
    }
    if (e.hold) notes.push({ text: ERRAND_TEXT.hold, color: kit.INK_SOFT });
    ok.y = 40 + say.length * LINE_H + (notes.length > 0 ? 3 + notes.length * LINE_H : 0) + 4;
    sheet.height = ok.y + OK_H + 8;
  }

  function draw(r: Renderer, top: number): void {
    kit.text(r, ERRAND_TEXT.title, 120, top + 9, kit.INK_SOFT, 'center');
    // Short of the ✕ in the corner.
    kit.rule(r, X, top + 21, W - 26);
    lozenge(r, X, top + 28);
    kit.text(r, order, X + 8, top + 27);
    let y = top + 40;
    for (let i = 0; i < say.length; i++) {
      kit.text(r, say[i] as string, X + 8, y, kit.INK_SOFT);
      y += LINE_H;
    }
    if (notes.length > 0) y += 3;
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i] as { text: string; color: string };
      kit.text(r, n.text, X, y, n.color);
      y += LINE_H;
    }
  }

  const sheet: Sheet = {
    id: ERRAND_ID,
    height: 90,
    buttons: [ok],
    draw,
    onButton(id) {
      if (id === ERRAND_OK_ID) close();
    },
  };
  return { sheet, show };
}
