import type { BuildingKind, Errand } from '../sim/types';

/**
 * The errand chains of the first five shires (design.md → "Errands"). Meadowham's is the
 * tutorial. The later shires keep theirs beside their maps in `shires2.ts`.
 *
 * `text` is an order of at most 34 characters; `say` is old Wuffa on the strip, at most 60.
 * `plots` are (tx, ty) on that shire's map: open meadow, or a lair.
 */
export const ERRANDS: {
  readonly meadowham: readonly Errand[];
  readonly barrowdown: readonly Errand[];
  readonly saltmere: readonly Errand[];
  readonly ettinmoor: readonly Errand[];
  readonly wyrmfell: readonly Errand[];
} = {
  // The tutorial. The first two steps hold the calendar; the drawer starts at cot, farm
  // and woodcutter and the rest arrive with the errand that asks for them.
  meadowham: [
    {
      text: 'Tap meadow, raise a cot',
      need: { building: { kind: 'cot', count: 1 } },
      renown: 10,
      say: 'Tap a patch of meadow. Folk need beds: raise a cot.',
      hold: true,
    },
    {
      text: 'Raise a farm beside the river',
      need: { building: { kind: 'farm', count: 1 } },
      reward: { wood: 10 },
      renown: 10,
      plots: [
        [5, 3],
        [5, 4],
        [5, 5],
        [5, 6],
        [5, 7],
      ],
      say: 'Farms beside water grow half again as much.',
      hold: true,
    },
    {
      text: 'Raise a woodcutter by the trees',
      need: { building: { kind: 'woodcutter', count: 1 } },
      reward: { food: 10 },
      renown: 10,
      plots: [
        [3, 1],
        [2, 2],
        [1, 3],
      ],
      say: 'A woodcutter fells every tree that touches his plot.',
    },
    {
      text: 'Have 4 cots standing',
      need: { building: { kind: 'cot', count: 4 } },
      reward: { wood: 10 },
      renown: 15,
      say: 'Newcomers come while hearts are high and beds are empty.',
    },
    {
      text: 'Raise a well among the cots',
      need: { building: { kind: 'well', count: 1 } },
      reward: { silver: 10 },
      renown: 15,
      unlocks: ['well'],
      say: 'A well turns the cots within two plots into crofts.',
    },
    {
      text: 'Have 40 wood before winter',
      need: { wood: 40 },
      renown: 15,
      say: 'Winter eats wood and food. Stock up before the snow.',
    },
    {
      text: 'Have 2 crofts',
      need: { houses: { level: 2, count: 2 } },
      reward: { food: 15 },
      renown: 20,
      unlocks: ['fisher'],
      say: 'Fed cots by a well become crofts. Fishers feed in winter.',
    },
    {
      text: 'Raise an alehouse',
      need: { building: { kind: 'alehouse', count: 1 } },
      reward: { silver: 15 },
      renown: 20,
      unlocks: ['alehouse'],
      say: 'Ale cheers the houses within three plots of the brewer.',
    },
    {
      text: "Raise a hunter's hide",
      need: { building: { kind: 'hide', count: 1 } },
      renown: 20,
      unlocks: ['hide'],
      say: 'Wolves come out of the den in winter. Hire a bow.',
    },
    {
      text: 'Post silver on the den',
      need: { bounties: 1 },
      reward: { silver: 20 },
      renown: 20,
      plots: [[1, 1]],
      say: 'Tap the den to put silver on it. Heroes go where silver is.',
    },
    {
      text: 'Swear an oath at the spring moot',
      need: { oaths: 1 },
      renown: 25,
      say: 'On the fifth day of spring the moot asks an oath. Swear one.',
    },
    {
      text: 'Raise a market near the houses',
      need: { building: { kind: 'market', count: 1 } },
      reward: { wood: 20 },
      renown: 25,
      unlocks: ['market'],
      say: 'Houses within two plots of a market pay double tithe.',
    },
    {
      text: 'Have 30 folk',
      need: { folk: 30 },
      reward: { silver: 25 },
      renown: 30,
      say: 'The king counts heads. Beds, bread and cheer bring them.',
    },
  ],

  // The minster, the lodge and the rune stone arrive here; the barrow is the trouble.
  // Each new kind joins the drawer one errand before the errand that asks for it, so a
  // reeve who is slow to the dear ones is not kept from the next.
  barrowdown: [
    {
      text: 'Raise a farm beside the pond',
      need: { building: { kind: 'farm', count: 1 } },
      reward: { silver: 15 },
      renown: 10,
      plots: [
        [6, 7],
        [5, 8],
        [6, 9],
        [7, 9],
      ],
      say: 'One pond in all this chalk. Farm beside it first.',
    },
    {
      text: 'Have 3 crofts',
      need: { houses: { level: 2, count: 3 } },
      reward: { silver: 20 },
      renown: 15,
      unlocks: ['minster'],
      say: "Crofts pay twice a cot's tithe, and a minster costs silver.",
    },
    {
      text: 'Raise a minster by the barrow road',
      need: { building: { kind: 'minster', count: 1 } },
      reward: { silver: 20 },
      renown: 30,
      unlocks: ['lodge', 'runestone'],
      plots: [
        [5, 4],
        [5, 5],
        [5, 6],
      ],
      say: 'Wights walk from the barrow in autumn. A bell turns them.',
    },
    {
      text: 'Raise a warrior lodge',
      need: { building: { kind: 'lodge', count: 1 } },
      reward: { silver: 20 },
      renown: 25,
      say: 'A huscarl stands where a hunter runs. Lodge one.',
    },
    {
      text: 'Post silver on the barrow',
      need: { bounties: 1 },
      reward: { silver: 20 },
      renown: 15,
      plots: [[7, 5]],
      say: 'Tap the barrow and post silver. A hero will dig it out.',
    },
    {
      text: 'Clear a lair',
      need: { lairsCleared: 1 },
      reward: { silver: 30 },
      renown: 30,
      say: 'A cleared barrow sends no more wights. Keep the silver up.',
    },
    {
      text: 'Raise a rune stone',
      need: { building: { kind: 'runestone', count: 1 } },
      renown: 30,
      say: 'A rune stone lifts every heart, and carries your name.',
    },
  ],

  // The watchtower and the smithy arrive here; the trouble lands at the two beaches.
  saltmere: [
    {
      text: "Raise a fisher's hut on the bank",
      need: { building: { kind: 'fisher', count: 1 } },
      reward: { wood: 10 },
      renown: 10,
      plots: [
        [7, 4],
        [7, 5],
        [6, 6],
        [6, 7],
      ],
      say: 'The river is fat with fish, and fish do not mind winter.',
    },
    {
      text: 'Have 3 crofts',
      need: { houses: { level: 2, count: 3 } },
      reward: { silver: 15 },
      renown: 15,
      unlocks: ['tower'],
      say: 'The king wants a hoard here. Crofts and a market fill it.',
    },
    {
      text: 'Raise a watchtower by the shore',
      need: { building: { kind: 'tower', count: 1 } },
      reward: { silver: 20 },
      renown: 25,
      unlocks: ['smithy'],
      plots: [
        [2, 8],
        [3, 8],
        [8, 8],
        [9, 8],
      ],
      say: 'Sails come in summer. Meet them with arrows at the landings.',
    },
    {
      text: 'Raise a smithy',
      need: { building: { kind: 'smithy', count: 1 } },
      reward: { silver: 15 },
      renown: 20,
      say: 'A smith makes every arrow and axe bite a quarter deeper.',
    },
    {
      text: 'Have a hero at level 2',
      need: { heroLevel: 2 },
      reward: { silver: 20 },
      renown: 25,
      say: "Silver on a foe's head teaches a hero the trade.",
    },
    {
      text: 'Have 2 watchtowers',
      need: { building: { kind: 'tower', count: 2 } },
      reward: { wood: 20 },
      renown: 25,
      say: 'Two landings, two towers. Raiders loot what is not watched.',
    },
  ],

  // Nothing new to raise: the lesson is the wood, and where the ettin walks.
  ettinmoor: [
    {
      text: 'Raise a woodcutter by the trees',
      need: { building: { kind: 'woodcutter', count: 1 } },
      reward: { food: 10 },
      renown: 10,
      plots: [
        [7, 7],
        [8, 9],
        [8, 6],
      ],
      say: 'Five trees in all the moor. Set an axe to them at once.',
    },
    {
      text: 'Have 4 crofts',
      need: { houses: { level: 2, count: 4 } },
      reward: { silver: 15 },
      renown: 15,
      say: 'Wood is dear here. A well betters a cot for little timber.',
    },
    {
      text: 'Have 40 wood before winter',
      need: { wood: 40 },
      reward: { food: 15 },
      renown: 20,
      say: 'Winter burns wood in every hearth. Hoard before you build.',
    },
    {
      text: 'Raise a warrior lodge',
      need: { building: { kind: 'lodge', count: 1 } },
      reward: { silver: 20 },
      renown: 20,
      say: 'Ettins break walls. A huscarl stands in the way.',
    },
    {
      text: 'Slay 5 foes',
      need: { kills: 5 },
      reward: { silver: 20 },
      renown: 25,
      say: 'Wights from the barrow, ettins from the cave. Meet both.',
    },
    {
      text: 'Raise a rune stone to the south',
      need: { building: { kind: 'runestone', count: 1 } },
      renown: 30,
      plots: [
        [4, 10],
        [5, 10],
        [6, 10],
      ],
      say: 'An ettin smashes what stands nearest its cave. Build south.',
    },
  ],

  // Nothing new and no time to stage it: the chain points at the charter's cleared lair.
  wyrmfell: [
    {
      text: "Raise a hunter's hide",
      need: { building: { kind: 'hide', count: 1 } },
      reward: { silver: 15 },
      renown: 10,
      say: 'Every trouble finds Wyrmfell. Hire a bow before winter.',
    },
    {
      text: 'Have 3 crofts',
      need: { houses: { level: 2, count: 3 } },
      reward: { food: 15 },
      renown: 15,
      say: 'Less in the store here. Crofts first, then the fighting.',
    },
    {
      text: 'Raise a watchtower by the landing',
      need: { building: { kind: 'tower', count: 1 } },
      reward: { wood: 20 },
      renown: 20,
      plots: [
        [1, 8],
        [2, 8],
        [2, 9],
      ],
      say: 'One beach, and the raiders know it. Watch it.',
    },
    {
      text: 'Post silver on a lair',
      need: { bounties: 1 },
      reward: { silver: 20 },
      renown: 15,
      plots: [
        [1, 1],
        [9, 3],
      ],
      say: 'The king asks a lair cleared. Silver sends heroes to it.',
    },
    {
      text: 'Clear a lair',
      need: { lairsCleared: 1 },
      reward: { silver: 30 },
      renown: 30,
      say: 'Den or barrow: one fewer door for trouble to walk out of.',
    },
    {
      text: 'Have a hero at level 3',
      need: { heroLevel: 3 },
      renown: 30,
      say: 'The wyrm comes in the last autumn. Seasoned heroes hold.',
    },
  ],
};

