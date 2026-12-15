import type { DoomId, Effect, FactionId, Need } from '../sim/types';

export interface DoomDef {
  name: string;
  /** Costs, taken when proclaimed. `silverPerYear` is added per year of the reign so far. */
  food?: number;
  silver?: number;
  silverPerYear?: number;
  /** Seasons before it can be proclaimed again. */
  cooldown: number;
  effect: Effect;
  desc: readonly [string, string];
}

export const DOOMS: Readonly<Record<DoomId, DoomDef>> = {
  feast: {
    name: 'Feast',
    food: 30,
    cooldown: 4,
    effect: { mood: 15, moodSeasons: 2, ceorls: 5 },
    desc: ['Open the hall and the stores.', 'Hearts lift for two seasons.'],
  },
  fyrd: {
    name: 'Call the Fyrd',
    cooldown: 3,
    effect: { ceorls: -5, thegns: 3 },
    desc: ['Folk down tools and fight', 'for 20 seconds. No work is done.'],
  },
  geld: {
    name: 'Pay the Geld',
    silver: 40,
    silverPerYear: 10,
    cooldown: 2,
    effect: { thegns: -8 },
    desc: ['Silver sends the sea-wolves', 'back to their boats.'],
  },
  tithe: {
    name: 'Double Tithe',
    cooldown: 4,
    effect: { mood: -15, moodSeasons: 4, ceorls: -10, monks: 5 },
    desc: ['Two tithes of silver now.', 'A year of grumbling.'],
  },
};

export const DOOM_RULES = {
  fyrdSeconds: 20,
  /** One fyrdman per this many folk, up to the cap. */
  fyrdPerFolk: 3,
  fyrdMax: 8,
  /** Double Tithe pays this many ordinary tithes at once. */
  titheTimes: 2,
} as const;

export interface PetitionOption {
  /** Button text, ≤ 14 characters. */
  label: string;
  effect: Effect;
  /** Swearing to something: judged after `seasons`. */
  promise?: { need: Need; seasons: number; kept: Effect; broken: Effect };
}

export interface PetitionDef {
  id: string;
  faction: FactionId;
  /** Who stands up, e.g. "Abbot Cuthwin". */
  speaker: string;
  /** Up to four lines of ≤ 34 characters. */
  text: readonly string[];
  /** Option 0 is the yes, option 1 the no. */
  options: readonly [PetitionOption, PetitionOption];
  /** Not asked before this year (default 2). */
  fromYear?: number;
}

export const MOOT_RULES = {
  /** The petition comes on this day of autumn, from this year on. */
  day: 3,
  fromYear: 2,
  /** Headless safety: an unanswered petition takes option 1 after this many frozen seconds. */
  autoAnswerSeconds: 20,
} as const;

/** T10 writes the full set of 18 (six per faction). */
export const PETITIONS: readonly PetitionDef[] = [
  {
    id: 'monks_minster',
    faction: 'monks',
    speaker: 'Abbot Cuthwin',
    text: [
      'A burh without a minster is',
      'a field without a hedge. Raise',
      'one before next Yule.',
    ],
    options: [
      {
        label: 'SWEAR IT',
        effect: { monks: 5 },
        promise: {
          need: { building: { kind: 'minster', count: 1 } },
          seasons: 5,
          kept: { monks: 15, mood: 5 },
          broken: { monks: -20, mood: -10 },
        },
      },
      { label: 'NOT THIS YEAR', effect: { monks: -8 } },
    ],
  },
  {
    id: 'ceorls_feast',
    faction: 'ceorls',
    speaker: 'Old Wuffa',
    text: ['The harvest is in and the folk', 'are dry. Twenty food for a', 'harvest-home?'],
    options: [
      { label: 'POUR IT', effect: { food: -20, ceorls: 10, mood: 8, moodSeasons: 2 } },
      { label: 'KEEP IT', effect: { ceorls: -6 } },
    ],
  },
  {
    id: 'thegns_arms',
    faction: 'thegns',
    speaker: 'Thegn Osric',
    text: ['My men train with rakes.', 'Thirty silver for spears and', 'they will remember it.'],
    options: [
      { label: 'PAY', effect: { silver: -30, thegns: 12 } },
      { label: 'RAKES IT IS', effect: { thegns: -8 } },
    ],
  },
];
