import { playSong } from '../audio';
import { GOLDLEAF, INK, VELLUM } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import { getSave, type SaveData } from '../meta';
import { BANDS_CYAN, drawBigText, kit, MenuScene, sfx, type MenuItem } from '../ui';
import { BTN_H, drawHeader, MARGIN, pageTop, plainButton } from './common';
import { flow } from './flow';
import {
  wyrdBackspace,
  wyrdDeeper,
  wyrdDialStart,
  wyrdLoad,
  wyrdRoll,
  wyrdType,
  wyrdView,
  WYRD_ROWS,
  type WyrdDial,
  type WyrdView,
} from './models';
import { drawThumb, mapColors, thumbSize } from './thumb';

/** Screen px per plot of the land's thumbnail. */
const PLOT = 7;
const INFO_Y = 36;
const DEPTH_Y = 128;
const DEPTH_H = 26;
const ARROW_W = 34;
const PAD_Y = 160;
/** Keys are 40 × 34 logical px: at least 44 CSS px on any phone 264 CSS px wide or more. */
const KEY_W = 40;
const KEY_H = 34;
const KEY_GAP = 2;
const BUTTONS_Y = PAD_Y + 4 * (KEY_H + KEY_GAP) + 6;
const SEED_SCALE = 3;
/** Width of one big digit's cell. */
const DIGIT_W = 17;

/** The pad, row by row: the digits, backspace and the die. */
const KEYS: readonly string[] = [
  'k1',
  'k2',
  'k3',
  'k4',
  'k5',
  'k6',
  'k7',
  'k8',
  'k9',
  'del',
  'k0',
  'roll',
];
const NO_SEEDS: readonly string[] = ['Lands you rule', 'are kept here.'];
const PIPS: readonly (readonly [number, number])[] = [
  [2, 2],
  [8, 2],
  [5, 5],
  [2, 8],
  [8, 8],
];

/**
 * The Wyrdmark: dial a six-digit seed and a depth, see the land they make, and rule it.
 * Keys: digits type, Backspace takes one back, R rolls the die, Enter rules.
 */
export class WyrdScene extends MenuScene {
  private top = 0;
  private dial: WyrdDial = { seed: 0, depth: 1 };
  private view: WyrdView | null = null;
  private thumb: string[] = [];
  private leaving = false;
  private readonly onKeyDown = (e: KeyboardEvent): void => this.key(e);

  /** `save` pins the screen to a crafted save and `start` to a dial (the gallery). */
  constructor(
    private readonly save?: Readonly<SaveData>,
    private readonly start?: Readonly<WyrdDial>,
  ) {
    super();
  }

  /** What is dialled now (dev tools and tests). */
  get dialled(): Readonly<WyrdDial> {
    return this.dial;
  }

  override enter(): void {
    playSong('theme');
    // Menus are outside the sim, so the die may be truly random.
    this.set(this.start ?? wyrdDialStart(this.data(), Math.random()));
    this.menu.focusId('rule');
    if (!this.save && typeof window !== 'undefined') {
      window.addEventListener('keydown', this.onKeyDown);
    }
  }

  override exit(): void {
    if (typeof window !== 'undefined') window.removeEventListener('keydown', this.onKeyDown);
  }

  private data(): Readonly<SaveData> {
    return this.save ?? getSave();
  }

  private set(dial: WyrdDial): void {
    const before = this.view?.recent.length;
    this.dial = dial;
    this.view = wyrdView(this.data(), dial);
    this.thumb = mapColors(this.view.map);
    if (before !== this.view.recent.length) this.relayout();
  }

