// The reeve: a priority planner that reads the world the way a player reads the screen
// and gives one order at a time. Three skills (skills.ts) differ in how often it orders,
// how well it places and how far ahead it thinks; none of them sees anything a person
// can't (no rng peeking, no foe internals).
import { BUILDINGS } from '../../content/buildings';
import { CAL, ECON, FAVOR, HOUSES, SEASON_SECONDS } from '../../content/economy';
import { FOES } from '../../content/foes';
import { PETITIONS } from '../../content/moot';
import { createRng, type Rng } from '../../engine/rng';
import {
  countNear,
  inMap,
  plotDist,
  tileCx,
  tileCy,
  tileIndex,
  tileTx,
  tileTy,
} from '../../sim/grid';
import { canBuild, canDoom, doomSilver, heroPrice, needMet, rangeOf } from '../../sim/queries';
import {
  MAP_COLS,
  TILE,
  TILE_COUNT,
  type Building,
  type BuildingKind,
  type Effect,
  type Foe,
  type Hero,
  type Lair,
  type Need,
  type OathOffer,
} from '../../sim/types';
import { issue, reignYears, type World } from '../../sim/world';
import { currentErrand } from '../errands';
import { wantsNow } from '../favor';
import { SKILLS, type BotSkill } from './skills';

export interface Bot {
  readonly name: string;
  /** The hall can't be hurt and the folk never leave (`world.god`) for the whole run. */
  readonly god: boolean;
  /** Called once per run, after the world is built. Bots seed their own rng from the run seed. */
  start(w: World): void;
  /** Called every tick before the systems run. */
  decide(w: World): void;
}

/** Never gives an order: proves nothing crashes with no player. */
export function idleBot(): Bot {
  return { name: 'idle', god: false, start() {}, decide() {} };
}

/** Plays for real: a reeve raising a town. */
export function reeveBot(skill: BotSkill = SKILLS.typical): Bot {
  return reeve(`reeve-${skill.name}`, skill, false);
}

/** The same reeve with the hall unhurtable: for filming, screenshots and "does the run hold up" tests. */
export function godBot(skill: BotSkill = SKILLS.expert): Bot {
  return reeve(`god-${skill.name}`, skill, true);
}

// --- Reading the town -------------------------------------------------------------------

/** Food a folk eats in a year, and what each food building makes in one at full staff. */
const DAYS = CAL.daysPerSeason;
const EAT_YEAR = ECON.eatPerFolk * DAYS * 4;
const FARM_YEAR =
  ECON.farmFood * DAYS * (ECON.farmSeasonMul[0] + ECON.farmSeasonMul[1] + ECON.farmSeasonMul[2]);
const FISHER_YEAR = ECON.fisherFood * DAYS * (3 + ECON.fisherWinterMul);
const ALE_YEAR = ECON.aleFood * DAYS * 4;

interface Town {
  n: Record<BuildingKind, number>;
  hall: Building;
  /** Beds once every site is finished. */
  beds: number;
  houses: number;
  /** Finished houses at croft or better, and at longhouse. */
  crofts: number;
  longhouses: number;
  /** Silver a season the houses and markets bring, near enough. */
  income: number;
  /** Wood a season the woodcutters bring, the winter hearths taken off. */
  woodSeason: number;
  bestHeroLevel: number;
  jobs: number;
  foodYear: number;
  heroes: number;
  minHeroLevel: number;
  /** Raiders, ettins and terrors on the map. */
  dangers: number;
  raiders: number;
  towers: number;
}

const town: Town = {
  n: {} as Record<BuildingKind, number>,
  hall: null as unknown as Building,
  beds: 0,
  houses: 0,
  crofts: 0,
  longhouses: 0,
  income: 0,
  woodSeason: 0,
  bestHeroLevel: 0,
  jobs: 0,
  foodYear: 0,
  heroes: 0,
  minHeroLevel: 0,
  dangers: 0,
  raiders: 0,
  towers: 0,
};

function nearWater(w: World, tx: number, ty: number): boolean {
  return countNear(w.map, tx, ty, 'water', true) > 0;
}

function read(w: World): boolean {
  const t = town;
  for (const k in BUILDINGS) t.n[k as BuildingKind] = 0;
  let hall: Building | null = null;
  t.beds = HOUSES.hallBeds;
  t.houses = 0;
  t.crofts = 0;
  t.longhouses = 0;
  t.income = 0;
  t.woodSeason = 0;
  t.jobs = 0;
  t.foodYear = 0;
  t.towers = 0;
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    t.n[b.kind]++;
    t.jobs += BUILDINGS[b.kind].workers;
    if (b.kind === 'hall') hall = b;
    else if (b.kind === 'cot') {
      t.houses++;
      t.beds += HOUSES.beds[b.level - 1] as number;
      if (b.buildT <= 0) {
        if (b.level >= 2) t.crofts++;
        if (b.level >= 3) t.longhouses++;
        t.income += ECON.tithe[b.level - 1] as number;
      }
    } else if (b.kind === 'market') {
      t.income += ECON.marketSilver * DAYS;
    } else if (b.kind === 'woodcutter') {
      const trees = Math.min(ECON.woodForestCap, countNear(w.map, b.tx, b.ty, 'forest', true));
      t.woodSeason += trees * ECON.woodPerForest * DAYS;
    } else if (b.kind === 'farm') {
      t.foodYear += FARM_YEAR * (nearWater(w, b.tx, b.ty) ? ECON.farmWaterMul : 1);
    } else if (b.kind === 'fisher') t.foodYear += FISHER_YEAR;
    else if (b.kind === 'alehouse') t.foodYear -= ALE_YEAR;
    else if (b.kind === 'tower' && b.buildT <= 0) t.towers++;
  }
  if (!hall) return false;
  t.hall = hall;
  // One season in four burns the hearths.
  t.woodSeason -= ((t.houses * ECON.hearthPerHouse + ECON.hearthHall) * DAYS) / 4;
  t.heroes = 0;
  t.minHeroLevel = 9;
  t.bestHeroLevel = 0;
  for (let i = 0; i < w.heroes.count; i++) {
    const h = w.heroes.items[i] as Hero;
    if (!h.active || h.kind === 'fyrd') continue;
    t.heroes++;
    if (h.level < t.minHeroLevel) t.minHeroLevel = h.level;
    if (h.level > t.bestHeroLevel) t.bestHeroLevel = h.level;
  }
  t.dangers = 0;
  t.raiders = 0;
  for (let i = 0; i < w.foes.count; i++) {
    const f = w.foes.items[i] as Foe;
    if (!f.active) continue;
    if (f.kind === 'raider') t.raiders++;
    if (f.kind === 'raider' || f.kind === 'ettin' || FOES[f.kind].terror) t.dangers++;
  }
  return true;
}

