import type { BuildingKind, Errand, FoeKind, Need, ShireId } from '../sim/types';
import { BASICS, DOWNS, ALL, WOLVES, WIGHTS, RAIDERS, ETTINS, type ThreatRule } from './shireParts';

export * from './shireParts';
import { ERRANDS } from './errands';
import { NEW_SHIRES } from './shires2';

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
  /** Years in the reign (default `CAL.years`, 5). */
  years?: number;
  /** The errand chain, in order (design.md → "Errands"). None: everything is offered at once. */
  errands?: readonly Errand[];
  /** The oath sitting is held from this year's spring (default `OATH_RULES.fromYear`). */
  oathsFrom?: number;
  /** The terror's name on the banner and in the chronicle, if not its usual one. */
  terrorName?: string;
  /** Multipliers on the terror (default 1 each); `boats` adds boats to Skarde. */
  terrorMul?: { hp?: number; dmg?: number; boats?: number };
  /** Wyrdmark only: the depth it was generated at. */
  depth?: number;
}

/**
 * The ten shires: the first five here, the next five in `shires2.ts`. Each map sets one problem: where the food, the wood and the houses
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
      { text: '40 folk', need: { folk: 40 } },
      { text: '8 crofts', need: { houses: { level: 2, count: 8 } } },
    ],
    goldRenown: 1250,
    threats: [WOLVES],
    terror: 'greyback',
    errands: ERRANDS.meadowham,
    // The tutorial's first spring is quiet: a newcomer has no town to swear on.
    oathsFrom: 2,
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
      { text: '40 folk', need: { folk: 40 } },
      { text: 'A minster', need: { building: { kind: 'minster', count: 1 } } },
      { text: '2 longhouses', need: { houses: { level: 3, count: 2 } } },
    ],
    goldRenown: 2000,
    threats: [WOLVES, WIGHTS],
    terror: 'barrowking',
    years: 6,
    errands: ERRANDS.barrowdown,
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
      { text: '40 folk', need: { folk: 40 } },
      { text: '100 silver in the hoard', need: { silver: 100 } },
    ],
    goldRenown: 1340,
    threats: [RAIDERS, WOLVES],
    terror: 'skarde',
    years: 6,
    errands: ERRANDS.saltmere,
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
      { text: '45 folk', need: { folk: 45 } },
      { text: '10 crofts', need: { houses: { level: 2, count: 10 } } },
      { text: 'A rune stone', need: { building: { kind: 'runestone', count: 1 } } },
    ],
    goldRenown: 1440,
    threats: [
      { ...ETTINS, every: 28 },
      { ...WIGHTS, every: 11 },
    ],
    terror: 'grumgrim',
    years: 6,
    errands: ERRANDS.ettinmoor,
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
    start: { food: 40, wood: 40, silver: 50, folk: 6 },
    buildings: ALL,
    charter: [
      { text: '35 folk', need: { folk: 35 } },
      { text: '80 silver in the hoard', need: { silver: 80 } },
      { text: 'A lair cleared', need: { lairsCleared: 1 } },
    ],
    goldRenown: 1640,
    threats: [
      { ...WOLVES, every: 7, max: 6 },
      { ...WIGHTS, every: 11 },
      { ...RAIDERS, every: 13, perYear: 0.5 },
    ],
    terror: 'hrimfang',
    years: 6,
    errands: ERRANDS.wyrmfell,
  },
  ...NEW_SHIRES,
};
