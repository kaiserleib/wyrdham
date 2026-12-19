import type { Errand } from '../sim/types';
import { TERROR_LINES, type TerrorLines } from './lines';
import type { ShireDef } from './shires';
import { ALL, ETTINS, RAIDERS, WIGHTS, WOLVES } from './shireParts';

// Shires 6 to 10 (design.md → "Ten shires"). Like the first five, each map sets one problem,
// said in the comment above it; each errand chain walks the reeve up to that problem. Threat
// numbers start from the first five and lean harder; `goldRenown` is a first estimate. The
// balance pass (T30) tunes both.
//
// As in Barrowdown and Saltmere, a held-back kind joins the drawer one errand before the
// errand that asks for it where the chain allows, and the last of them by the third errand:
// errands let lie still put the whole drawer in the reeve's hands by the end of year 2.

const FENWICK_ERRANDS: readonly Errand[] = [
  {
    text: 'Raise a woodcutter by the reeds',
    need: { building: { kind: 'woodcutter', count: 1 } },
    plots: [
      [1, 1],
      [8, 1],
      [0, 9],
      [8, 10],
    ],
    say: 'Reeds are all the wood the fen has. Cut them early.',
    reward: { wood: 10 },
    renown: 10,
  },
  {
    text: 'Raise 2 fishers on the channels',
    need: { building: { kind: 'fisher', count: 2 } },
    unlocks: ['tower'],
    say: 'Thin for timber, the fen, and fat with eels.',
    reward: { wood: 25 },
    renown: 15,
  },
  {
    text: 'Raise a tower over a landing',
    need: { building: { kind: 'tower', count: 1 } },
    unlocks: ['minster'],
    plots: [
      [8, 1],
      [8, 2],
      [3, 10],
      [3, 9],
    ],
    say: 'Punts come up both channels in summer.',
    reward: { silver: 25 },
    renown: 20,
  },
  {
    text: 'Raise a minster on the hall isle',
    need: { building: { kind: 'minster', count: 1 } },
    say: 'Wights walk from the barrow isle. A bell turns them.',
    reward: { silver: 20 },
    renown: 25,
  },
  {
    text: 'Have a hero in the burh',
    need: { heroes: 1 },
    say: 'The barrow can be emptied. It takes a hero and silver.',
    reward: { silver: 15 },
    renown: 20,
  },
  {
    text: 'Clear the barrow on its isle',
    need: { lairsCleared: 1 },
    plots: [[5, 1]],
    say: 'Tap the barrow and post silver. No barrow, no wights.',
    reward: { silver: 30 },
    renown: 30,
  },
  {
    text: 'Have 40 folk',
    need: { folk: 40 },
    say: 'The king asks 45 heads. Dry beds and eels bring them.',
    renown: 30,
  },
];

const HOLLOWAY_ERRANDS: readonly Errand[] = [
  {
    text: 'Raise 2 farms along the brook',
    need: { building: { kind: 'farm', count: 2 } },
    plots: [
      [4, 3],
      [4, 4],
      [6, 4],
      [7, 5],
      [7, 6],
      [5, 7],
    ],
    say: 'The clearing is all the land there is. Spend it well.',
    reward: { wood: 10 },
    renown: 10,
  },
  {
    text: "Raise a hunter's hide",
    need: { building: { kind: 'hide', count: 1 } },
    unlocks: ['hide'],
    say: 'Two dens, one at each end of the wood.',
    reward: { silver: 15 },
    renown: 15,
  },
  {
    text: 'Raise a warrior lodge',
    need: { building: { kind: 'lodge', count: 1 } },
    unlocks: ['lodge'],
    say: 'Wolves in autumn here, not only in winter.',
    reward: { silver: 15 },
    renown: 15,
  },
  {
    text: 'Post silver on a den',
    need: { bounties: 1 },
    plots: [
      [1, 0],
      [8, 10],
    ],
    say: 'Clear one den and the other still hunts.',
    renown: 15,
  },
  {
    text: 'Clear a den',
    need: { lairsCleared: 1 },
    say: 'Keep the silver up until a hero has dug the den out.',
    reward: { silver: 30 },
    renown: 25,
  },
  {
    text: 'Clear the other den',
    need: { lairsCleared: 2 },
    say: 'One den left. Then the wood is yours.',
    reward: { silver: 30 },
    renown: 30,
  },
  {
    text: 'Have 45 folk',
    need: { folk: 45 },
    say: 'Ten crofts, the king asks. Wells, bread and no wolves.',
    renown: 30,
  },
];

