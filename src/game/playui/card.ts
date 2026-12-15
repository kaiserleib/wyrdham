// The building card: what stands on a plot, how it is doing, and RAZE.
import { BUILDINGS } from '../../content/buildings';
import { ECON, HOUSES } from '../../content/economy';
import { MADDER, MEADOW } from '../../gfx/palette';
import type { Renderer } from '../../gfx/renderer';
import type { Building } from '../../sim/types';
import { issue, type World } from '../../sim/world';
import { kit, type Sheet, type SheetButton } from '../../ui';
import { houseNeeds, houseStatus, type HouseNeeds } from '../folk';
import { viewOf } from '../view';
import { statusLine } from '../works';
import type { PlayState } from './state';

export const CARD_ID = 'building';
export const RAZE_ID = 'raze';
export const CARD_H = 110;
/** Clear of the corner knot. */
const TEXT_X = 12;

export interface Card {
  sheet: Sheet;
  open(b: Building): void;
  /** True once RAZE has been tapped once and is asking. */
  readonly asking: boolean;
}

const NEED_LABELS = ['FOOD', 'WELL', 'ALE', 'MINSTER'] as const;
const NEED_KEYS = ['fed', 'well', 'ale', 'minster'] as const;
const NEED_W = [42, 42, 37, 56] as const;

export function createCard(w: World, st: PlayState): Card {
  const raze: SheetButton = {
    id: RAZE_ID,
    x: 162,
    y: 70,
    w: 72,
    h: 34,
    label: 'RAZE',
    sub: '',
    state: 'normal',
  };
  const withRaze = [raze];
  const none: SheetButton[] = [];

  let b: Building | null = null;
  let name = '';
  let status = '';
  let hp = '';
  let needs: HouseNeeds | null = null;
  let asking = false;
  let refund = '';

  function draw(r: Renderer, top: number): void {
    if (!b) return;
    kit.text(r, name, TEXT_X, top + 8);
    kit.text(r, status, TEXT_X, top + 20);
    let y = top + 33;
    if (hp) {
      kit.text(r, 'HURT', TEXT_X, y, kit.RED_TEXT);
      kit.bar(r, TEXT_X + 26, y, 90, 7, b.hp / b.maxHp, MADDER.base);
      kit.text(r, hp, TEXT_X + 120, y, kit.INK_SOFT);
      y += 13;
    }
    if (needs) {
      let x = TEXT_X;
      for (let i = 0; i < NEED_KEYS.length; i++) {
        const ok = needs[NEED_KEYS[i] as keyof HouseNeeds];
        kit.icon(r, ok ? 'icon_tick' : 'icon_cross', x, y - 1);
        kit.text(r, NEED_LABELS[i] as string, x + 11, y, ok ? MEADOW.dark : kit.RED_TEXT);
        x += NEED_W[i] as number;
      }
    } else {
      const def = BUILDINGS[b.kind];
      kit.text(r, def.desc[0], TEXT_X, y, kit.INK_SOFT);
      kit.text(r, def.desc[1], TEXT_X, y + 10, kit.INK_SOFT);
    }
    if (b.kind !== 'hall') {
      kit.text(r, asking ? 'Tear it down?' : refund, TEXT_X, top + raze.y + 13, kit.INK_SOFT);
    }
  }

  const sheet: Sheet = {
    id: CARD_ID,
    height: CARD_H,
    buttons: none,
    draw,
    onButton(id) {
      if (id !== RAZE_ID || !b) return;
      if (!asking) {
        // Asks once: the button turns red and the next tap does it.
        asking = true;
        raze.label = 'RAZE?';
        raze.sub = 'TAP AGAIN';
        raze.state = 'danger';
        return;
      }
      issue(w, { type: 'raze', tx: b.tx, ty: b.ty });
      st.host.close();
    },
  };

  return {
    sheet,
    open(building) {
      b = building;
      asking = false;
      raze.label = 'RAZE';
      raze.sub = '';
      raze.state = 'normal';
      const house = b.kind === 'cot';
      name =
        house && b.buildT <= 0 ? (HOUSES.names[b.level - 1] as string) : BUILDINGS[b.kind].name;
      status = house ? houseStatus(w, b) : statusLine(w, b);
      hp = b.hp < b.maxHp ? `${Math.ceil(b.hp)}/${b.maxHp}` : '';
      // All four, as the longhouse asks: the player sees what is still missing.
      needs = house && b.buildT <= 0 ? houseNeeds(w, b, 3) : null;
      const back = Math.floor(BUILDINGS[b.kind].wood * ECON.razeRefund);
      refund = back > 0 ? `Razing gives back ${back} wood.` : 'Razing gives nothing back.';
      sheet.buttons = b.kind === 'hall' ? none : withRaze;
      viewOf(w).preview = b.kind;
      st.host.open(sheet);
    },
    get asking() {
      return asking;
    },
  };
}
