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

/** T10 writes the other four shires and tunes this one. */
export const SHIRES: Readonly<Record<ShireId, ShireDef>> = {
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
    threats: [
      { kind: 'wolf', fromYear: 1, seasons: [3], every: 8, party: 2, perYear: 1, max: 5 },
    ],
    terror: 'greyback',
  },
  barrowdown: placeholderShire('Barrowdown', 'barrowking'),
  saltmere: placeholderShire('Saltmere', 'skarde'),
  ettinmoor: placeholderShire('Ettinmoor', 'grumgrim'),
  wyrmfell: placeholderShire('Wyrmfell', 'hrimfang'),
};

function placeholderShire(name: string, terror: FoeKind): ShireDef {
  return {
    name,
    blurb: 'Unwritten.',
    map: [
      '..........',
      '..........',
      '..........',
      '..........',
      '..........',
      '....HH....',
      '....HH....',
      '..........',
      '..........',
      '..........',
      '..........',
      '..........',
    ],
    start: { food: 40, wood: 40, silver: 30, folk: 6 },
    buildings: BASICS,
    charter: [{ text: '20 folk', need: { folk: 20 } }],
    goldRenown: 700,
    threats: [],
    terror,
  };
}