const TWYFORD_ERRANDS: readonly Errand[] = [
  {
    text: 'Raise a woodcutter over the ford',
    need: { building: { kind: 'woodcutter', count: 1 } },
    plots: [
      [1, 9],
      [2, 9],
      [4, 10],
      [6, 10],
    ],
    say: 'All the wood is on the far bank. So is the den.',
    reward: { wood: 10 },
    renown: 10,
  },
  {
    text: 'Raise 2 fishers on the river',
    need: { building: { kind: 'fisher', count: 2 } },
    unlocks: ['tower'],
    say: 'Fish do not mind winter, and the river runs by the door.',
    reward: { wood: 25 },
    renown: 15,
  },
  {
    text: 'Raise a tower by the west landing',
    need: { building: { kind: 'tower', count: 1 } },
    unlocks: ['smithy'],
    plots: [
      [0, 5],
      [1, 5],
      [3, 6],
    ],
    say: 'Sails come to both ends of the river in summer.',
    reward: { silver: 25 },
    renown: 20,
  },
  {
    text: 'Raise a tower by the east landing',
    need: { building: { kind: 'tower', count: 2 } },
    plots: [
      [9, 7],
      [8, 7],
      [7, 9],
    ],
    say: 'One tower watches one landing. The east wants its own.',
    reward: { silver: 25 },
    renown: 20,
  },
  {
    text: 'Raise a smithy',
    need: { building: { kind: 'smithy', count: 1 } },
    say: 'Sharpen the arrows. Skarde brings three ships.',
    reward: { silver: 15 },
    renown: 20,
  },
  {
    text: 'Have 100 silver in the hoard',
    need: { silver: 100 },
    say: 'A full hoard buys a fyrd when the sails come.',
    renown: 25,
  },
  {
    text: 'Have 45 folk',
    need: { folk: 45 },
    say: 'Longhouses want ale and a bell near. The king asks two.',
    renown: 30,
  },
];

const GRIMSDYKE_ERRANDS: readonly Errand[] = [
  {
    text: 'Raise 2 farms by the river',
    need: { building: { kind: 'farm', count: 2 } },
    plots: [
      [5, 1],
      [5, 2],
      [8, 3],
      [6, 4],
      [6, 5],
    ],
    say: 'Keep the dear things north. Ettins smash what cost most.',
    reward: { wood: 10 },
    renown: 10,
  },
  {
    text: 'Raise a warrior lodge',
    need: { building: { kind: 'lodge', count: 1 } },
    unlocks: ['lodge'],
    say: 'Ettins come along the dyke from both ends.',
    reward: { silver: 15 },
    renown: 15,
  },
  {
    text: 'Raise a minster north of the dyke',
    need: { building: { kind: 'minster', count: 1 } },
    unlocks: ['minster'],
    say: 'The barrow is south of the dyke. Its wights are not.',
    reward: { silver: 20 },
    renown: 25,
  },
  {
    text: 'Post silver on a cave',
    need: { bounties: 1 },
    plots: [
      [0, 7],
      [9, 7],
    ],
    say: 'Tap a cave and post silver. Heroes go where silver is.',
    renown: 15,
  },
  {
    text: 'Clear a cave',
    need: { lairsCleared: 1 },
    say: 'One cave shut, and every ettin comes from the other.',
    reward: { silver: 30 },
    renown: 25,
  },
  {
    text: 'Raise a rune stone',
    need: { building: { kind: 'runestone', count: 1 } },
    say: 'Carve it: who held the dyke, and against what.',
    reward: { silver: 30 },
    renown: 20,
  },
  {
    text: 'Clear the other cave',
    need: { lairsCleared: 2 },
    say: 'Shut the second cave and the dyke is only a wall.',
    renown: 30,
  },
];

