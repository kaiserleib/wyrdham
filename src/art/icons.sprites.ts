// Icons for the vellum interface (ids and sizes: docs/art-direction.md → "Icons and UI").
// They sit on cream vellum, so every one is outlined in ink rather than in its own ramp.
import {
  FLAME,
  FOREST,
  GOLDLEAF,
  INK,
  IRON,
  MADDER,
  MEADOW,
  OAK,
  ROCK,
  SKIN,
  snes,
  THATCH,
  VELLUM,
  WATER,
  WATTLE,
  WOAD,
  type ColorRamp,
} from '../gfx/palette';
import { defineSprite, gridRows } from '../gfx/sprite';
import { rampPal } from './grid';

/** One shared palette, so any icon can mix materials. Upper case is usually the darker step. */
export const ICON_PAL: Readonly<Record<string, string>> = {
  k: INK,
  G: GOLDLEAF.dark,
  g: GOLDLEAF.base,
  y: GOLDLEAF.light,
  Y: GOLDLEAF.hot,
  R: MADDER.dark,
  r: MADDER.base,
  p: MADDER.light,
  P: MADDER.hot,
  B: WOAD.dark,
  b: WOAD.base,
  c: WOAD.light,
  I: IRON.dark,
  i: IRON.base,
  s: IRON.light,
  S: IRON.hot,
  O: OAK.dark,
  o: OAK.base,
  t: OAK.light,
  u: OAK.hot,
  T: THATCH.dark,
  h: THATCH.base,
  H: THATCH.light,
  M: MEADOW.dark,
  m: MEADOW.base,
  n: MEADOW.light,
  e: FOREST.base,
  E: FOREST.light,
  V: WATTLE.dark,
  v: WATTLE.base,
  w: WATTLE.light,
  W: WATTLE.hot,
  K: ROCK.dark,
  x: ROCK.base,
  X: ROCK.light,
  F: SKIN.dark,
  f: SKIN.base,
  a: FLAME.base,
  A: FLAME.light,
  q: WATER.base,
  Q: WATER.light,
};

/** Defines a one-frame icon and refuses a grid that is not exactly w×h. */
function icon(
  id: string,
  w: number,
  h: number,
  grid: string,
  palette: Readonly<Record<string, string>> = ICON_PAL,
): void {
  const rows = gridRows(grid);
  if (rows.length !== h || rows.some((r) => r.length !== w)) {
    const got = rows.map((r) => r.length).join(',');
    throw new Error(`icon "${id}": want ${w}×${h}, got ${rows.length} rows of ${got}`);
  }
  defineSprite(id, { palette, frames: [grid] });
}

// --- Resources (9×9) -----------------------------------------------------------------------

icon(
  'icon_food',
  9,
  9,
  `
  .........
  ..kkkkk..
  .kuuuuuk.
  kuutOtOtk
  kutOtOtok
  kttttttok
  .ktooook.
  ..kkkkk..
  .........`,
);

icon(
  'icon_wood',
  9,
  9,
  `
  .........
  ..kkkkkk.
  .kuukttok
  kuOukooOk
  kuOuktook
  kuOukooOk
  .kuukOook
  ..kkkkkk.
  .........`,
);

icon(
  'icon_silver',
  9,
  9,
  `
  .........
  ..kkkkk..
  .kSSsssk.
  kSssIssik
  kSsIIIsik
  kSssIssik
  .ksssiik.
  ..kkkkk..
  .........`,
);

icon(
  'icon_folk',
  9,
  9,
  `
  ...kkk...
  ..kOOOk..
  .kOfffOk.
  .kfkfkfk.
  .kfffffk.
  ..kfFfk..
  .kkbbbkk.
  kbcbbbbBk
  kkkkkkkkk`,
);

// --- Mood faces (9×9) ----------------------------------------------------------------------