function offers(w: World, kind: BuildingKind): boolean {
  return w.offered.includes(kind);
}

function hasThreat(w: World, kind: string): boolean {
  const rules = w.shire.threats;
  for (let i = 0; i < rules.length; i++) if (rules[i]?.kind === kind) return true;
  return false;
}

function hallDist(tx: number, ty: number): number {
  const h = town.hall;
  // The hall is 2×2: distance to the nearer of its plots.
  const dx = tx < h.tx ? h.tx - tx : tx > h.tx + 1 ? tx - h.tx - 1 : 0;
  const dy = ty < h.ty ? h.ty - ty : ty > h.ty + 1 ? ty - h.ty - 1 : 0;
  return Math.max(dx, dy);
}

/** Plots to the nearest lair still sending things, or landing. 99 with none. */
function troubleDist(w: World, tx: number, ty: number): number {
  let best = 99;
  for (let i = 0; i < w.lairs.length; i++) {
    const l = w.lairs[i] as Lair;
    if (!l.cleared) best = Math.min(best, plotDist(tx, ty, l.tx, l.ty));
  }
  for (let i = 0; i < w.map.landings.length; i++) {
    const t = w.map.landings[i] as number;
    best = Math.min(best, plotDist(tx, ty, tileTx(t), tileTy(t)));
  }
  return best;
}

/** Buildings of `kind` (sites too) within `range` plots. */
function near(w: World, kind: BuildingKind, tx: number, ty: number, range: number): number {
  let n = 0;
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (b.kind === kind && plotDist(b.tx, b.ty, tx, ty) <= range) n++;
  }
  return n;
}

/** Houses within `range` of a plot that no `kind` reaches yet. */
function unserved(w: World, kind: BuildingKind, tx: number, ty: number): number {
  const range = rangeOf(w, kind);
  let n = 0;
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (b.kind !== 'cot' || plotDist(b.tx, b.ty, tx, ty) > range) continue;
    if (near(w, kind, b.tx, b.ty, range) === 0) n++;
  }
  return n;
}

function freeMeadow(w: World, tx: number, ty: number, range: number): number {
  let n = 0;
  for (let dy = -range; dy <= range; dy++) {
    for (let dx = -range; dx <= range; dx++) {
      if (!inMap(tx + dx, ty + dy)) continue;
      const i = tileIndex(tx + dx, ty + dy);
      if (w.map.terrain[i] === 'meadow' && !w.map.building[i] && !w.map.lair[i]) n++;
    }
  }
  return n;
}

/** Houses no well reaches. */
function dryHouses(w: World): number {
  let n = 0;
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (b.kind === 'cot' && near(w, 'well', b.tx, b.ty, rangeOf(w, 'well')) === 0) n++;
  }
  return n;
}

// --- Placing -----------------------------------------------------------------------------

/** How good plot (tx, ty) is for `kind`: what a careful player weighs before RAISE. */
function score(w: World, kind: BuildingKind, tx: number, ty: number): number {
  const d = hallDist(tx, ty);
  const trouble = troubleDist(w, tx, ty);
  const water8 = countNear(w.map, tx, ty, 'water', true);
  const water4 = countNear(w.map, tx, ty, 'water', false);
  const forest = countNear(w.map, tx, ty, 'forest', true);
  // Don't waste the plots only a farm, a fisher or a woodcutter can use well.
  const waste = (water8 > 0 ? 3 : 0) + (forest >= 2 ? 2 : 0);
  const shy = trouble <= 2 ? 4 : trouble === 3 ? 1.5 : 0;
  switch (kind) {
    case 'cot':
      return (
        -0.4 * d -
        waste -
        shy +
        (near(w, 'well', tx, ty, rangeOf(w, 'well')) > 0 ? 4 : 0) +
        (near(w, 'alehouse', tx, ty, rangeOf(w, 'alehouse')) > 0 ? 2 : 0) +
        (near(w, 'minster', tx, ty, rangeOf(w, 'minster')) > 0 ? 2 : 0) +
        (near(w, 'market', tx, ty, rangeOf(w, 'market')) > 0 ? 1.5 : 0) +
        Math.min(4, near(w, 'cot', tx, ty, 2)) * 0.6
      );
    case 'farm':
      return (water8 > 0 ? 6 : 0) - (water4 > 0 ? 1 : 0) - 0.3 * d - shy - (forest >= 2 ? 2 : 0);
    case 'fisher':
      return -0.3 * d - shy;
    case 'woodcutter':
      return 2 * Math.min(ECON.woodForestCap, forest) - 0.3 * d - (water8 > 0 ? 2 : 0);
    case 'well':
      return 3 * unserved(w, 'well', tx, ty) + 0.4 * freeMeadow(w, tx, ty, 2) - waste - 0.2 * d;
    case 'alehouse':
    case 'minster':
      // A longhouse needs both, so each goes where the other already reaches.
      return (
        3 * unserved(w, kind, tx, ty) +
        1.5 * near(w, kind === 'alehouse' ? 'minster' : 'alehouse', tx, ty, 2) +
        0.2 * freeMeadow(w, tx, ty, rangeOf(w, kind)) -
        waste -
        0.2 * d
      );
    case 'market':
      return (
        3 * unserved(w, kind, tx, ty) +
        0.2 * freeMeadow(w, tx, ty, rangeOf(w, kind)) -
        waste -
        0.2 * d
      );
    case 'tower': {
      // Where the arrows cover the hall and the way the trouble comes.
      const cover = d <= 2 ? 3 : 0;
      return cover - Math.abs(trouble - 3) * 0.8 - waste - near(w, 'tower', tx, ty, 2) * 2;
    }
    case 'runestone':
      // Out of the way of whatever comes down from the lair.
      return 0.6 * Math.min(trouble, 6) - 0.2 * d - waste;
    default:
      return -0.5 * d - waste - shy;
  }
}