// Every trouble comes in year 1 here, so nothing waits long: the hide is asked for at once
// and the wright and the mason come together with the hide errand.
const KINGSBURH_ERRANDS: readonly Errand[] = [
  {
    text: 'Have 4 cots standing',
    need: { building: { kind: 'cot', count: 4 } },
    unlocks: ['hide'],
    say: "The king's own burh. Every trouble knows the way.",
    reward: { wood: 25 },
    renown: 10,
  },
  {
    text: "Raise a hunter's hide",
    need: { building: { kind: 'hide', count: 1 } },
    unlocks: ['tower', 'minster'],
    say: 'Wolves this first winter. Wights before that.',
    reward: { silver: 15 },
    renown: 15,
  },
  {
    text: 'Raise a tower by the landing',
    need: { building: { kind: 'tower', count: 1 } },
    plots: [
      [7, 10],
      [6, 11],
      [7, 11],
    ],
    say: 'Sails find the south landing each summer. Watch it.',
    reward: { silver: 25 },
    renown: 20,
  },
  {
    text: 'Raise a minster',
    need: { building: { kind: 'minster', count: 1 } },
    say: 'The barrow looks at the west houses. Ring a bell.',
    reward: { silver: 20 },
    renown: 25,
  },
  {
    text: 'Clear a lair',
    need: { lairsCleared: 1 },
    plots: [
      [1, 1],
      [0, 7],
      [8, 0],
    ],
    say: 'Four troubles. Every lair cleared is one fewer.',
    reward: { silver: 30 },
    renown: 25,
  },
  {
    text: 'Have a hero at level 3',
    need: { heroLevel: 3 },
    say: 'Eight years is long. Keep a hero alive to grow old in it.',
    renown: 25,
  },
  {
    text: 'Have 50 folk',
    need: { folk: 50 },
    say: 'The king counts 55 heads in his own burh. Fill the beds.',
    renown: 30,
  },
];

