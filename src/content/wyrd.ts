// The Wyrdmark's numbers (design.md → "The Wyrdmark"). The generator ticket (T27) tunes them.
export const WYRD = {
  /** Seeds are 0..seedMax, shown with six digits. */
  seedMax: 999999,
  years: 7,
  goldBase: 1800,
  goldPerDepth: 150,
  /** Terror hp and damage rise per depth above 1. */
  terrorHpPerDepth: 0.15,
  terrorDmgPerDepth: 0.08,
  /** Party intervals × this per depth above 1, never below `everyFloor`. */
  everyPerDepth: 0.95,
  everyFloor: 0.6,
  /** Charter numbers rise per depth above 1. */
  charterPerDepth: 0.1,
  /** Seeds remembered on the Wyrdmark screen. */
  recent: 8,
} as const;
