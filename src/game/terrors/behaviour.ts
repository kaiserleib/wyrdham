// What each terror does once it is on the map. Rules: docs/design.md → "Terrors".
import { BUILDINGS } from '../../content/buildings';
import { FOES, TERROR_RULES } from '../../content/foes';
import { addFear, damageBuilding } from '../../sim/combat';
import { tileAtPx, tileCx, tileCy, tileTx, tileTy } from '../../sim/grid';
import type { Building, Foe } from '../../sim/types';
import type { World } from '../../sim/world';
import { setRelentless, spawnFoe } from '../foes';
import {
  aimAt,
  bite,
  canSpawn,
  centreX,
  centreY,
  doorY,
  dmgMul,
  dropTarget,
  face,
  fightHeroes,
  footY,
  hallOf,
  heroNear,
  setState,
  siege,
  strike,
  targetOf,
  walk,
} from './moves';
import type { TerrorExtra } from './state';

// --- Greyback --------------------------------------------------------------------------------

/** Where the pack stands around him as it arrives. */
const PACK_RING = 12;

export function spawnPack(w: World, f: Foe): void {
  const n = TERROR_RULES.greyback.pack;
  for (let i = 0; i < n; i++) {
    if (!canSpawn(w)) return;
    const a = (i / n) * Math.PI * 2;
    const wolf = spawnFoe(
      w,
      'wolf',
      f.x + Math.cos(a) * PACK_RING,
      f.y + Math.sin(a) * PACK_RING * 0.6,
      f.lairId,
    );
    if (wolf) setRelentless(w, wolf);
  }
}

/** The nearest building he has not been to; after the first, only ones nearer the hall than he is. */
function nextHouse(w: World, f: Foe, ex: TerrorExtra, hall: Building): Building | null {
  const hx = centreX(hall) - f.x;
  const hy = centreY(hall) - f.y;
  const own = ex.visited.length === 0 ? Infinity : hx * hx + hy * hy;
  let best: Building | null = null;
  let bestD = Infinity;
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (b.kind === 'hall' || ex.visited.includes(b.id)) continue;
    const tx = centreX(b) - centreX(hall);
    const ty = centreY(b) - centreY(hall);
    if (tx * tx + ty * ty >= own) continue;
    const dx = centreX(b) - f.x;
    const dy = centreY(b) - f.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      best = b;
      bestD = d;
    }
  }
  return best;
}

export function greyback(w: World, f: Foe, ex: TerrorExtra, dt: number): void {
  if (fightHeroes(w, f, dt)) return;
  let b = targetOf(w, f, ex);
  if (!b) {
    const hall = hallOf(w);
    if (!hall) {
      setState(f, 'approach');
      return;
    }
    b =
      (ex.visited.length < TERROR_RULES.greyback.stops ? nextHouse(w, f, ex, hall) : null) ?? hall;
    aimAt(f, ex, b, centreX(b), doorY(b));
    setState(f, 'approach');
  }
  if (f.state !== 'act') {
    if (!walk(f, ex.goalX, ex.goalY, FOES.greyback.speed, dt)) return;
    setState(f, 'act');
    f.attackT = Math.max(f.attackT, FOES.greyback.attackEvery / 2);
  }
  face(f, centreX(b));
  const atHall = b.kind === 'hall';
  if (atHall) strike(w, f, b);
  ex.stayT += dt;
  if (ex.stayT < TERROR_RULES.greyback.folkEvery) return;
  ex.stayT = 0;
  // Under `world.god` the folk never leave, not even this way.
  if (w.town.folk > 0 && !w.god) {
    w.town.folk--;
    w.events.emit('folkLeft', { count: 1, cause: 'slain' });
  }
  addFear(w, FOES.greyback.fear);
  if (atHall) return;
  ex.visited.push(b.id);
  dropTarget(f, ex);
  setState(f, 'approach');
}

// --- The Barrow-King -------------------------------------------------------------------------