/** Shires 6 to 10 (design.md → "Ten shires"). */
export const NEW_SHIRES: {
  readonly fenwick: ShireDef;
  readonly holloway: ShireDef;
  readonly twyford: ShireDef;
  readonly grimsdyke: ShireDef;
  readonly kingsburh: ShireDef;
} = {
  // Fish and watered farmland everywhere, but the only wood is reeds in the four corners,
  // and the punts land up the channels: beside the houses, not on a far shore.
  fenwick: {
    name: 'Fenwick',
    blurb: 'Eels, reeds and a drowned king.',
    map: [
      'ff.~...~ff',
      'f..~.B.L.f',
      '...~~~~~..',
      '..~~...~..',
      '.~~....~~.',
      '..~.HH..~~',
      '..~.HH.~~.',
      '.~~....~..',
      '.~....~~..',
      '.~.....~..',
      'f~L...~~.f',
      'ff~...~.ff',
    ],
    start: { food: 40, wood: 50, silver: 50, folk: 6 },
    buildings: ALL,
    charter: [
      { text: '45 folk', need: { folk: 45 } },
      { text: 'A minster', need: { building: { kind: 'minster', count: 1 } } },
      { text: '120 silver in the hoard', need: { silver: 120 } },
    ],
    goldRenown: 2700,
    threats: [
      // Two wights a season, not one; the punts a little sooner into the summer.
      { ...WIGHTS, fromYear: 1, every: 9 },
      { ...RAIDERS, every: 13, perYear: 0.75, max: 5 },
    ],
    terror: 'barrowking',
    terrorName: 'The Fen-King',
    terrorMul: { hp: 1.7, dmg: 1.25 },
    years: 6,
    errands: FENWICK_ERRANDS,
  },
  // The clearing is all the land there is, with a den at each end of it: wolves for half
  // the year from two sides, and clearing one den only sends every pack from the other.
  holloway: {
    name: 'Holloway',
    blurb: 'One clearing. Two dens.',
    map: [
      'fDffffffff',
      'fff....fff',
      'ff......ff',
      'f....~...f',
      'f....~....',
      '....HH~...',
      '....HH~...',
      'f.....~~.f',
      'f......~.f',
      'ff.....~ff',
      'fff...f~Df',
      'fffffff~ff',
    ],
    start: { food: 40, wood: 40, silver: 50, folk: 6 },
    buildings: ALL,
    charter: [
      { text: '60 folk', need: { folk: 60 } },
      { text: '14 crofts', need: { houses: { level: 2, count: 14 } } },
      { text: 'Both dens cleared', need: { lairsCleared: 2 } },
    ],
    goldRenown: 4980,
    threats: [
      { ...WOLVES, seasons: [2, 3], every: 7, max: 7 },
      // No cave here: the ettin walks in over the edge of the map.
      { ...ETTINS, fromYear: 3, every: 26 },
    ],
    terror: 'greyback',
    terrorName: "Greyback's Dam",
    terrorMul: { hp: 1.7, dmg: 2 },
    years: 7,
    errands: HOLLOWAY_ERRANDS,
  },
  // The hall's bank has the room and the far bank has the wood and the den. A landing at
  // each end of the river puts raiders on both flanks, and Skarde's third boat on one of them.
  twyford: {
    name: 'Twyford',
    blurb: 'Two fords. A sail at each end.',
    map: [
      '..........',
      '.^^.......',
      '.^........',
      '....HH....',
      '....HH....',
      '..........',
      'L~~.......',
      '~~~.~~~...',
      '....~~~.~~',
      '........~L',
      'fffD...fff',
      'ffff..ffff',
    ],
    start: { food: 40, wood: 40, silver: 50, folk: 6 },
    buildings: ALL,
    charter: [
      { text: '45 folk', need: { folk: 45 } },
      { text: '100 silver in the hoard', need: { silver: 100 } },
      { text: '10 crofts', need: { houses: { level: 2, count: 10 } } },
    ],
    goldRenown: 3900,
    threats: [
      // One boat a summer, at either landing (the director picks), and sooner than Saltmere's.
      { ...RAIDERS, every: 12 },
      { ...WOLVES, every: 7, max: 6 },
    ],
    terror: 'skarde',
    terrorMul: { hp: 2.5, dmg: 1.6, boats: 1 },
    years: 7,
    errands: TWYFORD_ERRANDS,
  },
  // The dyke takes a band out of the middle and an ettin comes along it from each end in
  // turn: nothing dear is safe on either flank, and one cave cleared spares neither.
  grimsdyke: {
    name: 'Grimsdyke',
    blurb: 'An old wall. Older neighbours.',
    map: [
      'fff...~~..',
      'ff....~...',
      '......~~..',
      '....HH.~..',
      '....HH.~..',
      '.......~~.',
      '..........',
      'C^^^.^^^^C',
      '.^......^.',
      '..........',
      '...B....ff',
      '......ffff',
    ],
    start: { food: 40, wood: 50, silver: 50, folk: 6 },
    buildings: ALL,
    charter: [
      { text: '55 folk', need: { folk: 55 } },
      { text: '2 rune stones', need: { building: { kind: 'runestone', count: 2 } } },
      { text: '2 lairs cleared', need: { lairsCleared: 2 } },
    ],
    goldRenown: 4200,
    threats: [
      // Two ettins an autumn, one from each cave.
      { ...ETTINS, every: 9 },
      { ...WIGHTS, every: 10 },
    ],
    terror: 'grumgrim',
    terrorMul: { hp: 1.3, dmg: 1.05 },
    years: 7,
    errands: GRIMSDYKE_ERRANDS,
  },
  // A little of every land and all of every trouble, each from its own side from the first
  // year, and the longest reign to hold them through.
  kingsburh: {
    name: 'Kingsburh',
    blurb: "The king's own. Hold it 8 years.",
    map: [
      'fff...^^C^',
      'fDf....^^.',
      'ff........',
      '......~~..',
      '.......~~.',
      '....HH..~.',
      '....HH..~~',
      'B.......~.',
      '.......~~.',
      '.....~~~..',
      'ff..~~L...',
      'fff.~~....',
    ],
    start: { food: 60, wood: 80, silver: 80, folk: 6 },
    buildings: ALL,
    charter: [
      { text: '65 folk', need: { folk: 65 } },
      { text: '4 longhouses', need: { houses: { level: 3, count: 4 } } },
      { text: '3 lairs cleared', need: { lairsCleared: 3 } },
    ],
    goldRenown: 4300,
    threats: [
      // Each trouble starts small and grows slowly: it is their number, and eight years, that tell.
      { ...WOLVES, perYear: 0.5 },
      { ...WIGHTS, fromYear: 1 },
      { ...RAIDERS, fromYear: 1, party: 1, perYear: 0.34, max: 3 },
      { ...ETTINS, fromYear: 2, every: 26 },
    ],
    terror: 'hrimfang',
    terrorMul: { hp: 2 },
    years: 8,
    errands: KINGSBURH_ERRANDS,
  },
};

