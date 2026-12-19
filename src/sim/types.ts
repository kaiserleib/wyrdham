// Core contracts. Change only additively; note changes in your ticket's "Contract changes".

export type EntityId = number;

/** Playfield, logical px. Origin top-left, +y down. Matches `engine/display.ts`. */
export const WORLD_W = 240;
export const WORLD_H = 400;

/** The map: MAP_COLS × MAP_ROWS square plots of TILE px, drawn at (MAP_X, MAP_Y) in the playfield. */
export const TILE = 24;
export const MAP_COLS = 10;
export const MAP_ROWS = 12;
export const MAP_X = 0;
export const MAP_Y = 30;
export const MAP_W = MAP_COLS * TILE;
export const MAP_H = MAP_ROWS * TILE;
export const TILE_COUNT = MAP_COLS * MAP_ROWS;

/**
 * One tick of pointer/keys intent. The scaffold's input module still fills it, but the
 * town is played through `world.commands` (see `Command`): the play UI and the bots
 * push commands, and nothing in the sim reads `Intent`.
 */
export interface Intent {
  x: number;
  y: number;
  targetX: number | null;
  targetY: number | null;
  action: boolean;
}

/** Every pooled entity. `active=false` means the slot is free. */
export interface Body {
  active: boolean;
  id: EntityId;
  /** Feet of a walker, playfield px (sprites are anchored bottom-centre). */
  x: number;
  y: number;
  /** For render interpolation; set at the start of each tick by the owning system. */
  prevX: number;
  prevY: number;
  /** px / second */
  vx: number;
  vy: number;
  /** Reach radius. */
  r: number;
}

// --- Calendar ---------------------------------------------------------------------------

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type SeasonName = (typeof SEASONS)[number];
/** 0 spring, 1 summer, 2 autumn, 3 winter. */
export type Season = 0 | 1 | 2 | 3;

// --- Land and buildings -----------------------------------------------------------------

export const TERRAINS = ['meadow', 'forest', 'water', 'rock'] as const;
export type Terrain = (typeof TERRAINS)[number];

export const BUILDING_KINDS = [
  'hall',
  'cot',
  'farm',
  'fisher',
  'woodcutter',
  'well',
  'alehouse',
  'market',
  'minster',
  'smithy',
  'tower',
  'lodge',
  'hide',
  'runestone',
] as const;
export type BuildingKind = (typeof BUILDING_KINDS)[number];

/** One building. The hall covers 2×2 plots; `tx, ty` is its top-left. Everything else is 1×1. */
export interface Building {
  id: EntityId;
  kind: BuildingKind;
  tx: number;
  ty: number;
  /** Houses (`cot`): 1 cot, 2 croft, 3 longhouse. Every other kind stays 1. */
  level: 1 | 2 | 3;
  hp: number;
  maxHp: number;
  /** Seconds of construction left; 0 = finished and working. */
  buildT: number;
  /** Workers assigned this day (0..def.workers). Written by the works system. */
  staff: number;
  /** Seconds the workers stay scared off (wolves). Counts as unstaffed while > 0. */
  scaredT: number;
  /** Seconds a wight's haunting lasts. A haunted house pays no tithe and fails its needs. */
  hauntT: number;
  /** Houses: consecutive days the next level's needs were met / this level's needs failed. */
  okDays: number;
  badDays: number;
  /** Production carried between days (fractions of a unit). */
  carry: number;
  /** Seconds since it last took damage (large when never): drives fire and repair. */
  sinceHit: number;
  /** Lodge / hide: the hero living here (0 = none), and seconds until a new one arrives. */
  heroId: EntityId;
  heroT: number;
}

export const LAIR_KINDS = ['den', 'barrow', 'cave'] as const;
/** den: wolves (forest). barrow: wights. cave: ettins (rock). */
export type LairKind = (typeof LAIR_KINDS)[number];

export interface Lair {
  id: EntityId;
  kind: LairKind;
  tx: number;
  ty: number;
  hp: number;
  maxHp: number;
  /** Cleared lairs spawn nothing for the rest of the reign. */
  cleared: boolean;
  sinceHit: number;
}

