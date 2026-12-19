import { playSong } from '../audio';
import { SHIRES } from '../content/shires';
import { flags } from '../debug/flags';
import type { Renderer } from '../gfx/renderer';
import { getSave, type SaveData } from '../meta';
import type { ShireId } from '../sim/types';
import { kit, MenuScene, sfx, type MenuItem } from '../ui';
import { drawHeader, freshSeed, MARGIN, pageTop, plainButton } from './common';
import { flow } from './flow';
import {
  newestShire,
  shirePage,
  SHIRES_PER_PAGE,
  wyrdBanner,
  type ShirePage,
  type ShireRow,
  type WyrdBanner,
} from './models';
import { drawThumb, mapColors, thumbSize } from './thumb';

export const BANNER_W = 216;
export const BANNER_H = 56;
const BANNER_STEP = BANNER_H + 2;
const LIST_Y = 36;
/** Under the list, one row: BACK, and the slim WYRDMARK banner beside it. */
const FOOT_Y = LIST_Y + SHIRES_PER_PAGE * BANNER_STEP + 1;
const FOOT_H = 32;
const BACK_W = 54;
/** Page buttons sit either side of the heading, clear of the page's red rule. */
const PAGE_W = 32;
const PAGE_H = 24;
/** Screen px per plot in a banner's thumbnail, and in the slim banner's. */
const PLOT = 3;
const WYRD_PLOT = 2;
export const WYRD_ID = 'wyrdmark';

/** A shire's map as one colour per plot, row by row; washed out for a locked shire. */
export function thumbColors(id: ShireId, locked: boolean): string[] {
  return mapColors(SHIRES[id].map, locked);
}

/**
 * The shire map: ten banners on two pages of five, and the Wyrdmark under them. Tap an
 * open one to rule there.
 */
export class ShireScene extends MenuScene {
  private top = 0;
  private view: ShirePage | null = null;
  private thumbs: string[][] = [];
  private wyrd: WyrdBanner | null = null;
  private wyrdThumb: string[] | null = null;
  private leaving = false;
  /** Which locked banner was just tapped, and for how long its reason stays red. */
  private denied = '';
  private deniedT = 0;

  /** `save` pins the screen to a crafted save and `page` to one of its pages (the gallery). */
  constructor(
    private readonly save?: Readonly<SaveData>,
    private readonly page?: number,
  ) {
    super();
  }

  override enter(): void {
    playSong('theme');
    const save = this.save ?? getSave();
    const newest = newestShire(save);
    this.show(this.page ?? Math.floor(newest / SHIRES_PER_PAGE));
    const w = wyrdBanner(save);
    this.wyrd = w;
    this.wyrdThumb = w.map ? mapColors(w.map) : null;
    // Enter on a fresh screen rules the newest shire.
    this.focusFirst = this.view?.rows[newest % SHIRES_PER_PAGE]?.id ?? '';
  }

  private focusFirst = '';

  private show(page: number): void {
    const view = shirePage(this.save ?? getSave(), page);
    this.view = view;
    this.thumbs = view.rows.map((row) => thumbColors(row.id, row.locked));
    this.relayout();
  }

  protected layout(w: number, h: number): void {
    this.top = pageTop(h);
    const view = this.view;
    if (!view) return;
    const x = (w - BANNER_W) / 2;
    const items = view.rows.map((row, i) =>
      this.button(row.id, x, this.top + LIST_Y + i * BANNER_STEP, BANNER_W, BANNER_H),
    );
    const fy = this.top + FOOT_Y;
    items.push(this.button(WYRD_ID, x + BACK_W + 2, fy, BANNER_W - BACK_W - 2, FOOT_H));
    items.push(this.button('prev', MARGIN + 4, this.top + 10, PAGE_W, PAGE_H));
    items.push(this.button('next', w - MARGIN - 4 - PAGE_W, this.top + 10, PAGE_W, PAGE_H));
    items.push(this.button('back', x, fy, BACK_W, FOOT_H));
    this.menu.setItems(items, this.focusFirst || this.menu.focused?.id);
    this.focusFirst = '';
  }

  protected override tick(dt: number): void {
    this.deniedT = Math.max(0, this.deniedT - dt);
  }

  private turn(by: number): void {
    const view = this.view;
    if (!view || this.leaving) return;
    const next = view.page + by;
    if (next < 0 || next >= view.pages) {
      sfx('ui_back');
      return;
    }
    sfx('ui_confirm');
    // A key that turned the page from a banner lands on the banner in the same place.
    const at = view.rows.findIndex((row) => this.focused(row.id));
    this.show(next);
    if (at >= 0) this.focusFirst = this.view?.rows[at]?.id ?? '';
  }

  private deny(id: string): void {
    sfx('ui_back');
    this.denied = id;
    this.deniedT = 1.2;
  }

