import { measure } from '../gfx/font';
import type { Renderer } from '../gfx/renderer';
import { getSave, type SaveData } from '../meta';
import { kit, MenuScene, sfx, type MenuItem } from '../ui';
import { BTN_H, drawHeader, MARGIN, pageTop, plainButton } from './common';
import { flow } from './flow';
import { heirloomList, type HeirloomList } from './models';

const ROW_H = 46;

/** The five heirlooms: what each gives, and how many torc points it wants. */
export class HeirloomsScene extends MenuScene {
  private top = 0;
  private list: HeirloomList | null = null;
  private leaving = false;

  constructor(private readonly save?: Readonly<SaveData>) {
    super();
  }

  override enter(): void {
    this.list = heirloomList(this.save ?? getSave());
  }

  protected layout(w: number, h: number): void {
    this.top = pageTop(h);
    this.menu.setItems([this.button('back', MARGIN * 2, this.top + 334, w - MARGIN * 4, BTN_H)]);
  }

  protected activate(_it: MenuItem): void {
    this.back();
  }

  protected override back(): void {
    if (this.leaving) return;
    this.leaving = true;
    sfx('ui_back');
    this.later(() => flow.title());
  }

  protected draw(r: Renderer): void {
    const list = this.list;
    if (!list) return;
    const w = r.width;
    drawHeader(r, 'HEIRLOOMS', this.top);
    const pw = 15 + 2 + measure(list.pointsText);
    kit.iconText(r, 'icon_torc_3', list.pointsText, Math.floor((w - pw) / 2), this.top + 40);
    const x = MARGIN + 6;
    const right = w - MARGIN - 6;
    for (let i = 0; i < list.rows.length; i++) {
      const row = list.rows[i]!;
      const y = this.top + 68 + i * ROW_H;
      kit.rule(r, x, y - 8, right - x);
      kit.icon(r, `icon_heirloom_${row.id}`, x, y + 2, row.owned ? 1 : 0.35);
      kit.text(r, row.name, x + 21, y, row.owned ? kit.INK_TEXT : kit.INK_SOFT);
      for (let l = 0; l < row.gift.length && l < 2; l++) {
        kit.text(r, row.gift[l] as string, x + 21, y + 11 + l * 10, kit.INK_SOFT);
      }
      kit.text(r, row.status, right, y, row.owned ? kit.GREEN_TEXT : kit.INK_FAINT, 'right');
    }
    const back = this.menu.items[0];
    if (back) plainButton(r, back, 'BACK', this.focused('back'), this.pressed('back'));
  }
}
