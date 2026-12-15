import type { Layout } from '../../engine/display';
import type { NoPayload } from '../../engine/events';
import type { ScenePointer } from '../../engine/scene';
import { UI } from '../../gfx/palette';
import type { Renderer, TextOpts } from '../../gfx/renderer';
import type { UiEvent } from '../../input';
import { SEASONS, WORLD_W } from '../../sim/types';
import type { World } from '../../sim/world';
import type { GameModule } from '../module';
import {
  computeHudLayout,
  defaultViewport,
  inRect,
  PAUSE_ICON,
  viewportFromLayout,
  type HudLayout,
  type Rect,
} from './layout';

// Stub. T?? fills this folder: top bar, bottom bar, plot cursor, build drawer (z 100)
// and the map slide. Only a line of stores and the pause button are here. Keep the
// shape of `playUi`: GameScene and the dev hooks are written against it.

export { computeHudLayout, type HudLayout, type HudViewport } from './layout';

/** The top bar's row, playfield px. */
const BAR_Y = 2;
const BAR_TEXT: TextOpts = { color: UI.text };
const NO_PAYLOAD: NoPayload = {};

let layout: HudLayout = computeHudLayout(defaultViewport(WORLD_W, 400, 0));
const pauseIcon: Rect = { x: 0, y: 0, w: PAUSE_ICON, h: PAUSE_ICON };
const pauseHit: Rect = { x: 0, y: 0, w: 0, h: 0 };

function place(l: HudLayout): void {
  layout = l;
  // The pause button sits in the top bar, inside the playfield, on every display.
  pauseIcon.x = l.right - PAUSE_ICON;
  pauseIcon.y = l.pfTop + BAR_Y;
  const hit = l.pauseHit.w;
  pauseHit.w = pauseHit.h = hit;
  pauseHit.x = Math.round(
    Math.min(Math.max(pauseIcon.x + PAUSE_ICON / 2 - hit / 2, 0), l.width - hit),
  );
  pauseHit.y = Math.round(
    Math.min(Math.max(pauseIcon.y + PAUSE_ICON / 2 - hit / 2, 0), l.height - hit),
  );
}
place(layout);

/** main.ts forwards every display layout here (`display.onResize`). */
export function setPlayUiViewport(l: Layout): void {
  place(computeHudLayout(viewportFromLayout(l)));
}

/** The layout the play UI is drawing with (for tools, tests and the dev hooks). */
export function playUiLayout(): HudLayout {
  return layout;
}

// The bar's string is rebuilt only when a number in it changes: steady frames don't allocate.
let barKey = '';
let barText = '';
const barVals = [0, 0, 0, 0, 0, 0, 0];

function barLine(w: World): string {
  const t = w.town;
  const v = barVals;
  let same = barKey === w.run.seed;
  const set = (i: number, n: number): void => {
    if (v[i] !== n) {
      v[i] = n;
      same = false;
    }
  };
  set(0, w.cal.year);
  set(1, w.cal.season);
  set(2, Math.floor(t.food));
  set(3, Math.floor(t.wood));
  set(4, Math.floor(t.silver));
  set(5, Math.floor(t.folk));
  set(6, Math.floor(t.mood));
  if (!same) {
    barKey = w.run.seed;
    barText = `Y${v[0]} ${SEASONS[w.cal.season]}  F${v[2]} W${v[3]} S${v[4]} P${v[5]} M${v[6]}`;
  }
  return barText;
}

function draw(w: World, r: Renderer): void {
  // A renderer the display layout doesn't describe (gallery, tests): defaults.
  if (layout.height !== r.height || layout.pfTop !== r.offsetY || layout.width !== r.width) {
    place(computeHudLayout(defaultViewport(r.width, r.height, r.offsetY)));
  }
  // The play UI works in buffer coordinates and never shakes or slides.
  const oy = r.offsetY;
  const sx = r.shakeX;
  const sy = r.shakeY;
  r.offsetY = 0;
  r.shakeX = 0;
  r.shakeY = 0;

  r.text(barLine(w), layout.left, layout.pfTop + BAR_Y, BAR_TEXT);
  r.sprite('icon_pause', pauseIcon.x + 4, pauseIcon.y + 4);

  r.offsetY = oy;
  r.shakeX = sx;
  r.shakeY = sy;
}

/** What GameScene and the dev hooks ask of the play UI. Pointers are in buffer px. */
export const playUi = {
  onPointer(w: World, e: ScenePointer): void {
    if (e.type === 'down' && inRect(pauseHit, e.x, e.y))
      w.events.emit('pauseRequested', NO_PAYLOAD);
  },
  // Menu keys while a sheet is open: nothing to steer yet.
  onUi(_w: World, _e: UiEvent): void {},
  /** A sheet is open: the scene stops stepping the sim. */
  modal(_w: World): boolean {
    return false;
  },
  /** Sim steps per frame. */
  speed(_w: World): 1 | 2 {
    return 1;
  },
  /** Centre of the pause button, buffer px. */
  pausePoint(): { x: number; y: number } {
    return { x: pauseHit.x + pauseHit.w / 2, y: pauseHit.y + pauseHit.h / 2 };
  },
};

/** Presentation only: reads the world, and changes it only by `issue()` and events. */
export const playuiModule: GameModule = {
  name: 'playui',
  layers: [{ name: 'playui', z: 100, draw }],
};
