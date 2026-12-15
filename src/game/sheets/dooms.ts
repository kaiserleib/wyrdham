// The Dooms sheet: four decrees, one tap each.
import { DOOMS } from '../../content/moot';
import { measure } from '../../gfx/font';
import type { Renderer } from '../../gfx/renderer';
import { canDoom, doomSilver } from '../../sim/queries';
import { DOOM_IDS, type DoomId } from '../../sim/types';
import { issue, type World } from '../../sim/world';
import { kit, type Sheet, type SheetButton } from '../../ui';

export const DOOMS_ID = 'dooms';
export const DOOMS_H = 202;
const ROW_X = 12;
const ROW_Y = 22;
const ROW_W = 216;
const ROW_H = 40;
const ROW_GAP = 4;

interface Row {
  id: DoomId;
  icon: string;
  /** "READY IN 2 SEASONS", or '' when it can be proclaimed (cost allowing). */
  wait: string;
  cost: string;
  costIcon: string;
  /** The stores can't cover it. */
  short: boolean;
}

export interface DoomsSheet {
  sheet: Sheet;
  /** Reads the town and opens. `open` is how the sheet reaches its host. */
  refresh(): void;
}

export function createDoomsSheet(w: World, close: () => void): DoomsSheet {
  const rows: Row[] = DOOM_IDS.map((id) => ({
    id,
    icon: `icon_doom_${id}`,
    wait: '',
    cost: '',
    costIcon: '',
    short: false,
  }));
  const buttons: SheetButton[] = DOOM_IDS.map((id, i) => ({
    id,
    x: ROW_X,
    y: ROW_Y + i * (ROW_H + ROW_GAP),
    w: ROW_W,
    h: ROW_H,
    label: '',
    state: 'normal',
  }));

  function refresh(): void {
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i] as Row;
      const def = DOOMS[row.id];
      const left = w.moot.cooldown[row.id];
      const silver = doomSilver(w, row.id);
      const food = def.food ?? 0;
      row.wait = left > 0 ? `READY IN ${left} SEASON${left === 1 ? '' : 'S'}` : '';
      // No doom costs both: show whichever it asks.
      row.cost = silver > 0 ? String(silver) : food > 0 ? String(food) : 'FREE';
      row.costIcon = silver > 0 ? 'icon_silver' : food > 0 ? 'icon_food' : '';
      row.short = w.town.food < food || w.town.silver < silver;
      // Dimmed, not dead: a tap on a doom that can't be proclaimed still says no.
      (buttons[i] as SheetButton).dim = canDoom(w, row.id) !== null;
    }
  }

  function draw(r: Renderer, top: number): void {
    kit.text(r, 'DOOMS', ROW_X, top + 8);
    kit.text(r, 'Tap one to proclaim it.', ROW_X + 44, top + 8, kit.INK_SOFT);
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i] as Row;
      const b = buttons[i] as SheetButton;
      const def = DOOMS[row.id];
      const off = b.dim === true;
      const x = b.x;
      const y = top + b.y;
      const right = x + b.w - 7;
      kit.icon(r, row.icon, x + 5, y + 4, off ? 0.45 : 1);
      kit.text(r, def.name, x + 23, y + 5, off ? kit.INK_FAINT : kit.INK_TEXT);
      if (row.wait) {
        kit.text(r, row.wait, right, y + 5, kit.RED_TEXT, 'right');
      } else {
        const color = row.short ? kit.RED_TEXT : kit.INK_TEXT;
        kit.text(r, row.cost, right, y + 5, color, 'right');
        if (row.costIcon) kit.icon(r, row.costIcon, right - measure(row.cost) - 11, y + 4);
      }
      const soft = off ? kit.INK_FAINT : kit.INK_SOFT;
      kit.text(r, def.desc[0], x + 23, y + 16, soft);
      kit.text(r, def.desc[1], x + 23, y + 26, soft);
    }
  }

  const sheet: Sheet = {
    id: DOOMS_ID,
    height: DOOMS_H,
    buttons,
    draw,
    onButton(id) {
      if (canDoom(w, id as DoomId) !== null) {
        w.events.emit('sfx', { id: 'reject' });
        return;
      }
      issue(w, { type: 'doom', id: id as DoomId });
      close();
    },
  };
  return { sheet, refresh };
}
