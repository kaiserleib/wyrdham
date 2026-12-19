// Staffing and daily production. Rules: docs/design.md → "The economy".
import { BUILDINGS } from '../../content/buildings';
import { ECON } from '../../content/economy';
import { countNear } from '../../sim/grid';
import { BUILDING_KINDS, type Building } from '../../sim/types';
import type { World } from '../../sim/world';
import { ceorlsYield } from '../favor';

export interface Output {
  food: number;
  wood: number;
  silver: number;
}

/** Float dust from adding 0.8s must not cost a whole unit at the day it comes due. */
const EPS = 1e-9;

/** The distinct `staffOrder`s of kinds that employ anyone, ascending. */
const STAFF_ORDERS: readonly number[] = [
  ...new Set(
    BUILDING_KINDS.filter((k) => BUILDINGS[k].workers > 0).map((k) => BUILDINGS[k].staffOrder),
  ),
].sort((a, b) => a - b);

/** Farms and fishers: the ceorls' tier. */
export function ceorlsMul(w: World): number {
  return ceorlsYield(w);
}

/** Forest plots a woodcutter at (tx, ty) draws on, capped. Also what the reach preview rings. */
export function forestCount(w: World, tx: number, ty: number): number {
  return Math.min(ECON.woodForestCap, countNear(w.map, tx, ty, 'forest', true));
}

/**
 * What this building makes today at its current staff. An alehouse's food is negative:
 * what it brews away. Pass `out` to reuse an object; without one a new one is returned.
 */
export function dailyOutput(
  w: World,
  b: Building,
  out: Output = { food: 0, wood: 0, silver: 0 },
): Output {
  out.food = 0;
  out.wood = 0;
  out.silver = 0;
  const workers = BUILDINGS[b.kind].workers;
  if (workers === 0 || b.buildT > 0 || b.scaredT > 0 || b.staff <= 0) return out;
  const share = b.staff / workers;
  switch (b.kind) {
    case 'farm': {
      const water = countNear(w.map, b.tx, b.ty, 'water', true) > 0 ? ECON.farmWaterMul : 1;
      out.food =
        ECON.farmFood * (ECON.farmSeasonMul[w.cal.season] as number) * water * ceorlsMul(w) * share;
      break;
    }
    case 'fisher':
      out.food =
        ECON.fisherFood * (w.cal.season === 3 ? ECON.fisherWinterMul : 1) * ceorlsMul(w) * share;
      break;
    case 'woodcutter':
      out.wood = ECON.woodPerForest * forestCount(w, b.tx, b.ty) * share;
      break;
    case 'alehouse':
      out.food = -ECON.aleFood * share;
      break;
    case 'market':
      out.silver = ECON.marketSilver * share;
      break;
    default:
      break;
  }
  return out;
}

/** An alehouse with nothing to brew sends its brewer home: it is not working (`isWorking`). */
function benchDryAlehouses(w: World): void {
  if (w.town.food > 0) return;
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (b.kind !== 'alehouse' || b.staff === 0) continue;
    w.town.working -= b.staff;
    b.staff = 0;
  }
}

/** The fyrd is out: everyone leaves their work, except the watch (`BuildingDef.keepsWatch`). */
export function clearStaff(w: World): void {
  let working = 0;
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (BUILDINGS[b.kind].keepsWatch) working += b.staff;
    else b.staff = 0;
  }
  w.town.working = working;
}

function assign(w: World): void {
  const town = w.town;
  let jobs = 0;
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    b.staff = 0;
    if (b.buildT <= 0) jobs += BUILDINGS[b.kind].workers;
  }
  town.jobs = jobs;
  town.working = 0;
  const fyrd = w.moot.fyrdT > 0;
  let free = Math.max(0, Math.floor(town.folk));
  for (let o = 0; o < STAFF_ORDERS.length && free > 0; o++) {
    const order = STAFF_ORDERS[o] as number;
    // `buildings` is oldest first, which is the tie-break.
    for (let i = 0; i < w.buildings.length && free > 0; i++) {
      const b = w.buildings[i] as Building;
      const def = BUILDINGS[b.kind];
      if (def.workers === 0 || def.staffOrder !== order || b.buildT > 0 || b.scaredT > 0) continue;
      if (fyrd && !def.keepsWatch) continue;
      b.staff = Math.min(def.workers, free);
      free -= b.staff;
      town.working += b.staff;
    }
  }
}

/**
 * Hands the folk out to the jobs: ascending `staffOrder`, then oldest first, finished
 * and unscared buildings only, nobody while the fyrd is out. Writes `Building.staff`,
 * `town.jobs` and `town.working`. Runs each day before production, and between days
 * when a building is finished, razed or lost so the town never shows a stale count.
 */
export function staffTown(w: World): void {
  assign(w);
  benchDryAlehouses(w);
}

const scratch: Output = { food: 0, wood: 0, silver: 0 };

/** Whole units out of a building's carry. */
function takeWhole(b: Building, made: number): number {
  b.carry += made;
  const whole = Math.floor(b.carry + EPS);
  if (whole <= 0) return 0;
  b.carry = Math.max(0, b.carry - whole);
  return whole;
}

/** One day: staffing, then what every staffed building makes. Stores only ever get whole units. */
export function workDay(w: World): void {
  assign(w);
  const town = w.town;
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (b.staff === 0 || b.kind === 'alehouse') continue;
    const out = dailyOutput(w, b, scratch);
    if (out.food > 0) town.food += takeWhole(b, out.food);
    else if (out.wood > 0) town.wood += takeWhole(b, out.wood);
    else if (out.silver > 0) town.silver += takeWhole(b, out.silver);
  }
  // Silent help: with no woodcutter standing and too little wood to raise one, the folk
  // glean a little, so losing the last axe is a setback and never the end of building.
  if (town.wood < BUILDINGS.woodcutter.wood) {
    let axe = false;
    for (let i = 0; i < w.buildings.length && !axe; i++) {
      axe = (w.buildings[i] as Building).kind === 'woodcutter';
    }
    if (!axe) town.wood += ECON.gleanWood;
  }
  // The brewers come last, so a harvest brought in today is there to brew.
  benchDryAlehouses(w);
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (b.staff === 0 || b.kind !== 'alehouse') continue;
    const brewed = takeWhole(b, -dailyOutput(w, b, scratch).food);
    town.food = Math.max(0, town.food - brewed);
  }
}
