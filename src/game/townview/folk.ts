// The decorative folk: a handful of tiny walkers going from door to door. They show that
// the burh is lived in and nothing else: the sim never sees them and they are never tapped.
// All their randomness is their own (`seed + '#folk'`), so they can't change a reign.
import { createRng, type Rng } from '../../engine/rng';
import { tileCx, tileIndex, tileTx, tileTy } from '../../sim/grid';
import {
  MAP_COLS,
  MAP_H,
  MAP_ROWS,
  MAP_W,
  MAP_X,
  MAP_Y,
  TILE,
  TILE_COUNT,
  type Building,
} from '../../sim/types';
import type { World } from '../../sim/world';
import { FOLK_SPRITES, MONK_SPRITE } from './sprites';

/** px / second. */
export const FOLK_SPEED = 14;
/** The fyrd is called: they run for the hall. */
export const FYRD_HURRY = 3;
export const FOLK_CAP = 12;
export const FOLK_PER_WALKER = 3;
export const PAUSE_MIN = 1;
export const PAUSE_MAX = 3;
/** The cap, plus room for the ones walking in and out. */
export const MAX_WALKERS = 16;
const MONK_SHARE = 0.2;
/** Arrivals and departures waiting for a free walker; more than this is a crowd nobody reads. */
const BACKLOG = 4;

const WANDER = 0;
/** Walking to the map's edge. */
const LEAVE = 1;
/** Past the last plot, walking off. */
const EXIT = 2;

export interface Walker {
  active: boolean;
  /** Feet, playfield px. */
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  /** Plot it last stood on (-1 while walking in from outside), the one it is walking to, and where it means to end up. */
  tile: number;
  next: number;
  goal: number;
  /** Where on `next` it is heading, px. */
  nx: number;
  ny: number;
  /** Seconds left standing at a door. */
  pause: number;
  mode: number;
  /** Heading for the hall because the fyrd is out. */
  mustered: boolean;
  moving: boolean;
  sprite: string;
  facing: -1 | 1;
  /** Seconds walked, for the two-frame step. */
  t: number;
  /** Its own lane, so two walkers on one path don't overlap: px off the plot's centre and above its foot. */
  jx: number;
  jy: number;
}

export interface FolkState {
  rng: Rng;
  walkers: Walker[];
  /** `folkArrived` / `folkLeft` not yet shown. */
  arrivals: number;
  departures: number;
}

export function createFolk(seed: string): FolkState {
  const walkers: Walker[] = [];
  for (let i = 0; i < MAX_WALKERS; i++) {
    walkers.push({
      active: false,
      x: 0,
      y: 0,
      prevX: 0,
      prevY: 0,
      tile: -1,
      next: -1,
      goal: -1,
      nx: 0,
      ny: 0,
      pause: 0,
      mode: WANDER,
      mustered: false,
      moving: false,
      sprite: FOLK_SPRITES[0] as string,
      facing: 1,
      t: 0,
      jx: 0,
      jy: 0,
    });
  }
  return { rng: createRng(seed + '#folk'), walkers, arrivals: 0, departures: 0 };
}

/** How many walkers a town of `folk` shows. */
export function folkWanted(folk: number): number {
  return Math.max(0, Math.min(FOLK_CAP, Math.ceil(folk / FOLK_PER_WALKER)));
}

export function noteArrival(s: FolkState): void {
  s.arrivals = Math.min(BACKLOG, s.arrivals + 1);
}

export function noteDeparture(s: FolkState): void {
  s.departures = Math.min(BACKLOG, s.departures + 1);
}

/** Walkers that live here: not the ones on their way out. */
export function residents(s: FolkState): number {
  let n = 0;
  for (let i = 0; i < s.walkers.length; i++) {
    const wk = s.walkers[i] as Walker;
    if (wk.active && wk.mode === WANDER) n++;
  }
  return n;
}

// --- Finding the way: a flood over the meadow, redone at every plot a walker reaches. ---
// 120 plots and a dozen walkers taking 1.7 s a plot: a handful of floods a second.

const dist = new Int16Array(TILE_COUNT);
const queue = new Int16Array(TILE_COUNT);
let tail = 0;

function walkable(w: World, i: number): boolean {
  return w.map.terrain[i] === 'meadow' && w.map.lair[i] === null;
}

function visit(w: World, i: number, d: number): void {
  if (dist[i] !== -1 || !walkable(w, i)) return;
  dist[i] = d;
  queue[tail++] = i;
}

/** Fills `dist` with steps from `from` over walkable plots (-1 = can't be reached). */
function flood(w: World, from: number): void {
  dist.fill(-1);
  tail = 0;
  if (from < 0 || from >= TILE_COUNT || !walkable(w, from)) return;
  dist[from] = 0;
  queue[tail++] = from;
  for (let head = 0; head < tail; head++) {
    const i = queue[head] as number;
    const tx = tileTx(i);
    const ty = tileTy(i);
    const d = (dist[i] as number) + 1;
    if (tx > 0) visit(w, i - 1, d);
    if (tx < MAP_COLS - 1) visit(w, i + 1, d);
    if (ty > 0) visit(w, i - MAP_COLS, d);
    if (ty < MAP_ROWS - 1) visit(w, i + MAP_COLS, d);
  }
}

