// Every line the chronicle strip, the king and old Wuffa say. A table entry is a list of
// variants; `{placeholders}` are filled by `fill`. Each line fits the strip (LINE_MAX)
// with a hero's short name (no byname) and the longest word from FOE_WORDS in it.
import type {
  DoomId,
  EndCause,
  FactionId,
  FoeKind,
  LairKind,
  RejectReason,
  Season,
} from '../sim/types';

/** Characters the chronicle strip holds. */
export const LINE_MAX = 38;

export type Lines = readonly string[];

/** Replaces each `{key}` with `vars[key]`. An unknown key is left as written. */
export function fill(line: string, vars: Readonly<Record<string, string | number>>): string {
  return line.replace(/\{(\w+)\}/g, (whole, key: string) => {
    const v = vars[key];
    return v === undefined ? whole : String(v);
  });
}

/**
 * Variant `n` of a list, wrapping. The sim passes a number from `world.rng` or the day
 * count, so which variant shows stays deterministic.
 */
export function variant(lines: Lines, n: number): string {
  return lines[Math.abs(Math.floor(n)) % lines.length] as string;
}

// --- Names inside sentences ---------------------------------------------------------------

/** A foe as it reads mid-sentence: "{name} slew {foe}." */
export const FOE_WORDS: Readonly<Record<FoeKind, string>> = {
  wolf: 'a wolf',
  wight: 'a wight',
  raider: 'a sea-wolf',
  ettin: 'an ettin',
  greyback: 'Greyback',
  barrowking: 'the Barrow-King',
  skarde: 'Skarde Redsail',
  grumgrim: 'Grum-and-Grim',
  hrimfang: 'Hrimfang',
};

export const LAIR_WORDS: Readonly<Record<LairKind, string>> = {
  den: 'the wolf den',
  barrow: 'the barrow',
  cave: 'the ettin cave',
};

// --- The calendar -------------------------------------------------------------------------

/** By `Season`. `{year}`. */
export const SEASON_LINES: Readonly<Record<Season, Lines>> = {
  0: ['Spring, year {year}.', 'Spring, year {year}. Mud, mostly.', 'Year {year}. The thaw.'],
  1: ['Summer, year {year}.', 'Summer, year {year}. Flies and barley.'],
  2: ['Autumn, year {year}.', 'Autumn, year {year}. Count the sacks.'],
  3: ['Winter, year {year}.', 'Winter, year {year}. Bar the door.'],
};

// --- Threats ------------------------------------------------------------------------------

/** A party of ordinary foes appears. */
export const THREAT_LINES: Readonly<Record<'wolf' | 'wight' | 'raider' | 'ettin', Lines>> = {
  wolf: [
    'Wolves at the forest edge!',
    'Howling, and nearer than before.',
    'Grey shapes by the den.',
  ],
  wight: [
    'The barrow door stands open.',
    'A cold light walks from the barrow.',
    'Something old is out of bed.',
  ],
  raider: ['Sails! Sea-wolves at the landing!', 'A dragon prow on the water!', 'Raiders ashore!'],
  ettin: ['The ground shakes. An ettin!', 'An ettin is down off the moor.'],
};

export interface TerrorLines {
  /** Banner title, ≤ 16 characters. */
  title: string;
  /** Banner subtitle, ≤ 34 characters. */
  subtitle: string;
  /** Chronicle line when it arrives. */
  arrived: string;
  /** Chronicle line when it dies. `{name}` is the hero, or the watch for a tower. */
  slain: string;
}

export const TERROR_TITLE_MAX = 16;
export const TERROR_SUBTITLE_MAX = 34;

type TerrorKind = 'greyback' | 'barrowking' | 'skarde' | 'grumgrim' | 'hrimfang';

export const TERROR_LINES: Readonly<Record<TerrorKind, TerrorLines>> = {
  greyback: {
    title: 'GREYBACK',
    subtitle: 'The wolf-king and all his kin',
    arrived: 'Greyback is out of the forest!',
    slain: 'Greyback is a rug. {name} did it.',
  },
  barrowking: {
    title: 'THE BARROW-KING',
    subtitle: 'He wants his hill back',
    arrived: 'The Barrow-King has risen!',
    slain: '{name} put the Barrow-King to bed.',
  },
  skarde: {
    title: 'SKARDE REDSAIL',
    subtitle: 'Two ships and no manners',
    arrived: 'Red sails! Skarde is come!',
    slain: 'Skarde sails no more. {name}!',
  },
  grumgrim: {
    title: 'GRUM-AND-GRIM',
    subtitle: 'Two heads, one bad temper',
    arrived: 'Grum-and-Grim is off the moor!',
    slain: '{name} felled both heads at once.',
  },
  hrimfang: {
    title: 'HRIMFANG',
    subtitle: 'The frost-wyrm of the fell',
    arrived: 'A shadow on the stubble. Hrimfang!',
    slain: 'Hrimfang falls! {name} did that.',
  },
};

