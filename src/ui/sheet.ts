// Sheets: the slide-up panels every in-reign menu is built from. A sheet is plain data
// plus two callbacks; SheetHost owns the one that is open, animates it, hit-tests its
// buttons and draws it. The host keeps its own clock (`update(dt)`), because the sim is
// stopped while a sheet is open, and it never touches the world or the audio: the
// owner passes callbacks for both.
import type { ScenePointer } from '../engine/scene';
import { GOLDLEAF, INK } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import { button, KNOT_ALL, KNOT_TR, panel, PANEL_FILL, type ButtonState, type Rect } from './kit';
import { navTarget } from './menu';

/** Seconds a sheet takes to slide in, and to drop away once closed. */
export const SHEET_IN = 0.18;
export const SHEET_OUT = 0.12;
/** Tallest a sheet may be (design.md → Playfield). */
export const SHEET_MAX_H = 210;
/** `items()` id of the ✕ every non-modal sheet has. */
export const CLOSE_ID = 'close';
/** The ✕'s tap target: this square in the sheet's top-right corner. Keep buttons out of it. */
export const CLOSE_HIT = 28;
/** How far the gold tab stands above the sheet's top edge. */
export const TAB_H = 3;

export interface SheetButton {
  id: string;
  /** Relative to the sheet's top-left. */
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  icon?: string;
  /** `disabled` buttons can't be pressed, focused or picked. */
  state: ButtonState;
  /** A smaller second line (a cost). */
  sub?: string;
  /** Drawn as disabled but still pressable: a choice whose card explains why not. */
  dim?: boolean;
}

export interface Sheet {
  id: string;
  height: number;
  /** A modal sheet has no ✕ and a tap outside does nothing (the petition). */
  modal?: boolean;
  /** Read every frame: change labels and states in place. */
  buttons: SheetButton[];
  /** Draws the contents over the panel and the buttons. `top` is the sheet's top edge, buffer px. */
  draw(r: Renderer, top: number): void;
  onButton(id: string): void;
  /** The ✕, a tap outside or `close()` closed it. Not called when another sheet replaces it. */
  onClose?(): void;
  /** Id of the button the 0 key presses, on a sheet with fewer than ten (the oath sheet's "none"). */
  zeroId?: string;
}

export interface SheetItem {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export type SheetSound = 'open' | 'close' | 'move' | 'press';

export interface SheetHostOpts {
  /** Sheet width, buffer px. Default 240. */
  width?: number;
  /** Where the open sheet's bottom edge rests. Default 400 (the playfield's bottom). */
  bottom?: number;
  /** Buffer height: sheets slide in from here. Default = `bottom`. */
  bufferH?: number;
  /** The owner maps these to sfx (`sheet_open`, `sheet_close`, `ui_move`, `ui_confirm`). */
  sound?: (s: SheetSound) => void;
}

function easeOut(t: number): number {
  const u = 1 - t;
  return 1 - u * u * u;
}

const scratch: Rect = { x: 0, y: 0, w: 0, h: 0 };
const pressOpts = { pressed: false, focus: false, icon: undefined as string | undefined };
const btnOpts = {
  pressed: false,
  focus: false,
  icon: undefined as string | undefined,
  sub: undefined as string | undefined,
};

export class SheetHost {
  width: number;
  bottom: number;
  bufferH: number;
  private readonly sound: ((s: SheetSound) => void) | undefined;

  private sheet: Sheet | null = null;
  /** The sheet still sliding away after a close; drawn, never interactive. */
  private leaving: Sheet | null = null;
  private fromTop = 0;
  private t = 1;
  private leaveTop = 0;
  private leaveT = 0;

  /** Index into `buttons`; `buttons.length` is the ✕; -1 is nothing. */
  private focus = -1;
  /** The focus frame shows only after a key has been used, not for touch. */
  private keys = false;
  private pressed = -1;
  private pressedPointer = -1;
  private over = false;

  constructor(o: SheetHostOpts = {}) {
    this.width = o.width ?? 240;
    this.bottom = o.bottom ?? 400;
    this.bufferH = o.bufferH ?? this.bottom;
    this.sound = o.sound;
  }

  /** Call when the buffer changes: where sheets rest, and the buffer's height. */
  layout(bottom: number, bufferH: number = bottom): void {
    this.bottom = bottom;
    this.bufferH = bufferH;
  }

  get current(): Sheet | null {
    return this.sheet;
  }

  /** True once the open sheet has finished sliding in. */
  get settled(): boolean {
    return this.sheet !== null && this.t >= 1;
  }

  /** The y of the top edge of whatever is showing; the buffer's bottom when nothing is. */
  get top(): number {
    if (this.sheet) {
      const rest = this.restTop(this.sheet);
      return Math.round(this.fromTop + (rest - this.fromTop) * easeOut(this.t));
    }
    if (this.leaving) {
      const u = this.leaveT * this.leaveT;
      return Math.round(this.leaveTop + (this.bufferH - this.leaveTop) * u);
    }
    return this.bufferH;
  }

