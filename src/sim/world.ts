import { BUILDINGS } from '../content/buildings';
import { FAVOR, FOLK, HOUSES } from '../content/economy';
import { LAIRS, MAX_FOES } from '../content/foes';
import { HEIRLOOM_RULES } from '../content/heirlooms';
import { MAX_HEROES } from '../content/heroes';
import { SHIRES, type ShireDef } from '../content/shires';
import { CAL } from '../content/economy';
import { EventBus, type GameEvents } from '../engine/events';
import { Pool } from '../engine/pool';
import { createRng, type Rng } from '../engine/rng';
import type { Renderer } from '../gfx/renderer';
import { tileIndex } from './grid';
import {
  MAP_COLS,
  MAP_ROWS,
  TILE_COUNT,
  type ActivePromise,
  type Bounty,
  type Building,
  type BuildingKind,
  type Command,
  type DoomId,
  type EndCause,
  type EntityId,
  type FactionId,
  type Foe,
  type HeirloomId,
  type Hero,
  type Intent,
  type Lair,
  type LairKind,
  type MoodMod,
  type OathOffer,
  type RealmId,
  type Season,
  type ShireId,
  type Terrain,
  type TileMap,
} from './types';

/** play: the reign is live. over: it has ended and the scene is about to show the judgement. */
export type Phase = 'play' | 'over';

/** Counters for the reign, read by `Need` (errands, oaths). */
export interface RunStats {
  /** Foes slain by heroes, fyrd and towers (terrors included). */
  kills: number;
  bounties: number;
  oaths: number;
  dooms: number;
}

export interface RunState {
  seed: string;
  /** A scripted shire, or 'wyrdmark'. The shire's rules are `world.shire`, never a lookup by this id. */
  shire: RealmId;
  /** Renown banked by kept (and taken by broken) oaths; may be negative. */
  oathRenown: number;
  /** Renown banked by finished errands. */
  errandRenown: number;
  stats: RunStats;
  /** Renown so far (recounted every day by the rules module). */
  score: number;
  /**
   * Seconds of the reign elapsed: the clock the calendar, the director and scripts read.
   * It does not advance while a petition is pending.
   */
  time: number;
  /** null while playing; true if the hall stood at the last Yule. */
  victory: boolean | null;
  cause: EndCause | null;
}

/** Derived from `run.time` by the calendar system at the start of every tick. */
export interface Calendar {
  /** 1..reignYears(world.shire) */
  year: number;
  season: Season;
  /** 0..CAL.daysPerSeason-1 */
  day: number;
  /** Days since the reign began. */
  dayCount: number;
}

export interface Town {
  food: number;
  wood: number;
  silver: number;
  folk: number;
  /** Beds in finished houses plus the hall's. Written by the folk system each day. */
  beds: number;
  /** Jobs in finished buildings, and how many are filled. Written by the works system each day. */
  jobs: number;
  working: number;
  /** 0..100, and what it is drifting toward. */
  mood: number;
  moodTarget: number;
  /** 0..FOLK.fearMax; raised by `addFear`, fades daily. */
  fear: number;
  /** Nothing to eat today / no wood on a winter day. */
  hungry: boolean;
  cold: boolean;
  mods: MoodMod[];
  favor: Record<FactionId, number>;
  /** Silent help already given this reign. */
  almsGiven: boolean;
}

export interface Moot {
  /** Id of the petition awaiting an answer, or null. While set, only `whileFrozen` systems run. */
  pending: string | null;
  /** Seconds the petition has waited (frozen ticks). */
  pendingT: number;
  promises: ActivePromise[];
  /** Petitions already heard this reign. */
  asked: string[];
  /** Seasons until each doom may be proclaimed again (0 = ready). */
  cooldown: Record<DoomId, number>;
  /** Seconds of fyrd left (0 = folk are at work). */
  fyrdT: number;
  /** The spring oath sitting's three offers while it waits for an answer, else null. Freezes like `pending`. */
  oathOffer: OathOffer[] | null;
  /** Seconds the oath sitting has waited (frozen ticks). */
  oathT: number;
}