/** Who gets the credit when a tower, not a hero, struck last. */
export const WATCH_NAME = 'The watch';

/** By the `what` of `foeStruck`. */
export const FOE_DEED_LINES: Readonly<Record<'steal' | 'haunt' | 'loot' | 'smash', Lines>> = {
  steal: [
    'Wolves in the stores!',
    'The wolves ate well. We did not.',
    'A wolf made off with supper.',
  ],
  haunt: [
    'A house is haunted.',
    "A wight sits by somebody's hearth.",
    'Cold in a house, and not the draught.',
  ],
  loot: [
    'The sea-wolves took silver.',
    'Raiders are into the hoard!',
    'Our silver is going to sea.',
  ],
  smash: ['An ettin flattened a building.', 'An ettin sat on something of ours.'],
};

/** A party left the map alive. */
export const FOE_GONE_LINES: Readonly<Record<'wolf' | 'wight' | 'raider' | 'ettin', Lines>> = {
  wolf: ['The wolves slink home.'],
  wight: ['The wight goes back under the hill.'],
  raider: ['The sea-wolves row away.', 'The boats pull out, heavier.'],
  ettin: ['The ettin wanders home, pleased.'],
};

/** A lair was cleared. `{name}`. */
export const LAIR_LINES: Readonly<Record<LairKind, Lines>> = {
  den: ['{name} cleared the wolf den.'],
  barrow: ['{name} emptied the barrow.'],
  cave: ['{name} cleared the ettin cave.'],
};

// --- Heroes -------------------------------------------------------------------------------

/** `{name}`, `{foe}` (from FOE_WORDS), `{level}`, `{silver}`, `{byname}`. */
export const HERO_LINES = {
  arrived: [
    '{name} has come to the burh.',
    '{name} hangs a shield in the lodge.',
    '{name} arrives and asks about ale.',
  ],
  slew: ['{name} slew {foe}.', '{name} cut down {foe}.', '{name} saw to {foe}.'],
  leveled: ['{name} grows in skill.', '{name} learned something. Level {level}.'],
  /** Level 3, when the byname is won. */
  named: ['Now they say {name} {byname}.'],
  died: ['{name} has fallen.', '{name} is dead. Sing of it.', '{name} will not drink again.'],
  paid: ['{name} took the {silver} silver.', '{name} earned {silver} silver.'],
} as const satisfies Readonly<Record<string, Lines>>;

// --- Folk and houses ----------------------------------------------------------------------

export const HOUSE_LINES = {
  /** By the new level. */
  up: {
    2: ['A cot is now a croft.', 'Somebody built on. A croft!', 'A croft. Two rooms, imagine.'],
    3: ['A croft is now a longhouse.', 'A longhouse! Room for cousins.'],
  },
  /** By the new level. */
  down: {
    1: ['A croft sank back to a cot.', 'A croft has gone to seed.'],
    2: ['A longhouse sank to a croft.', 'A longhouse is letting itself go.'],
  },
} as const satisfies Readonly<Record<'up' | 'down', Readonly<Record<number, Lines>>>>;

/** `{silver}`. */
export const TITHE_LINES: Lines = ['Tithe: {silver} silver.', 'The tithe is in: {silver} silver.'];

export const FOLK_ARRIVED_LINES: Lines = ['A newcomer at the gate.', 'New folk. Word gets round.'];

/** By the cause of `folkLeft`. */
export const FOLK_LEFT_LINES: Readonly<Record<'mood' | 'hunger' | 'slain', Lines>> = {
  mood: [
    'Folk are leaving. Glumly.',
    'A family packed up and left.',
    'One more gone to find a better burh.',
  ],
  hunger: ['Folk leave hungry.', 'Empty bowls. Folk are going.', 'They went where there is bread.'],
  slain: ['The wolf took one of ours.', 'One of the folk is taken!'],
};

/** The abbey's cart (the design's line, cut to fit the strip). */
export const ALMS_LINE = 'A grain cart from the abbey. No note.';

// --- The moot -----------------------------------------------------------------------------