icon(
  'icon_mood_good',
  9,
  9,
  `
  ..kkkkk..
  .kYyyyyk.
  kYyyyyyyk
  kyykykyyk
  kyyyyyyyk
  kykyyykgk
  kyykkkygk
  .kyyyggk.
  ..kkkkk..`,
);

icon(
  'icon_mood_ok',
  9,
  9,
  `
  ..kkkkk..
  .kWwwwwk.
  kWwwwwwwk
  kwwkwkwwk
  kwwwwwwwk
  kwwwwwwvk
  kwwkkkwvk
  .kwwwvvk.
  ..kkkkk..`,
);

icon(
  'icon_mood_bad',
  9,
  9,
  `
  ..kkkkk..
  .kPppppk.
  kPkpppkpk
  kppkpkppk
  kpppppppk
  kppkkkprk
  kpkpppkrk
  .kppprrk.
  ..kkkkk..`,
);

// --- Seasons (9×9): flower, sun, leaf, snowflake -------------------------------------------

icon(
  'icon_season_spring',
  9,
  9,
  `
  ...kkk...
  ..kPPPk..
  .kkPpPkk.
  kPPkgkPPk
  kPpgYgpPk
  kPPkgkPPk
  .kkPpPkk.
  ..kPPPk..
  ...kkk...`,
);

icon(
  'icon_season_summer',
  9,
  9,
  `
  ....G....
  .G.kkk.G.
  ..kyyyk..
  .kyYYygk.
  GkyYyygkG
  .kyyyggk.
  ..kgggk..
  .G.kkk.G.
  ....G....`,
);

icon(
  'icon_season_autumn',
  9,
  9,
  `
  ....k....
  ...kAk...
  .kkAaakk.
  kAAaOaark
  kaaOaarrk
  .kaOarrk.
  ..kOrrk..
  ...kOk...
  ....k....`,
);

icon(
  'icon_season_winter',
  9,
  9,
  `
  ....b....
  ..b.b.b..
  .b.bbb.b.
  ..bbcbb..
  bbbcbcbbb
  ..bbcbb..
  .b.bbb.b.
  ..b.b.b..
  ....b....`,
);

// --- Faction badges (11×11): sheaf, helm, cross --------------------------------------------

icon(
  'icon_ceorls',
  11,
  11,
  `
  ..kk.kk.kk.
  .kyykyykyyk
  kygyygyygyk
  kyygyygyyGk
  .kygyygyGk.
  ..kygyyGk..
  ...krrrk...
  ...krRrk...
  ..kyygyGk..
  .kyygygyGk.
  .kkkkkkkkk.`,
);

icon(
  'icon_thegns',
  11,
  11,
  `
  ...kkkkk...
  ..kSsgsik..
  .kSssgiiik.
  .kssigiiIk.
  kkkkkgkkkkk
  kgggggggggk
  kikkkgkkkIk
  kikkkgkkkIk
  kiiikgkiiIk
  .kiik.kiIk.
  ..kkk.kkk..`,
);

icon(
  'icon_monks',
  11,
  11,
  `
  ....kkk....
  ...kkykk...
  ..kgkykgk..
  kkkkkykkkkk
  kyyyyYyyygk
  kkkkkykkkkk
  ..kgkykgk..
  ...kkykk...
  ....kyk....
  ....kgk....
  ....kkk....`,
);

// --- Torcs (15×11): a neck-ring whose knobbed ends nearly meet; one grid, four metals -------------------------------

const TORC = `
  ....ooooooo....
  ..oohlblblboo..
  .ohlboooooblbo.
  ohlbo.....obbdo
  olbo.......obdo
  ohbo.......obdo
  olbo.......obdo
  olbooo...ooobdo
  .olbhlo.ohlbdo.
  ..oolbo.olboo..
  ....ooo.ooo....`;