/** The shire's errand chain as played. Written by the errands module. */
export interface ErrandState {
  /** Index into `world.shire.errands` of the active errand; -1 before the first and after the last. */
  index: number;
  /** Errands done this reign. */
  done: number;
}

export interface TerrorState {
  /** The terror's foe id once it has arrived, else 0. */
  foeId: EntityId;
  arrived: boolean;
  slain: boolean;
}

/** Heirlooms in force this reign. */
export type Perks = Record<HeirloomId, boolean>;

export interface World {
  tick: number;
  /** Seconds since the world was created. */
  time: number;
  /** The ONLY randomness source in the sim. */
  rng: Rng;
  events: EventBus<GameEvents>;
  /** Written before systems run. Unused by the sim (see `Intent`). */
  input: Intent;
  phase: Phase;
  /** Cheat: the hall can't be hurt and the folk never leave (`?god`, god bots, ad capture). */
  god: boolean;
  run: RunState;
  /** The rules of the shire being played: `SHIRES[id]` or a generated Wyrdmark. Read this, never `SHIRES[run.shire]`. */
  shire: ShireDef;
  /** Building kinds the drawer offers right now (errands add to it). */
  offered: BuildingKind[];
  errand: ErrandState;
  /** The calendar stands still (an errand with `hold`). Everything else runs. */
  clockHeld: boolean;
  nextId(): EntityId;

  cal: Calendar;
  map: TileMap;
  town: Town;
  moot: Moot;
  /** Every building standing or under construction, oldest first. */
  buildings: Building[];
  lairs: Lair[];
  foes: Pool<Foe>;
  heroes: Pool<Hero>;
  bounties: Bounty[];
  /** Orders waiting for the next tick. Push with `issue()`. */
  commands: Command[];
  perks: Perks;
  /** Which charter goals are met right now (recounted daily by the rules module). */
  charterMet: boolean[];
  terror: TerrorState;
  /** Lairs cleared this reign. */
  lairsCleared: number;
}

export interface System {
  name: string;
  /** Also runs while a petition is pending (the commands and moot systems). */
  whileFrozen?: boolean;
  update(w: World, dt: number): void;
}

export interface DrawLayer {
  name: string;
  /** land 0, town 40, walkers 50, fx 70, fx overlay 95, play UI 100, sheets 110 */
  z: number;
  draw(w: World, r: Renderer, alpha: number): void;
}

export interface WorldOptions {
  seed?: string;
  god?: boolean;
  shire?: RealmId;
  /** The rules to play by. Required for the Wyrdmark; defaults to `SHIRES[shire]`. */
  shireDef?: ShireDef;
  /** Heirlooms the player has taken into this reign (the loadout, not all that are owned). */
  heirlooms?: readonly HeirloomId[];
}

export const DEFAULT_SEED = 'seed';
export const DEFAULT_SHIRE: ShireId = 'meadowham';

/** Queues an order for the next tick. The only way the UI and the bots change the town. */
export function issue(w: World, cmd: Command): void {
  w.commands.push(cmd);
}

function newBuilding(w: World, kind: BuildingKind, tx: number, ty: number): Building {
  const hp = kind === 'cot' ? HOUSES.hp[0] : BUILDINGS[kind].hp;
  return {
    id: w.nextId(),
    kind,
    tx,
    ty,
    level: 1,
    hp,
    maxHp: hp,
    buildT: 0,
    staff: 0,
    scaredT: 0,
    hauntT: 0,
    okDays: 0,
    badDays: 0,
    carry: 0,
    sinceHit: 999,
    heroId: 0,
    heroT: 0,
  };
}

/**
 * Puts a building on the map with no checks and no cost (the commands system checks
 * and charges first). `buildT` seconds of construction; 0 = finished.
 */