export function barrowking(w: World, f: Foe, ex: TerrorExtra, dt: number): void {
  ex.summonT += dt;
  if (ex.summonT >= TERROR_RULES.barrowking.summonEvery && canSpawn(w)) {
    ex.summonT = 0;
    const wight = spawnFoe(w, 'wight', f.x - f.facing * 10, f.y + 2, 0);
    if (wight) {
      setRelentless(w, wight);
      w.events.emit('sfx', { id: 'wight', x: f.x });
    }
  }
  if (fightHeroes(w, f, dt)) return;
  siege(w, f, ex, dt);
}

// --- Skarde Redsail --------------------------------------------------------------------------

/** Where a boat's crew stands as it lands: all inside the landing plot. */
const CREW_SPOTS: readonly (readonly [number, number])[] = [
  [-7, -4],
  [7, -4],
  [-5, 5],
  [5, 5],
  [0, -8],
  [0, 8],
];

/** The plot boat `n` (0, 1, 2…) lands at: the landing nearest the hall first, then the others in turn. -1 with no landing. */
export function boatLanding(w: World, n: number): number {
  const landings = w.map.landings;
  if (landings.length === 0) return -1;
  const hall = hallOf(w);
  let first = 0;
  let firstD = Infinity;
  if (hall) {
    for (let i = 0; i < landings.length; i++) {
      const t = landings[i] as number;
      const dx = tileCx(tileTx(t)) - centreX(hall);
      const dy = tileCy(tileTy(t)) - centreY(hall);
      const d = dx * dx + dy * dy;
      if (d < firstD) {
        first = i;
        firstD = d;
      }
    }
  }
  return landings[(first + n) % landings.length] as number;
}

/** A boatload of sea-wolves who never go home and can't be bought off. */
export function landCrew(w: World, x: number, y: number): void {
  for (let i = 0; i < TERROR_RULES.skarde.perBoat; i++) {
    if (!canSpawn(w)) return;
    const spot = CREW_SPOTS[i % CREW_SPOTS.length] as readonly [number, number];
    const raider = spawnFoe(w, 'raider', x + spot[0], y + spot[1], 0);
    if (raider) setRelentless(w, raider);
  }
}

export function skarde(w: World, f: Foe, ex: TerrorExtra, dt: number): void {
  const rules = TERROR_RULES.skarde;
  ex.boatT += dt;
  const boats = rules.boats + (w.shire.terrorMul?.boats ?? 0);
  if (ex.boats < boats && ex.boatT >= ex.boats * rules.boatGap) {
    const plot = boatLanding(w, ex.boats);
    ex.boats++;
    if (plot >= 0) landCrew(w, tileCx(tileTx(plot)), tileCy(tileTy(plot)));
  }
  if (fightHeroes(w, f, dt)) return;
  siege(w, f, ex, dt);
}

// --- Grum-and-Grim ---------------------------------------------------------------------------

/** He stops this far short of a plot with a building on it. */
const PROBE_PX = 6;

export function grumgrim(w: World, f: Foe, ex: TerrorExtra, dt: number): void {
  if (fightHeroes(w, f, dt)) return;
  if (f.state === 'act') {
    const b = targetOf(w, f, ex);
    if (b) {
      face(f, centreX(b));
      if (strike(w, f, b) && b.kind !== 'hall') {
        w.events.emit('foeStruck', { kind: 'grumgrim', tx: b.tx, ty: b.ty, what: 'smash' });
      }
      return;
    }
    dropTarget(f, ex);
    setState(f, 'approach');
  }
  const hall = hallOf(w);
  if (!hall) return;
  const gx = centreX(hall);
  const gy = doorY(hall);
  const dx = gx - f.x;
  const dy = gy - f.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  let b: Building | null = null;
  if (d > PROBE_PX) {
    const tile = tileAtPx(f.x + (dx / d) * PROBE_PX, f.y + (dy / d) * PROBE_PX);
    b = tile >= 0 ? (w.map.building[tile] ?? null) : null;
    // The hall he walks up to like everything else does; it is the rest he goes through.
    if (b && b.kind === 'hall') b = null;
  }
  if (!b && walk(f, gx, gy, FOES.grumgrim.speed, dt)) b = hall;
  if (!b) return;
  aimAt(f, ex, b, f.x, f.y);
  setState(f, 'act');
  f.attackT = Math.max(f.attackT, FOES.grumgrim.attackEvery / 2);
}

