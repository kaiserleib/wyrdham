import { measure } from '../font';
import { GOLDLEAF, WHITE } from '../palette';
import type { Renderer, TextOpts } from '../renderer';
import { WORLD_W } from '../../sim/types';

export const POPUP_CAPACITY = 16;
const POPUP_TIME = 0.8;
const POPUP_RISE = 14;
const ICON_W = 9;
const TEXT_OPTS: TextOpts = { font: 'small', color: WHITE, align: 'center' };

export type PopupFont = 'ui' | 'small';

interface Popup {
  x: number;
  y: number;
  t: number;
  text: string;
  color: string;
  font: PopupFont;
  /** Sprite drawn to the left of the text ('' = none). */
  icon: string;
  /** Half the text's width, so the icon can sit beside it. */
  half: number;
  active: boolean;
}

// "+7" and "12" are made once per number, so a popup allocates nothing after its first showing.
const PLUS: string[] = [];
const PLAIN: string[] = [];

/** `+N`, cached. */
export function plusLabel(n: number): string {
  const i = Math.max(0, Math.round(n));
  return (PLUS[i] ??= `+${i}`);
}

/** `N`, cached. */
export function numLabel(n: number): string {
  const i = Math.max(0, Math.round(n));
  return (PLAIN[i] ??= `${i}`);
}

/** Words and numbers floating up from where something happened: light text over the map. */
export class Popups {
  readonly items: Popup[] = [];

  constructor() {
    for (let i = 0; i < POPUP_CAPACITY; i++) {
      this.items.push({
        x: 0,
        y: 0,
        t: 0,
        text: '',
        color: WHITE,
        font: 'small',
        icon: '',
        half: 0,
        active: false,
      });
    }
  }

  get count(): number {
    let n = 0;
    for (let i = 0; i < this.items.length; i++) if ((this.items[i] as Popup).active) n++;
    return n;
  }

  /** A gold `+N`. */
  spawn(x: number, y: number, value: number): void {
    this.spawnText(x, y, plusLabel(value), GOLDLEAF.light);
  }

  spawnText(
    x: number,
    y: number,
    text: string,
    color: string,
    font: PopupFont = 'small',
    icon = '',
  ): void {
    // When full, recycle the oldest so the newest always shows.
    let slot: Popup | undefined;
    let oldest: Popup | undefined;
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i] as Popup;
      if (!p.active) {
        slot = p;
        break;
      }
      if (!oldest || p.t > oldest.t) oldest = p;
    }
    slot ??= oldest;
    if (!slot) return;
    const half = Math.ceil(measure(text, font) / 2);
    // Kept whole on screen: a popup at the map's edge slides inward.
    const reach = half + (icon ? ICON_W + 4 : 0) + 2;
    slot.x = Math.max(reach, Math.min(WORLD_W - half - 2, x));
    slot.y = y;
    slot.t = 0;
    slot.text = text;
    slot.color = color;
    slot.font = font;
    slot.icon = icon;
    slot.half = half;
    slot.active = true;
  }

  update(dt: number): void {
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i] as Popup;
      if (!p.active) continue;
      p.t += dt;
      if (p.t >= POPUP_TIME) p.active = false;
    }
  }

  draw(r: Renderer, tick: number): void {
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i] as Popup;
      if (!p.active) continue;
      const k = p.t / POPUP_TIME;
      if (k > 0.8 && (tick & 2) !== 0) continue;
      // Fast pop up, then hang.
      const rise = POPUP_RISE * (1 - (1 - k) * (1 - k));
      const y = p.y - 3 - rise;
      TEXT_OPTS.color = p.color;
      TEXT_OPTS.font = p.font;
      r.text(p.text, p.x, y, TEXT_OPTS);
      if (p.icon) r.sprite(p.icon, p.x - p.half - 8, y + (p.font === 'ui' ? 4 : 2));
    }
  }

  clear(): void {
    for (let i = 0; i < this.items.length; i++) (this.items[i] as Popup).active = false;
  }
}