export function placeBuilding(
  w: World,
  kind: BuildingKind,
  tx: number,
  ty: number,
  buildT = 0,
): Building {
  const b = newBuilding(w, kind, tx, ty);
  b.buildT = buildT;
  const size = kind === 'hall' ? 2 : 1;
  for (let dy = 0; dy < size; dy++) {
    for (let dx = 0; dx < size; dx++) w.map.building[tileIndex(tx + dx, ty + dy)] = b;
  }
  w.buildings.push(b);
  return b;
}

/** Takes a building off the map (razed or wrecked). Emits nothing: the caller says why. */
export function removeBuilding(w: World, b: Building): void {
  for (let i = 0; i < TILE_COUNT; i++) if (w.map.building[i] === b) w.map.building[i] = null;
  const at = w.buildings.indexOf(b);
  if (at >= 0) w.buildings.splice(at, 1);
}

const LAIR_CHARS: Readonly<Record<string, LairKind>> = { D: 'den', B: 'barrow', C: 'cave' };
const TERRAIN_CHARS: Readonly<Record<string, Terrain>> = {
  '.': 'meadow',
  H: 'meadow',
  B: 'meadow',
  f: 'forest',
  D: 'forest',
  '~': 'water',
  L: 'water',
  '^': 'rock',
  C: 'rock',
};

/** Years in a shire's reign. */
export function reignYears(def: ShireDef): number {
  return def.years ?? CAL.years;
}

/** Seconds in this world's reign: its last Yule. */
export function reignSeconds(w: World): number {
  return reignYears(w.shire) * CAL.daySeconds * CAL.daysPerSeason * 4;
}

/** The drawer at the start of a reign: every kind on offer that no errand holds back. */
export function startOffered(def: ShireDef): BuildingKind[] {
  const later = new Set<BuildingKind>();
  for (const e of def.errands ?? []) for (const k of e.unlocks ?? []) later.add(k);
  return def.buildings.filter((k) => !later.has(k));
}

function loadShire(w: World, shire: RealmId): void {
  const def = w.shire;
  if (def.map.length !== MAP_ROWS) throw new Error(`${shire}: map needs ${MAP_ROWS} rows`);
  let hall = false;
  for (let ty = 0; ty < MAP_ROWS; ty++) {
    const row = def.map[ty] as string;
    if (row.length !== MAP_COLS) throw new Error(`${shire}: row ${ty} needs ${MAP_COLS} plots`);
    for (let tx = 0; tx < MAP_COLS; tx++) {
      const ch = row[tx] as string;
      const terrain = TERRAIN_CHARS[ch];
      if (!terrain) throw new Error(`${shire}: unknown map character "${ch}"`);
      const i = tileIndex(tx, ty);
      w.map.terrain[i] = terrain;
      if (ch === 'L') w.map.landings.push(i);
      const lairKind = LAIR_CHARS[ch];
      if (lairKind) {
        const hp = LAIRS[lairKind].hp;
        const lair: Lair = {
          id: w.nextId(),
          kind: lairKind,
          tx,
          ty,
          hp,
          maxHp: hp,
          cleared: false,
          sinceHit: 999,
        };
        w.map.lair[i] = lair;
        w.lairs.push(lair);
      }
      // The first H met is the hall's top-left.
      if (ch === 'H' && !hall) {
        hall = true;
        placeBuilding(w, 'hall', tx, ty);
      }
    }
  }
  if (!hall) throw new Error(`${shire}: no hall on the map`);
  w.town.food = def.start.food + (w.perks.seedcorn ? HEIRLOOM_RULES.seedcornFood : 0);
  const crown = w.perks.crown ? HEIRLOOM_RULES.crownStores : 0;
  w.town.wood = def.start.wood + crown;
  w.town.silver = def.start.silver + crown;
  if (w.perks.moothorn) {
    const f = HEIRLOOM_RULES.moothornFavor;
    w.town.favor.ceorls = f;
    w.town.favor.thegns = f;
    w.town.favor.monks = f;
  }
  w.offered = startOffered(def);
  w.town.folk = def.start.folk;
  w.town.beds = HOUSES.hallBeds;
  w.charterMet = def.charter.map(() => false);
}