// --- Hrimfang --------------------------------------------------------------------------------

/** Radians per second round the ring between perches. */
const CIRCLE_SPEED = 1.4;
/** His head above his feet when perched, for the breath. */
const HEAD_UP = 22;
const HEAD_OUT = 9;

/** The dearest standing building that is not the hall (the nearer of equals), or null. */
function dearest(w: World, f: Foe): Building | null {
  let best: Building | null = null;
  let bestCost = -1;
  let bestD = Infinity;
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (b.kind === 'hall') continue;
    const def = BUILDINGS[b.kind];
    const cost = def.wood + def.silver;
    const dx = centreX(b) - f.x;
    const dy = footY(b) - f.y;
    const d = dx * dx + dy * dy;
    if (cost > bestCost || (cost === bestCost && d < bestD)) {
      best = b;
      bestCost = cost;
      bestD = d;
    }
  }
  return best;
}

/** The hall first and every `hallEvery`th perch after; every perch once nothing else stands. */
function nextPerch(w: World, f: Foe, ex: TerrorExtra): Building | null {
  const hall = hallOf(w);
  if (hall && ex.perches % TERROR_RULES.hrimfang.hallEvery === 0) return hall;
  return dearest(w, f) ?? hall;
}

function takeOff(f: Foe, ex: TerrorExtra): void {
  setState(f, 'air');
  ex.airT = TERROR_RULES.hrimfang.airSeconds;
  dropTarget(f, ex);
}

export function hrimfang(w: World, f: Foe, ex: TerrorExtra, dt: number): void {
  const rules = TERROR_RULES.hrimfang;
  if (f.state !== 'air' && f.state !== 'act') setState(f, 'air');
  if (f.state === 'act') {
    const b = targetOf(w, f, ex);
    if (!b || f.stateT >= rules.perchSeconds) {
      takeOff(f, ex);
      return;
    }
    // He goes on breathing with a hero at his feet, and snaps at it.
    const h = heroNear(w, f);
    if (h) bite(w, f, h);
    ex.puffT -= dt;
    if (ex.puffT > 0) return;
    ex.puffT += rules.puffEvery;
    w.events.emit('shot', {
      x0: f.x + f.facing * HEAD_OUT,
      y0: f.y - HEAD_UP,
      x1: centreX(b),
      y1: footY(b) - 8,
      kind: 'frost',
    });
    damageBuilding(w, b, rules.breathPerSec * rules.puffEvery * dmgMul(w));
    if (b.hp <= 0) {
      addFear(w, FOES.hrimfang.fear);
      takeOff(f, ex);
    }
    return;
  }
  let b = targetOf(w, f, ex);
  if (!b) {
    b = nextPerch(w, f, ex);
    if (!b) return;
    aimAt(f, ex, b, centreX(b), footY(b));
  }
  ex.airT -= dt;
  if (ex.airT > 0) {
    // Circling: a ring over the next roof, flattened as the map is seen from above.
    const a = f.t * CIRCLE_SPEED;
    walk(
      f,
      ex.goalX + Math.cos(a) * rules.circlePx,
      ex.goalY + Math.sin(a) * rules.circlePx * 0.5,
      FOES.hrimfang.speed,
      dt,
    );
    return;
  }
  if (!walk(f, ex.goalX, ex.goalY, FOES.hrimfang.speed, dt)) return;
  setState(f, 'act');
  ex.perches++;
  ex.puffT = 0;
  f.attackT = Math.max(f.attackT, FOES.hrimfang.attackEvery / 2);
}
