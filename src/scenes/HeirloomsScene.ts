import { GOLDLEAF } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import { getSave, toggleHeirloom, type SaveData } from '../meta';
import { HEIRLOOM_IDS, type HeirloomId } from '../sim/types';
import { kit, MenuScene, sfx, type MenuItem } from '../ui';
import { BTN_H, drawHeader, MARGIN, pageTop, plainButton } from './common';
import { flow } from './flow';
import { heirloomList, type HeirloomList, type HeirloomRow } from './models';

const ROW_H = 28;
const LIST_Y = 50;
const BACK_Y = LIST_Y + HEIRLOOM_IDS.length * ROW_H + 4;
/** How long the counter stays red after a tap the loadout refused. */
const REFUSED_TIME = 0.9;

/**
 * The loadout: ten heirlooms, what each gives, how many torc points it wants, and which
 * the next reign carries. Tap an owned one to take it or leave it.
 */
export class HeirloomsScene extends MenuScene {
  private top = 0;
  private list: HeirloomList | null = null;
  private leaving = false;
  private refusedT = 0;

  /** `save` pins the screen to a crafted save (the gallery): it shows, and taps change nothing. */
  constructor(private readonly save?: Readonly<SaveData>) {
    super();
  }

  override enter(): void {
    this.list = heirloomList(this.save ?? getSave());
  }

  protected layout(w: number, h: number): void {
    this.top = pageTop(h);
    const x = MARGIN;
    const items = HEIRLOOM_IDS.map((id, i) =>
      this.button(id, x, this.top + LIST_Y + i * ROW_H, w - MARGIN * 2, ROW_H - 1),
    );
    items.push(this.button('back', MARGIN * 2, this.top + BACK_Y, w - MARGIN * 4, BTN_H));
    this.menu.setItems(items, this.menu.focused?.id ?? 'back');
  }

  protected override tick(dt: number): void {
    this.refusedT = Math.max(0, this.refusedT - dt);
  }

  protected activate(it: MenuItem): void {
    if (it.id === 'back') {
      this.back();
      return;
    }
    if (this.leaving || this.save) return;
    if (toggleHeirloom(it.id as HeirloomId)) {
      sfx('ui_confirm');
      this.list = heirloomList(getSave());
    } else {
      // Not owned yet, or every slot is spoken for.
      sfx('ui_back');
      this.refusedT = REFUSED_TIME;
    }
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
    kit.iconText(r, 'icon_torc_3', list.pointsText, MARGIN + 2, this.top + 33);
    const refused = this.refusedT > 0;
    kit.text(
      r,
      list.takenText,
      w - MARGIN - 4,
      this.top + 34,
      refused ? kit.RED_TEXT : list.taken >= list.slots ? kit.GOLD_TEXT : kit.INK_TEXT,
      'right',
    );
    for (const it of this.menu.items) {
      const row = list.rows.find((x) => x.id === it.id);
      if (row) this.drawRow(r, it, row);
      else plainButton(r, it, 'BACK', this.focused('back'), this.pressed('back'));
    }
  }

  private drawRow(r: Renderer, it: MenuItem, row: HeirloomRow): void {
    const focused = this.focused(it.id);
    const pressed = this.pressed(it.id) && row.owned;
    kit.button(r, it, '', !row.owned ? 'disabled' : row.taken ? 'primary' : 'normal', {
      pressed,
      focus: focused,
    });
    const x = it.x + 6;
    const y = it.y + 4 + (pressed ? 1 : 0);
    const right = it.x + it.w - 7;
    kit.icon(r, `icon_heirloom_${row.id}`, x, y + 2, row.owned ? 1 : 0.35);
    kit.text(r, row.name, x + 20, y, row.owned ? kit.INK_TEXT : kit.INK_SOFT);
    const gift = row.taken ? GOLDLEAF.outline : row.owned ? kit.INK_SOFT : kit.INK_FAINT;
    kit.text(r, row.gift[0] ?? '', x + 20, y + 10, gift);
    if (row.taken) {
      kit.text(r, row.status, right - 11, y, kit.INK_TEXT, 'right');
      kit.icon(r, 'icon_tick', right - 9, y - 1);
    } else {
      kit.text(r, row.status, right, y, row.owned ? kit.INK_SOFT : kit.INK_FAINT, 'right');
    }
  }
}