  protected layout(w: number, h: number): void {
    this.top = pageTop(h);
    const top = this.top;
    const x0 = MARGIN + 4;
    const right = w - MARGIN - 4;
    const items: MenuItem[] = [];
    KEYS.forEach((id, i) => {
      const kx = x0 + (i % 3) * (KEY_W + KEY_GAP);
      const ky = top + PAD_Y + Math.floor(i / 3) * (KEY_H + KEY_GAP);
      items.push(this.button(id, kx, ky, KEY_W, KEY_H));
    });
    const rx = x0 + 3 * (KEY_W + KEY_GAP) + 4;
    const rows = Math.min(WYRD_ROWS, this.view?.recent.length ?? 0);
    for (let i = 0; i < rows; i++) {
      items.push(this.button(`r${i}`, rx, top + PAD_Y + i * (KEY_H + KEY_GAP), right - rx, KEY_H));
    }
    items.push(this.button('shallower', x0, top + DEPTH_Y, ARROW_W, DEPTH_H));
    items.push(this.button('deeper', right - ARROW_W, top + DEPTH_Y, ARROW_W, DEPTH_H));
    items.push(this.button('back', x0, top + BUTTONS_Y, 66, BTN_H));
    items.push(this.button('rule', x0 + 70, top + BUTTONS_Y, right - x0 - 70, BTN_H));
    this.menu.setItems(items, this.menu.focused?.id ?? 'rule');
  }

