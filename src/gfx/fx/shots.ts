import type { Renderer, SpriteOpts } from '../renderer';

export const SHOT_CAPACITY = 24;
/** An arrow is on screen this long (art direction: 0.12 s). */
export const ARROW_TIME = 0.12;
const FROST_TIME = 0.36;
const FROST_GAP = 12;
const FROST_STAGGER = 0.03;
const FROST_MAX = 8;

const ARROW = 0;
const FROST = 1;
const opt: SpriteOpts = { rot: 0, frame: 0 };

/**
 * Arrows flying along their shot line and frost puffs strung along a breath. A fixed
 * ring: when it is full the oldest gives way.
 */
export class Shots {
  readonly kind = new Uint8Array(SHOT_CAPACITY);
  readonly x0 = new Float32Array(SHOT_CAPACITY);
  readonly y0 = new Float32Array(SHOT_CAPACITY);
  readonly x1 = new Float32Array(SHOT_CAPACITY);
  readonly y1 = new Float32Array(SHOT_CAPACITY);
  /** Age in seconds; negative while a staggered puff waits its turn. */
  readonly t = new Float32Array(SHOT_CAPACITY);
  readonly ttl = new Float32Array(SHOT_CAPACITY);
  private next = 0;

  get count(): number {
    let n = 0;
    for (let i = 0; i < SHOT_CAPACITY; i++) if ((this.ttl[i] as number) > 0) n++;
    return n;
  }

  arrow(x0: number, y0: number, x1: number, y1: number): void {
    this.put(ARROW, x0, y0, x1, y1, 0, ARROW_TIME);
  }

  /** Puffs every 12 px from the mouth to the target, each a moment after the last. */
  frost(x0: number, y0: number, x1: number, y1: number): void {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(2, Math.min(FROST_MAX, Math.round(len / FROST_GAP)));
    for (let i = 0; i < n; i++) {
      const k = (i + 1) / n;
      const x = x0 + (x1 - x0) * k;
      const y = y0 + (y1 - y0) * k;
      this.put(FROST, x, y, x, y, -i * FROST_STAGGER, FROST_TIME);
    }
  }

  update(dt: number): void {
    for (let i = 0; i < SHOT_CAPACITY; i++) {
      const ttl = this.ttl[i] as number;
      if (ttl <= 0) continue;
      const t = (this.t[i] as number) + dt;
      this.t[i] = t;
      if (t >= ttl) this.ttl[i] = 0;
    }
  }

  draw(r: Renderer): void {
    for (let i = 0; i < SHOT_CAPACITY; i++) {
      const ttl = this.ttl[i] as number;
      const t = this.t[i] as number;
      if (ttl <= 0 || t < 0) continue;
      const k = t / ttl;
      const x0 = this.x0[i] as number;
      const y0 = this.y0[i] as number;
      if (this.kind[i] === ARROW) {
        const dx = (this.x1[i] as number) - x0;
        const dy = (this.y1[i] as number) - y0;
        opt.rot = Math.atan2(dy, dx);
        opt.frame = 0;
        r.sprite('fx_arrow', x0 + dx * k, y0 + dy * k, opt);
      } else {
        opt.rot = 0;
        opt.frame = Math.min(2, (k * 3) | 0);
        r.sprite('fx_frost', x0, y0 - k * 3, opt);
      }
    }
  }

  clear(): void {
    this.ttl.fill(0);
  }

  private put(
    kind: number,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    t: number,
    ttl: number,
  ): void {
    const i = this.next;
    this.next = (i + 1) % SHOT_CAPACITY;
    this.kind[i] = kind;
    this.x0[i] = x0;
    this.y0[i] = y0;
    this.x1[i] = x1;
    this.y1[i] = y1;
    this.t[i] = t;
    this.ttl[i] = ttl;
  }
}
