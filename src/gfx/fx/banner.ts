import { GOLDLEAF, MADDER, VELLUM } from '../palette';
import type { Renderer, TextOpts } from '../renderer';
import { MAP_H, MAP_Y, WORLD_W } from '../../sim/types';

export const BANNER_TIME = 2;
const BANNER_IN = 0.15;
const BANNER_OUT = 0.2;
export const BANNER_H = 44;
/** Across the middle of the map. */
export const BANNER_Y = MAP_Y + (MAP_H - BANNER_H) / 2;
const TITLE: TextOpts = { font: 'ui', color: VELLUM.light, align: 'center', scale: 2 };
const SUBTITLE: TextOpts = { font: 'ui', color: GOLDLEAF.light, align: 'center' };

/**
 * The terror's banner: a madder band across the map with its name in big light letters.
 * Only drawn, never hit-tested: taps go straight through it.
 */
export class Banner {
  title = '';
  subtitle = '';
  private t = BANNER_TIME;

  get visible(): boolean {
    return this.t < BANNER_TIME;
  }

  show(title: string, subtitle: string): void {
    this.title = title;
    this.subtitle = subtitle;
    this.t = 0;
  }

  update(dt: number): void {
    if (this.t < BANNER_TIME) this.t += dt;
  }

  draw(r: Renderer): void {
    if (!this.visible) return;
    // The band opens from its middle line and shuts the same way.
    let k = 1;
    if (this.t < BANNER_IN) k = this.t / BANNER_IN;
    else if (this.t > BANNER_TIME - BANNER_OUT) k = (BANNER_TIME - this.t) / BANNER_OUT;
    const h = Math.round((BANNER_H * k) / 2) * 2;
    if (h < 4) return;
    const y = BANNER_Y + (BANNER_H - h) / 2;
    r.rect(0, y, WORLD_W, h, MADDER.base);
    r.rect(0, y, WORLD_W, 1, MADDER.outline);
    r.rect(0, y + 1, WORLD_W, 1, GOLDLEAF.base);
    r.rect(0, y + 2, WORLD_W, 1, MADDER.dark);
    r.rect(0, y + h - 3, WORLD_W, 1, MADDER.dark);
    r.rect(0, y + h - 2, WORLD_W, 1, GOLDLEAF.base);
    r.rect(0, y + h - 1, WORLD_W, 1, MADDER.outline);
    if (k < 1) return;
    r.text(this.title, WORLD_W / 2, BANNER_Y + 7, TITLE);
    if (this.subtitle) r.text(this.subtitle, WORLD_W / 2, BANNER_Y + 29, SUBTITLE);
  }

  clear(): void {
    this.t = BANNER_TIME;
    this.title = '';
    this.subtitle = '';
  }
}
