// The build drawer: what to raise on an empty plot. The card on top explains the
// picked kind; the grid below is every kind the shire offers.
import { BUILDABLE, BUILDINGS } from '../../content/buildings';
import { COST_LINES, REJECT_LINES } from '../../content/lines';
import { SHIRES } from '../../content/shires';
import { measure } from '../../gfx/font';
import { GOLDLEAF } from '../../gfx/palette';
import type { Renderer } from '../../gfx/renderer';
import { tileTx, tileTy } from '../../sim/grid';
import { canBuild } from '../../sim/queries';
import type { BuildingKind, RejectReason } from '../../sim/types';
import { issue, type World } from '../../sim/world';
import { kit, SHEET_MAX_H, type Sheet, type SheetButton } from '../../ui';
import { viewOf } from '../view';
import { FLASH_SECONDS, type PlayState } from './state';
import { SHORT_NAMES, SILVER_TEXT, WOOD_TEXT } from './text';

export const DRAWER_ID = 'drawer';
export const RAISE_ID = 'raise';
const COLS = 3;
const BTN_W = 76;
const PITCH_X = 78;
const GRID_X = 4;
const RAISE_W = 72;
const RAISE_H = 34;
const RAISE_X = 162;
/** Clear of the corner knot. */
const TEXT_X = 12;

export interface Drawer {
  sheet: Sheet;
  /** Opens on a plot, with the last kind picked already on the card. */
  open(tile: number): void;
  /** The kind on the card, or null ("RAISE WHAT?"). */
  readonly picked: BuildingKind | null;
  /** Why the picked kind can't be raised here, or ''. */
  readonly reason: string;
}

/** Which store a `cost` rejection of `kind` is about. */
function shortOf(w: World, kind: BuildingKind): 'wood' | 'silver' {
  return w.town.wood < BUILDINGS[kind].wood ? 'wood' : 'silver';
}

function reasonText(w: World, kind: BuildingKind, reason: RejectReason | null): string {
  if (reason === null) return '';
  return reason === 'cost' ? COST_LINES[shortOf(w, kind)] : REJECT_LINES[reason];
}

/** Wood and silver with their icons; a store that is short is written in madder. */
function cost(
  r: Renderer,
  w: World,
  kind: BuildingKind,
  x: number,
  y: number,
  font: 'ui' | 'small',
  dim: boolean,
): number {
  const def = BUILDINGS[kind];
  const th = font === 'ui' ? 8 : 6;
  const ty = y + Math.floor((9 - th) / 2);
  const gap = font === 'ui' ? 6 : 4;
  if (def.wood > 0) {
    const s = WOOD_TEXT[kind];
    kit.icon(r, 'icon_wood', x, y, dim ? 0.4 : 1);
    const c = dim ? kit.INK_FAINT : w.town.wood < def.wood ? kit.RED_TEXT : kit.INK_TEXT;
    kit.text(r, s, x + 11, ty, c, 'left', font);
    x += 11 + measure(s, font) + gap;
  }
  if (def.silver > 0) {
    const s = SILVER_TEXT[kind];
    kit.icon(r, 'icon_silver', x, y, dim ? 0.4 : 1);
    const c = dim ? kit.INK_FAINT : w.town.silver < def.silver ? kit.RED_TEXT : kit.INK_TEXT;
    kit.text(r, s, x + 11, ty, c, 'left', font);
    x += 11 + measure(s, font) + gap;
  }
  return x;
}

