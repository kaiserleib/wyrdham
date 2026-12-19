import type { FoeKind, LairKind } from '../sim/types';

export interface FoeDef {
  name: string;
  sprite: string;
  hp: number;
  /** Damage per blow to heroes and (if it attacks them) buildings. */
  dmg: number;
  /** Seconds between blows. */
  attackEvery: number;
  /** px/s */
  speed: number;
  r: number;
  /** Fear added (0..15 scale) each time it does its harm. */
  fear: number;
  /** Hero xp for the kill. */
  xp: number;
  terror?: boolean;
}

export const FOES: Readonly<Record<FoeKind, FoeDef>> = {
  wolf: {
    name: 'Wolf',
    sprite: 'foe_wolf',
    hp: 12,
    dmg: 2,
    attackEvery: 0.8,
    speed: 36,
    r: 5,
    fear: 1,
    xp: 1,
  },
  wight: {
    name: 'Barrow-wight',
    sprite: 'foe_wight',
    hp: 20,
    dmg: 4,
    attackEvery: 1.2,
    speed: 16,
    r: 5,
    fear: 3,
    xp: 2,
  },
  raider: {
    name: 'Sea-wolf',
    sprite: 'foe_raider',
    hp: 25,
    dmg: 5,
    attackEvery: 1,
    speed: 24,
    r: 5,
    fear: 2,
    xp: 2,
  },
  ettin: {
    name: 'Ettin',
    sprite: 'foe_ettin',
    hp: 100,
    dmg: 15,
    attackEvery: 1.5,
    speed: 12,
    r: 8,
    fear: 4,
    xp: 5,
  },
  greyback: {
    name: 'Greyback',
    sprite: 'foe_greyback',
    hp: 450,
    dmg: 10,
    attackEvery: 0.8,
    speed: 30,
    r: 8,
    fear: 5,
    xp: 10,
    terror: true,
  },
  barrowking: {
    name: 'The Barrow-King',
    sprite: 'foe_barrowking',
    hp: 300,
    dmg: 18,
    attackEvery: 1.2,
    speed: 20,
    r: 8,
    fear: 5,
    xp: 10,
    terror: true,
  },
  skarde: {
    name: 'Skarde Redsail',
    sprite: 'foe_skarde',
    hp: 200,
    dmg: 15,
    attackEvery: 1,
    speed: 22,
    r: 8,
    fear: 5,
    xp: 10,
    terror: true,
  },
  grumgrim: {
    name: 'Grum-and-Grim',
    sprite: 'foe_grumgrim',
    hp: 420,
    dmg: 38,
    attackEvery: 1.2,
    speed: 21,
    r: 11,
    fear: 5,
    xp: 10,
    terror: true,
  },
  hrimfang: {
    name: 'Hrimfang',
    sprite: 'foe_hrimfang',
    hp: 340,
    dmg: 12,
    attackEvery: 1,
    speed: 60,
    r: 12,
    fear: 5,
    xp: 10,
    terror: true,
  },
};

/** How each ordinary foe does its harm. Rules: design.md → "Foes". */
export const FOE_RULES = {
  wolf: {
    /** Seconds harrying a work building, food stolen, seconds its workers stay away. */
    harrySeconds: 5,
    steal: 5,
    scareSeconds: 10,
  },
  wight: {
    hauntSeconds: 8,
    /** How long the house stays haunted afterwards. */
    hauntedFor: 20,
    /** Won't enter plots this close to a staffed minster. */
    wardRange: 3,
    /** With no house to reach it fades after this long. */
    fadeSeconds: 10,
  },
  raider: {
    /** Silver taken from the hoard when a raider wrecks a building or reaches the hall or a market. */
    loot: 8,
    /** The party leaves after this long ashore, or once half of it is dead. */
    ashoreSeconds: 25,
    /** Seconds at the hall or a market before it takes its loot without wrecking it. */
    lootSeconds: 6,
    /** Its blows on the hall count for this much: sea-wolves come for the silver, not the roof. */
    hallDmgMul: 0.4,
  },
  ettin: {
    /** Leaves after wrecking this many buildings. */
    wrecks: 1,
    /** With nothing but the hall standing it looks about this long, then goes home. */
    waitSeconds: 4,
  },
  /** A foe turns on a hero that comes within this many px. */
  aggroPx: 14,
  /** It lands blows within this many px, and gives up on a hero further off than `leashPx` who has let it be. */
  meleePx: 12,
  leashPx: 48,
  /** Speed multiplier on the way home. */
  fleeMul: 1.3,
} as const;

/** The terrors' extras. Rules: design.md → "Terrors". */
export const TERROR_RULES = {
  /**
   * Arrives on this day of this season of the last year: the day after the moot's
   * petition, with the rest of autumn and all of winter to fight it in.
   */
  season: 2,
  day: 4,
  /** `stops`: buildings he harries on his way before he goes for the hall. */
  greyback: { pack: 6, folkEvery: 6, stops: 1 },
  barrowking: { summonEvery: 6 },
  /** `boatGap`: seconds between his boats. */
  skarde: { boats: 2, perBoat: 3, boatGap: 4 },
  grumgrim: {},
  /**
   * `puffEvery`: seconds between breaths (each does `breathPerSec × puffEvery`).
   * `entryPx`: how far above the map's top edge it first appears. `circlePx`: the ring it flies between perches.
   */
  /** `hallEvery`: the hall is the first perch and every nth after it. */
  hrimfang: {
    hallEvery: 2,
    perchSeconds: 5,
    airSeconds: 3,
    breathPerSec: 20,
    puffEvery: 0.3,
    entryPx: 40,
    circlePx: 20,
  },
} as const;

export interface LairDef {
  name: string;
  sprite: string;
  hp: number;
  spawns: FoeKind;
}

export const LAIRS: Readonly<Record<LairKind, LairDef>> = {
  den: { name: 'Wolf Den', sprite: 'lair_den', hp: 60, spawns: 'wolf' },
  barrow: { name: 'Barrow', sprite: 'lair_barrow', hp: 90, spawns: 'wight' },
  cave: { name: 'Ettin Cave', sprite: 'lair_cave', hp: 120, spawns: 'ettin' },
};

/** Kingsburh and the deep Wyrdmark put four troubles and a terror on the map at once. */
export const MAX_FOES = 48;