/** The land of one reign. Index plots with `tileIndex(tx, ty)` from `sim/grid.ts`. */
export interface TileMap {
  terrain: Terrain[];
  /** The building on each plot, or null. The hall appears on four plots. */
  building: (Building | null)[];
  /** The lair on each plot, or null. A lair plot can't be built on. */
  lair: (Lair | null)[];
  /** Water plots where raiders' boats land. */
  landings: number[];
}

// --- Foes and heroes --------------------------------------------------------------------

export const FOE_KINDS = [
  'wolf',
  'wight',
  'raider',
  'ettin',
  'greyback',
  'barrowking',
  'skarde',
  'grumgrim',
  'hrimfang',
] as const;
export type FoeKind = (typeof FOE_KINDS)[number];

/**
 * approach: walking to its target. act: doing its harm there (harrying, haunting,
 * smashing, looting). fight: trading blows with a hero. flee: leaving the map.
 * air: Hrimfang in flight (only arrows reach it).
 */
export type FoeState = 'approach' | 'act' | 'fight' | 'flee' | 'air';

export interface Foe extends Body {
  kind: FoeKind;
  hp: number;
  maxHp: number;
  state: FoeState;
  /** Seconds in the current state. */
  stateT: number;
  /** Plot it is heading for or working on, or -1. */
  targetTile: number;
  /** Hero it is fighting, or 0. */
  targetHero: EntityId;
  /** Seconds until its next blow. */
  attackT: number;
  /** Where it came from: a lair id, or 0 (map edge, boat, sky). */
  lairId: EntityId;
  /** Silver or food it is carrying off. */
  loot: number;
  /** Seconds of white flash left after a hit. */
  flashT: number;
  /** -1 facing left, 1 facing right. */
  facing: -1 | 1;
  /** Seconds alive, for animation. */
  t: number;
}

export const HERO_KINDS = ['huscarl', 'hunter', 'fyrd'] as const;
/** huscarl and hunter live in a lodge / hide. fyrd are the short-lived militia of the doom. */
export type HeroKind = (typeof HERO_KINDS)[number];

/** idle: loafing near home. defend: fighting what came close. bounty: out after a price. rest: healing at home. */
export type HeroState = 'idle' | 'defend' | 'bounty' | 'rest';

export interface Hero extends Body {
  kind: HeroKind;
  name: string;
  level: 1 | 2 | 3;
  xp: number;
  kills: number;
  hp: number;
  maxHp: number;
  state: HeroState;
  stateT: number;
  /** Foe it is after, or 0. */
  targetFoe: EntityId;
  /** Lair it is after (bounty), or 0. */
  targetLair: EntityId;
  /** Plot of its lodge / hide (the hall for fyrd). */
  homeTile: number;
  attackT: number;
  flashT: number;
  facing: -1 | 1;
  /** fyrd only: seconds until they go back to work. */
  lifeT: number;
  t: number;
}

export interface Bounty {
  /** What the silver is on. */
  target: 'lair' | 'foe';
  targetId: EntityId;
  /** Silver held for whoever does it (already taken from the hoard). */
  silver: number;
}

// --- Town, moot ---------------------------------------------------------------------------

export const FACTIONS = ['ceorls', 'thegns', 'monks'] as const;
export type FactionId = (typeof FACTIONS)[number];

export const DOOM_IDS = ['feast', 'fyrd', 'geld', 'tithe'] as const;
export type DoomId = (typeof DOOM_IDS)[number];

export const HEIRLOOM_IDS = [
  'seedcorn',
  'oldsword',
  'bell',
  'writ',
  'anvil',
  'ledger',
  'moothorn',
  'linden',
  'harp',
  'crown',
] as const;
export type HeirloomId = (typeof HEIRLOOM_IDS)[number];

/** The ten scripted shires, in the order they open. */
export const SHIRE_IDS = [
  'meadowham',
  'barrowdown',
  'saltmere',
  'ettinmoor',
  'wyrmfell',
  'fenwick',
  'holloway',
  'twyford',
  'grimsdyke',
  'kingsburh',
] as const;
export type ShireId = (typeof SHIRE_IDS)[number];