export const PROMISE_LINES: Readonly<Record<FactionId, { kept: Lines; broken: Lines }>> = {
  ceorls: {
    kept: ['Promise kept. The ceorls nod.', 'The ceorls say you are all right.'],
    broken: ['Promise broken. The ceorls spit.', 'The ceorls remember, reeve.'],
  },
  thegns: {
    kept: ['Promise kept. The thegns drink to you.', 'The thegns call you a lord.'],
    broken: ['Promise broken. The thegns go quiet.', 'The thegns call you other things.'],
  },
  monks: {
    kept: ['Promise kept. The monks sing of it.', 'The abbot is pleased. Mildly.'],
    broken: ['Promise broken. The monks pray at you.', 'The abbot sighs. For a long time.'],
  },
};

export const DOOM_LINES: Readonly<Record<DoomId, Lines>> = {
  feast: ['A feast! The hall doors are open.', 'Feast! Nobody works tomorrow either.'],
  fyrd: ['The fyrd is called! Down tools!', 'To arms! Or to pitchforks.'],
  geld: ['The geld is paid. The boats turn.', 'Silver for the sea-wolves. They go.'],
  tithe: ['A second tithe. Much grumbling.', 'Double tithe. The folk count twice.'],
};

/** `{goal}` is the charter goal's text (≤ 24 characters). */
export const GOAL_LINES: Lines = ['Charter met: {goal}.'];

// --- Counsel ------------------------------------------------------------------------------

export const HINT_IDS = [
  'hint_tap',
  'hint_cot',
  'hint_river',
  'hint_winter',
  'hint_well',
  'hint_bounty',
] as const;
export type HintId = (typeof HINT_IDS)[number];

/** Old Wuffa's counsel in Meadowham, in the order it is given. */
export const HINTS: Readonly<Record<HintId, string>> = {
  hint_tap: 'Tap a patch of meadow.',
  hint_cot: 'Folk need beds. Raise a cot.',
  hint_river: 'Farms beside the river grow more.',
  hint_winter: 'Winter eats wood and food. Stock up.',
  hint_well: 'A well turns cots into crofts.',
  hint_bounty: 'Tap the den to put silver on it.',
};

/** Who is speaking, for a UI that wants to say so. */
export const HINT_SPEAKER = 'Old Wuffa';

// --- The king's judgement -----------------------------------------------------------------

export type JudgementId = 'hallBurned' | 'abandoned' | 'bronze' | 'silver' | 'gold';

export const JUDGEMENT_LINES: Readonly<Record<JudgementId, readonly [string, string, string]>> = {
  hallBurned: [
    'A hall is easier kept than rebuilt.',
    'I sent a reeve and got back a bonfire.',
    'Ash. I had hoped for more than ash.',
  ],
  abandoned: [
    'A burh needs folk. You had some.',
    'Even the dogs left. Think on that.',
    'You ruled it well, for nobody.',
  ],
  bronze: [
    'The hall stands. That is something.',
    'Still there? Good. Bronze for that.',
    'Not burned, not grand. Have a torc.',
  ],
  silver: [
    'All I asked, and nothing on fire.',
    'My charter, kept to the letter.',
    'A sound reeve. I shall say so.',
  ],
  gold: [
    'They will sing of this burh. Gold!',
    'I asked for a burh. You built a name.',
    'Gold. Do not let it go to your head.',
  ],
};

/** Which judgement lines fit how a reign ended. `torc` is 0 for a defeat. */
export function judgementId(cause: EndCause, torc: 0 | 1 | 2 | 3): JudgementId {
  if (cause === 'hallBurned' || cause === 'abandoned') return cause;
  return torc >= 3 ? 'gold' : torc === 2 ? 'silver' : 'bronze';
}

// --- Rejections ---------------------------------------------------------------------------

/** Why a card's button is dimmed. Short phrases, no full stop. */
export const REJECT_LINES: Readonly<Record<RejectReason, string>> = {
  terrain: 'Nothing can stand there',
  occupied: 'Something stands there',
  cost: 'Not enough in the stores',
  needsWater: 'Needs water beside it',
  needsForest: 'Needs forest beside it',
  cooldown: 'Too soon to proclaim again',
  noTarget: 'Nothing there to hunt',
  hall: 'The hall is not for razing',
  nothing: 'Nothing to do there',
  favor: 'The thegns will not follow',
};

/** The `cost` reason, said exactly, for a UI that knows which store is short. */
export const COST_LINES = {
  wood: 'Not enough wood',
  silver: 'Not enough silver',
  food: 'Not enough food',
} as const;
