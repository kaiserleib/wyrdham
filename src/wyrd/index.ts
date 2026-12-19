// The Wyrdmark: a shire generated from a six-digit seed and a depth. Pure: same input,
// same ShireDef. PLACEHOLDER until T27: returns Meadowham's land under a generated name.
import { WYRD } from '../content/wyrd';
import { ALL, WOLVES } from '../content/shireParts';
import type { ShireDef } from '../content/shires';

/** "004217" for 4217. */
export function seedText(seed: number): string {
  return String(Math.max(0, Math.min(WYRD.seedMax, Math.floor(seed)))).padStart(6, '0');
}

/** The world's seed string for a Wyrdmark reign (the sim's rng, not the land's). */
export function wyrdRunSeed(seed: number, depth: number): string {
  return `wyrd-${seedText(seed)}-${depth}`;
}

export function generateWyrdmark(seed: number, depth: number): ShireDef {
  return {
    name: 'Wyrdmark',
    blurb: `Seed ${seedText(seed)}, Wyrd ${depth}.`,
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
    start: { food: 40, wood: 40, silver: 40, folk: 6 },
    buildings: ALL,
    charter: [{ text: '40 folk', need: { folk: 40 } }],
    goldRenown: WYRD.goldBase + WYRD.goldPerDepth * (depth - 1),
    threats: [WOLVES],
    terror: 'greyback',
    years: WYRD.years,
    depth,
  };
}
