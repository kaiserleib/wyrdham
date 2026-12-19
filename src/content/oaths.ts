import type { BuildingKind, FactionId, Need } from '../sim/types';

// The spring oath sitting (design.md → "Oaths"). The templates are plain numbers: the moot
// (`oathNeed`, `oathValid` in game/moot) turns one into a `Need` from the town as it stands.

/**
 * What a template counts. Each is "the town's count now + `add`", except `heroLevel`
 * (the best living hero's level + `add`, at most `max`) and `minster` (one, where none stands).
 */
export type OathKind =
  | 'folk'
  | 'crofts'
  | 'food'
  | 'heroLevel'
  | 'lairs'
  | 'kills'
  | 'towers'
  | 'silver'
  | 'minster'
  | 'longhouses'
  | 'runestones';

/** One kind of oath a faction may offer. */
export interface OathTemplate {
  /** `<faction>_<word>`; a sworn oath's promise is `oath:<id>`. */
  id: string;
  kind: OathKind;
  /** Added to the town's count for the target. */
  add: number;
  /** The target never goes above this (hero levels stop at 3). */
  max?: number;
  /** Seasons until it is judged (cut to the last Yule). */
  seasons: number;
  /** Renown before the per-year rise and the Ledger. */
  renown: number;
  /** Only offered while one of these is in the drawer (`w.offered`). */
  needs?: readonly BuildingKind[];
}

export const OATH_RULES = {
  /** The sitting is on this day of spring, from this year (ShireDef.oathsFrom overrides), never in the last year. */
  day: 5,
  fromYear: 1,
  /** At most this many oaths (and petition promises) outstanding; with that many, no sitting. */
  max: 3,
  /** Price × (1 + perYear × (year − 1)), rounded to `roundTo`. */
  perYear: 0.15,
  roundTo: 5,
  keptFavor: 10,
  brokenFavor: 12,
  /** A broken oath takes this share of its price. */
  brokenShare: 0.5,
  /** Renown a kept petition promise banks. */
  petitionRenown: 60,
} as const;

export const OATHS: Readonly<Record<FactionId, readonly OathTemplate[]>> = {
  ceorls: [
    { id: 'ceorls_folk', kind: 'folk', add: 12, seasons: 4, renown: 100 },
    { id: 'ceorls_crofts', kind: 'crofts', add: 4, seasons: 4, renown: 100 },
    { id: 'ceorls_food', kind: 'food', add: 60, seasons: 3, renown: 70 },
  ],
  thegns: [
    {
      id: 'thegns_hero',
      kind: 'heroLevel',
      add: 1,
      max: 3,
      seasons: 6,
      renown: 120,
      needs: ['lodge', 'hide'],
    },
    { id: 'thegns_lair', kind: 'lairs', add: 1, seasons: 4, renown: 130 },
    { id: 'thegns_kills', kind: 'kills', add: 12, seasons: 4, renown: 100 },
    { id: 'thegns_towers', kind: 'towers', add: 2, seasons: 3, renown: 70, needs: ['tower'] },
  ],
  monks: [
    { id: 'monks_silver', kind: 'silver', add: 80, seasons: 4, renown: 90 },
    { id: 'monks_minster', kind: 'minster', add: 1, seasons: 4, renown: 100, needs: ['minster'] },
    {
      id: 'monks_longhouses',
      kind: 'longhouses',
      add: 2,
      seasons: 6,
      renown: 140,
      needs: ['minster'],
    },
    {
      id: 'monks_runestones',
      kind: 'runestones',
      add: 1,
      seasons: 4,
      renown: 90,
      needs: ['runestone'],
    },
  ],
};

/** The oath sheet and the chronicle (the UI font; ≤ 34 characters once filled in). */
export const OATH_TEXT = {
  title: 'THE SPRING MOOT',
  ask: 'Swear one, reeve, or none.',
  none: 'SWEAR NONE',
  /** {n} is the price. */
  price: '+{n} RENOWN',
  lastYule: 'by the last Yule',
  /** {season}, {year}. */
  deadline: 'by {season}, year {year}',
  seasons: ['spring', 'summer', 'autumn', 'winter'],
  /** {need}, {when}. */
  sworn: 'Sworn: {need} {when}.',
  swornNone: 'The moot rises. Nothing is sworn.',
  /** {need}, {n}. */
  kept: 'Oath kept: {need}. +{n} renown.',
  broken: 'Oath broken: {need}. -{n} renown.',
} as const;

/** For the needs a template can ask, see design.md; kept as a type for tickets to share. */
export type OathNeed = Need;
