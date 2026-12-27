// The play UI: the bars, plot selection, the build drawer, the building card, the map
// slide and the keys. It also hosts every other sheet (`playUi.openSheet`): the sheets
// ticket plugs its own into the bottom bar and the plot taps from outside.
import { LAIRS } from '../../content/foes';
import type { NoPayload } from '../../engine/events';
import type { ScenePointer } from '../../engine/scene';
import { INK, VELLUM } from '../../gfx/palette';
import type { Renderer } from '../../gfx/renderer';
import { input, type UiEvent } from '../../input';
import { tileAtPx, tileCx, tileCy, tileIndex, tileTx, tileTy } from '../../sim/grid';
import { MAP_COLS, MAP_ROWS, WORLD_W, type Building, type Terrain } from '../../sim/types';
import type { DrawLayer, World } from '../../sim/world';
import { type Sheet, type SheetHost, type SheetItem } from '../../ui';
import type { GameModule } from '../module';
import { viewOf } from '../view';
import { drawBottomBar, drawTopBar } from './bars';
import { createCard, RAZE_ID, type Card } from './card';
import { createDrawer, DRAWER_ID, RAISE_ID, type Drawer } from './drawer';
import { inRect } from './layout';
import { easeOut, SLIDE_SECONDS, slideFor } from './slide';
import {
  BAR_BTN_H,
  BAR_BTN_W,
  BAR_BTN_X,
  BAR_BTN_Y,
  BAR_IDS,
  fitLayout,
  FLASH_SECONDS,
  PAUSE_PLATE,
  pauseHit,
  playUiLayout,
  stateOf,
  STRIP_Y,
  TOP_H,
  type BarId,
  type Flash,
  type PlayState,
} from './state';
import { SOON, TERRAIN_LINES } from './text';

export { computeHudLayout, type HudLayout, type HudViewport } from './layout';
export { CARD_H, CARD_ID, RAZE_ID, type Card } from './card';
export { DRAWER_ID, RAISE_ID, type Drawer } from './drawer';
export { SLIDE_GAP, SLIDE_SECONDS, slideFor } from './slide';
export { BAR_IDS, playUiLayout, setPlayUiViewport, type BarId } from './state';

const NO_PAYLOAD: NoPayload = {};
/** A press that travels further than this before lifting is a slip, not a tap (logical px). */
export const TAP_SLOP = 10;

export type BarAction = (w: World) => void;
/** `x, y` is the tapped point in playfield px (the plot's centre for a key press). */
export type PlotHandler = (w: World, tile: number, x: number, y: number) => boolean;

// Other modules plug in once, for every world, so these are not per-world state.
const barActions: { dooms: BarAction | null; charter: BarAction | null } = {
  dooms: null,
  charter: null,
};
const plotHandlers: PlotHandler[] = [];

function drawerOf(w: World, st: PlayState): Drawer {
  return (st.drawer ??= createDrawer(w, st)) as Drawer;
}

function cardOf(w: World, st: PlayState): Card {
  return (st.card ??= createCard(w, st)) as Card;
}

function toast(w: World, text: string): void {
  w.events.emit('toast', { text });
}

// --- The slide and the selection follow the sheet --------------------------------------------

/** The plot row that must stay in view: a building's lowest row, else the chosen plot's. */
function slideRow(w: World, selected: number): number {
  const b = w.map.building[selected];
  return b ? b.ty + (b.kind === 'hall' ? 1 : 0) : tileTy(selected);
}

/** Call after anything that may have opened or closed a sheet. */
function sync(w: World, st: PlayState): void {
  const view = viewOf(w);
  const sheet = st.host.current;
  if (st.wasOpen && !sheet) {
    view.selected = -1;
    view.preview = null;
  }
  st.wasOpen = sheet !== null;
  const to = sheet && view.selected >= 0 ? slideFor(slideRow(w, view.selected), sheet.height) : 0;
  if (to !== st.slideTo) {
    st.slideFrom = view.slideY;
    st.slideTo = to;
    st.slideT = 0;
  }
}

// --- Selecting a plot --------------------------------------------------------------------------

