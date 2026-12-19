import type { BuildingKind, Season } from '../sim/types';

// The pieces shires are made of, kept apart from `shires.ts` so `shires2.ts` and the
// Wyrdmark can use them without an import cycle.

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

// Each shire offers everything the one before it did.
export const BASICS: readonly BuildingKind[] = [
  'cot',
  'farm',
  'fisher',
  'woodcutter',
  'well',
  'alehouse',
  'market',
  'hide',
];
export const DOWNS: readonly BuildingKind[] = [...BASICS, 'minster', 'lodge', 'runestone'];
export const ALL: readonly BuildingKind[] = [...DOWNS, 'tower', 'smithy'];

// The starting threat rules. Later shires copy them and turn a number or two.
export const WOLVES: ThreatRule = {
  kind: 'wolf',
  fromYear: 1,
  seasons: [3],
  every: 8,
  party: 2,
  perYear: 1,
  max: 5,
};
/** `perYear` 0.5: the director rounds the party down, so wights go 1, 1, 2, 2. */
export const WIGHTS: ThreatRule = {
  kind: 'wight',
  fromYear: 2,
  seasons: [2, 3],
  every: 12,
  party: 1,
  perYear: 0.5,
  max: 3,
};
export const RAIDERS: ThreatRule = {
  kind: 'raider',
  fromYear: 2,
  seasons: [1],
  every: 14,
  party: 2,
  perYear: 1,
  max: 6,
};
export const ETTINS: ThreatRule = {
  kind: 'ettin',
  fromYear: 2,
  seasons: [2],
  every: 30,
  party: 1,
  perYear: 0,
  max: 1,
};
