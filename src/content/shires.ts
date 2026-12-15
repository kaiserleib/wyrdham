import type { BuildingKind, FoeKind, Need, Season, ShireId } from '../sim/types';

/** One recurring trouble. The director sends a party every `every` seconds while it applies. */
export interface ThreatRule {
  kind: 'wolf' | 'wight' | 'raider' | 'ettin';
  fromYear: number;
  seasons: readonly Season[];
  /** Seconds between parties within a season it applies to (the first comes `every / 2` in). */
  every: number;
  /** Party size in `fromYear`, growth per later year, and the cap. */
  party: number;
  perYear: number;
  max: number;
}

export interface CharterGoal {
  /** ≤ 24 characters, e.g. "30 folk". */
  text: string;
  need: Need;
}

export interface ShireDef {
  name: string;
  /** One line under the name on the shire map, ≤ 34 characters. */
  blurb: string;
  /**
   * MAP_ROWS strings of MAP_COLS characters:
   * `.` meadow  `f` forest  `~` water  `^` rock  `L` landing (water)
   * `H` the hall's four plots (a 2×2 block, meadow)
   * `D` wolf den (forest)  `B` barrow (meadow)  `C` ettin cave (rock)
   */
  map: readonly string[];
  start: { food: number; wood: number; silver: number; folk: number };
  /** What can be raised here (the drawer shows only these). */
  buildings: readonly BuildingKind[];
  charter: readonly CharterGoal[];
  /** Renown needed, with every goal met, for the gold torc. */
  goldRenown: number;
  threats: readonly ThreatRule[];
  terror: FoeKind;
}

// Each shire offers everything the one before it did.
const BASICS: readonly BuildingKind[] = [
  'cot',
  'farm',
  'fisher',
  'woodcutter',
  'well',
  'alehouse',
  'market',
  'hide',
];
const DOWNS: readonly BuildingKind[] = [...BASICS, 'minster', 'lodge', 'runestone'];
const ALL: readonly BuildingKind[] = [...DOWNS, 'tower', 'smithy'];

// The starting threat rules. Later shires copy them and turn a number or two.
const WOLVES: ThreatRule = {
  kind: 'wolf',
  fromYear: 1,
  seasons: [3],
  every: 8,
  party: 2,
  perYear: 1,
  max: 5,
};
/** `perYear` 0.5: the director rounds the party down, so wights go 1, 1, 2, 2. */
const WIGHTS: ThreatRule = {
  kind: 'wight',
  fromYear: 2,
  seasons: [2, 3],
  every: 12,
  party: 1,
  perYear: 0.5,
  max: 3,
};
const RAIDERS: ThreatRule = {
  kind: 'raider',
  fromYear: 2,
  seasons: [1],
  every: 14,
  party: 2,
  perYear: 1,
  max: 6,
};
const ETTINS: ThreatRule = {
  kind: 'ettin',
  fromYear: 2,
  seasons: [0, 2],
  every: 30,
  party: 1,
  perYear: 0,
  max: 1,
};

/**
 * The five shires. Each map sets one problem: where the food, the wood and the houses
 * all want the same strip of meadow. `goldRenown` is an estimate; the balance pass tunes it.
 */