function select(w: World, tile: number, x: number, y: number, byKey: boolean): void {
  const st = stateOf(w);
  const view = viewOf(w);
  view.selected = tile;
  view.preview = null;
  st.keyTile = tile;
  w.events.emit('sfx', { id: 'tap_plot', x: tileCx(tileTx(tile)) });
  for (let i = 0; i < plotHandlers.length; i++) {
    if ((plotHandlers[i] as PlotHandler)(w, tile, x, y)) return;
  }
  const b = w.map.building[tile];
  if (b) {
    cardOf(w, st).open(b);
    if (byKey) st.host.focusButton(RAZE_ID);
    return;
  }
  const lair = w.map.lair[tile];
  if (lair && !lair.cleared) {
    toast(w, `${LAIRS[lair.kind].name}.`);
    return;
  }
  const terrain = w.map.terrain[tile] as Terrain;
  if (terrain !== 'meadow') {
    toast(w, TERRAIN_LINES[terrain]);
    return;
  }
  const drawer = drawerOf(w, st);
  drawer.open(tile);
  if (byKey) {
    // Straight to RAISE when the remembered kind can go here; else to the kinds.
    if (!st.host.focusButton(RAISE_ID)) {
      st.host.focusButton(drawer.picked ?? (drawer.sheet.buttons[0]?.id as string));
    }
  }
}

function hallTile(w: World): number {
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (b.kind === 'hall') return tileIndex(b.tx, b.ty);
  }
  return tileIndex(Math.floor(MAP_COLS / 2), Math.floor(MAP_ROWS / 2));
}

function moveCursor(w: World, st: PlayState, dx: number, dy: number): void {
  const view = viewOf(w);
  let from = view.selected;
  if (from < 0) from = st.keyTile >= 0 ? st.keyTile : hallTile(w);
  const tx = Math.min(MAP_COLS - 1, Math.max(0, tileTx(from) + Math.sign(dx)));
  const ty = Math.min(MAP_ROWS - 1, Math.max(0, tileTy(from) + Math.sign(dy)));
  const to = tileIndex(tx, ty);
  if (to !== view.selected) w.events.emit('sfx', { id: 'ui_move' });
  view.selected = to;
  view.preview = null;
  st.keyTile = to;
}

// --- The bottom bar ----------------------------------------------------------------------------

function barAt(x: number, y: number, pfTop: number): BarId | '' {
  const py = y - pfTop;
  if (py < BAR_BTN_Y || py >= BAR_BTN_Y + BAR_BTN_H) return '';
  for (let i = 0; i < BAR_IDS.length; i++) {
    const bx = BAR_BTN_X[i] as number;
    if (x >= bx && x < bx + BAR_BTN_W) return BAR_IDS[i] as BarId;
  }
  return '';
}

function toggleSpeed(w: World, st: PlayState): void {
  st.speed = st.speed === 1 ? 2 : 1;
  w.events.emit('sfx', { id: 'ui_move', pitch: st.speed === 2 ? 1.25 : 1 });
}

function barAction(w: World, st: PlayState, id: BarId): void {
  if (id === 'speed') {
    toggleSpeed(w, st);
    return;
  }
  const fn = barActions[id];
  if (fn) fn(w);
  else toast(w, SOON);
}

// --- Drawing -----------------------------------------------------------------------------------

/** z -2: everything up to z 99 is drawn `slideY` higher, so a sheet never hides the chosen plot. */
const slideLayer: DrawLayer = {
  name: 'playuiSlide',
  z: -2,
  draw(w, r) {
    const st = stateOf(w);
    st.shift = Math.round(viewOf(w).slideY);
    r.offsetY -= st.shift;
  },
};

const slideRestoreLayer: DrawLayer = {
  name: 'playuiSlideRestore',
  z: 99,
  draw(w, r) {
    const st = stateOf(w);
    r.offsetY += st.shift;
    if (st.shift > 0) {
      // The vellum under the map comes up with it, so the gap above the sheet isn't a hole.
      r.rect(0, STRIP_Y - st.shift, WORLD_W, st.shift, VELLUM.base);
      r.rect(0, STRIP_Y - st.shift, WORLD_W, 1, INK);
    }
    st.shift = 0;
  },
};

function draw(w: World, r: Renderer): void {
  fitLayout(r.width, r.height, r.offsetY);
  const l = playUiLayout();
  const st = stateOf(w);
  st.host.layout(l.pfBottom, l.height);
  // The play UI works in buffer coordinates and never shakes or slides.
  const oy = r.offsetY;
  const sx = r.shakeX;
  const sy = r.shakeY;
  r.offsetY = 0;
  r.shakeX = 0;
  r.shakeY = 0;

  drawTopBar(w, r, st, l);
  drawBottomBar(r, st, l);
  st.host.draw(r);

  r.offsetY = oy;
  r.shakeX = sx;
  r.shakeY = sy;
}

// --- What GameScene, the dev hooks and the sheets ticket call ----------------------------------

const barItems: SheetItem[] = [
  ...BAR_IDS.map((id) => ({ id: id as string, x: 0, y: 0, w: BAR_BTN_W, h: BAR_BTN_H })),
  { id: 'pause', x: 0, y: 0, w: PAUSE_PLATE.w, h: PAUSE_PLATE.h },
];

