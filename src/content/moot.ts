import type { BuildingKind, DoomId, Effect, FactionId, Need } from '../sim/types';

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
  fyrdMax: 6,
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
  /** Only asked in shires that offer this building (the promise or the joke needs it). */
  needsBuilding?: BuildingKind;
}

export const MOOT_RULES = {
  /** The petition comes on this day of autumn, from this year on. */
  day: 3,
  fromYear: 2,
  /** Headless safety: an unanswered petition takes option 1 after this many frozen seconds. */
  autoAnswerSeconds: 20,
} as const;

/**
 * Twenty-four petitions, eight per faction: two promises, three pay-now trades and three
 * dilemmas each (the last six came with 1.1, so an eight-year reign never runs out).
 * Every promise can be kept in any shire where it can be asked (`needsBuilding`).
 */
export const PETITIONS: readonly PetitionDef[] = [
  // --- Monks ---
  {
    id: 'monks_minster',
    faction: 'monks',
    speaker: 'Abbot Cuthwin',
    text: [
      'A burh without a minster is',
      'a field without a hedge. Raise',
      'one before next Yule.',
    ],
    needsBuilding: 'minster',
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
    id: 'monks_granary',
    faction: 'monks',
    speaker: 'Sister Hildeburg',
    text: [
      'I have counted your sacks. It',
      'did not take long. Sixty food',
      'in store by midsummer, reeve.',
    ],
    options: [
      {
        label: 'SWEAR IT',
        effect: { monks: 4 },
        promise: {
          need: { food: 60 },
          seasons: 3,
          kept: { monks: 12, mood: 5, moodSeasons: 2 },
          broken: { monks: -15, mood: -8 },
        },
      },
      { label: 'WE WILL MANAGE', effect: { monks: -6 } },
    ],
  },
  {
    id: 'monks_alms',
    faction: 'monks',
    speaker: 'Sister Hildeburg',
    text: [
      'The poor of the shire are at',
      'our gate, and our gate is your',
      'gate. Twenty-five food for alms?',
    ],
    options: [
      { label: 'GIVE', effect: { food: -25, monks: 10, mood: 5, moodSeasons: 2 } },
      { label: 'NOT OURS', effect: { monks: -6 } },
    ],
  },
  {
    id: 'monks_bell',
    faction: 'monks',
    speaker: 'Abbot Cuthwin',
    text: [
      'Our bell is a pot. A good pot,',
      'but folk can tell. Thirty silver',
      'buys bronze and a little awe.',
    ],
    options: [
      { label: 'CAST IT', effect: { silver: -30, monks: 12 } },
      { label: 'RING THE POT', effect: { monks: -6 } },
    ],
  },
  {
    id: 'monks_fast',
    faction: 'monks',
    speaker: 'Abbot Cuthwin',
    text: [
      'A fast before Yule would mend',
      'many souls. No ale, no meat,',
      'no songs about the miller.',
    ],
    options: [
      {
        label: 'DECLARE IT',
        effect: { monks: 10, ceorls: -8, mood: -5, moodSeasons: 2 },
      },
      { label: 'PASS THE ALE', effect: { monks: -8, ceorls: 4 } },
    ],
  },
  {
    id: 'monks_brawl',
    faction: 'monks',
    speaker: 'Sister Hildeburg',
    text: [
      "The thegn's men brawled in the",
      'churchyard. On a feast day.',
      'And lost. Fine them, reeve.',
    ],
    options: [
      { label: 'FINE THEM', effect: { silver: 15, monks: 10, thegns: -8 } },
      { label: 'BOYS, EH', effect: { monks: -7, thegns: 4 } },
    ],
  },
  // --- Thegns ---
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
  {
    id: 'thegns_timber',
    faction: 'thegns',
    speaker: 'Thegn Osric',
    text: [
      'The practice yard is a puddle',
      'with a post in it. Twenty-five',
      'wood and I say no more.',
    ],
    options: [
      { label: 'SEND TIMBER', effect: { wood: -25, thegns: 10 } },
      { label: 'KEEP THE POST', effect: { thegns: -6 } },
    ],
  },
  {
    // Two hides are enough, and every shire offers the hide.
    id: 'thegns_champions',
    faction: 'thegns',
    speaker: 'Thegn Osric',
    fromYear: 3,
    text: [
      'A burh is known by who drinks',
      'in it. Keep two heroes under',
      'your roofs by next autumn.',
    ],
    options: [
      {
        label: 'SWEAR IT',
        effect: { thegns: 5 },
        promise: {
          need: { heroes: 2 },
          seasons: 4,
          kept: { thegns: 15, mood: 5 },
          broken: { thegns: -18, mood: -8 },
        },
      },
      { label: 'ONE WILL DO', effect: { thegns: -8 } },
    ],
  },
  {
    id: 'thegns_hoard',
    faction: 'thegns',
    speaker: 'Lady Aethelswith',
    text: [
      'A lord with an empty chest has',
      'friends until supper. Show me',
      'eighty silver by next autumn.',
    ],
    options: [
      {
        label: 'SWEAR IT',
        effect: { thegns: 4 },
        promise: {
          need: { silver: 80 },
          seasons: 4,
          kept: { thegns: 12, mood: 5, moodSeasons: 2 },
          broken: { thegns: -15, mood: -8 },
        },
      },
      { label: 'DO NOT COUNT', effect: { thegns: -6 } },
    ],
  },
  {
    id: 'thegns_levy',
    faction: 'thegns',
    speaker: 'Thegn Osric',
    text: [
      'Your ceorls hold a spear like',
      'a hoe. Give me them for a week',
      'of drill. The barley can wait.',
    ],
    options: [
      { label: 'DRILL THEM', effect: { food: -15, thegns: 10, ceorls: -8 } },
      { label: 'BARLEY FIRST', effect: { thegns: -8, ceorls: 5 } },
    ],
  },
  {
    id: 'thegns_bench',
    faction: 'thegns',
    speaker: 'Lady Aethelswith',
    text: [
      'At Yule the monks sit nearer',
      'the fire than my household.',
      'I notice these things. Mend it.',
    ],
    options: [
      { label: 'MOVE THE MONKS', effect: { thegns: 10, monks: -8 } },
      { label: 'SIT ANYWHERE', effect: { thegns: -6, monks: 5 } },
    ],
  },
  // --- Ceorls ---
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
    id: 'ceorls_hurdles',
    faction: 'ceorls',
    speaker: 'Goody Tate',
    text: [
      'Something has been counting my',
      'sheep, and not to fall asleep.',
      'Twenty wood for hurdles.',
    ],
    options: [
      { label: 'FENCE THEM', effect: { wood: -20, ceorls: 10, mood: 5, moodSeasons: 2 } },
      { label: 'COUNT FASTER', effect: { ceorls: -6 } },
    ],
  },
  {
    id: 'ceorls_wells',
    faction: 'ceorls',
    speaker: 'Goody Tate',
    text: [
      'I carry water uphill both ways.',
      'Do not ask how. Two wells in',
      'this burh by midsummer.',
    ],
    options: [
      {
        label: 'SWEAR IT',
        effect: { ceorls: 4 },
        promise: {
          need: { building: { kind: 'well', count: 2 } },
          seasons: 3,
          kept: { ceorls: 12, mood: 5, moodSeasons: 2 },
          broken: { ceorls: -15, mood: -8 },
        },
      },
      { label: 'MIND THE HILL', effect: { ceorls: -6 } },
    ],
  },
  {
    id: 'ceorls_crofts',
    faction: 'ceorls',
    speaker: 'Old Wuffa',
    text: [
      'The young ones will not court',
      'in a cot. Thin walls. Four',
      'crofts by next autumn, reeve.',
    ],
    options: [
      {
        label: 'SWEAR IT',
        effect: { ceorls: 5 },
        promise: {
          need: { houses: { level: 2, count: 4 } },
          seasons: 4,
          kept: { ceorls: 15, mood: 5 },
          broken: { ceorls: -18, mood: -10 },
        },
      },
      { label: 'THICKER WALLS', effect: { ceorls: -8 } },
    ],
  },
  {
    id: 'ceorls_hunt',
    faction: 'ceorls',
    speaker: 'Old Wuffa',
    text: [
      "The thegn's hunt rode through",
      'the bean rows. Twice. The boar',
      'was never in the beans.',
    ],
    options: [
      { label: 'BAN THE HUNT', effect: { ceorls: 10, thegns: -8 } },
      { label: 'MOVE THE BEANS', effect: { ceorls: -8, thegns: 4 } },
    ],
  },
  {
    id: 'ceorls_fleece',
    faction: 'ceorls',
    speaker: 'Goody Tate',
    text: [
      'The tithe-barn takes my best',
      'fleece and the monks wear',
      'sacks. Tithe us in turnips.',
    ],
    options: [
      { label: 'TURNIPS IT IS', effect: { ceorls: 10, monks: -8, mood: 5, moodSeasons: 2 } },
      { label: 'PAY IN FLEECE', effect: { ceorls: -6, monks: 5 } },
    ],
  },
  // --- 1.1: a trade and a dilemma more for each ---
  {
    id: 'monks_relic',
    faction: 'monks',
    speaker: 'Abbot Cuthwin',
    text: [
      'A pedlar sells the finger of a',
      'saint. It is his ninth finger.',
      'Thirty silver and we ask no more.',
    ],
    options: [
      { label: 'BUY THE FINGER', effect: { silver: -30, monks: 10, mood: 5, moodSeasons: 2 } },
      { label: 'COUNT AGAIN', effect: { monks: -6 } },
    ],
  },
  {
    id: 'monks_vespers',
    faction: 'monks',
    speaker: 'Sister Hildeburg',
    text: [
      'The alehouse sings through',
      'vespers. Loudly, and in parts.',
      'Shut its doors on holy days.',
    ],
    options: [
      { label: 'SHUT THEM', effect: { monks: 10, ceorls: -8 } },
      { label: 'SING ALONG', effect: { monks: -7, ceorls: 4 } },
    ],
  },
  {
    id: 'thegns_stable',
    faction: 'thegns',
    speaker: 'Lady Aethelswith',
    text: [
      'My horses are thin and my',
      'guests have begun to notice.',
      'Twenty-five food for the stable.',
    ],
    options: [
      { label: 'FEED THEM', effect: { food: -25, thegns: 10 } },
      { label: 'THIN IS FAST', effect: { thegns: -6 } },
    ],
  },
  {
    id: 'thegns_hare',
    faction: 'thegns',
    speaker: 'Thegn Osric',
    text: [
      'A ceorl took a hare from my',
      'wood. A fine hare. I had plans',
      'for it. I want him flogged.',
    ],
    options: [
      { label: 'FLOG HIM', effect: { thegns: 10, ceorls: -8 } },
      { label: 'IT WAS A HARE', effect: { thegns: -8, ceorls: 5 } },
    ],
  },
  {
    id: 'ceorls_weights',
    faction: 'ceorls',
    speaker: 'Goody Tate',
    text: [
      'The miller weighs with his',
      'thumb. It is a heavy thumb.',
      'Fifteen silver for true weights.',
    ],
    options: [
      { label: 'BUY WEIGHTS', effect: { silver: -15, ceorls: 10, mood: 5, moodSeasons: 2 } },
      { label: 'MIND THE THUMB', effect: { ceorls: -6 } },
    ],
  },
  {
    id: 'ceorls_matins',
    faction: 'ceorls',
    speaker: 'Old Wuffa',
    text: [
      'The monks ring for prayers',
      'before the cock is up. The cock',
      'has complained. Ring at dawn.',
    ],
    options: [
      { label: 'RING AT DAWN', effect: { ceorls: 10, monks: -8 } },
      { label: 'WAKE THE COCK', effect: { ceorls: -6, monks: 4 } },
    ],
  },
];
