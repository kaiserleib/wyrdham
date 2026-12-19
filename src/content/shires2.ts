import type { ShireDef } from './shires';
import { ALL, WOLVES } from './shireParts';

// PLACEHOLDER maps: the new-shires ticket (T26) replaces each of these with its own land,
// charter, threats, terror and errands. They exist so the game builds and every id plays.
const STAND_IN: readonly string[] = [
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
];

function standIn(name: string, years: number): ShireDef {
  return {
    name,
    blurb: 'Not yet surveyed.',
    map: STAND_IN,
    start: { food: 40, wood: 40, silver: 40, folk: 6 },
    buildings: ALL,
    charter: [
      { text: '40 folk', need: { folk: 40 } },
      { text: '8 crofts', need: { houses: { level: 2, count: 8 } } },
    ],
    goldRenown: 1500,
    threats: [WOLVES],
    terror: 'greyback',
    years,
  };
}

/** Shires 6 to 10 (design.md → "Ten shires"). */
export const NEW_SHIRES: {
  readonly fenwick: ShireDef;
  readonly holloway: ShireDef;
  readonly twyford: ShireDef;
  readonly grimsdyke: ShireDef;
  readonly kingsburh: ShireDef;
} = {
  fenwick: standIn('Fenwick', 6),
  holloway: standIn('Holloway', 7),
  twyford: standIn('Twyford', 7),
  grimsdyke: standIn('Grimsdyke', 7),
  kingsburh: standIn('Kingsburh', 8),
};