const BRONZE: ColorRamp = {
  outline: snes('#502808'),
  dark: snes('#884818'),
  base: snes('#c07838'),
  light: snes('#e0a060'),
  hot: snes('#f8d0a0'),
};
/** An empty slot: a torc pressed into the vellum. */
const NO_TORC: ColorRamp = {
  outline: VELLUM.edge,
  dark: VELLUM.shade,
  base: VELLUM.shade,
  light: VELLUM.shade,
  hot: VELLUM.light,
};

[NO_TORC, BRONZE, IRON, GOLDLEAF].forEach((ramp, i) => {
  icon(`icon_torc_${i}`, 15, 11, TORC, rampPal(ramp));
});

// --- Dooms (13×13): horn, spear, purse, chest ----------------------------------------------

icon(
  'icon_doom_feast',
  13,
  13,
  `
  .............
  ........kkkk.
  .......kWWWWk
  .......kgyygk
  .......kuttok
  ......kuuttok
  .kk..kuuttok.
  kgtkkuuttok..
  .ktuuuttook..
  ..kttttook...
  ...kkkkkk....
  .............
  .............`,
);

icon(
  'icon_doom_fyrd',
  13,
  13,
  `
  .........k...
  ........kSk..
  ........kSk..
  ..kkkkk.ksk..
  .kprrrrkkok..
  kprrrrrrkok..
  krrrygrrkok..
  krrrggrRkok..
  krrrrrrRkok..
  .krrrRRkkok..
  ..kkkkk.kok..
  ........kok..
  ........kkk..`,
);

icon(
  'icon_doom_geld',
  13,
  13,
  `
  .............
  ....kk.kk....
  ...kttkttk...
  ....kkkkk....
  ....kgygk....
  ...kuttttk...
  ..kuuttttok..
  .kuutttttook.
  .kutttgtttok.
  .kuttgygttok.
  .kotttgtoook.
  ..koooooook..
  ...kkkkkkk...`,
);

icon(
  'icon_doom_tithe',
  13,
  13,
  `
  .............
  .............
  ..kkkkkkkkk..
  .kuttttttttk.
  .ktgttttgtok.
  .kooooooooOk.
  kkkkkkkkkkkkk
  kgtttkgkttogk
  kgtttkYkttogk
  kgtttkkkttogk
  kgttttttttogk
  kkkkkkkkkkkkk
  .............`,
);

// --- Heirlooms (15×15) ---------------------------------------------------------------------

icon(
  'icon_heirloom_seedcorn',
  15,
  15,
  `
  ...............
  ......kk.k.....
  .....kmkkmk....
  ......kmmk.....
  .....kkkkkk....
  ....kuuttttk...
  ....kkrrrrkk...
  ...kuuttttttk..
  ..kuuttttttttk.
  ..kuttytyttook.
  ..kutttyttytok.
  ..kuttyttyttok.
  ..kttttttttook.
  ...koooooooOk..
  ....kkkkkkkk...`,
);

icon(
  'icon_heirloom_oldsword',
  15,
  15,
  `
  ............kk.
  ...........kSsk
  ..........kSsik
  .........kSsik.
  ........kSsik..
  .......kSsik...
  ......kSsik....
  ..kk.kSsik.....
  .kggkSsik......
  ..kggkik.......
  ...kggk........
  ..kokggk.......
  .kotk.kgk......
  kgok...kk......
  .kk............`,
);

icon(
  'icon_heirloom_bell',
  15,
  15,
  `
  ...............
  ......kkk......
  .....kgkgk.....
  .....kgkgk.....
  ......kgk......
  .....kkkkk.....
  ....kYyyygk....
  ...kYyyyyggk...
  ...kyyyyyggk...
  ..kYyyyyyyggk..
  ..kyyyyyyyggk..
  .kYyyyyyyygggk.
  .kkkkkkkkkkkkk.
  ......kIk......
  ......kkk......`,
);