// Scratch list of candidate plots.
const spots: number[] = [];

/** The plot this skill would pick for `kind`, or -1 if none fits. */
function pick(w: World, skill: BotSkill, rng: Rng, kind: BuildingKind): number {
  if (skill.place === 'first') {
    // The first legal plot from a random start: no looking around.
    const from = rng.int(0, TILE_COUNT - 1);
    for (let n = 0; n < TILE_COUNT; n++) {
      const i = (from + n) % TILE_COUNT;
      if (canBuild(w, kind, i % MAP_COLS, Math.floor(i / MAP_COLS)) === null) return i;
    }
    return -1;
  }
  spots.length = 0;
  for (let i = 0; i < TILE_COUNT; i++) {
    if (canBuild(w, kind, tileTx(i), tileTy(i)) === null) spots.push(i);
  }
  if (spots.length === 0) return -1;
  // A typical player weighs a handful of plots near where they are looking, not the map.
  // What has a reach is drawn on the map before RAISE, so those are placed with more care.
  const reach = BUILDINGS[kind].range > 0;
  const looks = skill.place === 'few' ? Math.min(reach ? 14 : 6, spots.length) : spots.length;
  let best = -1;
  let bestScore = -Infinity;
  for (let n = 0; n < looks; n++) {
    const i = (skill.place === 'few' ? spots[rng.int(0, spots.length - 1)] : spots[n]) as number;
    // No two players pick quite the same plot.
    const s = score(w, kind, tileTx(i), tileTy(i)) + rng.next() * 0.8;
    if (s > bestScore) {
      best = i;
      bestScore = s;
    }
  }
  return best;
}

// --- The moot ----------------------------------------------------------------------------

function keepable(w: World, need: Need): boolean {
  const t = w.town;
  if (need.building) {
    const kind = need.building.kind;
    if (!offers(w, kind)) return false;
    return town.n[kind] >= need.building.count || t.silver + 30 >= BUILDINGS[kind].silver;
  }
  if (need.houses) return offers(w, 'well') && town.houses >= need.houses.count;
  if (need.food !== undefined) return t.food >= need.food * 0.6;
  if (need.silver !== undefined) return t.silver >= need.silver * 0.5;
  if (need.heroes !== undefined) return town.heroes >= need.heroes - 1 && offers(w, 'hide');
  if (need.folk !== undefined) return t.folk >= need.folk;
  return true;
}

function affordable(w: World, e: Effect, keepSilver: number): boolean {
  const t = w.town;
  if (e.food !== undefined && e.food < 0 && t.food + e.food < t.folk * 1.5 + 10) return false;
  if (e.wood !== undefined && e.wood < 0 && t.wood + e.wood < 10) return false;
  if (e.silver !== undefined && e.silver < 0 && t.silver + e.silver < keepSilver + 10) return false;
  // Don't push a faction to its bane for a favour.
  const f = t.favor;
  if ((e.ceorls ?? 0) < 0 && f.ceorls + (e.ceorls ?? 0) <= 30) return false;
  if ((e.thegns ?? 0) < 0 && f.thegns + (e.thegns ?? 0) <= 30) return false;
  if ((e.monks ?? 0) < 0 && f.monks + (e.monks ?? 0) <= 30) return false;
  return true;
}

// --- The bot -----------------------------------------------------------------------------

/** Days of winter hearth wood to have in store before autumn's building goes on. */
function hearthWood(w: World): number {
  if (w.cal.season < 2) return 0;
  const days = w.cal.season === 3 ? DAYS - w.cal.day : DAYS;
  return (town.houses * ECON.hearthPerHouse + ECON.hearthHall) * days;
}

function charterNeed<K extends keyof Need>(w: World, key: K): Need[K] | undefined {
  const charter = w.shire.charter;
  for (let i = 0; i < charter.length; i++) {
    const v = charter[i]?.need[key];
    if (v !== undefined) return v;
  }
  return undefined;
}

