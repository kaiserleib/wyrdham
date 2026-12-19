import type { HeirloomId } from '../sim/types';

export interface HeirloomDef {
  name: string;
  /** Total torc points (bronze 1, silver 2, gold 3 per shire) that unlock it. */
  torcs: number;
  desc: string;
}

export const HEIRLOOMS: Readonly<Record<HeirloomId, HeirloomDef>> = {
  seedcorn: { name: 'Seed-corn', torcs: 2, desc: 'Begin with 30 more food.' },
  oldsword: { name: 'The Old Sword', torcs: 4, desc: 'Your first hero arrives at level 2.' },
  bell: { name: "Saint Wynn's Bell", torcs: 7, desc: 'Minsters reach one plot further.' },
  writ: { name: "The King's Writ", torcs: 10, desc: 'Every tithe is a fifth larger.' },
  anvil: { name: "Wayland's Anvil", torcs: 13, desc: 'The smithy helps twice as much.' },
  ledger: { name: "The Abbot's Ledger", torcs: 16, desc: 'Kept oaths are worth a quarter more.' },
  moothorn: { name: 'The Moot-Horn', torcs: 19, desc: 'Every faction starts at 60 favor.' },
  linden: { name: 'Linden Shields', torcs: 22, desc: 'Buildings take a fifth less harm.' },
  harp: { name: "The Scop's Harp", torcs: 25, desc: 'Newcomers arrive a day sooner.' },
  crown: { name: "The Bretwalda's Crown", torcs: 28, desc: 'Begin with 40 more wood and silver.' },
};

export const HEIRLOOM_RULES = {
  seedcornFood: 30,
  bellRange: 1,
  writMul: 1.2,
  /** Smithy multiplier with the anvil (instead of HERO_RULES.smithyMul). */
  anvilMul: 1.5,
  /** Ledger: kept oaths' renown multiplier. */
  ledgerMul: 1.25,
  /** Moot-Horn: every faction's starting favor. */
  moothornFavor: 60,
  /** Linden Shields: damage to buildings multiplier. */
  lindenMul: 0.8,
  /** Scop's Harp: days taken off the wait between newcomers. */
  harpDays: 1,
  /** Bretwalda's Crown: extra starting wood and silver. */
  crownStores: 40,
  /** Heirlooms a reign carries: `slots`, plus one at each of `moreSlotsAt` torc points. */
  slots: 3,
  moreSlotsAt: [15, 25],
} as const;

/** The reeve's rank on the title screen, by total torc points (ascending). */
export const REEVE_TITLES: readonly { torcs: number; name: string }[] = [
  { torcs: 0, name: 'Reeve' },
  { torcs: 6, name: 'High-Reeve' },
  { torcs: 12, name: 'Thegn' },
  { torcs: 18, name: 'Ealdorman' },
  { torcs: 24, name: 'Atheling' },
  { torcs: 30, name: 'Bretwalda' },
];