icon(
  'icon_heirloom_writ',
  15,
  15,
  `
  ...............
  .kkkkkkkkkkkkk.
  .kWwwwwwwwwwVk.
  .kkkkkkkkkkkkk.
  ..kWwwwwwwwvk..
  ..kWKKKwKKKvk..
  ..kWwwwwwwwvk..
  ..kWKKKKKwwvk..
  ..kWwwwwwwwvk..
  ..kWKKwKKKwvk..
  ..kWwwwwwwwvk..
  .kkkkkkkkkkkkk.
  .kWwwwwwkrrkVk.
  .kkkkkkkrprrkk.
  ........krrk...`,
);

icon(
  'icon_heirloom_anvil',
  15,
  15,
  `
  ...............
  ......y........
  ...y..Y..y.....
  .kkkkkkkkkkkk..
  kSSSSssssssiik.
  .kkssssssiiIk..
  ...kkssiiIkk...
  .....ksiIk.....
  .....ksiIk.....
  ....kssiiIk....
  ...kssiiiiIk...
  ..kSssiiiiIIk..
  ..kkkkkkkkkkk..
  ...............
  ...............`,
);

icon(
  'icon_heirloom_ledger',
  15,
  15,
  `
  ...............
  ..kkkkkkkkkkk..
  .kRrrrrrrrrrkk.
  .kRgrrrrrrgrkWk
  .kRrrrrgrrrrkWk
  .kRrrrgYgrrrkWk
  .kRrrgYyYgrrkWk
  .kRrrrgYgrrrkWk
  .kRrrrrgrrrrkWk
  .kRgrrrrrrgrkWk
  .kRRRRRRRRRRkWk
  .kkkkkkkkkkkkWk
  ..kWWWWWWWWWWWk
  ...kkkkkkkkkkk.
  ...............`,
);

icon(
  'icon_heirloom_moothorn',
  15,
  15,
  `
  ...............
  ............kk.
  ...........kok.
  ..........ktok.
  .........kutok.
  ........kgggk..
  .......kutook..
  ......kuttok...
  .kkk.kgggok....
  kYyykutttok....
  kyGgutttok.....
  kyGguttok......
  kYyykkkk.......
  .kkk...........
  ...............`,
);

icon(
  'icon_heirloom_linden',
  15,
  15,
  `
  ...............
  .....kkkkk.....
  ...kkcbkbbkk...
  ..kcbbbkbbbBk..
  .kcbbbbkbbbbBk.
  .kbbbbkkkbbbBk.
  .kbbbkYygkbbBk.
  .kbbbkyggkbbBk.
  .kbbbkgggkbbBk.
  .kbbbbkkkbbbBk.
  .kbbbbbkbbbbBk.
  ..kbbbbkbbbBk..
  ...kkBBkBBkk...
  .....kkkkk.....
  ...............`,
);

icon(
  'icon_heirloom_harp',
  15,
  15,
  `
  ...............
  ...kkkkkkkkk...
  ..kuttttttttk..
  ..ktkkkkkkkok..
  ..kt.O.O.O.ok..
  ..kt.O.O.O.ok..
  ..kt.O.O.O.ok..
  ..kt.O.O.O.ok..
  ..ktkkkkkkkok..
  ..kutttttttok..
  ..kuttygyttok..
  ..kuttttttook..
  ...ktooooook...
  ....kkkkkkk....
  ...............`,
);

icon(
  'icon_heirloom_crown',
  15,
  15,
  `
  ...............
  ...............
  ...............
  ..k....k....k..
  .kYk..kYk..kYk.
  .kygkkyygkkygk.
  .kYyyyyyyyyggk.
  .kyyryybyyrygk.
  .kYyyyyyyyyggk.
  .kkkkkkkkkkkkk.
  .kGggggggggGGk.
  .kkkkkkkkkkkkk.
  ...............
  ...............
  ...............`,
);

// --- Buildings (13×13): one per buildable kind, for the drawer -----------------------------

