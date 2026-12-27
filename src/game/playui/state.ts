// What the play UI remembers per world, and where its fixed parts sit on this display.
import type { Layout } from '../../engine/display';
import type { BuildingKind } from '../../sim/types';
import { WORLD_W } from '../../sim/types';
import type { World } from '../../sim/world';
import { SheetHost, type Sheet, type SheetSound } from '../../ui';
import {
  computeHudLayout,
  defaultViewport,
  viewportFromLayout,
  type HudLayout,
  type Rect,
} from './layout';
import { NumberText, PairText } from './text';

// --- Geometry (design.md → Playfield). Playfield px unless it says buffer. -----------------

export const TOP_H = 30;
/** The chronicle strip (a later ticket writes on it) and the bottom bar. */
export const STRIP_Y = 318;
export const BAR_Y = 334;
export const BAR_BTN_Y = 342;
export const BAR_BTN_W = 74;
export const BAR_BTN_H = 52;
export const BAR_BTN_X = [4, 83, 162] as const;
export const BAR_IDS = ['dooms', 'speed', 'charter'] as const;
export type BarId = (typeof BAR_IDS)[number];
/** The pause button's plate in the top bar. */
export const PAUSE_PLATE: Readonly<Rect> = { x: 216, y: 4, w: 20, h: 21 };
/** Seconds a store's number stays madder after a `cost` rejection. */
export const FLASH_SECONDS = 0.5;

let layout: HudLayout = computeHudLayout(defaultViewport(WORLD_W, 400, 0));
/** The pause tap target, buffer px: at least 44 CSS px, centred on the plate. */
export const pauseHit: Rect = { x: 0, y: 0, w: 0, h: 0 };

export function place(l: HudLayout): void {
  layout = l;
  const hit = l.pauseHit.w;
  const cx = PAUSE_PLATE.x + PAUSE_PLATE.w / 2;
  const cy = l.pfTop + PAUSE_PLATE.y + PAUSE_PLATE.h / 2;
  pauseHit.w = pauseHit.h = hit;
  pauseHit.x = Math.round(Math.min(Math.max(cx - hit / 2, 0), l.width - hit));
  pauseHit.y = Math.round(Math.min(Math.max(cy - hit / 2, 0), l.height - hit));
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

/** A renderer the display layout doesn't describe (gallery, tests) gets the defaults. */
export function fitLayout(width: number, height: number, pfTop: number): void {
  if (layout.height !== height || layout.pfTop !== pfTop || layout.width !== width) {
    place(computeHudLayout(defaultViewport(width, height, pfTop)));
  }
}

// --- Per-world state ------------------------------------------------------------------------

export interface Flash {
  food: number;
  wood: number;
  silver: number;
}

export interface PlayState {
  host: SheetHost;
  speed: 1 | 2;
  /** The kind last picked in the drawer: most taps are repeats. */
  lastKind: BuildingKind | null;
  /** Was a sheet open when we last looked (closing one clears the selection). */
  wasOpen: boolean;
  /**
   * A press on the map that may become a tap: pointer id (null none) and where, buffer px.
   * Any number is a real id: iOS counts touches in a signed 32-bit integer that can be negative.
   */
  tapId: number | null;
  tapX: number;
  tapY: number;
  /** The tapped point in playfield px with the slide undone. */
  tapPfX: number;
  tapPfY: number;
  /** A bar button held down by `barPointer`, or ''. */
  barDown: BarId | '';
  barPointer: number;
  barOver: boolean;
  /** The press that closed a sheet (null none): swallowed whole. */
  eatId: number | null;
  /** Where the keyboard's plot cursor was, to come back to (-1: start at the hall). */
  keyTile: number;
  flash: Flash;
  slideFrom: number;
  slideTo: number;
  slideT: number;
  /** What the slide layer took off `r.offsetY` this frame, to put back exactly. */
  shift: number;
  // Cached texts for the top bar.
  food: NumberText;
  wood: NumberText;
  silver: NumberText;
  folk: PairText;
  year: number;
  yearText: string;
  /** Built on first use (drawer.ts, card.ts). */
  drawer: unknown;
  card: unknown;
}

const states = new WeakMap<World, PlayState>();

const SOUNDS: Readonly<Record<SheetSound, string>> = {
  open: 'sheet_open',
  close: 'sheet_close',
  move: 'ui_move',
  press: 'ui_confirm',
};

export function stateOf(w: World): PlayState {
  let s = states.get(w);
  if (!s) {
    const host = new SheetHost({
      bottom: layout.pfBottom,
      bufferH: layout.height,
      sound: (k) => w.events.emit('sfx', { id: SOUNDS[k] }),
    });
    s = {
      host,
      speed: 1,
      lastKind: null,
      wasOpen: false,
      tapId: null,
      tapX: 0,
      tapY: 0,
      tapPfX: 0,
      tapPfY: 0,
      barDown: '',
      barPointer: -1,
      barOver: false,
      eatId: null,
      keyTile: -1,
      flash: { food: 0, wood: 0, silver: 0 },
      slideFrom: 0,
      slideTo: 0,
      slideT: 1,
      shift: 0,
      food: new NumberText(),
      wood: new NumberText(),
      silver: new NumberText(),
      folk: new PairText(),
      year: 0,
      yearText: '',
      drawer: null,
      card: null,
    };
    states.set(w, s);
  }
  return s;
}

/** A sheet of ours that is open right now, by id. */
export function isOpen(s: PlayState, sheet: Sheet): boolean {
  return s.host.current === sheet;
}
