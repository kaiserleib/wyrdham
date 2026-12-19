import type { BuildingKind } from '../sim/types';

export interface BuildingDef {
  name: string;
  /** Sprite id (houses add `_2`, `_3` for croft and longhouse). */
  sprite: string;
  wood: number;
  silver: number;
  hp: number;
  /** Folk it employs. */
  workers: number;
  /** Reach in plots (Chebyshev: range 2 is the 5×5 square around it). 0 = no area effect. */
  range: number;
  /** Must touch this terrain: `water` orthogonally (fisher), `forest` among 8 neighbours (woodcutter). */
  needs?: 'water' | 'forest';
  /** Lower is staffed first when there are too few folk. */
  staffOrder: number;
  /** Stays staffed while the fyrd is out (the watchtower, the smithy). */
  keepsWatch?: boolean;
  /** Two short lines for the card, ≤ 34 characters each. */
  desc: readonly [string, string];
}

/** Seconds a new building is a construction site. */
export const BUILD_SECONDS = 3;

/** In drawer order. All are raised on empty meadow. */
export const BUILDABLE: readonly BuildingKind[] = [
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
];

export const BUILDINGS: Readonly<Record<BuildingKind, BuildingDef>> = {
  hall: {
    name: 'Mead Hall',
    sprite: 'bld_hall',
    wood: 0,
    silver: 0,
    hp: 200,
    workers: 0,
    range: 0,
    staffOrder: 0,
    desc: ['The heart of the burh.', 'If it burns, the reign is over.'],
  },
  cot: {
    name: 'Cot',
    sprite: 'bld_cot',
    wood: 10,
    silver: 0,
    hp: 30,
    workers: 0,
    range: 0,
    staffOrder: 0,
    desc: ['Beds for 2. Betters itself near', 'a well, then ale and a minster.'],
  },
  farm: {
    name: 'Farm',
    sprite: 'bld_farm',
    wood: 15,
    silver: 0,
    hp: 40,
    workers: 2,
    range: 0,
    staffOrder: 2,
    desc: ['Food, spring to autumn.', 'Half again as much beside water.'],
  },
  fisher: {
    name: "Fisher's Hut",
    sprite: 'bld_fisher',
    wood: 15,
    silver: 0,
    hp: 40,
    workers: 1,
    range: 0,
    needs: 'water',
    staffOrder: 3,
    desc: ['Food all year, less in winter.', 'Must stand beside water.'],
  },
  woodcutter: {
    name: 'Woodcutter',
    sprite: 'bld_woodcutter',
    wood: 10,
    silver: 0,
    hp: 40,
    workers: 1,
    range: 0,
    needs: 'forest',
    staffOrder: 1,
    desc: ['Wood from each forest plot', 'touching it, up to four.'],
  },
  well: {
    name: 'Well',
    sprite: 'bld_well',
    wood: 10,
    silver: 10,
    hp: 40,
    workers: 0,
    range: 2,
    staffOrder: 0,
    desc: ['Cots within 2 plots', 'become crofts.'],
  },
  alehouse: {
    name: 'Alehouse',
    sprite: 'bld_alehouse',
    wood: 25,
    silver: 15,
    hp: 40,
    workers: 1,
    range: 3,
    staffOrder: 5,
    desc: ['Cheers houses within 3 plots.', 'Brews a little food away.'],
  },
  market: {
    name: 'Market',
    sprite: 'bld_market',
    wood: 30,
    silver: 20,
    hp: 40,
    workers: 1,
    range: 2,
    staffOrder: 6,
    desc: ['Houses within 2 plots pay', 'double tithe. Earns silver.'],
  },
  minster: {
    name: 'Minster',
    sprite: 'bld_minster',
    wood: 50,
    silver: 60,
    hp: 60,
    workers: 1,
    range: 3,
    staffOrder: 7,
    desc: ['Comforts houses within 3 plots.', 'Its bell turns wights away.'],
  },
  smithy: {
    name: 'Smithy',
    sprite: 'bld_smithy',
    wood: 30,
    silver: 30,
    hp: 40,
    workers: 1,
    range: 0,
    staffOrder: 8,
    keepsWatch: true,
    desc: ['Heroes, fyrd and towers', 'strike a quarter harder.'],
  },
  tower: {
    name: 'Watchtower',
    sprite: 'bld_tower',
    wood: 30,
    silver: 20,
    hp: 80,
    workers: 1,
    range: 3,
    staffOrder: 4,
    keepsWatch: true,
    desc: ['Looses arrows at foes', 'within 3 plots.'],
  },
  lodge: {
    name: 'Warrior Lodge',
    sprite: 'bld_lodge',
    wood: 40,
    silver: 50,
    hp: 60,
    workers: 0,
    range: 0,
    staffOrder: 0,
    desc: ['A huscarl lives here: slow,', 'tough, and thirsty.'],
  },
  hide: {
    name: "Hunter's Hide",
    sprite: 'bld_hide',
    wood: 25,
    silver: 30,
    hp: 40,
    workers: 0,
    range: 0,
    staffOrder: 0,
    desc: ['A hunter lives here: quick,', 'with a long bow.'],
  },
  runestone: {
    name: 'Rune Stone',
    sprite: 'bld_runestone',
    wood: 0,
    silver: 100,
    hp: 100,
    workers: 0,
    range: 0,
    staffOrder: 0,
    desc: ['Lifts every heart a little.', 'Renown for your name.'],
  },
};
