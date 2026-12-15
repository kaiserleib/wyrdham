import type { HeroKind } from '../sim/types';

export interface HeroDef {
  name: string;
  sprite: string;
  hp: number;
  dmg: number;
  attackEvery: number;
  /** Reach in px: melee is about 10, the hunter's bow 60. */
  reach: number;
  speed: number;
  r: number;
}

export const HEROES: Readonly<Record<HeroKind, HeroDef>> = {
  huscarl: {
    name: 'Huscarl',
    sprite: 'hero_huscarl',
    hp: 60,
    dmg: 8,
    attackEvery: 0.8,
    reach: 10,
    speed: 22,
    r: 5,
  },
  hunter: {
    name: 'Hunter',
    sprite: 'hero_hunter',
    hp: 35,
    dmg: 5,
    attackEvery: 1,
    reach: 60,
    speed: 32,
    r: 5,
  },
  fyrd: {
    name: 'Fyrdman',
    sprite: 'hero_fyrd',
    hp: 20,
    dmg: 2,
    attackEvery: 1,
    reach: 10,
    speed: 26,
    r: 5,
  },
};

export const HERO_RULES = {
  /** xp needed for level 2 and level 3. */
  levelXp: [3, 9],
  /** hp and damage multiplier per level above 1. */
  levelMul: 0.3,
  /** Smithy (staffed): damage multiplier for heroes, fyrd and towers. */
  smithyMul: 1.25,
  /** Heroes defend against foes within this many plots of any building. */
  defendPlots: 4,
  /** Goes home below this share of hp; back out above `rested`. */
  retreatAt: 0.3,
  rested: 0.9,
  /** hp per second healed at home, and anywhere else while idle. */
  healHome: 5,
  healIdle: 1,
  /** Seconds before a lodge or hide brings a new hero: the first, and after a death. */
  arriveSeconds: 4,
  replaceSeconds: 30,
  /** Silver per bounty post; a hero takes a bounty of at least `price × level`. */
  bountyStep: 20,
  price: 20,
  maxBounties: 4,
} as const;

export const TOWER = {
  dmg: 5,
  every: 1,
} as const;

export const MAX_HEROES = 16;