function isBorder(i: number): boolean {
  const tx = tileTx(i);
  const ty = tileTy(i);
  return tx === 0 || ty === 0 || tx === MAP_COLS - 1 || ty === MAP_ROWS - 1;
}

/** The edge plot fewest steps from `from` by foot, or -1. */
function nearestBorder(w: World, from: number): number {
  flood(w, from);
  let best = -1;
  let bestD = 0x7fff;
  for (let i = 0; i < TILE_COUNT; i++) {
    const d = dist[i] as number;
    if (d < 0 || d >= bestD || !isBorder(i)) continue;
    best = i;
    bestD = d;
  }
  return best;
}

/** The plot to step to from `from` on the way to `goal`; `goal` itself when there is no path (they wade). */
function stepToward(w: World, from: number, goal: number, sideFirst: boolean): number {
  flood(w, goal);
  const here = from >= 0 ? (dist[from] as number) : -1;
  if (here <= 0) return goal;
  const tx = tileTx(from);
  const ty = tileTy(from);
  const want = here - 1;
  const l = tx > 0 && dist[from - 1] === want ? from - 1 : -1;
  const r = tx < MAP_COLS - 1 && dist[from + 1] === want ? from + 1 : -1;
  const u = ty > 0 && dist[from - MAP_COLS] === want ? from - MAP_COLS : -1;
  const d = ty < MAP_ROWS - 1 && dist[from + MAP_COLS] === want ? from + MAP_COLS : -1;
  const side = l >= 0 ? l : r;
  const updown = u >= 0 ? u : d;
  if (sideFirst) return side >= 0 ? side : updown >= 0 ? updown : goal;
  return updown >= 0 ? updown : side >= 0 ? side : goal;
}

// --- Where things are ---

function hallOf(w: World): Building | null {
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (b.kind === 'hall') return b;
  }
  return null;
}

/** The plot a walker stands on to be at `b`'s door. The hall has two. */
function doorOf(b: Building, rng: Rng): number {
  if (b.kind === 'hall') return tileIndex(b.tx + rng.int(0, 1), b.ty + 1);
  return tileIndex(b.tx, b.ty);
}

function hasMinster(w: World): boolean {
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (b.kind === 'minster' && b.buildT <= 0) return true;
  }
  return false;
}

/** A finished building's door, other than `not`; -1 when there is nowhere else to go. */
function randomDoor(w: World, rng: Rng, not: number): number {
  const n = w.buildings.length;
  for (let tries = 0; tries < 6 && n > 0; tries++) {
    const b = w.buildings[rng.int(0, n - 1)] as Building;
    if (b.buildT > 0) continue;
    const door = doorOf(b, rng);
    if (door !== not) return door;
  }
  return -1;
}

function aim(w: World, wk: Walker, tile: number): void {
  wk.next = tile;
  wk.nx = tileCx(tileTx(tile)) + wk.jx;
  // At a door they stand on the threshold; in the open each keeps its own line.
  wk.ny = MAP_Y + (tileTy(tile) + 1) * TILE + (w.map.building[tile] ? 0 : wk.jy);
}

/** Aims a walker at a point just off the map beside edge plot `tile`. */
function aimOutside(wk: Walker, tile: number): void {
  const tx = tileTx(tile);
  const ty = tileTy(tile);
  wk.nx = tileCx(tx) + wk.jx;
  wk.ny = MAP_Y + (ty + 1) * TILE + wk.jy;
  if (tx === 0) wk.nx = MAP_X - 6;
  else if (tx === MAP_COLS - 1) wk.nx = MAP_X + MAP_W + 6;
  // The bars hide whoever steps over the top or bottom edge.
  else if (ty === 0) wk.ny = MAP_Y - 2;
  else wk.ny = MAP_Y + MAP_H + 10;
}