/**
 * What the banner and the chronicle say of each new shire's terror: its own name and lines.
 * (Skarde keeps his name in Twyford, but "two ships" would be a lie there.)
 */
export const VARIANT_TERROR_LINES: {
  readonly fenwick: TerrorLines;
  readonly holloway: TerrorLines;
  readonly twyford: TerrorLines;
  readonly grimsdyke: TerrorLines;
  readonly kingsburh: TerrorLines;
} = {
  fenwick: {
    title: 'THE FEN-KING',
    subtitle: 'Older than the barrow, and wetter',
    arrived: 'The Fen-King is up out of the mere!',
    slain: '{name} sank the Fen-King for good.',
  },
  holloway: {
    title: "GREYBACK'S DAM",
    subtitle: 'She has heard about the rug',
    arrived: "Greyback's Dam is out of the wood!",
    slain: '{name} slew the old she-wolf.',
  },
  twyford: {
    title: 'SKARDE REDSAIL',
    subtitle: 'Three ships this time',
    arrived: 'Red sails at both fords! Skarde!',
    slain: 'Skarde sails no more. {name}!',
  },
  grimsdyke: {
    title: 'GRUM-AND-GRIM',
    subtitle: 'They say the dyke is theirs',
    arrived: 'Grum-and-Grim is over the dyke!',
    slain: '{name} felled both heads at once.',
  },
  kingsburh: {
    title: 'HRIMFANG',
    subtitle: 'Come for the king himself',
    arrived: 'Ice on the wind. Hrimfang is come!',
    slain: 'Hrimfang falls! {name} did that.',
  },
};

const variantLines = new WeakMap<ShireDef, TerrorLines>([
  [NEW_SHIRES.fenwick, VARIANT_TERROR_LINES.fenwick],
  [NEW_SHIRES.holloway, VARIANT_TERROR_LINES.holloway],
  [NEW_SHIRES.twyford, VARIANT_TERROR_LINES.twyford],
  [NEW_SHIRES.grimsdyke, VARIANT_TERROR_LINES.grimsdyke],
  [NEW_SHIRES.kingsburh, VARIANT_TERROR_LINES.kingsburh],
]);

/**
 * The terror's banner and chronicle lines in `def`: the shire's own if it has them, lines
 * made from `terrorName` if it only has a name (a generated shire), else the usual ones.
 * Undefined only for a shire whose `terror` is not one of the five.
 */
export function terrorLines(def: ShireDef): TerrorLines | undefined {
  let lines = variantLines.get(def);
  if (lines) return lines;
  const usual = (TERROR_LINES as Readonly<Record<string, TerrorLines | undefined>>)[def.terror];
  const name = def.terrorName;
  if (!name || !usual) return usual;
  lines = {
    title: name.toUpperCase(),
    subtitle: usual.subtitle,
    arrived: `${name} is come!`,
    slain: `{name} has slain ${name}.`,
  };
  variantLines.set(def, lines);
  return lines;
}

/** The terror's name as the banner and the hp bar show it. */
export function terrorTitle(def: ShireDef): string | undefined {
  return terrorLines(def)?.title;
}