/** Pointers are in buffer px. */
export const playUi = {
  onPointer(w: World, e: ScenePointer): void {
    const st = stateOf(w);
    const l = playUiLayout();
    const host = st.host;
    if (e.type === 'down') {
      // There is no stick in a reign: every press is the play UI's.
      input.releaseStick();
      if (inRect(pauseHit, e.x, e.y)) {
        w.events.emit('pauseRequested', NO_PAYLOAD);
        return;
      }
      if (host.current) {
        // A press outside a sheet closes it, and does nothing else.
        if (!host.pointer(e)) st.eatId = e.id;
        sync(w, st);
        return;
      }
      st.eatId = null;
      const bar = barAt(e.x, e.y, l.pfTop);
      if (bar) {
        st.barDown = bar;
        st.barPointer = e.id;
        st.barOver = true;
        return;
      }
      const px = e.x;
      const py = e.y - l.pfTop + viewOf(w).slideY;
      const shown = e.y - l.pfTop;
      if (shown >= TOP_H && shown < STRIP_Y && tileAtPx(px, py) >= 0) {
        st.tapId = e.id;
        st.tapX = e.x;
        st.tapY = e.y;
        st.tapPfX = px;
        st.tapPfY = py;
      }
      return;
    }

    const done = e.type === 'up' || e.type === 'cancel';
    if (e.id === st.eatId) {
      if (done) st.eatId = null;
      return;
    }
    if (st.barDown && e.id === st.barPointer) {
      st.barOver = barAt(e.x, e.y, l.pfTop) === st.barDown;
      if (!done) return;
      const id = st.barDown;
      const fire = e.type === 'up' && st.barOver;
      st.barDown = '';
      st.barPointer = -1;
      if (fire) barAction(w, st, id);
      sync(w, st);
      return;
    }
    if (e.id === st.tapId) {
      const far = Math.abs(e.x - st.tapX) > TAP_SLOP || Math.abs(e.y - st.tapY) > TAP_SLOP;
      if (far || e.type === 'cancel') st.tapId = null;
      if (e.type !== 'up' || st.tapId === null) return;
      st.tapId = null;
      // A sheet that opened by itself meanwhile (a petition) takes the tap's place.
      if (!host.current) select(w, tileAtPx(st.tapPfX, st.tapPfY), st.tapPfX, st.tapPfY, false);
      sync(w, st);
      return;
    }
    if (host.current) {
      host.pointer(e);
      sync(w, st);
    }
  },

  /** Arrows, Enter/Space and Esc/P (the input module's menu keys). */
  onUi(w: World, e: UiEvent): void {
    const st = stateOf(w);
    const host = st.host;
    const sheet = host.current;
    if (e.kind === 'pause') {
      if (sheet && !sheet.modal) host.close();
      else w.events.emit('pauseRequested', NO_PAYLOAD);
    } else if (sheet) {
      if (e.kind === 'nav') host.nav(e.dx, e.dy);
      else host.confirm();
    } else if (e.kind === 'nav') {
      moveCursor(w, st, e.dx, e.dy);
    } else {
      const view = viewOf(w);
      const tile = view.selected >= 0 ? view.selected : st.keyTile;
      if (tile >= 0) select(w, tile, tileCx(tileTx(tile)), tileCy(tileTy(tile)), true);
      else moveCursor(w, st, 0, 0);
    }
    sync(w, st);
  },

  /** Every other key, by `KeyboardEvent.code`: digits, F, D, C. True if it was used. */
  onKey(w: World, code: string): boolean {
    const st = stateOf(w);
    const host = st.host;
    let used = true;
    const digit = /^(?:Digit|Numpad)(\d)$/.exec(code);
    if (digit) {
      const n = Number(digit[1]);
      used = host.pick(n === 0 ? 10 : n);
      // A kind picked by number is one Enter from being raised.
      if (used && host.current?.id === DRAWER_ID) host.focusButton(RAISE_ID);
    } else if (code === 'KeyF') {
      toggleSpeed(w, st);
    } else if ((code === 'KeyD' || code === 'KeyC') && !host.current?.modal) {
      barAction(w, st, code === 'KeyD' ? 'dooms' : 'charter');
    } else {
      used = false;
    }
    sync(w, st);
    return used;
  },

  /**
   * Every frame, also while the sim is stopped: the sheet's slide, the map's slide and
   * the flashes run on the frame clock.
   */
  update(w: World, dt: number): void {
    const st = stateOf(w);
    // A touch the play UI never saw (the second after the reign ends) must not raise the stick.
    input.releaseStick();
    const l = playUiLayout();
    st.host.layout(l.pfBottom, l.height);
    st.host.update(dt);
    sync(w, st);
    const view = viewOf(w);
    if (st.slideT < 1) {
      st.slideT = Math.min(1, st.slideT + dt / SLIDE_SECONDS);
      view.slideY = st.slideFrom + (st.slideTo - st.slideFrom) * easeOut(st.slideT);
    } else {
      view.slideY = st.slideTo;
    }
    const f = st.flash;
    if (f.food > 0) f.food -= dt;
    if (f.wood > 0) f.wood -= dt;
    if (f.silver > 0) f.silver -= dt;
  },

  /** A sheet is open or still sliding: the scene stops stepping the sim. */
  modal(w: World): boolean {
    const host = stateOf(w).host;
    return host.current !== null || host.top < host.bufferH;
  },

  /** Sim steps per frame. */
  speed(w: World): 1 | 2 {
    return stateOf(w).speed;
  },

  /** Centre of the pause button, buffer px. */
  pausePoint(): { x: number; y: number } {
    return { x: pauseHit.x + pauseHit.w / 2, y: pauseHit.y + pauseHit.h / 2 };
  },

  /** Centre of a plot as drawn right now (the slide included), buffer px: for e2e taps. */
  plotPoint(w: World, tile: number): { x: number; y: number } {
    const l = playUiLayout();
    return {
      x: tileCx(tileTx(tile)),
      y: l.pfTop + tileCy(tileTy(tile)) - viewOf(w).slideY,
    };
  },

  /** The world's sheet host. Every sheet of the reign opens in it, one at a time. */
  host(w: World): SheetHost {
    return stateOf(w).host;
  },

  /** Opens `sheet` (replacing any open one). The sim stops until it is closed. */
  openSheet(w: World, sheet: Sheet): void {
    const st = stateOf(w);
    st.host.open(sheet);
    sync(w, st);
  },

  /** Closes the open sheet and clears the selection. */
  closeSheet(w: World): void {
    const st = stateOf(w);
    st.host.close();
    sync(w, st);
  },

  /** What DOOMS or CHARTER does (the button and the D / C key). Until set: a "SOON" toast. */
  registerBarAction(id: 'dooms' | 'charter', fn: BarAction | null): void {
    barActions[id] = fn;
  },

  /**
   * Asked first on every plot tap, after the plot is selected: return true to take it
   * (a lair's bounty card, a foe or hero near the tapped point). Returns an unregister.
   */
  registerPlotHandler(fn: PlotHandler): () => void {
    plotHandlers.push(fn);
    return () => {
      const i = plotHandlers.indexOf(fn);
      if (i >= 0) plotHandlers.splice(i, 1);
    };
  },

  /** A store's number in the top bar goes madder for half a second. */
  flash(w: World, store: keyof Flash): void {
    stateOf(w).flash[store] = FLASH_SECONDS;
  },

  /** How long each store's number stays madder, seconds (0 = not flashing). */
  flashing(w: World): Readonly<Flash> {
    return stateOf(w).flash;
  },

  /** The two sheets this folder owns (tests, the gallery). */
  drawer(w: World): Drawer {
    return drawerOf(w, stateOf(w));
  },
  card(w: World): Card {
    return cardOf(w, stateOf(w));
  },

  /** For `__scene.items()`: the open sheet's buttons at rest, else the bars'. Buffer px. */
  items(w: World): SheetItem[] {
    const host = stateOf(w).host;
    if (host.current) return host.items();
    const l = playUiLayout();
    for (let i = 0; i < BAR_IDS.length; i++) {
      const it = barItems[i] as SheetItem;
      it.x = BAR_BTN_X[i] as number;
      it.y = l.pfTop + BAR_BTN_Y;
    }
    const p = barItems[BAR_IDS.length] as SheetItem;
    p.x = PAUSE_PLATE.x;
    p.y = l.pfTop + PAUSE_PLATE.y;
    return barItems;
  },
};

/** Presentation only: reads the world, and changes it only by `issue()` and events. */
export const playuiModule: GameModule = {
  name: 'playui',
  init(w) {
    // The drawer is laid out once for the kinds on offer: a new kind means a new drawer.
    w.events.on('buildingUnlocked', () => {
      stateOf(w).drawer = null;
    });
    // Silver leaving the hoard for a bounty blinks, so the eye sees where it went.
    w.events.on('bountyPosted', () => playUi.flash(w, 'silver'));
    w.events.on('commandRejected', (e) => {
      if (e.reason !== 'cost') return;
      const f = stateOf(w).flash;
      // The event doesn't say which store: a build wants wood or silver, a doom food or silver.
      if (e.tx >= 0) {
        f.wood = FLASH_SECONDS;
        f.silver = FLASH_SECONDS;
      } else {
        f.food = FLASH_SECONDS;
        f.silver = FLASH_SECONDS;
      }
    });
  },
  layers: [slideLayer, slideRestoreLayer, { name: 'playui', z: 100, draw }],
};