export const SHIRES: Readonly<Record<ShireId, ShireDef>> = {
  // The river meadow is the best farmland and the only fishing; the wood is by the den.
  meadowham: {
    name: 'Meadowham',
    blurb: 'Good river land. Wolves in winter.',
    map: [
      'ffff..~~..',
      'fDf...~~..',
      'ff....~...',
      'f.....~~..',
      '......~...',
      '...HH.~...',
      '...HH.~~..',
      '......~...',
      '.......~..',
      '..^....~..',
      '.^^...~~.f',
      '.^....~.ff',
    ],
    start: { food: 40, wood: 40, silver: 30, folk: 6 },
    buildings: BASICS,
    charter: [
      { text: '20 folk', need: { folk: 20 } },
      { text: '3 crofts', need: { houses: { level: 2, count: 3 } } },
    ],
    goldRenown: 700,
    threats: [WOLVES],
    terror: 'greyback',
  },
  // One pond, and the barrow looks straight at it: watered farms sit where wights walk.
  barrowdown: {
    name: 'Barrowdown',
    blurb: 'Dry chalk. Something under it.',
    map: [
      'fffffff...',
      'ffDfff....',
      '.ff.....^.',
      '.......^^.',
      '..........',
      '.......B..',
      '..HH......',
      '..HH...~..',
      '......~~..',
      '.^........',
      '^^....ffff',
      '^....fffff',
    ],
    start: { food: 50, wood: 40, silver: 40, folk: 6 },
    buildings: DOWNS,
    charter: [
      { text: '28 folk', need: { folk: 28 } },
      { text: 'A minster', need: { building: { kind: 'minster', count: 1 } } },
      { text: '2 longhouses', need: { houses: { level: 3, count: 2 } } },
    ],
    goldRenown: 900,
    threats: [WOLVES, WIGHTS],
    terror: 'barrowking',
  },
  // The river bank feeds the burh and the shore is where the boats come in.
  saltmere: {
    name: 'Saltmere',
    blurb: 'Fat fishing. Sails in summer.',
    map: [
      'fff....~..',
      'fDf....~..',
      'fff....~~.',
      'f.......~.',
      '........~.',
      '...HH...~.',
      '...HH..~~.',
      '.......~..',
      '^......~..',
      '^^..~~~~..',
      '~~L~~~~~L~',
      '~~~~~~~~~~',
    ],
    start: { food: 40, wood: 40, silver: 40, folk: 6 },
    buildings: ALL,
    charter: [
      { text: '30 folk', need: { folk: 30 } },
      { text: '150 silver in the hoard', need: { silver: 150 } },
      { text: '2 heroes', need: { heroes: 2 } },
    ],
    goldRenown: 1050,
    threats: [RAIDERS, WOLVES],
    terror: 'skarde',
  },
  // Five trees in the whole shire, beside the barrow road. Wood is the thing to hoard.
  ettinmoor: {
    name: 'Ettinmoor',
    blurb: 'Rock, wind and heavy footsteps.',
    map: [
      '^^^C^^..^^',
      '^^^^.....^',
      '^^...^...^',
      '^....~~...',
      '.....~~...',
      '..^.......',
      '....HH....',
      '....HH..ff',
      '..^....fff',
      'B........^',
      '^......^^^',
      '^^^..^^^^^',
    ],
    start: { food: 40, wood: 60, silver: 30, folk: 6 },
    buildings: ALL,
    charter: [
      { text: '30 folk', need: { folk: 30 } },
      { text: '4 longhouses', need: { houses: { level: 3, count: 4 } } },
      { text: 'A rune stone', need: { building: { kind: 'runestone', count: 1 } } },
    ],
    goldRenown: 1200,
    threats: [
      { ...ETTINS, every: 28 },
      { ...WIGHTS, every: 11 },
    ],
    terror: 'grumgrim',
  },
  // Everything at once, each trouble from its own corner, and less in the store to meet it.
  wyrmfell: {
    name: 'Wyrmfell',
    blurb: 'Every trouble, and then the wyrm.',
    map: [
      'ffff...^^^',
      'fDf.....^^',
      'ff.......^',
      '.........B',
      '..........',
      '....HH....',
      '....HH..~~',
      '.......~~.',
      '^.....~~..',
      '^...~~~..f',
      '~L~~~~..ff',
      '~~~~~...ff',
    ],
    start: { food: 40, wood: 30, silver: 40, folk: 6 },
    buildings: ALL,
    charter: [
      { text: '40 folk', need: { folk: 40 } },
      { text: '300 silver in the hoard', need: { silver: 300 } },
      { text: 'A lair cleared', need: { lairsCleared: 1 } },
    ],
    goldRenown: 1400,
    threats: [
      { ...WOLVES, every: 7, max: 6 },
      { ...WIGHTS, every: 11 },
      { ...RAIDERS, every: 13 },
    ],
    terror: 'hrimfang',
  },
};
