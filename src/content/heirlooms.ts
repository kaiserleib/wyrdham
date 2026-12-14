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
};

export const HEIRLOOM_RULES = {
  seedcornFood: 30,
  bellRange: 1,
  writMul: 1.2,
  /** Smithy multiplier with the anvil (instead of HERO_RULES.smithyMul). */
  anvilMul: 1.5,
} as const;