  /** Id of the button the keyboard highlight is on, or null. */
  get focusId(): string | null {
    const s = this.sheet;
    if (!s || !this.keys || this.focus < 0) return null;
    return this.focus === s.buttons.length ? CLOSE_ID : (s.buttons[this.focus]?.id ?? null);
  }

  /** Id of the button a pointer is holding down, or null. */
  get pressedId(): string | null {
    const s = this.sheet;
    if (!s || this.pressed < 0 || !this.over) return null;
    return this.pressed === s.buttons.length ? CLOSE_ID : (s.buttons[this.pressed]?.id ?? null);
  }

  /** Opens `sheet`, replacing any open one (which slides to the new height, uncalled). */
  open(sheet: Sheet): void {
    this.fromTop = this.top;
    this.sheet = sheet;
    this.leaving = null;
    this.t = 0;
    this.release();
    this.focus = this.keys ? this.firstFocus(sheet) : -1;
    this.sound?.('open');
  }

  close(): void {
    const s = this.sheet;
    if (!s) return;
    this.leaveTop = this.top;
    this.leaveT = 0;
    this.leaving = s;
    this.sheet = null;
    this.release();
    this.focus = -1;
    this.sound?.('close');
    s.onClose?.();
  }

  update(dt: number): void {
    if (this.sheet && this.t < 1) this.t = Math.min(1, this.t + dt / SHEET_IN);
    if (this.leaving) {
      this.leaveT += dt / SHEET_OUT;
      if (this.leaveT >= 1) this.leaving = null;
    }
  }

  // --- Input: always against the resting position, so a tap during the slide lands
  // where the button is about to be.

  /** True if the event was the sheet's; false lets it fall through to the map. */
  pointer(e: ScenePointer): boolean {
    const s = this.sheet;
    if (!s) return false;
    const inside = this.inside(s, e.x, e.y);
    const mine = inside || s.modal === true;
    if (e.type === 'down') {
      if (!inside) {
        if (s.modal) return true;
        this.close();
        return false;
      }
      const hit = this.hit(s, e.x, e.y);
      if (hit >= 0 && this.pressable(s, hit)) {
        this.pressed = hit;
        this.pressedPointer = e.id;
        this.over = true;
        this.focus = hit;
        this.keys = false;
      }
      return true;
    }
    const held = this.pressed >= 0 && e.id === this.pressedPointer;
    if (e.type === 'move') {
      if (held) this.over = this.hit(s, e.x, e.y) === this.pressed;
      return held || mine;
    }
    if (e.type === 'up') {
      if (!held) return mine;
      const p = this.pressed;
      this.release();
      if (this.hit(s, e.x, e.y) === p) this.fire(s, p);
      return true;
    }
    // cancel
    if (held) this.release();
    return held || mine;
  }

  /** Arrow keys. The first press only shows the highlight. */
  nav(dx: number, dy: number): void {
    const s = this.sheet;
    if (!s) return;
    if (!this.keys || !this.pressable(s, this.focus)) {
      this.keys = true;
      this.focus = this.firstFocus(s);
      if (this.focus >= 0) this.sound?.('move');
      return;
    }
    // Disabled buttons are left out, so focus hops over them.
    const list: SheetItem[] = [];
    const index: number[] = [];
    for (let i = 0; i <= s.buttons.length; i++) {
      if (!this.pressable(s, i)) continue;
      list.push(this.rel(s, i));
      index.push(i);
    }
    const next = navTarget(list, index.indexOf(this.focus), dx, dy);
    if (next < 0 || index[next] === this.focus) return;
    this.focus = index[next] as number;
    this.sound?.('move');
  }

  /** Enter / Space: presses the highlighted button. With no highlight yet, shows it. */
  confirm(): boolean {
    const s = this.sheet;
    if (!s) return false;
    if (!this.keys || !this.pressable(s, this.focus)) {
      this.keys = true;
      this.focus = this.firstFocus(s);
      return false;
    }
    this.fire(s, this.focus);
    return true;
  }

  /**
   * Puts the keyboard highlight on button `id` (a sheet opened or changed by a key).
   * False if there is no such pressable button.
   */
  focusButton(id: string): boolean {
    const s = this.sheet;
    if (!s) return false;
    for (let i = 0; i < s.buttons.length; i++) {
      if ((s.buttons[i] as SheetButton).id !== id || !this.pressable(s, i)) continue;
      this.keys = true;
      this.focus = i;
      return true;
    }
    return false;
  }

  /** Number keys: presses the nth button (1-based, in `buttons` order; key 0 is the 10th). */
  pick(n: number): boolean {
    const s = this.sheet;
    let i = Math.floor(n) - 1;
    if (s && i === 9 && s.zeroId !== undefined) {
      for (let b = 0; b < s.buttons.length; b++) {
        if ((s.buttons[b] as SheetButton).id === s.zeroId) i = b;
      }
    }
    if (!s || i < 0 || i >= s.buttons.length || !this.pressable(s, i)) return false;
    this.fire(s, i);
    return true;
  }

