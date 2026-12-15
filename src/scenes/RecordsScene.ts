import type { Renderer } from '../gfx/renderer';
import { getSave, type HeroRecord, type SaveData } from '../meta';
import { kit, MenuScene, sfx, type MenuItem } from '../ui';
import { BTN_H, drawHeader, MARGIN, pageTop, plainButton } from './common';
import { flow } from './flow';
import { recordsPage, type RecordsPage } from './models';

const ROW_H = 30;

/** The hall of records: every hero who reached level three, newest first, a page at a time. */
export class RecordsScene extends MenuScene {
  private top = 0;
  private records: readonly HeroRecord[] = [];
  private page: RecordsPage = recordsPage([], 0);
  private leaving = false;

  constructor(private readonly save?: Readonly<SaveData>) {
    super();
  }

  override enter(): void {
    this.records = (this.save ?? getSave()).progress.records;
    this.page = recordsPage(this.records, 0);
  }

  protected layout(w: number, h: number): void {
    this.top = pageTop(h);
    const items: MenuItem[] = [];
    const y = this.top + 296;
    if (this.page.pages > 1) {
      items.push(this.button('prev', MARGIN * 2, y, 72, BTN_H));
      items.push(this.button('next', w - MARGIN * 2 - 72, y, 72, BTN_H));
    }
    items.push(this.button('back', MARGIN * 2, this.top + 334, w - MARGIN * 4, BTN_H));
    this.menu.setItems(items, this.menu.focused?.id ?? 'back');
  }

  private turn(by: number): void {
    const next = recordsPage(this.records, this.page.page + by);
    if (next.page === this.page.page) return;
    sfx('ui_confirm');
    this.page = next;
  }

  protected activate(it: MenuItem): void {
    if (it.id === 'prev') this.turn(-1);
    else if (it.id === 'next') this.turn(1);
    else this.back();
  }

  protected override back(): void {
    if (this.leaving) return;
    this.leaving = true;
    sfx('ui_back');
    this.later(() => flow.title());
  }

  protected draw(r: Renderer): void {
    const w = r.width;
    const p = this.page;
    drawHeader(r, 'RECORDS', this.top);
    const x = MARGIN + 6;
    const right = w - MARGIN - 6;
    for (let i = 0; i < p.empty.length; i++) {
      kit.text(r, p.empty[i] as string, w / 2, this.top + 140 + i * 12, kit.INK_SOFT, 'center');
    }
    for (let i = 0; i < p.rows.length; i++) {
      const row = p.rows[i]!;
      const y = this.top + 46 + i * ROW_H;
      if (i > 0) r.rect(x, y - 5, right - x, 1, kit.PANEL_LINE);
      kit.text(r, row.name, x, y);
      kit.text(r, row.kills, right, y, kit.GOLD_TEXT, 'right');
      kit.text(r, row.detail, x, y + 11, kit.INK_SOFT);
    }
    for (const it of this.menu.items) {
      if (it.id === 'prev') {
        plainButton(r, it, 'PREV', this.focused('prev'), this.pressed('prev'), !p.hasPrev);
      } else if (it.id === 'next') {
        plainButton(r, it, 'NEXT', this.focused('next'), this.pressed('next'), !p.hasNext);
      } else {
        plainButton(r, it, 'BACK', this.focused('back'), this.pressed('back'));
      }
    }
    if (p.label) kit.text(r, p.label, w / 2, this.top + 296 + 10, kit.INK_SOFT, 'center');
  }
}