/** Errand numbers shared by every chain. */
export const ERRAND_RULES = {
  /** Days between one errand done and the next one starting. */
  gapDays: 1,
  /** A `hold` errand stops the calendar for at most this many seconds of play, so nothing can stall a reign. */
  holdMax: 30,
  /**
   * An errand still undone this many days after it started is let lie (no reward) and the
   * next one starts, so a chain and the buildings behind it never wait for ever. A full
   * year: an oath can only be sworn at the spring sitting, and every year has one.
   */
  passDays: 60,
  /** Seconds between looks at the active errand's need (a finished building or a new day looks at once). */
  checkEvery: 0.25,
  /** Seconds for one pulse of the gold outline on the errand's plots. */
  pulseSeconds: 1.2,
} as const;

/** Chronicle lines of the errands module. */
export const ERRAND_LINES = {
  /** Followed by the errand's text. */
  done: 'Done: ',
  passed: 'Wuffa lets that errand lie.',
  /** A kind joined the drawer and has no line of its own below. */
  unlocked: 'New work may be raised.',
} as const;

/** Who brought the new building, said when its errand starts. Each fits the strip. */
export const UNLOCK_LINES: Readonly<Partial<Record<BuildingKind, string>>> = {
  fisher: 'A fisher has come: huts by the water.',
  well: 'A digger has come: wells may be sunk.',
  alehouse: 'A brewer has come: raise an alehouse.',
  market: 'Chapmen have come: raise a market.',
  hide: 'A hunter asks a hide: raise her one.',
  minster: 'A mason has come: raise a minster.',
  lodge: 'A huscarl seeks a lodge: raise one.',
  runestone: 'A carver has come: raise a rune stone.',
  tower: 'A wright has come: raise a watchtower.',
  smithy: 'A smith has come: raise a smithy.',
};
