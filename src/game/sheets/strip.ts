// The chronicle strip: one line of text under the map. It shows the latest line; lines
// that come in a rush wait their turn. With nothing to say it shows the errand in hand.
// Pure state plus a draw, on whatever clock the owner feeds `tick`.
import { measure } from '../../gfx/font';
import { GOLDLEAF, INK, MADDER, mix, VELLUM } from '../../gfx/palette';
import type { Renderer } from '../../gfx/renderer';
import { kit } from '../../ui';

export type Tone = 'good' | 'bad' | 'plain';

/** A line fades out after this long on the strip. */
export const SHOW_SECONDS = 6;
/** A line is given at least this long before the next one takes its place. */
export const MIN_SECONDS = 1.5;
/** Old Wuffa's counsel is not hurried along: it holds the strip this long. */
export const HINT_SECONDS = 6;
/** Lines waiting behind the one showing; the oldest is dropped when it overflows. */
export const QUEUE_MAX = 3;
/** The fade is the last second, in this many steps. */
const FADE_SECONDS = 1;
const FADE_STEPS = 4;

/** Playfield px. */
export const STRIP_Y = 318;
export const STRIP_H = 16;
const TEXT_X = 15;
const HINT_X = 6;
const TEXT_Y = STRIP_Y + 5;
/** Text wider than this drops to the small font instead of running off the strip. */
export const STRIP_TEXT_W = 240 - TEXT_X - 4;

export interface StripLine {
  text: string;
  tone: Tone;
  hint: boolean;
}

export interface Strip {
  /** The line showing, or null. */
  cur: StripLine | null;
  /** Seconds `cur` has been up. */
  age: number;
  queue: StripLine[];
}

export function createStrip(): Strip {
  return { cur: null, age: 0, queue: [] };
}

function holdOf(line: StripLine): number {
  return line.hint ? HINT_SECONDS : MIN_SECONDS;
}

function show(s: Strip, line: StripLine): void {
  s.cur = line;
  s.age = 0;
}

/** A new line: shown at once unless the one showing has not had its time yet. */
export function pushLine(s: Strip, text: string, tone: Tone, hint = false): void {
  const line: StripLine = { text, tone, hint };
  if (!s.cur || (s.queue.length === 0 && s.age >= holdOf(s.cur))) {
    show(s, line);
    return;
  }
  s.queue.push(line);
  if (s.queue.length > QUEUE_MAX) s.queue.shift();
}

export function tickStrip(s: Strip, dt: number): void {
  if (!s.cur) return;
  s.age += dt;
  if (s.queue.length > 0) {
    if (s.age >= holdOf(s.cur)) show(s, s.queue.shift() as StripLine);
  } else if (s.age >= Math.max(SHOW_SECONDS, holdOf(s.cur))) {
    s.cur = null;
  }
}

/** True while old Wuffa has the strip. */
export function hintShowing(s: Strip): boolean {
  return s.cur !== null && s.cur.hint;
}

/** Wuffa stops talking (his errand is done): what he was saying and had yet to say goes. */
export function dropHints(s: Strip): void {
  let n = 0;
  for (let i = 0; i < s.queue.length; i++) {
    const line = s.queue[i] as StripLine;
    if (!line.hint) s.queue[n++] = line;
  }
  s.queue.length = n;
  if (!s.cur || !s.cur.hint) return;
  const next = s.queue.shift();
  if (next) show(s, next);
  else s.cur = null;
}

// Fading is a walk from the colour to the vellum: made once, so a frame builds no strings.
function ramp(color: string): readonly string[] {
  const out: string[] = [];
  for (let i = 0; i < FADE_STEPS; i++) out.push(mix(color, VELLUM.base, i / FADE_STEPS));
  return out;
}

const INK_RAMP = ramp(INK);
const TONE_RAMP: Readonly<Record<Tone, readonly string[]>> = {
  good: ramp(GOLDLEAF.base),
  bad: ramp(MADDER.base),
  plain: ramp(INK),
};

function fadeStep(s: Strip): number {
  const left = Math.max(SHOW_SECONDS, holdOf(s.cur as StripLine)) - s.age;
  if (s.queue.length > 0 || left >= FADE_SECONDS) return 0;
  const i = Math.floor((1 - left / FADE_SECONDS) * FADE_STEPS);
  return i < 0 ? 0 : i >= FADE_STEPS ? FADE_STEPS - 1 : i;
}

/** A 5 px diamond, the line's first character: the tone's colour with an ink heart. */
function diamond(r: Renderer, x: number, y: number, color: string, ink: string): void {
  r.rect(x + 2, y, 1, 5, ink);
  r.rect(x + 1, y + 1, 3, 3, ink);
  r.rect(x, y + 2, 5, 1, ink);
  r.rect(x + 2, y + 1, 1, 3, color);
  r.rect(x + 1, y + 2, 3, 1, color);
}

/** The errand in hand: ink, behind a gold lozenge. It does not fade: it is there until done. */
function drawErrand(r: Renderer, text: string): void {
  diamond(r, 6, TEXT_Y + 1, GOLDLEAF.base, INK);
  const font = measure(text) > STRIP_TEXT_W ? 'small' : 'ui';
  kit.text(r, text, TEXT_X, TEXT_Y + (font === 'small' ? 1 : 0), INK, 'left', font);
}

/**
 * Draws the strip's line in playfield coordinates (the band itself is the play UI's vellum).
 * With no line showing, `errand` (the active errand's text) has the strip.
 */
export function drawStrip(r: Renderer, s: Strip, errand: string | null = null): void {
  const line = s.cur;
  if (!line) {
    if (errand) drawErrand(r, errand);
    return;
  }
  const f = fadeStep(s);
  const ink = INK_RAMP[f] as string;
  if (line.hint) {
    // Counsel is plain ink with no diamond: the "WUFFA:" in front says who is talking.
    const font = measure(line.text) > 240 - HINT_X - 4 ? 'small' : 'ui';
    kit.text(r, line.text, HINT_X, TEXT_Y, ink, 'left', font);
    return;
  }
  diamond(r, 6, TEXT_Y + 1, TONE_RAMP[line.tone][f] as string, ink);
  const font = measure(line.text) > STRIP_TEXT_W ? 'small' : 'ui';
  kit.text(r, line.text, TEXT_X, TEXT_Y + (font === 'small' ? 1 : 0), ink, 'left', font);
}