  /** The keyboard's own keys; arrows, Enter and Esc come through `onUi` like on every menu. */
  private key(e: KeyboardEvent): void {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || this.leaving) return;
    const digit = /^(?:Digit|Numpad)([0-9])$/.exec(e.code);
    if (digit) this.press(`k${digit[1]}`);
    else if (e.code === 'Backspace') {
      // Not "back a page" in a browser that still does that.
      e.preventDefault();
      this.press('del');
    } else if (e.code === 'KeyR') this.press('roll');
  }

  /** One of the pad's keys, by touch or by the keyboard. Returns whether it was one. */
  private press(id: string): boolean {
    const d = this.dial;
    if (id === 'del') this.set(wyrdBackspace(d));
    else if (id === 'roll') this.set(wyrdRoll(d, Math.random()));
    else if (/^k[0-9]$/.test(id)) this.set(wyrdType(d, Number(id.charAt(1))));
    else return false;
    sfx('ui_move');
    // Enter is RULE again, whatever was last tapped.
    this.menu.focusId('rule');
    return true;
  }

  private deeper(by: number): void {
    const next = wyrdDeeper(this.dial, by, this.data());
    if (next.depth === this.dial.depth) {
      sfx('ui_back');
      return;
    }
    sfx('ui_confirm');
    this.set(next);
  }

  protected activate(it: MenuItem): void {
    if (this.leaving) return;
    if (it.id === 'back') this.back();
    else if (it.id === 'rule') this.rule();
    else if (it.id === 'shallower') this.deeper(-1);
    else if (it.id === 'deeper') this.deeper(1);
    else if (it.id.charAt(0) === 'r' && it.id.length === 2) {
      const dial = wyrdLoad(this.data(), Number(it.id.charAt(1)));
      if (!dial) return;
      sfx('ui_confirm');
      this.set(dial);
      this.menu.focusId('rule');
    } else this.press(it.id);
  }

  private rule(): void {
    // The gallery's pinned screen shows; it launches nothing.
    if (this.save) return;
    const { seed, depth } = this.dial;
    sfx('ui_confirm');
    this.leaving = true;
    this.later(() => flow.launch({ shire: 'wyrdmark', wyrdSeed: seed, depth }));
  }

  protected override back(): void {
    if (this.leaving) return;
    this.leaving = true;
    sfx('ui_back');
    this.later(() => flow.shires());
  }

  protected draw(r: Renderer): void {
    const v = this.view;
    if (!v) return;
    const w = r.width;
    const top = this.top;
    const x0 = MARGIN + 4;
    const right = w - MARGIN - 4;
    drawHeader(r, 'WYRDMARK', top);

    // The land, and what the seed says of it.
    drawThumb(r, this.thumb, x0, top + INFO_Y, PLOT);
    const cx = x0 + thumbSize(PLOT).w + 8;
    const mid = Math.floor((cx + right) / 2);
    for (let i = 0; i < v.seed.length; i++) {
      const dx = mid + (i - v.seed.length / 2 + 0.5) * DIGIT_W;
      drawBigText(r, v.seed.charAt(i), dx, top + INFO_Y + 1, SEED_SCALE, BANDS_CYAN);
    }
    kit.text(r, v.name.toUpperCase(), cx, top + INFO_Y + 28, kit.INK_TEXT);
    kit.text(r, v.terror, cx, top + INFO_Y + 39, kit.RED_TEXT);
    kit.text(r, v.years, right, top + INFO_Y + 28, kit.INK_SOFT, 'right');
    for (let i = 0; i < v.goals.length && i < 3; i++) {
      kit.text(r, v.goals[i] as string, cx, top + INFO_Y + 53 + i * 10, kit.INK_SOFT);
    }

    // Depth.
    kit.text(r, v.depthText, w / 2, top + DEPTH_Y + 3, kit.INK_TEXT, 'center');
    kit.text(r, v.best, w / 2, top + DEPTH_Y + 14, kit.GOLD_TEXT, 'center');

    if (v.recent.length === 0) {
      // Where the seeds ruled will be listed.
      const rx = x0 + 3 * (KEY_W + KEY_GAP) + 4;
      const mx = Math.floor((rx + right) / 2);
      for (let i = 0; i < NO_SEEDS.length; i++) {
        kit.text(r, NO_SEEDS[i] as string, mx, top + PAD_Y + 58 + i * 10, kit.INK_FAINT, 'center');
      }
    }

    for (const it of this.menu.items) this.drawItem(r, it, v);
  }

  private drawItem(r: Renderer, it: MenuItem, v: WyrdView): void {
    const id = it.id;
    const focused = this.focused(id);
    const pressed = this.pressed(id);
    const dy = pressed ? 1 : 0;
    if (id === 'rule') {
      // Always the gilded button: it is what the screen is for.
      kit.button(r, it, 'RULE', 'primary', { pressed, focus: focused });
    } else if (id === 'back') {
      plainButton(r, it, 'BACK', focused, pressed);
    } else if (id === 'shallower' || id === 'deeper') {
      const live = id === 'deeper' ? v.hasDeeper : v.hasShallower;
      plainButton(r, it, '', focused, pressed, !live);
      const ty = it.y + Math.floor((it.h - 11) / 2) + (pressed && live ? 1 : 0);
      const glyph = id === 'deeper' ? '→' : '←';
      kit.text(r, glyph, it.x + it.w / 2, ty, live ? kit.INK_TEXT : kit.INK_FAINT, 'center');
    } else if (id === 'roll') {
      plainButton(r, it, '', focused, pressed);
      drawDie(r, it.x + Math.floor(it.w / 2) - 6, it.y + Math.floor((it.h - 2) / 2) - 6 + dy);
    } else if (id === 'del') {
      plainButton(r, it, '←', focused, pressed);
    } else if (id.charAt(0) === 'k') {
      plainButton(r, it, '', focused, pressed);
      drawBigText(
        r,
        id.charAt(1),
        it.x + it.w / 2,
        it.y + Math.floor((it.h - 2 - 14) / 2) + 1 + dy,
        2,
        INK_BANDS,
      );
    } else {
      const row = v.recent[Number(id.charAt(1))];
      if (!row) return;
      kit.button(r, it, '', row.current ? 'primary' : 'normal', { pressed, focus: focused });
      const y = it.y + 5 + dy;
      kit.text(r, row.seed, it.x + 6, y, kit.INK_TEXT);
      kit.icon(r, `icon_torc_${row.torc}`, it.x + it.w - 20, y - 3);
      kit.text(r, row.depth, it.x + 6, y + 11, kit.INK_SOFT);
      kit.text(r, row.renown, it.x + it.w - 6, y + 11, kit.INK_SOFT, 'right');
    }
  }
}

const INK_BANDS: readonly string[] = [INK, INK, INK, INK];

/** A 13 px die showing five. */
function drawDie(r: Renderer, x: number, y: number): void {
  r.rect(x + 1, y, 11, 13, INK);
  r.rect(x, y + 1, 13, 11, INK);
  r.rect(x + 1, y + 1, 11, 11, VELLUM.light);
  r.rect(x + 1, y + 10, 11, 2, GOLDLEAF.base);
  for (const [px, py] of PIPS) r.rect(x + px, y + py, 2, 2, INK);
}