icon(
  'icon_bld_cot',
  13,
  13,
  `
  .............
  .............
  ......kk.....
  .....kHHk....
  ....kHHhhk...
  ...kHHhhhhk..
  ..kHHhhhhhTk.
  ..kHhhhhhhTk.
  .kHHhhkkhhhTk
  .kHhhkOOkhhTk
  .kHhhkOOkhTTk
  .kkkkkkkkkkkk
  .............`,
);

icon(
  'icon_bld_farm',
  13,
  13,
  `
  .............
  .............
  ..kkkk.......
  .kHHhhk......
  kHHhhhTk.....
  kkkkkkkk.....
  kVkOkvvk.....
  kVkOkvvkkkkkk
  kkkkkkkyTyTyk
  kyTyTyTyTyTyk
  kyTyTyTyTyTyk
  kmMmmMmmMmmMk
  kkkkkkkkkkkkk`,
);

icon(
  'icon_bld_fisher',
  13,
  13,
  `
  .............
  .kkkk........
  kHHhTk.kkkkkk
  kHhhhTk.k.k.k
  kkkkkkk.I.I.k
  kwvkOk..i.i.k
  kwvkOk..I.I.k
  kkkkkk..k.k.k
  .ko.ok......k
  qkoqokqqqqqqk
  qQqqqQqqQqqQq
  qqqQqqqqqqqqq
  .............`,
);

icon(
  'icon_bld_woodcutter',
  13,
  13,
  `
  .............
  .........kkk.
  ........kSSsk
  .......kokssk
  ......kok.kk.
  .....kok.....
  .kkkkkkkkkkk.
  .kuukuukuuok.
  .kuOkuOkuOok.
  .kuukuukuuok.
  .kkkkkkkkkkk.
  .............
  .............`,
);

icon(
  'icon_bld_well',
  13,
  13,
  `
  .............
  ...kkkkkkk...
  ..kHHhhhhTk..
  .kHHhhhhhhTk.
  .kkkkkkkkkkk.
  ...ko.k.ok...
  ...kokkkok...
  ...kokukok...
  ..kkkkkkkkk..
  ..kXXxxxxKk..
  ..kXxKxxKKk..
  ..kkkkkkkkk..
  .............`,
);

icon(
  'icon_bld_alehouse',
  13,
  13,
  `
  ..........kk.
  ...kkkk..kEEk
  ..kHHhhkkEeek
  .kHHhhhhTkkk.
  kHHhhhhhhTk..
  kkkkkkkkkkk..
  .kwvkOOkvVk..
  .kwvkOOkvVk..
  .kwvkOOkvkkkk
  .kwvkOOkvkuok
  .kwvkOOkvkggk
  .kkkkkkkkkuok
  .........kkkk`,
);

icon(
  'icon_bld_market',
  13,
  13,
  `
  .............
  .kkkkkkkkkkk.
  krrWWrrWWrrWk
  krrWWrrWWrrWk
  kRrVWRrVWRrVk
  .kkkkkkkkkkk.
  ..ko.....ok..
  ..ko.....ok..
  ..kokkkkkok..
  .kkkuaukgukk.
  .ktttttttttk.
  .kkkkkkkkkkk.
  .............`,
);

icon(
  'icon_bld_minster',
  13,
  13,
  `
  ......k......
  .....kgk.....
  ....kgggk....
  .....kgk.....
  .....khk.....
  ....khXhk....
  ...khXXxhk...
  ..khXxbxxhk..
  .khXxxxxxxhk.
  .kkXxkkkxKkk.
  ..kXxkOkxKk..
  ..kXxkOkxKk..
  ..kkkkkkkkk..`,
);

icon(
  'icon_bld_smithy',
  13,
  13,
  `
  ..kkk........
  ..kXKk.......
  ..kXKkkkkkk..
  .kkXKHHhhhTk.
  kHkXKHhhhhhTk
  kkkkkkkkkkkkk
  .kxxxxkOOOOk.
  .kxkkxkSSSsk.
  .kxaAxkOsIOk.
  .kxAYxkOsIOk.
  .kxxxxkssssk.
  .kkkkkkkkkkk.
  .............`,
);

