import type { FactionId, Need } from '../sim/types';

// The spring oath sitting (design.md → "Oaths"). The oaths ticket (T24) fills the templates.

/** One kind of oath a faction may offer. `make` builds the need from the town as it stands. */
export interface OathTemplate {
  id: string;
  /** Seasons until it is judged (cut to the last Yule). */
  seasons: number;
  /** Renown before the per-year rise and the Ledger. */
  renown: number;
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
  /** Renown a kept petition promise banks. */
  petitionRenown: 60,
} as const;

export const OATHS: Readonly<Record<FactionId, readonly OathTemplate[]>> = {
  ceorls: [],
  thegns: [],
  monks: [],
};

/** For the needs a template can ask, see design.md; kept as a type for tickets to share. */
export type OathNeed = Need;
