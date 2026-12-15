// Which building a foe wants. Ties are broken with `world.rng` (reservoir pick), and
// only then, so a run stays the same for a seed.
import { BUILDINGS } from '../../content/buildings';
import { FAVOR } from '../../content/economy';
import { FOE_RULES } from '../../content/foes';
import { HEIRLOOM_RULES } from '../../content/heirlooms';
import { plotDist, tileCx, tileCy } from '../../sim/grid';
import { isWorking } from '../../sim/queries';
import { MAP_COLS, MAP_Y, TILE, type Building, type Foe } from '../../sim/types';
import type { World } from '../../sim/world';

/** Centre of a building, playfield px (the hall's is the middle of its four plots). */
export function buildingCx(b: Building): number {
  return tileCx(b.tx) + (b.kind === 'hall' ? TILE / 2 : 0);
}

export function buildingCy(b: Building): number {
  return tileCy(b.ty) + (b.kind === 'hall' ? TILE / 2 : 0);
}

/** Just below a building's plot(s): where a foe stands to be at it, so the town view (which sorts by feet) draws it in front. */
export function doorY(b: Building): number {
  return MAP_Y + (b.ty + (b.kind === 'hall' ? 2 : 1)) * TILE + 1;
}

function dist2(b: Building, x: number, y: number): number {
  const dx = buildingCx(b) - x;
  const dy = buildingCy(b) - y;
  return dx * dx + dy * dy;
}

/** The building nearest a point that passes `filter` (any building without one), or null. */
export function nearestBuilding(
  w: World,
  x: number,
  y: number,
  filter?: (b: Building) => boolean,
): Building | null {
  let best: Building | null = null;
  let bestD = Infinity;
  let ties = 0;
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (filter && !filter(b)) continue;
    const d = dist2(b, x, y);
    if (d < bestD) {
      best = b;
      bestD = d;
      ties = 1;
    } else if (d === bestD) {
      ties++;
      if (w.rng.next() * ties < 1) best = b;
    }
  }
  return best;
}

/** What an ettin wants: the dearest building (wood + silver), the nearer of equals. Never the hall: that is the terror's to take. */
export function costliestBuilding(w: World, x: number, y: number): Building | null {
  let best: Building | null = null;
  let bestCost = -1;
  let bestD = Infinity;
  let ties = 0;
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (b.kind === 'hall') continue;
    const def = BUILDINGS[b.kind];
    const cost = def.wood + def.silver;
    const d = dist2(b, x, y);
    if (cost > bestCost || (cost === bestCost && d < bestD)) {
      best = b;
      bestCost = cost;
      bestD = d;
      ties = 1;
    } else if (cost === bestCost && d === bestD) {
      ties++;
      if (w.rng.next() * ties < 1) best = b;
    }
  }
  return best;
}

/** True if a working minster turns wights on plot (tx, ty). Never at the monks' bane. */
export function warded(w: World, tx: number, ty: number): boolean {
  if (w.town.favor.monks <= FAVOR.bane) return false;
  const range = FOE_RULES.wight.wardRange + (w.perks.bell ? HEIRLOOM_RULES.bellRange : 0);
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (b.kind === 'minster' && isWorking(b) && plotDist(b.tx, b.ty, tx, ty) <= range) return true;
  }
  return false;
}

export function isWolfBait(b: Building): boolean {
  return (b.kind === 'farm' || b.kind === 'fisher' || b.kind === 'woodcutter') && isWorking(b);
}

// The wolf's filter needs to know who is asking; set just before each search.
let packWorld: World | null = null;
let packWolf: Foe | null = null;

function freeBait(b: Building): boolean {
  if (!isWolfBait(b) || !packWorld) return false;
  const tile = b.ty * MAP_COLS + b.tx;
  const foes = packWorld.foes;
  for (let i = 0; i < foes.count; i++) {
    const f = foes.items[i] as Foe;
    if (f.active && f !== packWolf && f.kind === 'wolf' && f.targetTile === tile) return false;
  }
  return true;
}

/** What a wolf wants: the nearest work building no other wolf is at or heading for, else the nearest. */
export function wolfBait(w: World, wolf: Foe): Building | null {
  packWorld = w;
  packWolf = wolf;
  const b =
    nearestBuilding(w, wolf.x, wolf.y, freeBait) ?? nearestBuilding(w, wolf.x, wolf.y, isWolfBait);
  packWorld = null;
  packWolf = null;
  return b;
}

// The wight's filters need the world; it is set just before each search.
let wardWorld: World | null = null;

function openHouse(b: Building): boolean {
  return b.kind === 'cot' && b.buildT <= 0 && wardWorld !== null && !warded(wardWorld, b.tx, b.ty);
}

function freshHouse(b: Building): boolean {
  return b.hauntT <= 0 && openHouse(b);
}

/** A house a wight may haunt: finished and outside every ward. */
export function isWightHouse(w: World, b: Building): boolean {
  wardWorld = w;
  const ok = openHouse(b);
  wardWorld = null;
  return ok;
}

/** The nearest unwarded house, one not already haunted if there is any. */
export function wightHouse(w: World, x: number, y: number): Building | null {
  wardWorld = w;
  const b = nearestBuilding(w, x, y, freshHouse) ?? nearestBuilding(w, x, y, openHouse);
  wardWorld = null;
  return b;
}