  /** Every button of the open sheet at rest, buffer px, then the ✕ (dev hook, e2e). */
  items(): SheetItem[] {
    const s = this.sheet;
    if (!s) return [];
    const top = this.restTop(s);
    const out: SheetItem[] = [];
    for (let i = 0; i <= s.buttons.length; i++) {
      if (i === s.buttons.length && s.modal) break;
      const it = this.rel(s, i);
      it.y += top;
      out.push(it);
    }
    return out;
  }

  draw(r: Renderer): void {
    const s = this.sheet ?? this.leaving;
    if (!s) return;
    const oy = r.offsetY;
    const sx = r.shakeX;
    const sy = r.shakeY;
    r.offsetY = 0;
    r.shakeX = 0;
    r.shakeY = 0;

    const live = s === this.sheet;
    const top = this.top;
    const w = this.width;
    // The panel runs to the buffer's bottom, so a tall phone's lower band is vellum too.
    const h = Math.max(s.height, this.bufferH - this.restTop(s));
    panel(r, 0, top, w, h, s.modal ? KNOT_ALL : KNOT_ALL & ~KNOT_TR);
    this.tab(r, top);

    for (let i = 0; i < s.buttons.length; i++) {
      const b = s.buttons[i] as SheetButton;
      scratch.x = b.x;
      scratch.y = top + b.y;
      scratch.w = b.w;
      scratch.h = b.h;
      btnOpts.pressed = live && this.over && this.pressed === i;
      btnOpts.focus = live && this.keys && this.focus === i;
      btnOpts.icon = b.icon;
      btnOpts.sub = b.sub;
      button(r, scratch, b.label, b.dim ? 'disabled' : b.state, btnOpts);
    }
    s.draw(r, top);
    if (!s.modal) {
      const n = s.buttons.length;
      scratch.x = w - 20;
      scratch.y = top + 4;
      scratch.w = 16;
      scratch.h = 17;
      pressOpts.pressed = live && this.over && this.pressed === n;
      pressOpts.focus = live && this.keys && this.focus === n;
      pressOpts.icon = 'icon_close';
      button(r, scratch, '', 'normal', pressOpts);
    }

    r.offsetY = oy;
    r.shakeX = sx;
    r.shakeY = sy;
  }

  /** The gold tab on the top edge: a handle that says "this slid up, and goes back". */
  private tab(r: Renderer, top: number): void {
    const tw = 36;
    const x = Math.floor((this.width - tw) / 2);
    r.rect(x + 2, top - TAB_H, tw - 4, 1, INK);
    r.rect(x + 1, top - TAB_H + 1, tw - 2, 1, INK);
    r.rect(x, top - TAB_H + 2, tw, TAB_H + 1, INK);
    r.rect(x + 2, top - TAB_H + 1, tw - 4, 1, GOLDLEAF.light);
    r.rect(x + 1, top - TAB_H + 2, tw - 2, TAB_H - 1, GOLDLEAF.base);
    r.rect(x + 1, top, tw - 2, 1, GOLDLEAF.dark);
    r.rect(x + 1, top + 1, tw - 2, 1, INK);
    r.rect(x + 2, top + 2, tw - 4, 1, PANEL_FILL);
  }

  private restTop(s: Sheet): number {
    return this.bottom - s.height;
  }

  private inside(s: Sheet, x: number, y: number): boolean {
    return x >= 0 && x < this.width && y >= this.restTop(s) - TAB_H;
  }

  /** Rect of button `i` (or the ✕) relative to the sheet's top-left. A new object. */
  private rel(s: Sheet, i: number): SheetItem {
    const b = s.buttons[i];
    if (b) return { id: b.id, x: b.x, y: b.y, w: b.w, h: b.h };
    return { id: CLOSE_ID, x: this.width - CLOSE_HIT, y: 0, w: CLOSE_HIT, h: CLOSE_HIT };
  }

  private hit(s: Sheet, x: number, y: number): number {
    const ly = y - this.restTop(s);
    if (!s.modal && x >= this.width - CLOSE_HIT && x < this.width && ly >= -TAB_H && ly < CLOSE_HIT)
      return s.buttons.length;
    for (let i = s.buttons.length - 1; i >= 0; i--) {
      const b = s.buttons[i] as SheetButton;
      if (x >= b.x && x < b.x + b.w && ly >= b.y && ly < b.y + b.h) return i;
    }
    return -1;
  }

  private pressable(s: Sheet, i: number): boolean {
    if (i < 0) return false;
    if (i === s.buttons.length) return !s.modal;
    const b = s.buttons[i];
    return !!b && b.state !== 'disabled';
  }

  private firstFocus(s: Sheet): number {
    for (let i = 0; i <= s.buttons.length; i++) if (this.pressable(s, i)) return i;
    return -1;
  }

  private fire(s: Sheet, i: number): void {
    if (i === s.buttons.length) {
      this.close();
      return;
    }
    const b = s.buttons[i];
    if (!b) return;
    this.sound?.('press');
    s.onButton(b.id);
  }

  private release(): void {
    this.pressed = -1;
    this.pressedPointer = -1;
    this.over = false;
  }
}