export function createWorld(opts: WorldOptions = {}): World {
  const seed = opts.seed ?? DEFAULT_SEED;
  const shire = opts.shire ?? DEFAULT_SHIRE;
  const def = opts.shireDef ?? (shire === 'wyrdmark' ? undefined : SHIRES[shire]);
  if (!def) throw new Error('The Wyrdmark needs a shireDef');
  const owned = opts.heirlooms ?? [];
  let id = 0;
  const body = { active: false, id: 0, x: 0, y: 0, prevX: 0, prevY: 0, vx: 0, vy: 0, r: 0 };
  const w: World = {
    tick: 0,
    time: 0,
    rng: createRng(seed),
    events: new EventBus<GameEvents>(),
    input: { x: 0, y: 0, targetX: null, targetY: null, action: false },
    phase: 'play',
    god: opts.god ?? false,
    run: {
      seed,
      shire,
      score: 0,
      time: 0,
      victory: null,
      cause: null,
      oathRenown: 0,
      errandRenown: 0,
      stats: { kills: 0, bounties: 0, oaths: 0, dooms: 0 },
    },
    shire: def,
    offered: [],
    errand: { index: -1, done: 0 },
    clockHeld: false,
    nextId: () => ++id,
    cal: { year: 1, season: 0, day: 0, dayCount: 0 },
    map: {
      terrain: new Array<Terrain>(TILE_COUNT).fill('meadow'),
      building: new Array<Building | null>(TILE_COUNT).fill(null),
      lair: new Array<Lair | null>(TILE_COUNT).fill(null),
      landings: [],
    },
    town: {
      food: 0,
      wood: 0,
      silver: 0,
      folk: 0,
      beds: 0,
      jobs: 0,
      working: 0,
      mood: FOLK.moodStart,
      moodTarget: FOLK.moodStart,
      fear: 0,
      hungry: false,
      cold: false,
      mods: [],
      favor: { ceorls: FAVOR.start, thegns: FAVOR.start, monks: FAVOR.start },
      almsGiven: false,
    },
    moot: {
      pending: null,
      pendingT: 0,
      promises: [],
      asked: [],
      cooldown: { feast: 0, fyrd: 0, geld: 0, tithe: 0 },
      fyrdT: 0,
      oathOffer: null,
      oathT: 0,
    },
    buildings: [],
    lairs: [],
    foes: new Pool<Foe>('foes', MAX_FOES, () => ({
      ...body,
      kind: 'wolf',
      hp: 0,
      maxHp: 0,
      state: 'approach',
      stateT: 0,
      targetTile: -1,
      targetHero: 0,
      attackT: 0,
      lairId: 0,
      loot: 0,
      flashT: 0,
      facing: 1,
      t: 0,
    })),
    heroes: new Pool<Hero>('heroes', MAX_HEROES, () => ({
      ...body,
      kind: 'huscarl',
      name: '',
      level: 1,
      xp: 0,
      kills: 0,
      hp: 0,
      maxHp: 0,
      state: 'idle',
      stateT: 0,
      targetFoe: 0,
      targetLair: 0,
      homeTile: 0,
      attackT: 0,
      flashT: 0,
      facing: 1,
      lifeT: 0,
      t: 0,
    })),
    bounties: [],
    commands: [],
    perks: {
      seedcorn: owned.includes('seedcorn'),
      oldsword: owned.includes('oldsword'),
      bell: owned.includes('bell'),
      writ: owned.includes('writ'),
      anvil: owned.includes('anvil'),
      ledger: owned.includes('ledger'),
      moothorn: owned.includes('moothorn'),
      linden: owned.includes('linden'),
      harp: owned.includes('harp'),
      crown: owned.includes('crown'),
    },
    charterMet: [],
    terror: { foeId: 0, arrived: false, slain: false },
    lairsCleared: 0,
  };
  loadShire(w, shire);
  return w;
}
