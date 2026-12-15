import { measure } from '../font';
import { GOLDLEAF, INK, VELLUM } from '../palette';
import type { Renderer, TextOpts } from '../renderer';

export const TOAST_TIME = 1.2;
/** Good news stays up a little longer. */
export const TOAST_TIME_GOLD = 1.8;
const TOAST_IN = 0.1;
const TOAST_OUT = 0.15;
export const TOAST_QUEUE_MAX = 8;
/** In the top third of the 400 px playfield. */
export const TOAST_Y = 112;
const TOAST_H = 13;
const TICK_W = 11;
// Ink on vellum, like every other panel: the shadow that suits the map smears on parchment.
const TEXT_OPTS: TextOpts = { font: 'ui', color: INK, align: 'left', shadow: false };

/** One-line banners, one at a time; the rest wait in a short queue. */
export class Toasts {
  /** The line on screen ('' when none). */
  text = '';
  /** The line on screen is good news: gold letters and a tick. */
  gold = false;
  private w = 0;
  private textW = 0;
  private t = 0;
  // Ring buffers, so a flood of toasts never grows or shifts an array.
  private readonly queue: string[] = new Array<string>(TOAST_QUEUE_MAX).fill('');
  private readonly golds: boolean[] = new Array<boolean>(TOAST_QUEUE_MAX).fill(false);
  private head = 0;
  private len = 0;

  get queued(): number {
    return this.len;
  }

  get visible(): boolean {
    return this.text !== '';
  }

  push(text: string, gold = false): void {
    if (!text) return;
    if (this.len === TOAST_QUEUE_MAX) {
      // Under a flood, the oldest waiting message is the least relevant.
      this.head = (this.head + 1) % TOAST_QUEUE_MAX;
      this.len--;
    }
    const at = (this.head + this.len) % TOAST_QUEUE_MAX;
    this.queue[at] = text;
    this.golds[at] = gold;
    this.len++;
    if (!this.visible) this.next();
  }

  update(dt: number): void {
    if (this.visible) {
      this.t += dt;
      if (this.t >= this.time()) this.text = '';
    }
    if (!this.visible) this.next();
  }

  draw(r: Renderer, playfieldW: number): void {
    if (!this.visible) return;
    const cx = playfieldW / 2;
    const time = this.time();
    // The bar wipes open from the center and shut again; the text shows while it is open.
    let k = 1;
    if (this.t < TOAST_IN) k = this.t / TOAST_IN;
    else if (this.t > time - TOAST_OUT) k = (time - this.t) / TOAST_OUT;
    const w = Math.round(this.w * k);
    if (w < 2) return;
    const x = Math.round(cx - w / 2);
    // A strip of vellum with an ink edge; good news gets a gold rule inside it.
    r.rect(x - 1, TOAST_Y - 1, w + 2, TOAST_H + 2, INK);
    r.rect(x, TOAST_Y, w, TOAST_H, VELLUM.base);
    r.rect(x, TOAST_Y, w, 1, this.gold ? GOLDLEAF.base : VELLUM.light);
    r.rect(x, TOAST_Y + TOAST_H - 1, w, 1, this.gold ? GOLDLEAF.base : VELLUM.shade);
    if (k < 1) return;
    const inner = this.textW + (this.gold ? TICK_W : 0);
    const tx = Math.round(cx - inner / 2);
    r.text(this.text, tx, TOAST_Y + 3, TEXT_OPTS);
    // The font has no tick glyph; the icon is the same size as a capital.
    if (this.gold) r.sprite('icon_tick', tx + this.textW + 6, TOAST_Y + 6);
  }

  clear(): void {
    this.text = '';
    this.gold = false;
    this.len = 0;
    this.head = 0;
  }

  private time(): number {
    return this.gold ? TOAST_TIME_GOLD : TOAST_TIME;
  }

  private next(): void {
    if (this.len === 0) return;
    this.text = this.queue[this.head] as string;
    this.gold = this.golds[this.head] as boolean;
    this.queue[this.head] = '';
    this.head = (this.head + 1) % TOAST_QUEUE_MAX;
    this.len--;
    this.textW = measure(this.text, 'ui');
    this.w = this.textW + (this.gold ? TICK_W : 0) + 16;
    this.t = 0;
  }
}
