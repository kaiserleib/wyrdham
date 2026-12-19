// Read-only questions about the town that more than one module asks: the commands
// system, the play UI (to dim buttons and draw reaches) and the bots must agree.
import { BUILDINGS } from '../content/buildings';
import { HEIRLOOM_RULES } from '../content/heirlooms';
import { HERO_RULES } from '../content/heroes';
import { DOOMS } from '../content/moot';
import { FAVOR } from '../content/economy';
import { tierOf } from '../content/factions';
import { countNear, inMap, plotDist, tileIndex } from './grid';
import type { Building, BuildingKind, DoomId, Hero, Need, RejectReason } from './types';
import type { World } from './world';

/** Finished, standing, and (if it needs workers) fully or partly staffed and not scared off. */
export function isWorking(b: Building): boolean {
  if (b.buildT > 0) return false;
  const need = BUILDINGS[b.kind].workers;
  return need === 0 || (b.staff > 0 && b.scaredT <= 0);
}

/** Why `kind` can't be raised on (tx, ty) right now, or null if it can. */
export function canBuild(
  w: World,
  kind: BuildingKind,
  tx: number,
  ty: number,
): RejectReason | null {
  if (kind === 'hall' || !w.offered.includes(kind)) return 'nothing';
  if (!inMap(tx, ty)) return 'terrain';
  const i = tileIndex(tx, ty);
  if (w.map.terrain[i] !== 'meadow') return 'terrain';
  if (w.map.building[i] || w.map.lair[i]) return 'occupied';
  const def = BUILDINGS[kind];
  if (def.needs === 'water' && countNear(w.map, tx, ty, 'water', false) === 0) return 'needsWater';
  if (def.needs === 'forest' && countNear(w.map, tx, ty, 'forest', true) === 0)
    return 'needsForest';
  if (w.town.wood < def.wood || w.town.silver < def.silver) return 'cost';
  return null;
}

/** The reach of a building in plots, with heirlooms applied. */
export function rangeOf(w: World, kind: BuildingKind): number {
  const r = BUILDINGS[kind].range;
  return kind === 'minster' && w.perks.bell ? r + HEIRLOOM_RULES.bellRange : r;
}

/** True if a working building of `kind` reaches plot (tx, ty). */
export function covered(w: World, kind: BuildingKind, tx: number, ty: number): boolean {
  const range = rangeOf(w, kind);
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (b.kind === kind && isWorking(b) && plotDist(b.tx, b.ty, tx, ty) <= range) return true;
  }
  return false;
}

/** Finished buildings of a kind. */
export function countBuildings(w: World, kind: BuildingKind): number {
  let n = 0;
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (b.kind === kind && b.buildT <= 0) n++;
  }
  return n;
}

/** Finished houses at `level` or better. */
export function countHouses(w: World, level: 1 | 2 | 3): number {
  let n = 0;
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (b.kind === 'cot' && b.buildT <= 0 && b.level >= level) n++;
  }
  return n;
}

/** Living huscarls and hunters (not fyrd). */
export function countHeroes(w: World): number {
  let n = 0;
  for (let i = 0; i < w.heroes.count; i++) {
    const h = w.heroes.items[i] as Hero;
    if (h.active && h.kind !== 'fyrd') n++;
  }
  return n;
}

/** The highest level among living huscarls and hunters (not fyrd); 0 with none. */
export function bestHeroLevel(w: World): number {
  let best = 0;
  for (let i = 0; i < w.heroes.count; i++) {
    const h = w.heroes.items[i] as Hero;
    if (h.active && h.kind !== 'fyrd' && h.level > best) best = h.level;
  }
  return best;
}

/** Is a promise's, a charter goal's or an errand's need met right now? */
export function needMet(w: World, need: Need): boolean {
  if (need.building) return countBuildings(w, need.building.kind) >= need.building.count;
  if (need.houses) return countHouses(w, need.houses.level) >= need.houses.count;
  if (need.folk !== undefined) return w.town.folk >= need.folk;
  if (need.silver !== undefined) return w.town.silver >= need.silver;
  if (need.food !== undefined) return w.town.food >= need.food;
  if (need.heroes !== undefined) return countHeroes(w) >= need.heroes;
  if (need.lairsCleared !== undefined) return w.lairsCleared >= need.lairsCleared;
  if (need.wood !== undefined) return w.town.wood >= need.wood;
  if (need.heroLevel !== undefined) return bestHeroLevel(w) >= need.heroLevel;
  const stats = w.run.stats;
  if (need.kills !== undefined) return stats.kills >= need.kills;
  if (need.bounties !== undefined) return stats.bounties >= need.bounties;
  if (need.oaths !== undefined) return stats.oaths >= need.oaths;
  if (need.dooms !== undefined) return stats.dooms >= need.dooms;
  return true;
}

/** Silver a doom costs this year. */
export function doomSilver(w: World, id: DoomId): number {
  const d = DOOMS[id];
  return (d.silver ?? 0) + (d.silverPerYear ?? 0) * (w.cal.year - 1);
}

/** Why a doom can't be proclaimed right now, or null. */
export function canDoom(w: World, id: DoomId): RejectReason | null {
  if (id === 'fyrd' && tierOf(w.town.favor.thegns) === 'bane') return 'favor';
  if (w.moot.cooldown[id] > 0) return 'cooldown';
  if (w.town.food < (DOOMS[id].food ?? 0) || w.town.silver < doomSilver(w, id)) return 'cost';
  return null;
}

/** Damage multiplier for heroes, fyrd and towers from a working smithy. */
export function smithyMul(w: World): number {
  if (!covered0(w, 'smithy')) return 1;
  return w.perks.anvil ? HEIRLOOM_RULES.anvilMul : HERO_RULES.smithyMul;
}

function covered0(w: World, kind: BuildingKind): boolean {
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (b.kind === kind && isWorking(b)) return true;
  }
  return false;
}

/** The bounty a hero of `level` asks before going out. */
export function heroPrice(w: World, level: number): number {
  const mul = tierOf(w.town.favor.thegns) === 'bane' ? FAVOR.thegnsBanePrice : 1;
  return HERO_RULES.price * level * mul;
}
