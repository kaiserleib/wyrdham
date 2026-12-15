import { playSong } from '../audio';
import { SHIRES } from '../content/shires';
import { flags } from '../debug/flags';
import { FOREST, GOLDLEAF, INK, MEADOW, mix, ROCK, VELLUM, WATER } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import { getSave, type SaveData } from '../meta';
import { MAP_COLS, MAP_ROWS, SHIRE_IDS, type ShireId } from '../sim/types';
import { kit, MenuScene, sfx, type MenuItem } from '../ui';
import { BTN_H, drawHeader, freshSeed, MARGIN, pageTop, plainButton } from './common';
import { flow } from './flow';
import { shireRows, type ShireRow } from './models';

export const BANNER_W = 216;
export const BANNER_H = 56;
const BANNER_STEP = BANNER_H + 2;
/** Screen px per plot in a banner's thumbnail. */
const PLOT = 3;

function plotColor(ch: string): string {
  switch (ch) {
    case 'f':
    case 'D':
      return FOREST.base;
    case '~':
    case 'L':
      return WATER.base;
    case '^':
    case 'C':
      return ROCK.base;
    case 'H':
      return GOLDLEAF.base;
    default:
      return MEADOW.base;
  }
}

/** A shire's map as one colour per plot, row by row; washed out for a locked shire. */
export function thumbColors(id: ShireId, locked: boolean): string[] {
  const out: string[] = [];
  for (const row of SHIRES[id].map) {
    for (let x = 0; x < MAP_COLS; x++) {
      const c = plotColor(row.charAt(x));
      out.push(locked ? mix(c, VELLUM.shade, 0.7) : c);
    }
  }
  return out;
}

/** The shire map: five banners in a column. Tap an open one to rule there. */
export class ShireScene extends MenuScene {
  private top = 0;
  private rows: ShireRow[] = [];
  private thumbs: string[][] = [];
  private leaving = false;
  /** Which locked banner was just tapped, and for how long its reason stays red. */
  private denied = '';
  private deniedT = 0;

  constructor(private readonly save?: Readonly<SaveData>) {
    super();
  }

  override enter(): void {
    playSong('theme');
    this.rows = shireRows(this.save ?? getSave());
    this.thumbs = this.rows.map((row) => thumbColors(row.id, row.locked));
  }

  protected layout(w: number, h: number): void {
    this.top = pageTop(h);
    const x = (w - BANNER_W) / 2;
    const items = SHIRE_IDS.map((id, i) =>
      this.button(id, x, this.top + 38 + i * BANNER_STEP, BANNER_W, BANNER_H),
    );
    items.push(this.button('back', MARGIN * 2, this.top + 334, w - MARGIN * 4, BTN_H));
    this.menu.setItems(items);
  }

  protected override tick(dt: number): void {
    this.deniedT = Math.max(0, this.deniedT - dt);
  }

  protected activate(it: MenuItem): void {
    if (this.leaving) return;
    if (it.id === 'back') {
      this.back();
      return;
    }
    const row = this.rows.find((s) => s.id === it.id);
    if (!row) return;
    if (row.locked) {
      sfx('ui_back');
      this.denied = row.id;
      this.deniedT = 1.2;
      return;
    }
    sfx('ui_confirm');
    this.leaving = true;
    this.later(() => flow.launch({ shire: row.id, seed: flags.seed ?? freshSeed() }));
  }

  protected override back(): void {
    if (this.leaving) return;
    this.leaving = true;
    sfx('ui_back');
    this.later(() => flow.title());
  }

  protected draw(r: Renderer): void {
    drawHeader(r, 'SHIRES', this.top);
    for (let i = 0; i < this.rows.length; i++) {
      const it = this.menu.items[i];
      if (it) this.drawBanner(r, it, this.rows[i] as ShireRow, this.thumbs[i] as string[]);
    }
    const back = this.menu.items[this.rows.length];
    if (back) plainButton(r, back, 'BACK', this.focused('back'), this.pressed('back'));
  }

  private drawBanner(r: Renderer, it: MenuItem, row: ShireRow, thumb: string[]): void {
    const focused = this.focused(it.id);
    const pressed = this.pressed(it.id) && !row.locked;
    kit.button(r, it, '', row.locked ? 'disabled' : focused ? 'primary' : 'normal', {
      pressed,
      focus: focused,
    });
    const x = it.x;
    const y = it.y + (pressed ? 1 : 0);
    const ink = row.locked ? kit.INK_FAINT : kit.INK_TEXT;
    const soft = row.locked ? kit.INK_FAINT : kit.INK_SOFT;

    const tx = x + 8;
    const ty = y + 8;
    r.rect(tx, ty, MAP_COLS * PLOT + 2, MAP_ROWS * PLOT + 2, row.locked ? kit.INK_FAINT : INK);
    for (let p = 0; p < thumb.length; p++) {
      const px = tx + 1 + (p % MAP_COLS) * PLOT;
      const py = ty + 1 + Math.floor(p / MAP_COLS) * PLOT;
      r.rect(px, py, PLOT, PLOT, thumb[p] as string);
    }

    const lx = x + 47;
    kit.text(r, row.name.toUpperCase(), lx, y + 8, ink);
    kit.icon(r, `icon_torc_${row.torc}`, x + it.w - 8 - 15, y + 5, row.locked ? 0.4 : 1);
    for (let l = 0; l < row.blurb.length && l < 2; l++) {
      kit.text(r, row.blurb[l] as string, lx, y + 21 + l * 10, soft);
    }
    if (row.locked) {
      const hot = this.denied === row.id && this.deniedT > 0;
      kit.icon(r, 'icon_lock', lx, y + 36);
      kit.text(r, row.lockText, lx + 12, y + 37, hot ? kit.RED_TEXT : kit.INK_SOFT);
    } else {
      kit.text(r, row.best, lx, y + 37, row.ruled ? kit.GOLD_TEXT : soft);
    }
  }
}