function spawn(w: World, s: FolkState, fromEdge: boolean): boolean {
  let wk: Walker | null = null;
  for (let i = 0; i < s.walkers.length; i++) {
    if (!(s.walkers[i] as Walker).active) {
      wk = s.walkers[i] as Walker;
      break;
    }
  }
  const hall = hallOf(w);
  if (!wk || !hall) return false;
  const rng = s.rng;
  wk.jx = rng.int(-7, 7);
  wk.jy = -rng.int(0, 10);
  wk.sprite = hasMinster(w) && rng.chance(MONK_SHARE) ? MONK_SPRITE : rng.pick(FOLK_SPRITES);
  wk.mode = WANDER;
  wk.mustered = false;
  wk.moving = false;
  wk.facing = rng.chance(0.5) ? 1 : -1;
  wk.t = rng.range(0, 1);
  wk.pause = 0;

  const hallDoor = doorOf(hall, rng);
  const edge = fromEdge ? nearestBorder(w, hallDoor) : -1;
  if (edge >= 0) {
    // A newcomer: in from the edge nearest the hall, and straight to it.
    aimOutside(wk, edge);
    wk.x = wk.nx;
    wk.y = wk.ny;
    wk.tile = -1;
    wk.goal = hallDoor;
    aim(w, wk, edge);
  } else {
    const door = randomDoor(w, rng, -1);
    const at = door >= 0 ? door : hallDoor;
    aim(w, wk, at);
    wk.x = wk.nx;
    wk.y = wk.ny;
    wk.tile = wk.goal = at;
    wk.pause = rng.range(0, PAUSE_MAX);
  }
  wk.prevX = wk.x;
  wk.prevY = wk.y;
  wk.active = true;
  return true;
}

function sendAway(w: World, s: FolkState): void {
  // The last one in is the first one out: the newest face is the one the town can spare.
  for (let i = s.walkers.length - 1; i >= 0; i--) {
    const wk = s.walkers[i] as Walker;
    if (!wk.active || wk.mode !== WANDER) continue;
    const from = wk.tile >= 0 ? wk.tile : wk.next;
    const edge = nearestBorder(w, from);
    if (edge < 0) {
      wk.active = false;
      return;
    }
    wk.mode = LEAVE;
    wk.goal = edge;
    if (wk.pause > 0) {
      wk.pause = 0;
      depart(w, wk);
    }
    return;
  }
}

/** From standing on `tile`: take the first step toward the goal, or be there already. */
function depart(w: World, wk: Walker): void {
  if (wk.tile === wk.goal) {
    if (wk.mode === LEAVE) {
      wk.mode = EXIT;
      aimOutside(wk, wk.tile);
    }
    return;
  }
  aim(w, wk, stepToward(w, wk.tile, wk.goal, (wk.jx & 1) === 0));
}

/** One tick of the decorative folk. Reads the world; writes only `s`. */
export function updateFolk(w: World, s: FolkState, dt: number): void {
  const want = folkWanted(w.town.folk);
  const fyrd = w.moot.fyrdT > 0;
  let living = residents(s);

  if (living < want) {
    const fromEdge = s.arrivals > 0;
    if (spawn(w, s, fromEdge)) {
      living++;
      if (fromEdge) s.arrivals--;
    }
  } else if (s.arrivals > 0) {
    // The town already shows its full crowd: the newcomer still walks in, and one of them goes indoors.
    s.arrivals--;
    if (spawn(w, s, true)) living++;
  }
  if (s.departures > 0) {
    s.departures--;
    if (living > 0) {
      sendAway(w, s);
      living--;
    }
  }

  const speed = FOLK_SPEED * (fyrd ? FYRD_HURRY : 1);
  for (let i = 0; i < s.walkers.length; i++) {
    const wk = s.walkers[i] as Walker;
    if (!wk.active) continue;
    wk.prevX = wk.x;
    wk.prevY = wk.y;
    wk.moving = false;

    if (wk.mode === WANDER && fyrd !== wk.mustered) {
      wk.mustered = fyrd;
      const hall = fyrd ? hallOf(w) : null;
      if (hall) {
        wk.goal = doorOf(hall, s.rng);
        if (wk.pause > 0) {
          wk.pause = 0;
          depart(w, wk);
        }
      }
    }

    if (wk.pause > 0) {
      // During the fyrd nobody strolls: whoever is at the hall stays there.
      if (fyrd && wk.mode === WANDER && wk.tile === wk.goal) continue;
      wk.pause -= dt;
      if (wk.pause > 0) continue;
      const door = randomDoor(w, s.rng, wk.tile);
      if (door < 0) {
        wk.pause = s.rng.range(PAUSE_MIN, PAUSE_MAX);
        continue;
      }
      wk.goal = door;
      depart(w, wk);
    }

    const dx = wk.nx - wk.x;
    const dy = wk.ny - wk.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    const step = speed * dt;
    if (d > step) {
      wk.x += (dx / d) * step;
      wk.y += (dy / d) * step;
      wk.moving = true;
      wk.t += dt;
      if (dx > 0.5) wk.facing = 1;
      else if (dx < -0.5) wk.facing = -1;
      continue;
    }
    wk.x = wk.nx;
    wk.y = wk.ny;
    if (wk.mode === EXIT) {
      wk.active = false;
      continue;
    }
    wk.tile = wk.next;
    if (wk.tile !== wk.goal) {
      depart(w, wk);
      continue;
    }
    if (wk.mode === LEAVE) {
      depart(w, wk);
    } else if (living > want && !fyrd) {
      // One too many on the street: this one has gone in.
      wk.active = false;
      living--;
    } else {
      wk.pause = s.rng.range(PAUSE_MIN, PAUSE_MAX);
    }
  }
}
