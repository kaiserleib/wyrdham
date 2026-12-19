// What every terror shares: walking, trading blows with heroes, and hitting buildings.
import { FOE_RULES, FOES } from '../../content/foes';
import { addFear, damageBuilding, damageHero, findHero } from '../../sim/combat';
import { tileCx, tileCy, tileIndex } from '../../sim/grid';
import { MAP_Y, TILE, type Building, type Foe, type Hero } from '../../sim/types';
import type { World } from '../../sim/world';
import type { TerrorExtra } from './state';

/** Centre of a building, playfield px (the hall's is the middle of its four plots). */
export function centreX(b: Building): number {
  return tileCx(b.tx) + (b.kind === 'hall' ? TILE / 2 : 0);
}

export function centreY(b: Building): number {
  return tileCy(b.ty) + (b.kind === 'hall' ? TILE / 2 : 0);
}

/** The bottom edge of a building's plot(s): where its sprite stands. */
export function footY(b: Building): number {
  return MAP_Y + (b.ty + (b.kind === 'hall' ? 2 : 1)) * TILE;
}

export function hallOf(w: World): Building | null {
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (b.kind === 'hall') return b;
  }
  return null;
}

/** Room for one more foe? A full pool counts every refused spawn, so ask first. */
export function canSpawn(w: World): boolean {
  return w.foes.count < w.foes.capacity;
}

/** The start of a terror's tick: where it was, and its timers. */
export function begin(f: Foe, dt: number): void {
  f.prevX = f.x;
  f.prevY = f.y;
  f.vx = 0;
  f.vy = 0;
  f.t += dt;
  f.stateT += dt;
  if (f.flashT > 0) f.flashT = Math.max(0, f.flashT - dt);
  if (f.attackT > 0) f.attackT = Math.max(0, f.attackT - dt);
}

/** One tick's walk toward a point. True on arrival. */
export function walk(f: Foe, x: number, y: number, speed: number, dt: number): boolean {
  const dx = x - f.x;
  const dy = y - f.y;
  if (dx > 0.01) f.facing = 1;
  else if (dx < -0.01) f.facing = -1;
  const d = Math.sqrt(dx * dx + dy * dy);
  const step = speed * dt;
  if (d <= step) {
    f.x = x;
    f.y = y;
    return true;
  }
  f.vx = (dx / d) * speed;
  f.vy = (dy / d) * speed;
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  return false;
}

export function setState(f: Foe, state: Foe['state']): void {
  if (f.state === state) return;
  f.state = state;
  f.stateT = 0;
}

/** The hero nearest a terror within `FOE_RULES.aggroPx`, or null. */
export function heroNear(w: World, f: Foe): Hero | null {
  let best: Hero | null = null;
  let bestD = FOE_RULES.aggroPx * FOE_RULES.aggroPx;
  for (let i = 0; i < w.heroes.count; i++) {
    const h = w.heroes.items[i] as Hero;
    if (!h.active) continue;
    const dx = h.x - f.x;
    const dy = h.y - f.y;
    const d = dx * dx + dy * dy;
    if (d <= bestD) {
      best = h;
      bestD = d;
    }
  }
  return best;
}

/** What the shire in play multiplies every harm its terror does by (`ShireDef.terrorMul.dmg`). */
export function dmgMul(w: World): number {
  return w.shire.terrorMul?.dmg ?? 1;
}

/** A blow at a hero when one is due and it is within reach. */
export function bite(w: World, f: Foe, h: Hero): void {
  const dx = h.x - f.x;
  const dy = h.y - f.y;
  // A big body reaches as far as a blade reaches it (heroes stand off by the same margin).
  const reach = FOE_RULES.meleePx + Math.max(0, f.r - 5);
  if (dx * dx + dy * dy > reach * reach || f.attackT > 0) return;
  f.attackT = FOES[f.kind].attackEvery;
  damageHero(w, h, FOES[f.kind].dmg * dmgMul(w));
}

/**
 * A terror on the ground turns on a hero that comes within `aggroPx` and trades blows
 * like any foe, but it never follows one off: a hero further away than that is let be.
 * True while it is fighting (its own business waits).
 */
export function fightHeroes(w: World, f: Foe, dt: number): boolean {
  let h = findHero(w, f.targetHero);
  if (h) {
    const dx = h.x - f.x;
    const dy = h.y - f.y;
    if (dx * dx + dy * dy > FOE_RULES.aggroPx * FOE_RULES.aggroPx) h = null;
  }
  if (!h) h = heroNear(w, f);
  if (!h) {
    f.targetHero = 0;
    if (f.state === 'fight') setState(f, 'approach');
    return false;
  }
  if (f.state !== 'fight') {
    setState(f, 'fight');
    f.attackT = Math.max(f.attackT, FOES[f.kind].attackEvery / 2);
  }
  f.targetHero = h.id;
  const dx = h.x - f.x;
  const dy = h.y - f.y;
  if (dx * dx + dy * dy > FOE_RULES.meleePx * FOE_RULES.meleePx) {
    walk(f, h.x, h.y, FOES[f.kind].speed, dt);
    return true;
  }
  if (dx > 0) f.facing = 1;
  else if (dx < 0) f.facing = -1;
  bite(w, f, h);
  return true;
}

/** The building a terror is after, if it still stands. */
export function targetOf(w: World, f: Foe, ex: TerrorExtra): Building | null {
  if (f.targetTile < 0 || ex.targetId === 0) return null;
  const b = w.map.building[f.targetTile];
  return b && b.id === ex.targetId ? b : null;
}

export function aimAt(f: Foe, ex: TerrorExtra, b: Building, goalX: number, goalY: number): void {
  f.targetTile = tileIndex(b.tx, b.ty);
  ex.targetId = b.id;
  ex.goalX = goalX;
  ex.goalY = goalY;
}

export function dropTarget(f: Foe, ex: TerrorExtra): void {
  f.targetTile = -1;
  ex.targetId = 0;
}

/**
 * Where a terror stands to be at a building: just below its plot, so the town view (which
 * sorts by feet) draws it in front of the building and not behind.
 */
export function doorY(b: Building): number {
  return footY(b) + 1;
}

export function face(f: Foe, x: number): void {
  if (x > f.x) f.facing = 1;
  else if (x < f.x) f.facing = -1;
}

/** One blow at a building when it is due. True if that brought it down (and frightened the folk). */
export function strike(w: World, f: Foe, b: Building): boolean {
  if (f.attackT > 0) return false;
  f.attackT = FOES[f.kind].attackEvery;
  damageBuilding(w, b, FOES[f.kind].dmg * dmgMul(w));
  if (b.hp > 0) return false;
  addFear(w, FOES[f.kind].fear);
  return true;
}

/** Walk to the hall and hit it until it falls: what the Barrow-King and Skarde do, and Greyback in the end. */
export function siege(w: World, f: Foe, ex: TerrorExtra, dt: number): void {
  let b = targetOf(w, f, ex);
  if (!b || b.kind !== 'hall') {
    b = hallOf(w);
    if (!b) {
      dropTarget(f, ex);
      setState(f, 'approach');
      return;
    }
    aimAt(f, ex, b, centreX(b), doorY(b));
    setState(f, 'approach');
  }
  if (f.state !== 'act') {
    if (!walk(f, ex.goalX, ex.goalY, FOES[f.kind].speed, dt)) return;
    setState(f, 'act');
    f.attackT = Math.max(f.attackT, FOES[f.kind].attackEvery / 2);
  }
  face(f, centreX(b));
  strike(w, f, b);
}