icon(
  'icon_bld_tower',
  13,
  13,
  `
  .....kak.....
  ....kaYak....
  ...kkkkkkk...
  ...ktrPtok...
  ...ktrrtok...
  ..kkkkkkkkk..
  ...ko...ok...
  ...kokkkok...
  ...ko.t.ok...
  ..ko.kkk.ok..
  ..ko..t..ok..
  .ko..kkk..ok.
  .kk.......kk.`,
);

icon(
  'icon_bld_lodge',
  13,
  13,
  `
  ....kkkkk....
  ..kkHHhhhkk..
  .kHHhhhhhhTk.
  kHHhhhhhhhhTk
  kkkkkkkkkkkkk
  .kotSotoStok.
  .kottSoSttok.
  .kkkttSttkkk.
  .kbckSoSkbck.
  .kbbkkkkkbbk.
  .kkkkOOOkkkk.
  .kotkOOOktok.
  .kkkkkkkkkkk.`,
);

icon(
  'icon_bld_hide',
  13,
  13,
  `
  .............
  ..k.k...k.k..
  ..kkk...kkk..
  ...k.....k...
  ...kk...kk...
  ....kkkkk....
  ...knnmmMk...
  ..knnmmmmMk..
  .knnmmmmmmMk.
  .kkkkkkkkkkk.
  .kovkOOOkvok.
  .kovkOOOkvok.
  .kkkkkkkkkkk.`,
);

icon(
  'icon_bld_runestone',
  13,
  13,
  `
  .....kkk.....
  ....kXXxk....
  ...kXXxxKk...
  ...kXrrrKk...
  ..kXXrxrxKk..
  ..kXxrxxrKk..
  ..kXxxrrxKk..
  ..kXxrxxrKk..
  ..kXxrxrxKk..
  ..kXxxrrxKk..
  .mkXxxxxxKkm.
  mmkkkkkkkkkmm
  .............`,
);

// --- Controls (9×9): plain ink ---------------------------------------------------------------

icon(
  'icon_pause',
  9,
  9,
  `
  .........
  .kkk.kkk.
  .kkk.kkk.
  .kkk.kkk.
  .kkk.kkk.
  .kkk.kkk.
  .kkk.kkk.
  .kkk.kkk.
  .........`,
);

icon(
  'icon_speed_1',
  9,
  9,
  `
  .........
  ..kk.....
  ..kkkk...
  ..kkkkk..
  ..kkkkkk.
  ..kkkkk..
  ..kkkk...
  ..kk.....
  .........`,
);

icon(
  'icon_speed_2',
  9,
  9,
  `
  .........
  k...k....
  kk..kk...
  kkk.kkk..
  kkkkkkkk.
  kkk.kkk..
  kk..kk...
  k...k....
  .........`,
);

icon(
  'icon_close',
  9,
  9,
  `
  .........
  .kk...kk.
  .kkk.kkk.
  ..kkkkk..
  ...kkk...
  ..kkkkk..
  .kkk.kkk.
  .kk...kk.
  .........`,
);

icon(
  'icon_lock',
  9,
  9,
  `
  ...kkk...
  ..kiiik..
  ..kikik..
  .kkikikk.
  .kyyyygk.
  .kyykygk.
  .kyykygk.
  .kyygggk.
  .kkkkkkk.`,
);

icon(
  'icon_tick',
  9,
  9,
  `
  .........
  .......ee
  ......eee
  .....eee.
  ee..eee..
  eeeeee...
  .eeee....
  ..ee.....
  .........`,
);

icon(
  'icon_cross',
  9,
  9,
  `
  .........
  .rr...rr.
  .rrr.rrr.
  ..rrrrr..
  ...rrr...
  ..rrrrr..
  .rrr.rrr.
  .rr...rr.
  .........`,
);
