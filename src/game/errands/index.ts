// Errands: the shire's chain of small tasks, staged buildings, the tutorial. Rules:
// design.md → "Errands". One errand is active at a time; `world.errand.index` says which.
import { ERRAND_LINES, ERRAND_RULES, UNLOCK_LINES } from '../../content/errands';
import { GOLDLEAF } from '../../gfx/palette';
import type { Renderer } from '../../gfx/renderer';
import { inMap, tileIndex } from '../../sim/grid';
import { needMet } from '../../sim/queries';
import { MAP_X, MAP_Y, TILE, type BuildingKind, type Errand } from '../../sim/types';
import type { DrawLayer, System, World } from '../../sim/world';
import type { GameModule } from '../module';
import { applyEffect } from '../moot';

/** The mood-mod id of an errand's reward, should one ever carry a mood. */
export const ERRAND_MOD = 'errand';

/** The active errand, or null before the first starts and after the last is done. */
export function currentErrand(w: World): Errand | null {
  const list = w.shire.errands;
  if (!list || w.errand.index < 0) return null;
  return list[w.errand.index] ?? null;
}

interface ErrandRun {
  /** The first tick has looked at the chain. */
  begun: boolean;
  /** The errand that starts when `gap` runs out; past the end when the chain is over. */
  next: number;
  /** Days until `next` starts. */
  gap: number;
  /** Days the active errand has been waiting. */
  age: number;
  /** Seconds the active errand has held the calendar. */
  holdT: number;
  /** Seconds until the need is looked at again. */
  checkT: number;
}

const runs = new WeakMap<World, ErrandRun>();

function runOf(w: World): ErrandRun {
  let s = runs.get(w);
  if (!s) {
    s = { begun: false, next: 0, gap: 0, age: 0, holdT: 0, checkT: 0 };
    runs.set(w, s);
  }
  return s;
}

/**
 * A reign without its chain, as in a shire that has none: everything the shire offers is in
 * the drawer at once, no errand starts and the calendar is never held. For tests and tools
 * that want the plain town; call it before the first tick.
 */
export function skipErrands(w: World): void {
  const s = runOf(w);
  s.begun = true;
  s.next = Infinity;
  w.errand.index = -1;
  w.clockHeld = false;
  // In place: the drawer and the bots hold on to the array.
  w.offered.length = 0;
  for (let i = 0; i < w.shire.buildings.length; i++) {
    w.offered.push(w.shire.buildings[i] as BuildingKind);
  }
}

function unlock(w: World, kind: BuildingKind): void {
  if (w.offered.includes(kind)) return;
  w.offered.push(kind);
  w.events.emit('buildingUnlocked', { kind });
  w.events.emit('chronicle', { text: UNLOCK_LINES[kind] ?? ERRAND_LINES.unlocked, tone: 'good' });
}

function start(w: World, s: ErrandRun, list: readonly Errand[], index: number): void {
  const e = list[index] as Errand;
  w.errand.index = index;
  s.next = index + 1;
  s.age = 0;
  s.holdT = 0;
  s.checkT = 0;
  const unlocks = e.unlocks;
  if (unlocks) for (let i = 0; i < unlocks.length; i++) unlock(w, unlocks[i] as BuildingKind);
  if (e.hold) w.clockHeld = true;
  // Wuffa's `say` is not a chronicle line: whoever shows the errand reads it on this event.
  w.events.emit('errandStarted', { index });
}

/** The active errand is over, done or not: the strip is bare until the next one starts. */
function close(w: World, s: ErrandRun): void {
  w.errand.index = -1;
  w.clockHeld = false;
  s.gap = ERRAND_RULES.gapDays;
}

function finish(w: World, s: ErrandRun, e: Errand): void {
  const index = w.errand.index;
  if (e.reward) applyEffect(w, e.reward, ERRAND_MOD);
  w.run.errandRenown += e.renown ?? 0;
  w.errand.done++;
  close(w, s);
  w.events.emit('errandDone', { index });
  w.events.emit('sfx', { id: 'goal' });
  w.events.emit('chronicle', { text: ERRAND_LINES.done + e.text, tone: 'good' });
}

const errandsSystem: System = {
  name: 'errands',
  update(w, dt) {
    const list = w.shire.errands;
    if (!list || list.length === 0 || w.phase !== 'play') return;
    const s = runOf(w);
    if (!s.begun) {
      s.begun = true;
      start(w, s, list, 0);
    }
    const e = currentErrand(w);
    if (!e) {
      if (s.gap <= 0 && s.next < list.length) start(w, s, list, s.next);
      return;
    }
    if (w.clockHeld) {
      s.holdT += dt;
      // An idle reeve still has a reign: the errand stays, the calendar moves on.
      if (s.holdT >= ERRAND_RULES.holdMax) w.clockHeld = false;
    }
    s.checkT -= dt;
    if (s.checkT > 0) return;
    s.checkT = ERRAND_RULES.checkEvery;
    if (needMet(w, e.need)) finish(w, s, e);
    else if (s.age >= ERRAND_RULES.passDays) {
      close(w, s);
      w.events.emit('chronicle', { text: ERRAND_LINES.passed, tone: 'plain' });
    }
  },
};

// --- The plot pulse ------------------------------------------------------------------------

// One pulse, dim to bright and back, as steps of the gold ramp: no colour is built per frame.
const PULSE: readonly string[] = [
  GOLDLEAF.dark,
  GOLDLEAF.base,
  GOLDLEAF.light,
  GOLDLEAF.hot,
  GOLDLEAF.light,
  GOLDLEAF.base,
];

/** The outline's colour `time` seconds in. */
export function pulseColor(time: number): string {
  const phase = (time / ERRAND_RULES.pulseSeconds) % 1;
  return PULSE[Math.floor(phase * PULSE.length) % PULSE.length] as string;
}

/** True if the active errand lights plot (tx, ty) right now: a lair still standing, or open ground. */
export function plotLit(w: World, tx: number, ty: number): boolean {
  if (!inMap(tx, ty)) return false;
  const i = tileIndex(tx, ty);
  const lair = w.map.lair[i];
  if (lair) return !lair.cleared;
  return !w.map.building[i];
}

/** z 41: over the town, inside the map slide band. */
const pulseLayer: DrawLayer = {
  name: 'errandPlots',
  z: 41,
  draw(w: World, r: Renderer) {
    const plots = currentErrand(w)?.plots;
    if (!plots || w.phase !== 'play') return;
    const color = pulseColor(w.time);
    for (let i = 0; i < plots.length; i++) {
      const p = plots[i] as readonly [number, number];
      if (!plotLit(w, p[0], p[1])) continue;
      const x = MAP_X + p[0] * TILE;
      const y = MAP_Y + p[1] * TILE;
      r.rect(x, y, TILE, 1, color);
      r.rect(x, y + TILE - 1, TILE, 1, color);
      r.rect(x, y + 1, 1, TILE - 2, color);
      r.rect(x + TILE - 1, y + 1, 1, TILE - 2, color);
    }
  },
};

export const errandsModule: GameModule = {
  name: 'errands',
  init(w) {
    w.events.on('dayPassed', () => {
      const s = runOf(w);
      if (w.errand.index < 0) s.gap--;
      else {
        s.age++;
        s.checkT = 0;
      }
    });
    w.events.on('buildingFinished', () => {
      runOf(w).checkT = 0;
    });
  },
  systems: [errandsSystem],
  layers: [pulseLayer],
};