  protected activate(it: MenuItem): void {
    if (this.leaving) return;
    if (it.id === 'back') {
      this.back();
      return;
    }
    if (it.id === 'prev' || it.id === 'next') {
      this.turn(it.id === 'prev' ? -1 : 1);
      return;
    }
    if (it.id === WYRD_ID) {
      if (this.wyrd?.locked !== false) {
        this.deny(WYRD_ID);
        return;
      }
      sfx('ui_confirm');
      this.leaving = true;
      this.later(() => flow.wyrd());
      return;
    }
    const row = this.view?.rows.find((s) => s.id === it.id);
    if (!row) return;
    if (row.locked) {
      this.deny(row.id);
      return;
    }
    sfx('ui_confirm');
    this.leaving = true;
    this.later(() => flow.launch({ shire: row.id, seed: flags.seed ?? freshSeed() }));
  }

  /** Left and right turn the page from anywhere but the page buttons themselves. */
  protected override nav(dx: number, dy: number): void {
    if (dx !== 0 && dy === 0 && !this.focused('prev') && !this.focused('next')) this.turn(dx);
    else super.nav(dx, dy);
  }

  protected override back(): void {
    if (this.leaving) return;
    this.leaving = true;
    sfx('ui_back');
    this.later(() => flow.title());
  }

  protected draw(r: Renderer): void {
    const view = this.view;
    if (!view) return;
    drawHeader(r, `SHIRES ${view.label}`, this.top);
    for (const it of this.menu.items) {
      const i = view.rows.findIndex((row) => row.id === it.id);
      if (i >= 0) this.drawBanner(r, it, view.rows[i] as ShireRow, this.thumbs[i] as string[]);
      else if (it.id === WYRD_ID) this.drawWyrd(r, it);
      else if (it.id === 'prev') {
        plainButton(r, it, '', this.focused('prev'), this.pressed('prev'), !view.hasPrev);
        this.arrow(r, it, '←', view.hasPrev);
      } else if (it.id === 'next') {
        plainButton(r, it, '', this.focused('next'), this.pressed('next'), !view.hasNext);
        this.arrow(r, it, '→', view.hasNext);
      } else plainButton(r, it, 'BACK', this.focused('back'), this.pressed('back'));
    }
  }

  private arrow(r: Renderer, it: MenuItem, glyph: string, live: boolean): void {
    const dy = this.pressed(it.id) && live ? 1 : 0;
    kit.text(
      r,
      glyph,
      it.x + it.w / 2,
      it.y + Math.floor((it.h - 9) / 2) + dy,
      live ? kit.INK_TEXT : kit.INK_FAINT,
      'center',
    );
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

    drawThumb(r, thumb, x + 8, y + 8, PLOT, row.locked);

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
      kit.text(r, row.best, lx, y + 37, row.ruled && !focused ? kit.GOLD_TEXT : soft);
    }
  }

  private drawWyrd(r: Renderer, it: MenuItem): void {
    const b = this.wyrd;
    if (!b) return;
    const focused = this.focused(it.id);
    const pressed = this.pressed(it.id) && !b.locked;
    kit.button(r, it, '', b.locked ? 'disabled' : focused ? 'primary' : 'normal', {
      pressed,
      focus: focused,
    });
    const x = it.x;
    const y = it.y + (pressed ? 1 : 0);
    if (b.locked) {
      const hot = this.denied === WYRD_ID && this.deniedT > 0;
      kit.text(r, 'WYRDMARK', x + 8, y + 5, kit.INK_FAINT);
      kit.icon(r, 'icon_lock', x + 8, y + 15);
      kit.text(r, b.lockText, x + 20, y + 16, hot ? kit.RED_TEXT : kit.INK_SOFT);
      return;
    }
    const size = thumbSize(WYRD_PLOT);
    const tx = x + 6;
    const ty = y + 2;
    if (this.wyrdThumb) drawThumb(r, this.wyrdThumb, tx, ty, WYRD_PLOT);
    else {
      // No land ruled yet: an unknown one.
      r.rect(tx, ty, size.w, size.h, kit.INK_TEXT);
      r.rect(tx + 1, ty + 1, size.w - 2, size.h - 2, kit.BAR_BACK);
      kit.text(r, '?', tx + size.w / 2, ty + Math.floor((size.h - 8) / 2), kit.GOLD_TEXT, 'center');
    }
    const lx = tx + size.w + 6;
    kit.text(r, 'WYRDMARK', lx, y + 5, kit.INK_TEXT);
    kit.text(r, b.depthText, x + it.w - 8, y + 5, focused ? kit.INK_TEXT : kit.GOLD_TEXT, 'right');
    kit.text(r, b.line, lx, y + 16, kit.INK_SOFT);
  }
}
