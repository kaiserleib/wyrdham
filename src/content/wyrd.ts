// The Wyrdmark's numbers (design.md → "The Wyrdmark"). The generator (`src/wyrd`) reads
// everything from here; the balance pass (T30) tunes it.
export const WYRD = {
  /** Seeds are 0..seedMax, shown with six digits. */
  seedMax: 999999,
  years: 7,
  goldBase: 4200,
  goldPerDepth: 100,
  /** Terror hp and damage rise per depth above 1. */
  terrorHpPerDepth: 0.15,
  terrorDmgPerDepth: 0.08,
  /** Party intervals × this per depth above 1, never below `everyFloor` (nor `everyMin` seconds). */
  everyPerDepth: 0.95,
  everyFloor: 0.6,
  everyMin: 5,
  /** Parties grow by one per `partyDepths` depths above 1; a rule's cap rises by at most `capBonus`. */
  partyDepths: 2,
  capBonus: 2,
  /** Charter numbers rise per depth above 1. */
  charterPerDepth: 0.1,
  /** Seeds remembered on the Wyrdmark screen. */
  recent: 8,
  start: { food: 40, wood: 40, silver: 40, folk: 6 },
} as const;

/** How the land is drawn. Shares are of the whole map; each is `min + span × r²` so most lands are mild and a few are fens, moors or wealds. */
export const WYRD_LAND = {
  /** Value-noise octaves: lattice spacing in plots, each at half the weight of the one before. */
  cells: [4.2, 2.1],
  water: { min: 0.04, span: 0.11 },
  rock: { min: 0.04, span: 0.12 },
  /** Of what is neither water nor rock. */
  forest: { min: 0.14, span: 0.16 },
  seaChance: 0.42,
  /** Chance the sea's depth (1 or 2 plots) changes from one plot of the shore to the next. */
  seaWobble: 0.35,
  twoLandings: 0.5,
  /** Chance of one, two or three lairs. A land with one lair and no sea gets a second. */
  lairs: [0.3, 0.45, 0.25],
  /** The hall's top-left plot is drawn from these columns and rows. */
  hallCols: [3, 5],
  hallRows: [4, 6],
  /** The checks a drawn land must pass (design: 40 and 10; a little stricter here for the bots' sake). */
  minMeadow: 44,
  nearHall: 14,
  nearRange: 3,
  minForestEdge: 3,
  minWaterEdge: 2,
  /** Meadow plots beside water (farms, fishers) and meadow plots with three forest neighbours (woodcutters). */
  minShoreMeadow: 3,
  minWoodMeadow: 2,
  /** Lairs and landings keep this far (Chebyshev) from every hall plot, and `apart` from each other. */
  lairFromHall: 4,
  apart: 3,
  /** Draws before the safe fallback layout. */
  attempts: 60,
} as const;

export type WyrdGoalKind = 'folk' | 'crofts' | 'longhouses' | 'silver' | 'lairs' | 'runestones';

/** The charter pool: a base number in `min..max` by `step`, × depth, rounded to `round`, at most `cap`. */
export const WYRD_CHARTER: Readonly<
  Record<WyrdGoalKind, { min: number; max: number; step: number; round: number; cap: number }>
> = {
  folk: { min: 40, max: 50, step: 5, round: 1, cap: 90 },
  crofts: { min: 8, max: 12, step: 1, round: 1, cap: 24 },
  longhouses: { min: 2, max: 3, step: 1, round: 1, cap: 8 },
  silver: { min: 80, max: 140, step: 20, round: 5, cap: 500 },
  /** Also never more than the lairs on the map. */
  lairs: { min: 1, max: 1, step: 1, round: 1, cap: 3 },
  runestones: { min: 1, max: 2, step: 1, round: 1, cap: 4 },
};

/** Names are a first part and an ending; a pair that would double a letter takes the next ending. */
export const WYRD_NAMES = {
  first: [
    'Ash',
    'Cold',
    'Wulf',
    'Elm',
    'Thorn',
    'Stan',
    'Hart',
    'Raven',
    'Black',
    'Ald',
    'Brad',
    'Wind',
    'Frith',
    'Oak',
    'Red',
    'Ead',
    'Hunt',
    'Wig',
    'Beorn',
    'Os',
    'Hazel',
    'Leof',
    'Whit',
    'Dun',
  ],
  endings: [
    'combe',
    'well',
    'stow',
    'ford',
    'ham',
    'ton',
    'ley',
    'wick',
    'hurst',
    'den',
    'field',
    'worth',
    'holt',
    'mere',
    'stead',
    'bury',
    'wald',
    'cot',
  ],
} as const;

/** Blurb pieces: the troubles in the first sentence, the terror in the second. */
export const WYRD_BLURB = {
  threat: { wolf: 'wolves', wight: 'wights', raider: 'raiders', ettin: 'ettins' },
  terror: {
    greyback: 'A great wolf.',
    barrowking: 'A dead king.',
    skarde: 'A red sail.',
    grumgrim: 'Two heads.',
    hrimfang: 'Then frost.',
  },
  every: 'Every trouble.',
} as const;