export function createDrawer(w: World, st: PlayState): Drawer {
  const offered = SHIRES[w.run.shire].buildings;
  const kinds = BUILDABLE.filter((k) => offered.includes(k));
  const rows = Math.ceil(kinds.length / COLS);
  // Five rows only fit under the tallest sheet with the buttons stacked tight.
  const tight = rows > 4;
  const btnH = tight ? 28 : 30;
  const pitchY = tight ? 28 : 32;
  const gridY = tight ? 70 : 72;
  const height = Math.min(SHEET_MAX_H, gridY + rows * pitchY + (tight ? 0 : 4));
  const raiseY = gridY - RAISE_H - (tight ? 1 : 2);

  const reasons: (RejectReason | null)[] = kinds.map(() => null);
  const icons = kinds.map((k) => `icon_bld_${k}`);
  const kindButtons: SheetButton[] = kinds.map((k, i) => ({
    id: k,
    x: GRID_X + (i % COLS) * PITCH_X,
    y: gridY + Math.floor(i / COLS) * pitchY,
    w: BTN_W,
    h: btnH,
    // The face is drawn below (icon, name, cost with its own icons).
    label: '',
    state: 'normal',
    dim: false,
  }));
  const raise: SheetButton = {
    id: RAISE_ID,
    x: RAISE_X,
    y: raiseY,
    w: RAISE_W,
    h: RAISE_H,
    label: 'RAISE',
    state: 'disabled',
  };

  let tile = -1;
  let picked: BuildingKind | null = null;
  let reason = '';

  function refresh(): void {
    const tx = tileTx(tile);
    const ty = tileTy(tile);
    for (let i = 0; i < kinds.length; i++) {
      const why = canBuild(w, kinds[i] as BuildingKind, tx, ty);
      reasons[i] = why;
      (kindButtons[i] as SheetButton).dim = why !== null;
    }
    const at = picked === null ? -1 : kinds.indexOf(picked);
    const why = at < 0 ? null : (reasons[at] as RejectReason | null);
    reason = picked === null ? '' : reasonText(w, picked, why);
    raise.state = picked !== null && why === null ? 'primary' : 'disabled';
  }

  function pick(kind: BuildingKind): void {
    picked = kind;
    st.lastKind = kind;
    viewOf(w).preview = kind;
    refresh();
    const why = reasons[kinds.indexOf(kind)];
    if (why === 'cost') st.flash[shortOf(w, kind)] = FLASH_SECONDS;
    // By keyboard the highlight goes on to RAISE, so Enter Enter builds.
    if (st.host.focusId !== null) st.host.focusButton(RAISE_ID);
  }

  function face(r: Renderer, b: SheetButton, i: number, top: number): void {
    const kind = kinds[i] as BuildingKind;
    const dim = b.dim === true;
    const down = st.host.pressedId === b.id ? 1 : 0;
    const x = b.x;
    const y = top + b.y + down;
    if (kind === picked) {
      // The picked kind keeps a gold band inside its frame.
      const c = GOLDLEAF.base;
      r.rect(x + 1, y + 1, b.w - 2, 2, c);
      r.rect(x + 1, y + b.h - 5 - down, b.w - 2, 2, c);
      r.rect(x + 1, y + 1, 2, b.h - 4 - down, c);
      r.rect(x + b.w - 3, y + 1, 2, b.h - 4 - down, c);
    }
    const faceH = b.h - 3;
    kit.icon(r, icons[i] as string, x + 5, y + Math.floor((faceH - 13) / 2), dim ? 0.4 : 1);
    const name = SHORT_NAMES[kind];
    const font = measure(name) > b.w - 24 ? 'small' : 'ui';
    const rowY = y + Math.floor((faceH - 19) / 2);
    kit.text(
      r,
      name,
      x + 21,
      rowY + (font === 'ui' ? 0 : 1),
      dim ? kit.INK_FAINT : kit.INK_TEXT,
      'left',
      font,
    );
    cost(r, w, kind, x + 21, rowY + 10, 'small', dim);
  }

  const sheet: Sheet = {
    id: DRAWER_ID,
    height,
    buttons: [...kindButtons, raise],
    draw(r, top) {
      for (let i = 0; i < kindButtons.length; i++) face(r, kindButtons[i] as SheetButton, i, top);
      if (picked === null) {
        kit.text(r, 'RAISE WHAT?', TEXT_X, top + 8);
        kit.text(r, 'Pick a building below.', TEXT_X, top + 20, kit.INK_SOFT);
        return;
      }
      const def = BUILDINGS[picked];
      kit.text(r, def.name, TEXT_X, top + 8);
      cost(r, w, picked, TEXT_X + measure(def.name) + 10, top + 7, 'ui', false);
      kit.text(r, def.desc[0], TEXT_X, top + 20);
      kit.text(r, def.desc[1], TEXT_X, top + 30);
      if (reason) {
        const font = measure(reason) > RAISE_X - 14 ? 'small' : 'ui';
        kit.text(r, reason, TEXT_X, top + raise.y + 13, kit.RED_TEXT, 'left', font);
      }
    },
    onButton(id) {
      if (id !== RAISE_ID) {
        pick(id as BuildingKind);
        return;
      }
      if (picked === null) return;
      issue(w, { type: 'build', kind: picked, tx: tileTx(tile), ty: tileTy(tile) });
      st.host.close();
    },
  };

  return {
    sheet,
    open(at) {
      tile = at;
      picked = st.lastKind !== null && kinds.includes(st.lastKind) ? st.lastKind : null;
      viewOf(w).preview = picked;
      refresh();
      st.host.open(sheet);
    },
    get picked() {
      return picked;
    },
    get reason() {
      return reason;
    },
  };
}