function reeve(name: string, skill: BotSkill, god: boolean): Bot {
  let rng: Rng = createRng('bot');
  let wait = 0;
  // Wants, rebuilt at each decision: kinds in priority order.
  const wants: BuildingKind[] = [];

  function want(kind: BuildingKind, w: World): void {
    if (offers(w, kind) && !wants.includes(kind)) wants.push(kind);
  }

  // What a reeve remembers: the town at the last few season turns (oldest first), and
  // how long Wuffa's errand has been waiting.
  const mem = {
    season: -1,
    n: 0,
    folk: [0, 0, 0, 0, 0],
    crofts: [0, 0, 0, 0, 0],
    kills: [0, 0, 0, 0, 0],
    errand: -2,
    errandDay: 0,
    /** The oath sworn at the last sitting, and the kinds of oath this reign has seen broken. */
    sworn: null as OathOffer | null,
    broken: [] as string[],
  };

  function remember(w: World): void {
    if (w.errand.index !== mem.errand) {
      mem.errand = w.errand.index;
      mem.errandDay = w.cal.dayCount;
    }
    const season = (w.cal.year - 1) * 4 + w.cal.season;
    if (season === mem.season) return;
    mem.season = season;
    if (mem.n === mem.folk.length) {
      for (let i = 1; i < mem.n; i++) {
        mem.folk[i - 1] = mem.folk[i] as number;
        mem.crofts[i - 1] = mem.crofts[i] as number;
        mem.kills[i - 1] = mem.kills[i] as number;
      }
    } else mem.n++;
    mem.folk[mem.n - 1] = w.town.folk;
    mem.crofts[mem.n - 1] = town.crofts;
    mem.kills[mem.n - 1] = w.run.stats.kills;
  }

  /** Wuffa's errand, for a reeve who reads the strip. */
  function errandNeed(w: World): Need | null {
    return skill.errands ? (currentErrand(w)?.need ?? null) : null;
  }

  /**
   * The chance, 0..1, that an oath sworn now is kept: what a person reckons from how the
   * town has grown over the last year and what it can pay for. Nothing here reads the future.
   */
  function oathOdds(w: World, o: OathOffer): number {
    const t = w.town;
    const need = o.need;
    const s = o.seasons;
    // Seasons the memory spans; a reign too young to have a pace is judged by a cautious one.
    const span = mem.n - 1 + (w.cal.day + 1) / DAYS;
    const young = mem.n < 3;
    // The last Yule is judged with the terror in the burh: what a fight takes is a poor thing to swear on.
    const yule = reignYears(w.shire) * 4 - ((w.cal.year - 1) * 4 + w.cal.season);
    const atYule = s >= yule;
    // Wood and silver the town will have to spare by then: half of what comes in is already spoken for.
    const spare = skill.tricks ? 0.5 : 0.35;
    const wood = t.wood + Math.max(0, town.woodSeason) * s * spare;
    const silver = t.silver + town.income * s * spare;
    let odds = 0;
    if (need.folk !== undefined) {
      const gap = Math.max(1, need.folk - t.folk);
      const rate = young ? 2.2 : (t.folk - (mem.folk[0] as number)) / span;
      // Beds are wood: two heads to a cot.
      const cots = Math.max(0, need.folk + 2 - town.beds) / 2;
      odds = ((rate * s) / gap) * 0.8 * Math.min(1, wood / Math.max(1, cots * BUILDINGS.cot.wood));
      if (atYule) odds *= 0.7;
    } else if (need.houses) {
      if (need.houses.level === 2) {
        const gap = Math.max(1, need.houses.count - town.crofts);
        const rate = young ? 0.7 : (town.crofts - (mem.crofts[0] as number)) / span;
        // A planner sinks wells for it: every cot standing is a croft in waiting.
        const cots =
          skill.plans && offers(w, 'well') ? Math.min(town.houses - town.crofts, gap) : 0;
        const raise = Math.max(0, gap - cots) * BUILDINGS.cot.wood + BUILDINGS.well.wood;
        odds = ((rate * s + cots * 0.5) / gap) * 0.8 * Math.min(1, wood / raise);
      } else {
        const gap = need.houses.count - town.longhouses;
        if (town.n.minster >= 1 && town.n.alehouse >= 1) odds = town.crofts >= gap + 2 ? 0.8 : 0.5;
        else if (skill.plans && s >= 5 && town.crofts >= 4) {
          odds = Math.min(0.6, (silver / BUILDINGS.minster.silver) * 0.6);
        } else odds = 0.1;
      }
      if (atYule) odds *= 0.8;
    } else if (need.food !== undefined) {
      // The harvest to come, less what the folk eat while it comes in.
      const surplus = town.foodYear * 0.9 - Math.max(t.folk, town.beds) * EAT_YEAR * (s / 4);
      odds = (surplus / Math.max(1, need.food - t.food)) * 0.7;
    } else if (need.silver !== undefined) {
      odds = skill.plans ? ((town.income * s) / Math.max(1, need.silver - t.silver)) * spare : 0.3;
    } else if (need.heroLevel !== undefined) {
      const lodged = town.n.hide + town.n.lodge > 0;
      if (need.heroLevel <= town.bestHeroLevel + 1 && (lodged || skill.plans)) {
        odds = need.heroLevel <= 1 ? 0.85 : need.heroLevel === 2 ? 0.75 : 0.5;
        if (!lodged)
          odds *= Math.min(0.7, silver / BUILDINGS.hide.silver, wood / BUILDINGS.hide.wood);
        odds *= Math.min(1, s / 5);
      }
    } else if (need.lairsCleared !== undefined) {
      if (town.heroes >= 1 && skill.clearsLairs) {
        odds = town.heroes >= 2 ? 0.85 : 0.7;
        odds *= Math.min(1, silver / (heroPrice(w, town.minHeroLevel) + 20));
      } else odds = 0.2;
      odds *= Math.min(1, s / 4);
    } else if (need.kills !== undefined) {
      const guarded = town.heroes + town.towers > 0;
      const rate = young
        ? guarded
          ? 2
          : 0
        : (w.run.stats.kills - (mem.kills[0] as number)) / span;
      odds = ((rate * s) / Math.max(1, need.kills - w.run.stats.kills)) * 0.6;
    } else if (need.building) {
      const kind = need.building.kind;
      const def = BUILDINGS[kind];
      const lack = Math.max(1, need.building.count - town.n[kind]);
      if (!skill.plans) odds = 0.3;
      else {
        const pay = Math.min(
          def.silver > 0 ? silver / (lack * def.silver) : 2,
          def.wood > 0 ? wood / (lack * def.wood) : 2,
        );
        // A dear thing has to be all but paid for already.
        odds = Math.min(0.9, (def.silver >= 50 ? pay - 0.25 : pay) * 0.8);
        // The terror and the ettins smash what stands out.
        if (atYule && kind === 'tower') odds *= 0.6;
        if (kind === 'runestone' && hasThreat(w, 'ettin')) odds *= 0.6;
      }
    }
    // Once bitten: an oath of this kind broken before is trusted less.
    const bitten = mem.broken.indexOf(o.id);
    if (bitten >= 0) odds *= 0.6;
    return odds < 0 ? 0 : odds > 0.95 ? 0.95 : odds;
  }

  /** The spring moot: which offer to swear, or none. */
  function swear(w: World): void {
    const offered = w.moot.oathOffer;
    if (!offered) return;
    // Last year's oath: if what it asked still isn't there, it was broken (near enough).
    if (mem.sworn && !needMet(w, mem.sworn.need) && !mem.broken.includes(mem.sworn.id)) {
      mem.broken.push(mem.sworn.id);
    }
    mem.sworn = null;
    let choice = -1;
    if (skill.oaths === 'none') {
      // Swears nothing.
    } else if (skill.oaths === 'whim') {
      // No reckoning: half the time none, else whichever card is nearest the thumb.
      if (rng.next() < 0.5) choice = rng.int(0, offered.length - 1);
    } else {
      // Wuffa's errand asks for an oath: then a likely one will do.
      const floor = errandNeed(w)?.oaths !== undefined ? 0.45 : 0.6;
      let best = 0;
      for (let i = 0; i < offered.length; i++) {
        const o = offered[i] as OathOffer;
        const odds = oathOdds(w, o);
        if (odds < floor) continue;
        const worth = skill.oaths === 'best' ? o.renown * odds : odds + o.renown / 10000;
        if (worth > best) {
          best = worth;
          choice = i;
        }
      }
    }
    mem.sworn = offered[choice] ?? null;
    issue(w, { type: 'oath', choice });
  }

  /** Silver the charter and sworn promises say to keep in the hoard by now. */
  function silverKept(w: World): number {
    if (!skill.plans) return 0;
    let keep = 0;
    const goal = charterNeed(w, 'silver');
    if (goal !== undefined) {
      // Save toward it through the last year; spend freely before.
      const from = SEASON_SECONDS * 4 * (reignYears(w.shire) - 1) - SEASON_SECONDS;
      const span = SEASON_SECONDS * 4;
      keep = goal * Math.max(0, Math.min(1, (w.run.time - from) / span));
    }
    for (let i = 0; i < w.moot.promises.length; i++) {
      const p = w.moot.promises[i];
      if (p && p.need.silver !== undefined && p.seasonsLeft <= 3) {
        keep = Math.max(keep, p.seasonsLeft <= 2 ? p.need.silver : p.need.silver * 0.5);
      }
    }
    // An errand for a hoard is worked toward only once it is most of the way there.
    const errand = errandNeed(w)?.silver;
    if (errand !== undefined && w.town.silver >= errand * 0.6) keep = Math.max(keep, errand);
    return keep;
  }

  function answer(w: World): void {
    const def = PETITIONS.find((p) => p.id === w.moot.pending);
    if (!def) return;
    const yes = def.options[0];
    let ok = affordable(w, yes.effect, silverKept(w));
    if (ok && yes.promise) ok = skill.plans ? keepable(w, yes.promise.need) : rng.next() < 0.5;
    issue(w, { type: 'petition', choice: ok ? 0 : 1 });
  }

  function dooms(w: World): boolean {
    const t = w.town;
    const hall = town.hall;
    const hx = tileCx(hall.tx) + TILE / 2;
    const hy = tileCy(hall.ty) + TILE / 2;
    // The fyrd: something dangerous at the hall and no hero beside it.
    // A planner keeps the fyrd for the terror once the last year has come.
    const saved = skill.plans && w.cal.year >= reignYears(w.shire) && !w.terror.arrived;
    if (town.dangers > 0 && !saved && canDoom(w, 'fyrd') === null && t.folk >= 6) {
      let atHall = false;
      for (let i = 0; i < w.foes.count && !atHall; i++) {
        const f = w.foes.items[i] as Foe;
        if (!f.active || (f.kind !== 'raider' && f.kind !== 'ettin' && !FOES[f.kind].terror))
          continue;
        if (f.state === 'air') continue;
        const dx = f.x - hx;
        const dy = f.y - hy;
        // A terror anywhere near; the others only once they are on the hall itself.
        if (FOES[f.kind].terror) atHall = dx * dx + dy * dy < 44 * 44;
        else {
          atHall =
            hall.hp < hall.maxHp * 0.5 &&
            f.targetTile >= 0 &&
            w.map.building[f.targetTile] === hall &&
            f.state === 'act';
        }
      }
      let guarded = false;
      for (let i = 0; i < w.heroes.count && !guarded; i++) {
        const h = w.heroes.items[i] as Hero;
        if (!h.active || h.kind === 'fyrd') continue;
        const dx = h.x - hx;
        const dy = h.y - hy;
        guarded = dx * dx + dy * dy < 40 * 40;
      }
      // Against a terror every spear counts, hero or no.
      if (atHall && (!guarded || w.terror.arrived)) {
        issue(w, { type: 'doom', id: 'fyrd' });
        return true;
      }
    }
    // The geld: more sea-wolves ashore than there are defenders. It does nothing to Skarde's crew.
    if (
      !w.terror.arrived &&
      town.raiders > town.heroes + town.towers + (skill.tricks ? 1 : 0) &&
      canDoom(w, 'geld') === null &&
      t.silver - doomSilver(w, 'geld') >= silverKept(w) * 0.5
    ) {
      issue(w, { type: 'doom', id: 'geld' });
      return true;
    }
    if (t.mood < 40 && t.food >= 30 + t.folk * 2 && canDoom(w, 'feast') === null) {
      issue(w, { type: 'doom', id: 'feast' });
      return true;
    }
    // The ceorls count cheer at the season's end: a feast in its last days, when the store is full.
    if (
      skill.factions &&
      t.mood >= 46 &&
      t.mood < 60 &&
      w.cal.day >= 8 &&
      t.favor.ceorls < FAVOR.boon + 6 &&
      t.food >= 40 + t.folk * 3 &&
      canDoom(w, 'feast') === null
    ) {
      issue(w, { type: 'doom', id: 'feast' });
      return true;
    }
    // The grumbling outlasts the reign: two tithes for nothing in the last winter.
    if (
      skill.tricks &&
      w.cal.year >= reignYears(w.shire) &&
      w.cal.season === 3 &&
      t.mood >= 45 &&
      canDoom(w, 'tithe') === null
    ) {
      issue(w, { type: 'doom', id: 'tithe' });
      return true;
    }
    return false;
  }

  function bounties(w: World): boolean {
    if (town.heroes === 0) return false;
    const t = w.town;
    const price = heroPrice(w, town.minHeroLevel);
    // A lair the charter asks for is paid for out of the savings too.
    let charterLair = skill.plans && (charterNeed(w, 'lairsCleared') ?? 0) > w.lairsCleared;
    // A lair sworn at the moot is as pressing as one the king asks for.
    if (skill.plans) {
      for (let i = 0; i < w.moot.promises.length; i++) {
        const sworn = w.moot.promises[i]?.need.lairsCleared;
        if (sworn !== undefined && sworn > w.lairsCleared) charterLair = true;
      }
    }
    // Wuffa asks for silver on a lair, or a lair cleared: one post is cheap.
    const errand = errandNeed(w);
    const asked =
      errand !== null &&
      ((errand.bounties !== undefined && w.run.stats.bounties < errand.bounties) ||
        (errand.lairsCleared !== undefined && w.lairsCleared < errand.lairsCleared));
    if (asked) charterLair = true;
    const spare = t.silver - (charterLair ? 0 : silverKept(w));
    if (spare < 20) return false;
    if (!skill.clearsLairs || town.dangers > 0) return false;
    // Silver that could be a market is better spent on one: it pays every season after.
    if (town.n.market < 1 && offers(w, 'market') && w.run.time < 120 && !asked) return false;
    // A typical player gets to it once the town has silver to spare.
    if (!skill.tricks && spare < 60 && !charterLair) return false;
    // One lair at a time: the nearest to the hall.
    let lair: Lair | null = null;
    let lairD = 99;
    for (let i = 0; i < w.lairs.length; i++) {
      const l = w.lairs[i] as Lair;
      if (l.cleared) continue;
      const d = hallDist(l.tx, l.ty);
      if (d < lairD) {
        lair = l;
        lairD = d;
      }
    }
    if (!lair) return false;
    let on = 0;
    for (let i = 0; i < w.bounties.length; i++) {
      const b = w.bounties[i];
      if (b && b.target === 'lair') {
        if (b.targetId !== lair.id) return false;
        on = b.silver;
      }
    }
    if (on >= price || spare < price - on) return false;
    issue(w, { type: 'bounty', target: 'lair', targetId: lair.id });
    return true;
  }

  function foodKind(w: World): BuildingKind {
    // A watered farm feeds the most; then a fisher; then a dry farm.
    for (let i = 0; i < TILE_COUNT; i++) {
      const tx = tileTx(i);
      const ty = tileTy(i);
      if (nearWater(w, tx, ty) && canBuild(w, 'farm', tx, ty) !== 'terrain') {
        if (canBuild(w, 'farm', tx, ty) !== 'occupied') return 'farm';
      }
    }
    for (let i = 0; i < TILE_COUNT; i++) {
      const r = canBuild(w, 'fisher', tileTx(i), tileTy(i));
      if (r === null || r === 'cost') return 'fisher';
    }
    return 'farm';
  }

  function plan(w: World): void {
    const t = w.town;
    const n = town.n;
    const time = w.run.time;
    const hands = t.folk - town.jobs >= 1;
    const careful = skill.place !== 'first';
    const dry = dryHouses(w);
    const named = charterNeed(w, 'building');
    const longhouses = charterNeed(w, 'houses')?.level === 3;
    const heroGoal = charterNeed(w, 'heroes') ?? 0;
    wants.length = 0;

    const errand = errandNeed(w);
    const asked = errand?.building;
    const askedDear = asked
      ? BUILDINGS[asked.kind].silver > 0 || BUILDINGS[asked.kind].wood > 15
      : false;
    const askedSmall = asked !== undefined && !askedDear && n[asked.kind] < asked.count;
    // With the calendar held for an errand, nothing else is worth a thought.
    if (askedSmall && asked && w.clockHeld) want(asked.kind, w);

    // --- The living: wood, food, and what makes them go further ---
    if (skill.forgetsWood ? t.wood < 15 && n.woodcutter < 2 : n.woodcutter < 1) {
      want('woodcutter', w);
    }
    // Food for every bed, through the winter, with something over for the wolves.
    const mouths = Math.max(t.folk, town.beds) + 2;
    const short = town.foodYear < mouths * EAT_YEAR * 1.3 && t.food < mouths * 4 + 20;
    // A street of five on two axes starves for wood before it starves for bread.
    if (!skill.forgetsWood && n.woodcutter < 3 && town.houses >= 5 && t.food >= t.folk * 2) {
      want('woodcutter', w);
    }
    if (short || t.food < t.folk) {
      const kind = foodKind(w);
      if (t.folk - foodJobs() >= BUILDINGS[kind].workers) want(kind, w);
    }
    // A second axe before anything Wuffa asks: his cots and wells are paid for in wood.
    if (!skill.forgetsWood && n.woodcutter < 2 && town.houses >= 1) want('woodcutter', w);
    // Wuffa's errand, when it is a small thing: as soon as there is wood and bread coming in.
    if (errand) {
      // Never a job with nobody to do it, and never before the first beds.
      const idle = t.folk - town.jobs;
      if (askedSmall && asked && asked.kind !== 'cot' && town.houses < 2 && !t.hungry) {
        want('cot', w);
      }
      if (askedSmall && asked && idle >= BUILDINGS[asked.kind].workers) want(asked.kind, w);
      if (errand.wood !== undefined && n.woodcutter < 2) want('woodcutter', w);
    }
    // What was sworn at the moot comes next for a planner: before every comfort.
    if (skill.plans) {
      for (let i = 0; i < w.moot.promises.length; i++) {
        const need = w.moot.promises[i]?.need;
        if (!need) continue;
        if (need.building && n[need.building.kind] < need.building.count) {
          want(need.building.kind, w);
        }
        if (need.heroes !== undefined && n.hide + n.lodge < need.heroes) want('hide', w);
        if (
          need.houses &&
          town[need.houses.level === 2 ? 'crofts' : 'longhouses'] < need.houses.count
        ) {
          if (need.houses.level === 3) {
            if (n.minster < 1) want('minster', w);
            if (n.alehouse < 1) want('alehouse', w);
          }
          if (dry >= 1) want('well', w);
          else if (town.houses < need.houses.count) want('cot', w);
        }
        if (need.folk !== undefined && town.beds < need.folk + 2 && !t.hungry) want('cot', w);
        // A sworn store of food: one more field only if the harvest as it stands will fall short.
        if (need.food !== undefined && t.food < need.food && hands) {
          const harvest = town.foodYear * 0.9 - Math.max(t.folk, town.beds) * EAT_YEAR * 0.75;
          if (harvest < need.food - t.food) want(foodKind(w), w);
        }
        if (
          (need.heroLevel !== undefined ||
            need.kills !== undefined ||
            need.lairsCleared !== undefined) &&
          n.hide + n.lodge < 1
        ) {
          want(offers(w, 'hide') ? 'hide' : 'lodge', w);
        }
      }
    }

    if (!skill.forgetsWood) {
      if (n.woodcutter < 2 && town.houses >= 1) want('woodcutter', w);
      if (n.woodcutter < 3 && town.houses >= 5) want('woodcutter', w);
      // A long reign's town outgrows three axes: more while the yard stays bare.
      if (t.wood < 30 && n.woodcutter < 3 + Math.floor((town.houses - 6) / 6) && hands) {
        want('woodcutter', w);
      }
    }
    // A well turns two beds into four: worth more than another cot once a few stand dry.
    if (dry >= (careful ? 3 : 5)) want('well', w);
    // A hero in the burh: the thegns' cheapest want, and the first defence besides.
    if (skill.factions && n.hide + n.lodge < 1 && town.houses >= 2) {
      want(offers(w, 'hide') ? 'hide' : 'lodge', w);
    }
    // A market pays for itself: every house beside it tithes double.
    if (careful && town.houses >= 4 && n.market < 1 && hands) want('market', w);
    if (skill.factions) mindFactions(w, hands);

    // --- A first defence, before the trouble the shire is known for ---
    if (time >= skill.defenceFrom) {
      // The bow first: it is the cheaper, and a tower's silver must not keep it waiting.
      if (n.hide < 1) want('hide', w);
      if (hasThreat(w, 'raider') && n.tower < 1 && hands) want('tower', w);
    }

    // Wuffa's errand, when it is a dear thing: once the living is seen to and the hoard can pay.
    if (errand) {
      if (asked && askedDear && n[asked.kind] < asked.count) {
        // Never by starving the beds of wood: only once most of it is already in the yard.
        const def = BUILDINGS[asked.kind];
        if (
          t.silver >= def.silver &&
          t.wood >= def.wood * 0.6 &&
          t.folk - town.jobs >= def.workers
        ) {
          want(asked.kind, w);
        }
      }
      if (errand.heroes !== undefined && n.hide + n.lodge < errand.heroes) {
        want(offers(w, 'hide') ? 'hide' : 'lodge', w);
      }
      if (errand.houses?.level === 2 && dry >= 1 && t.silver >= BUILDINGS.well.silver) {
        want('well', w);
      }
    }

    // With the terror a year off, the wall comes before the comforts.
    // (unless the charter is about the comforts: then they are the point of the reign).
    const sworn = skill.plans && (named?.kind === 'minster' || longhouses);
    const late = time >= 195 && !sworn;
    // A rune stone takes no wood, so it never waits behind a wall the woodcutters are still paying for.
    if (skill.plans && named?.kind === 'runestone' && n.runestone < named.count && time >= 230) {
      want('runestone', w);
    }
    // The king counts houses and heads: a planner keeps raising cots until the charter's are there.
    if (skill.plans && time >= 120 && !t.hungry) {
      const housesGoal = charterNeed(w, 'houses');
      const folkGoal = charterNeed(w, 'folk') ?? 0;
      if ((housesGoal && town.houses < housesGoal.count + 1) || town.beds < folkGoal + 4) {
        want('cot', w);
      }
    }
    if (late) lateDefence(w, time, hands);
    if (careful) {
      if (town.houses >= 5 && n.alehouse < 1 && hands) want('alehouse', w);
      if (n.minster < 1 && hands && (town.houses >= 7 || (sworn && time >= 90))) {
        want('minster', w);
      }
    }
    // What the charter names outright. A rune stone is the dearest thing in the burh, and
    // that is what an ettin looks for: it waits until the last ettin has been.
    if (skill.plans && named && n[named.kind] < named.count) {
      const from = named.kind === 'runestone' && hasThreat(w, 'ettin') ? 230 : 100;
      if (time >= from && (time >= 210 || (town.houses >= 6 && n.market >= 1))) {
        want(named.kind, w);
      }
    }
    if (!late) lateDefence(w, time, hands);
    moreDefence(w, time, hands);
    if (skill.plans && n.hide + n.lodge < heroGoal && time >= 100) {
      want(n.lodge < 1 ? 'lodge' : 'hide', w);
    }

    // Beds ahead of folk.
    if (town.beds - t.folk < 2 && !t.hungry) want('cot', w);

    if (!careful) {
      if (town.houses >= 5 && n.alehouse < 1 && hands) want('alehouse', w);
      if (town.houses >= 6 && n.market < 1 && hands) want('market', w);
      if (n.minster < 1 && hands && town.houses >= 7) want('minster', w);
    }
    // More of what the houses lack, as the street grows.
    if (n.alehouse >= 1 && n.alehouse < 3 && hands && unservedAnywhere(w, 'alehouse') >= 4) {
      want('alehouse', w);
    }
    if (n.market >= 1 && n.market < 3 && hands && unservedAnywhere(w, 'market') >= 4) {
      want('market', w);
    }
    if (dry >= 1 && town.houses >= 3 && careful) want('well', w);
    // Silver with nothing better to do.
    if (charterNeed(w, 'silver') === undefined && t.silver >= 160 && n.runestone < 2) {
      want('runestone', w);
    }
  }

  /**
   * The factions' wants as the Charter sheet ticks them (table order). The cheap ones are
   * seen to as soon as the town can carry them; the dear ones (a tower, a minster) for a
   * faction sliding toward its bane or within reach of its boon.
   */
  function mindFactions(w: World, hands: boolean): void {
    const t = w.town;
    const n = town.n;
    const f = t.favor;
    const ceorls = wantsNow(w, 'ceorls');
    const thegns = wantsNow(w, 'thegns');
    const monks = wantsNow(w, 'monks');
    // Alms: bread in the store for every head.
    if (!monks[1]?.met && t.folk - foodJobs() >= 2) want(foodKind(w), w);
    if (ceorls[1]?.offered && !ceorls[1].met && n.alehouse < 1 && town.houses >= 4 && hands) {
      want('alehouse', w);
    }
    const keen = (v: number): boolean => v < 40 || (v >= 56 && v < FAVOR.boon + 4);
    if (thegns[1]?.offered && !thegns[1].met && n.tower + n.smithy < 1 && hands) {
      const kind = offers(w, 'tower') ? 'tower' : 'smithy';
      if (keen(f.thegns) && t.silver >= BUILDINGS[kind].silver + 20) want(kind, w);
    }
    if (monks[0]?.offered && !monks[0].met && n.minster < 1 && hands && town.houses >= 4) {
      if (keen(f.monks) && t.silver >= BUILDINGS.minster.silver) want('minster', w);
    }
  }

  /** Two heroes, a tower or two and a smithy: what the last winter asks for. */
  function lateDefence(w: World, time: number, hands: boolean): void {
    const n = town.n;
    if (time < skill.defenceFrom + 50) return;
    if (offers(w, 'lodge')) {
      if (n.lodge < 1) want('lodge', w);
    } else if (n.hide < 2 && time >= 150) want('hide', w);
    if (time < skill.defenceFrom + 110) return;
    if (n.tower < 2 && hands) want('tower', w);
    if (n.smithy < 1 && hands && town.heroes + n.tower > 0) want('smithy', w);
  }

  /** More of the same, for a planner with silver left once the charter is seen to. */
  function moreDefence(w: World, time: number, hands: boolean): void {
    const n = town.n;
    if (!skill.plans || time < skill.defenceFrom + 110) return;
    if (n.hide + n.lodge < 3 && time >= 200) {
      want(n.hide <= n.lodge || !offers(w, 'lodge') ? 'hide' : 'lodge', w);
    }
    if (n.tower < 3 && time >= 220 && hands) want('tower', w);
  }

  function foodJobs(): number {
    return town.n.farm * BUILDINGS.farm.workers + town.n.fisher * BUILDINGS.fisher.workers;
  }

  function unservedAnywhere(w: World, kind: BuildingKind): number {
    const range = rangeOf(w, kind);
    let n = 0;
    for (let i = 0; i < w.buildings.length; i++) {
      const b = w.buildings[i] as Building;
      if (b.kind === 'cot' && near(w, kind, b.tx, b.ty, range) === 0) n++;
    }
    return n;
  }

  /** The best of an errand's lit plots that can take `kind`, or -1. */
  function lit(
    w: World,
    plots: readonly (readonly [number, number])[] | undefined,
    kind: BuildingKind,
  ): number {
    if (!plots) return -1;
    let best = -1;
    let bestScore = -Infinity;
    for (let i = 0; i < plots.length; i++) {
      const p = plots[i] as readonly [number, number];
      if (canBuild(w, kind, p[0], p[1]) !== null) continue;
      const sc = score(w, kind, p[0], p[1]);
      if (sc > bestScore) {
        best = tileIndex(p[0], p[1]);
        bestScore = sc;
      }
    }
    return best;
  }

  function build(w: World): void {
    plan(w);
    const t = w.town;
    // What a want higher up is waiting for is not spent further down. Savings (winter
    // wood, the charter's silver) are never allowed to stop food, beds or wood.
    let savedWood = skill.plans ? hearthWood(w) : 0;
    const savedSilver = silverKept(w);
    // "Have 40 wood": the cots wait a few days while the woodcutters catch up. Not for ever.
    const errand = skill.errands ? currentErrand(w) : null;
    const stock = errand?.need.wood;
    const stocking =
      stock !== undefined && w.cal.dayCount - mem.errandDay < 12 && t.wood >= stock * 0.4;
    let woodHeld = 0;
    let silverHeld = 0;
    for (let i = 0; i < wants.length; i++) {
      const kind = wants[i] as BuildingKind;
      const def = BUILDINGS[kind];
      let basic = kind === 'farm' || kind === 'fisher' || kind === 'cot' || kind === 'woodcutter';
      if (stocking) {
        savedWood = Math.max(savedWood, stock + 2);
        if (kind === 'cot') basic = false;
      }
      const wood = t.wood - woodHeld - (basic ? 0 : savedWood);
      // Nor is the hoard saved while the burh can't defend it.
      const guard = kind === 'hide' || kind === 'lodge' || kind === 'tower';
      const bare = guard && (town.n.hide + town.n.lodge < 2 || town.n.tower < 1);
      const silver = t.silver - (def.silver === 0 ? 0 : silverHeld + (bare ? 0 : savedSilver));
      if (wood >= def.wood && silver >= def.silver) {
        // The plots Wuffa lights for this errand are where a reeve reading the map puts it.
        let at = errand?.need.building?.kind === kind ? lit(w, errand.plots, kind) : -1;
        if (at < 0) at = pick(w, skill, rng, kind);
        if (at >= 0) {
          issue(w, { type: 'build', kind, tx: tileTx(at), ty: tileTy(at) });
          return;
        }
        continue;
      }
      // A want waiting only for silver doesn't sit on the wood: houses are where silver comes from.
      if (silver >= def.silver) woodHeld += def.wood;
      silverHeld += def.silver;
    }
  }

  return {
    name,
    god,
    start(w) {
      // Its own stream: a bot must never draw from world.rng.
      rng = createRng(`${w.run.seed}#bot-${name}`);
      wait = skill.reactTicks;
      mem.season = -1;
      mem.n = 0;
      mem.errand = -2;
      mem.sworn = null;
      mem.broken.length = 0;
      w.god = god;
    },
    decide(w) {
      if (w.phase !== 'play') return;
      if (w.moot.pending !== null) {
        // The clock is stopped: answer and wait for the moot to hear it.
        if (w.commands.length === 0 && read(w)) answer(w);
        return;
      }
      if (w.moot.oathOffer !== null) {
        if (w.commands.length === 0 && read(w)) swear(w);
        return;
      }
      if (--wait > 0) return;
      wait = skill.reactTicks;
      if (w.commands.length > 0 || !read(w)) return;
      remember(w);
      if (dooms(w)) return;
      if (bounties(w)) return;
      build(w);
    },
  };
}