/** The generated endgame shire (src/wyrd). Its `ShireDef` comes from a seed and a depth. */
export const WYRDMARK = 'wyrdmark';
/** Where a reign is played: a scripted shire or the Wyrdmark. */
export type RealmId = ShireId | typeof WYRDMARK;

/** A timed push on the mood target (a feast, a broken promise, a double tithe). */
export interface MoodMod {
  id: string;
  amount: number;
  seasonsLeft: number;
}

/** What a petition option or a kept/broken promise does, all optional deltas. */
export interface Effect {
  food?: number;
  wood?: number;
  silver?: number;
  /** A mood push lasting `moodSeasons` (default 4). */
  mood?: number;
  moodSeasons?: number;
  ceorls?: number;
  thegns?: number;
  monks?: number;
}

/** What a sworn promise or a charter goal asks for. Exactly one field is set. */
export interface Need {
  /** At least `count` finished buildings of this kind. */
  building?: { kind: BuildingKind; count: number };
  /** At least `count` houses at level ≥ `level`. */
  houses?: { level: 2 | 3; count: number };
  folk?: number;
  silver?: number;
  food?: number;
  /** Living huscarls + hunters. */
  heroes?: number;
  /** At least this many lairs cleared. */
  lairsCleared?: number;
  wood?: number;
  /** A living huscarl or hunter at level ≥ this. */
  heroLevel?: number;
  /** Counters this reign (`run.stats`): foes slain, bounties posted, oaths sworn, dooms proclaimed. */
  kills?: number;
  bounties?: number;
  oaths?: number;
  dooms?: number;
}

export interface ActivePromise {
  /** The petition's id, or for a sworn oath `oath:<template id>`. */
  petitionId: string;
  faction: FactionId;
  need: Need;
  /** Seasons until it is judged. */
  seasonsLeft: number;
  kept: Effect;
  broken: Effect;
  /** Renown banked in `run.oathRenown` when kept (half of it taken when broken; petitions: kept only). */
  renown?: number;
  /** 'oath': sworn at the spring sitting. Absent or 'petition': a 1.0 petition promise. */
  source?: 'oath' | 'petition';
}

/** One card at the spring oath sitting. */
export interface OathOffer {
  /** Template id in `OATHS` (content/oaths.ts). */
  id: string;
  faction: FactionId;
  need: Need;
  seasons: number;
  /** Renown it is worth if kept (Ledger already applied). */
  renown: number;
}

/** One step of a shire's errand chain. Rules: design.md → "Errands". */
export interface Errand {
  /** ≤ 34 characters, an order: "Raise a farm beside the river". */
  text: string;
  need: Need;
  reward?: Effect;
  /** Banked in `run.errandRenown` when done. */
  renown?: number;
  /** Building kinds that join `w.offered` when this errand starts. */
  unlocks?: readonly BuildingKind[];
  /** Plots (tx, ty) that pulse gold while it is active. */
  plots?: readonly (readonly [number, number])[];
  /** Wuffa's line on the strip when it starts, ≤ 60 characters (it scrolls in two showings if longer). */
  say?: string;
  /** The calendar stands still until it is done (construction still runs). */
  hold?: boolean;
}

/** Everything the player (UI or bot) can ask the sim to do. Push with `issue()` (sim/world.ts). */
export type Command =
  | { type: 'build'; kind: BuildingKind; tx: number; ty: number }
  | { type: 'raze'; tx: number; ty: number }
  | { type: 'doom'; id: DoomId }
  | { type: 'bounty'; target: 'lair' | 'foe'; targetId: EntityId }
  | { type: 'petition'; choice: 0 | 1 }
  /** Swear offer `choice` (0..2) of the oath sitting, or none (-1). */
  | { type: 'oath'; choice: number };

/** Why a command did nothing. */
export type RejectReason =
  | 'terrain'
  | 'occupied'
  | 'cost'
  | 'needsWater'
  | 'needsForest'
  | 'cooldown'
  | 'noTarget'
  | 'hall'
  | 'nothing'
  /** A faction at its bane forbids it (thegns: the fyrd). */
  | 'favor';

/** Why a reign ended. */
export type EndCause = 'yule' | 'hallBurned' | 'abandoned';
