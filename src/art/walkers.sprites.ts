// Everything that walks, flies or lurks: folk, heroes, foes, terrors, the raiders' boat
// and the combat overlays (ids and sizes: docs/art-direction.md → "Folk, heroes, foes").
// Grids hold the coloured pixels only; `inked` adds the 1 px outline inside the stated size.
import {
  FOREST,
  FROST,
  GOLDLEAF,
  INK,
  IRON,
  MADDER,
  mix,
  OAK,
  OUTLINE,
  ROCK,
  SKIN,
  SNOW,
  STEEL,
  THATCH,
  WATTLE,
  WHITE,
  WIGHT,
  WOAD,
} from '../gfx/palette';
import { defineSprite, gridRows } from '../gfx/sprite';
import { over, paint } from './grid';

type Pal = Record<string, string>;

/** Checks a grid is exactly w×h, so a slipped column fails at load instead of drawing skewed. */
export function sized(id: string, w: number, h: number, src: string): string {
  const rows = gridRows(src);
  if (rows.length !== h) throw new Error(`${id}: ${rows.length} rows, want ${h}`);
  rows.forEach((r, y) => {
    if (r.length !== w) throw new Error(`${id}: row ${y} is ${r.length} wide, want ${w}`);
  });
  return rows.join('\n');
}

/** Outlines a grid in place: every empty pixel that touches a coloured one becomes `ch`. */
export function inked(src: string, ch = 'o'): string {
  const rows = gridRows(src);
  const solid = (x: number, y: number): boolean => {
    const c = rows[y]?.[x];
    return c !== undefined && c !== '.' && c !== ch;
  };
  return rows
    .map((row, y) => {
      let out = '';
      for (let x = 0; x < row.length; x++) {
        const c = row[x] as string;
        const edge = solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1);
        out += c === '.' && edge ? ch : c;
      }
      return out;
    })
    .join('\n');
}

function flipRows(src: string): string {
  return gridRows(src).reverse().join('\n');
}

// One alphabet for every walker, so a sprite is re-skinned by overriding a few keys.
const FOE_INK = OUTLINE;
const HERO_INK = mix(INK, OUTLINE, 0.6);
const FOLK_INK = INK;
const TAN = {
  light: mix(THATCH.light, ROCK.light, 0.6),
  base: mix(THATCH.base, ROCK.base, 0.65),
  dark: mix(THATCH.dark, ROCK.dark, 0.6),
};
// Ettin hide: a sallow green, so a giant never reads as a big villager.
const ETTIN = {
  light: mix(TAN.light, FOREST.light, 0.35),
  base: mix(TAN.base, FOREST.base, 0.35),
  dark: mix(TAN.dark, FOREST.dark, 0.35),
};

const P: Pal = {
  o: FOE_INK,
  s: SKIN.base,
  z: SKIN.dark,
  h: OAK.dark,
  l: OAK.light,
  b: OAK.base,
  d: OAK.dark,
  '7': WOAD.light,
  '8': WOAD.base,
  '9': WOAD.dark,
  '1': IRON.light,
  '2': IRON.base,
  '3': IRON.dark,
  J: IRON.hot,
  I: IRON.base,
  i: IRON.dark,
  u: OAK.light,
  T: OAK.base,
  t: OAK.dark,
  q: MADDER.light,
  R: MADDER.base,
  r: MADDER.dark,
  w: WHITE,
  W: SNOW.base,
  y: GOLDLEAF.light,
  G: GOLDLEAF.base,
  g: GOLDLEAF.dark,
  e: GOLDLEAF.light,
  X: WIGHT.hot,
  x: WIGHT.light,
  V: WIGHT.base,
  v: WIGHT.dark,
  C: FROST.hot,
  c: FROST.light,
  F: FROST.base,
  f: FROST.dark,
  m: ROCK.light,
  K: ROCK.base,
  k: ROCK.dark,
  M: FOREST.light,
  N: FOREST.base,
  n: FOREST.dark,
  Q: ETTIN.light,
  P: ETTIN.base,
  p: ETTIN.dark,
  a: THATCH.base,
  A: THATCH.light,
};

function def(id: string, w: number, h: number, frames: string[], pal: Pal = {}): void {
  defineSprite(id, {
    palette: { ...P, ...pal },
    frames: frames.map((f) => inked(sized(id, w, h, f))),
    anchor: 'bottom',
  });
}

/** Replaces rows of `base` from row `y` down with `rows` (same width). */
function rowsFrom(base: string, y: number, rows: string): string {
  return over(
    base,
    gridRows(rows)
      .map((r) => r.replace(/\./g, '_'))
      .join('\n'),
    0,
    y,
  );
}

// ---------------------------------------------------------------------------
// Folk, 6×8. Lowest contrast on the map: a soft ink line and muted cloth.

const MAN = `
  ......
  .hhhh.
  .hsos.
  .ssss.
  .lbbd.
  .lbbs.
  ..t.t.
  ......`;
const WOMAN = `
  ......
  .hhhh.
  .hsos.
  .hsss.
  .hlbd.
  .hlbs.
  .lbbd.
  ......`;
const MONK = `
  ......
  .hssh.
  .hsos.
  .ssss.
  .lbGd.
  .lbbs.
  .lbbd.
  ......`;

const muted = (c: string): Pal => ({
  o: FOLK_INK,
  l: mix(c, ROCK.hot, 0.3),
  b: mix(c, ROCK.light, 0.15),
  d: mix(c, ROCK.dark, 0.4),
});
const TUNICS: Record<string, Pal> = {
  a: muted(THATCH.base),
  b: muted(WOAD.base),
  c: muted(MADDER.base),
};
for (const k of ['a', 'b', 'c']) {
  const pal = TUNICS[k] as Pal;
  def(`folk_man_${k}`, 6, 8, [MAN, rowsFrom(MAN, 6, '..tt..')], pal);
  def(`folk_woman_${k}`, 6, 8, [WOMAN, rowsFrom(WOMAN, 6, 'lbbd..')], {
    ...pal,
    h: WATTLE.base,
  });
}
def('folk_monk', 6, 8, [MONK, rowsFrom(MONK, 6, 'lbbd..')], {
  o: FOLK_INK,
  l: OAK.base,
  b: mix(OAK.base, OAK.dark, 0.5),
  d: OAK.dark,
});

// ---------------------------------------------------------------------------
// Heroes. `7 8 9` is the cloak and `1 2 3` the helm (or the hood's trim): at level 1
// they are plain cloth and iron, level 2 turns the cloak WOAD, level 3 the helm gold.

const HUSCARL = `
  ..........
  .1122.tIJ.
  .1223.tIJ.
  .ssos.t.i.
  .ssss.t...
  .78bbbs...
  .8qRRbt...
  .8RJIRb...
  .9RRRrd...
  .99rrdd...
  ..tt.tt...
  ..........`;
const HUSCARL_UP = `
  ......tIJ.
  .1122.tIJ.
  .1223.t.i.
  .ssos.t...
  .ssssbs...
  .78bbb....
  .8qRRb....
  .8RJIRb...
  .9RRRrd...
  .99rrdd...
  ..tt.tt...
  ..........`;
const HUSCARL_DOWN = `
  ..........
  ..........
  ..1122....
  ..1223....
  ..ssos....
  ..ssss....
  .78bbbb...
  .8qRRbsttt
  .8RJIRb.IJ
  .99RRrd.iJ
  ..tt..tt..
  ..........`;

const HUNTER = `
  ..........
  ..MNN.....
  .MNNNn.T..
  .MN1so..T.
  .NN1ss..T.
  .7n11bbsT.
  .8lbbd..T.
  .8lbbd..T.
  .9bbdd..T.
  .99dd..T..
  ..tt.tt...
  ..........`;
const HUNTER_DRAW = `
  ..........
  ..MNN.....
  .MNNNn.T..
  .MN1so..T.
  .NN1ss..T.
  .7n11suuTJ
  .8lbbd..T.
  .8lbbd..T.
  .9bbdd..T.
  .99dd..T..
  ..tt.tt...
  ..........`;
const HUNTER_LOOSE = `
  ..........
  ..MNN.....
  .MNNNn..T.
  .MN1so..T.
  .NN1ss..T.
  .7n11bbbsT
  .8lbbd..T.
  .8lbbd..T.
  .9bbdd..T.
  .99dd.....
  ..tt.tt...
  ..........`;

const FYRD = `
  ......J.
  .hhh..J.
  .hsos.T.
  .ssss.T.
  .lbbbsT.
  .lIJI.T.
  .lJIi.T.
  .dIii.T.
  ..t.t.T.
  ........`;
const FYRD_BACK = `
  ........
  .hhh....
  .hsos...
  .ssss...
  TTsTTJ..
  .lIJI...
  .lJIi...
  .dIii...
  ..t.t...
  ........`;
const FYRD_THRUST = `
  ........
  ..hhh...
  ..hsos..
  ..ssss..
  ..lsTTTJ
  ..lIJI..
  ..lJIi..
  ..dIii..
  .t...t..
  ........`;

const HERO: Pal = { o: HERO_INK };
const PLAIN_CLOAK: Pal = { '7': OAK.light, '8': OAK.base, '9': OAK.dark };
const GOLD_HELM: Pal = { '1': GOLDLEAF.light, '2': GOLDLEAF.base, '3': GOLDLEAF.dark };
const HUSCARL_PAL: Pal = { ...HERO, l: WATTLE.base, b: WATTLE.base, d: WATTLE.dark };
const HUNTER_PAL: Pal = { ...HERO, '1': FOREST.dark, l: THATCH.base, b: THATCH.dark, d: OAK.base };
const HUNTER_PLAIN: Pal = { '7': FOREST.base, '8': FOREST.dark, '9': FOREST.dark };

function hero(id: string, walk: string, hit: [string, string], legs: string, pals: Pal[]): void {
  const h = gridRows(walk).length;
  const w = (gridRows(walk)[0] as string).length;
  pals.forEach((pal, i) => {
    const name = i === 0 ? id : `${id}_${i + 1}`;
    def(name, w, h, [walk, rowsFrom(walk, h - 2, legs)], pal);
    def(`${name}_hit`, w, h, hit, pal);
  });
}

hero('hero_huscarl', HUSCARL, [HUSCARL_UP, HUSCARL_DOWN], '...ttt....', [
  { ...HUSCARL_PAL, ...PLAIN_CLOAK },
  HUSCARL_PAL,
  { ...HUSCARL_PAL, ...GOLD_HELM },
]);
hero('hero_hunter', HUNTER, [HUNTER_DRAW, HUNTER_LOOSE], '...ttt....', [
  { ...HUNTER_PAL, ...HUNTER_PLAIN },
  HUNTER_PAL,
  { ...HUNTER_PAL, '1': GOLDLEAF.base },
]);
hero('hero_fyrd', FYRD, [FYRD_BACK, FYRD_THRUST], '...tt.T.', [
  { ...HERO, h: THATCH.base, l: THATCH.light, b: mix(THATCH.base, ROCK.base, 0.4), d: OAK.base },
]);

// ---------------------------------------------------------------------------
// Ordinary foes. Near-black ink, saturated colour, one bright tell each.

const WOLF = `
  ............
  ........K.K.
  K.......KKe.
  .KKKmmmKKKKo
  ..KKKKKKk...
  ..K.k..K.k..
  .k..k..K..k.
  ............`;
const WOLF_2 = `
  ............
  ........K.K.
  ........KKe.
  KKKKmmmKKKKo
  ..KKKKKKk...
  ...Kk.Kk....
  ...k..k.....
  ............`;
def('foe_wolf', 12, 8, [WOLF, WOLF_2], { K: STEEL.light, m: IRON.light, k: STEEL.base });

const WIGHT_G = `
  ..........
  ..xxVV....
  .xxVVVV...
  .xVoVoV...
  .xVVVVV...
  .xVVoVVVV.
  ..VVVVVvv.
  ..xVVVv...
  ..xVvVv...
  ..V.v.v...
  ....v.....
  ..........`;
const WIGHT_G2 = `
  ..........
  ..xxVV....
  .xxVVVV...
  .xVoVoV...
  .xVVVVV...
  .xVVoVVvV.
  ..VVVVVV..
  ..xVVVv...
  ..xVVvv...
  ...v.V.v..
  ...v......
  ..........`;
const WIGHT_PAL: Pal = { o: WIGHT.outline };
def('foe_wight', 10, 12, [WIGHT_G, WIGHT_G2], WIGHT_PAL);

const RAIDER = `
  w....w....
  wJIIiw..J.
  .JIIi...J.
  .ssos...J.
  .aaas...I.
  .laaabbsg.
  .RRwwd....
  .RIJwd....
  .RRwwd....
  ..ddd.....
  ..tt.tt...
  ..........`;
const RAIDER_UP = `
  w....w..J.
  wJIIiw..J.
  .JIIi...J.
  .ssos...I.
  .aaasbbsg.
  .laaab....
  .RRwwd....
  .RIJwd....
  .RRwwd....
  ..ddd.....
  ..tt.tt...
  ..........`;
const RAIDER_DOWN = `
  ..........
  .w....w...
  .wJIIiw...
  ..JIIi....
  ..ssos....
  ..aaas....
  .laaabsgJJ
  .RRwwd....
  .RIJwd....
  .RRwwd....
  ..tt..tt..
  ..........`;
const RAIDER_PAL: Pal = { l: STEEL.base, b: STEEL.base, d: STEEL.dark, t: STEEL.dark };
def('foe_raider', 10, 12, [RAIDER, rowsFrom(RAIDER, 10, '...ttt....')], RAIDER_PAL);
def('foe_raider_hit', 10, 12, [RAIDER_UP, RAIDER_DOWN], RAIDER_PAL);

// The ettin: the left head looks right and the right head looks left, and they take
// turns shouting. The club is a whole young tree.
const ETTIN_BODY = `
  ................
  .hhhh...aaaa....
  .hQPP...PPPa....
  .hPoPP.PPoPa....
  .hPPoo.PPPPp....
  .pPPP...PPPp....
  ..pPP...PPp.....
  ..PPPPPPPPPp....
  .QPuTTTTTTtPP...
  .QPuTTTTTTtpPP..
  .PPuTTTTTTt.....
  .PpuTTTTTTt.....
  .Pp.TTTTTtt.....
  .PP.uTTTTtt.....
  ....uTTTttt.....
  ....PPp.PPp.....
  ....PPp.PPp.....
  ...QPPp.PPpp....
  ...PPPp.PPPp....
  ................`;
const ETTIN_STEP = `
  ....PPp.PPp.....
  ...QPPp.PPp.....
  ...PPPp.PPpp....
  ........PPPp....
  ................`;
const CLUB_UP = `
  .MN.
  MNNn
  NNnn
  .Nn.
  .T..
  .T..
  .T..
  .T..
  .T..
  .T..
  .T..
  .t..`;
const CLUB_DOWN = `
  .T..
  .T..
  .T..
  .T..
  .T..
  .Nn.
  MNNn
  NNNn
  .Nn.`;
const ETTIN_A = over(ETTIN_BODY, CLUB_UP, 12, 1);
const ETTIN_B = over(
  rowsFrom(over(ETTIN_BODY, '.hPPPP.ooPPp', 0, 4), 15, ETTIN_STEP),
  CLUB_UP,
  12,
  1,
);
const ETTIN_RAISE = over(
  over(ETTIN_BODY, '.hPPoo.ooPPp', 0, 4),
  CLUB_UP.replace('.t..', '.T..'),
  12,
  0,
);
const ETTIN_SMASH = over(over(ETTIN_BODY, '.hPPoo.ooPPp', 0, 4), CLUB_DOWN, 12, 10);
def('foe_ettin', 16, 20, [ETTIN_A, ETTIN_B]);
def('foe_ettin_hit', 16, 20, [ETTIN_RAISE, ETTIN_SMASH]);

const BOAT = `
  ........................
  ..........tt............
  ...qRRwwwRRRwwwRRR......
  ...qRRwwwRRRwwwRRR...uu.
  ...qRRwwwRRRwwwRRR..uTeT
  ...RRRwwwRRRwwwRRr..TTTT
  ...RRRwwwRRRwwwRrr..TTrw
  ....rrwwwrrrwwwrr...TT..
  .uu.......tt........TT..
  .uT.......tt.......uTT..
  ..TuRRuwwuRRuwwuRRuTTt..
  ..TTRRTwwTRRTwwTRRTTt...
  ...TTTTTTTTTTTTTTTTt....
  ....tttttttttttttt......
  ........................`;
const BLANK_24 = paint(24, 16, () => '.');
def('foe_boat', 24, 16, [over(BLANK_24, BOAT, 0, 0), over(BLANK_24, BOAT, 0, 1)]);

// ---------------------------------------------------------------------------
// Terrors.

const GREYBACK = `
  ....................
  .............w.K....
  ............wwwKK...
  .k.........wwwKKeK..
  kK........wwwwKKKKKo
  .KK.....mmwwwwKKKwKw
  ..KKKKmmKKKwwwWKKkk.
  ..KKKKKrKKKKwwWKk...
  ..KKKKKKrKKKKwWk....
  ..kKKKKKKrKKKkk.....
  ..kKKkkkkkkKKk......
  ..kK.k......kK.k....
  .kk..k.....kk..k....
  ....................`;
const GREYBACK_2 = rowsFrom(
  rowsFrom(GREYBACK, 3, '...........wwwKKeK..\n.K........wwwwKKKKKo\nKKK.....mmwwwwKKKwKw'),
  11,
  '...kK.k...kK.k......\n....kk.k.kk..k......',
);
def('foe_greyback', 20, 14, [GREYBACK, GREYBACK_2], {
  K: STEEL.base,
  m: STEEL.light,
  k: STEEL.dark,
});

const BARROWKING = `
  ..............
  ..G.G.G....r..
  ..GyGGg....T..
  ..xxVVV....r..
  .xxVVVVV...T..
  .xVooVoo...r..
  .xVVVVVV...T..
  .xVVoooV...r..
  ..xVVVV...gGg.
  .vvxVVVvVVVV..
  .vxVVVVVvv....
  .vxVVVVVv.....
  .vxVVVVvv.....
  ..xVVvVVv.....
  ..xVvVvVv.....
  ..V.vV.v......
  ....v..v......
  ..............`;
const BARROWKING_2 = rowsFrom(
  BARROWKING,
  13,
  '.vxVVVvVv.....\n..xVVvVvv.....\n...v.Vv.v.....\n...v...v......',
);
def('foe_barrowking', 14, 18, [BARROWKING, BARROWKING_2], WIGHT_PAL);

const SKARDE = `
  ....w....w....
  .JI.w1221w.IJ.
  .JIt.1223.tIJ.
  .i.t.ssos.t.i.
  ...t.Rsss.t...
  ...tRRRRR.t...
  ..rsRRRRRbs...
  ..rRbRRRbbt...
  .rRRlbRbbd....
  .rRRlbbbbd....
  .rRRlbbbdd....
  .rrRdddddd....
  ..rr.tt.tt....
  .....tt.tt....
  ....ttt.ttt...
  ..............`;
const SKARDE_UP = `
  .JI.w....wtIJ.
  .JIt.1221wtIJ.
  .i.t.1223.t.i.
  ...t.ssos.t...
  ...t.Rsssbs...
  ...tRRRRRb....
  ..rsRRRRRb....
  ..rRbRRRbb....
  .rRRlbRbbd....
  .rRRlbbbbd....
  .rRRlbbbdd....
  .rrRdddddd....
  ..rr.tt.tt....
  .....tt.tt....
  ....ttt.ttt...
  ..............`;
const SKARDE_DOWN = `
  ..............
  .....w....w...
  .....w1221w...
  .JI...1223....
  .JIt..ssos....
  .i.t..Rsss....
  ...t.RRRRR....
  ..rsbRRRRRbstt
  ..rRRbRRRbb.IJ
  .rRRRlbRbbd.IJ
  .rRRRlbbbdd..i
  .rrRRdddddd...
  ..rr..tt.tt...
  ......tt..tt..
  .....ttt..ttt.
  ..............`;
const SKARDE_PAL: Pal = { ...GOLD_HELM, l: STEEL.light, b: STEEL.base, d: STEEL.dark };
def(
  'foe_skarde',
  14,
  16,
  [SKARDE, rowsFrom(SKARDE, 12, '..rr..ttt.....\n......ttt.....\n.....tttt.....')],
  SKARDE_PAL,
);
def('foe_skarde_hit', 14, 16, [SKARDE_UP, SKARDE_DOWN], SKARDE_PAL);

// Grum-and-Grim: Grum (left) sleeps with his head on his shoulder; Grim leads.
const GRUM_BODY = `
  ......................
  .........QQPPPP.......
  .........QPPPPPp......
  ..QPPPP..PPPPoPp......
  .QPPPPPp.PPPPPPPp.....
  .QPPooPp.PPPPPPp......
  .PPPPPPp.pPPwwwp......
  .PPPPPpp..pPPPp.......
  .pPPPPp...GGGG........
  ..ppppPPPPPPPp........
  ..QPPPPPPPPPPPp.......
  .QPPuTTTTTTTtPPp......
  .QPuTTTTTTTTTtPPPP....
  .QPuTTTTTTTTTt.pPP....
  .PPuTTTTTTTTTt........
  .PPuTTTTTTTTTt........
  .Pp.TTTTTTTTtt........
  .PP.TTTTTTTTtt........
  .....uTTTTTttt........
  .....uTTTTTttt........
  .....PPPp.PPPp........
  .....PPPp.PPPp........
  .....PPPp.PPPp........
  ....QPPPp.PPPpp.......
  ....PPPPp.PPPPp.......
  ......................`;
const GRUM_STEP = `
  .....PPPp.PPPp........
  .....PPPp.PPPp........
  ....QPPPp.PPPp........
  ....PPPPp.PPPpp.......
  ..........PPPPp.......
  ......................`;
const BIG_CLUB_UP = `
  .MNN.
  MNNNn
  NNNnn
  .NNn.
  .uT..
  .uT..
  .uT..
  .uT..
  .uT..
  .uT..
  .uT..
  .uT..
  .uT..
  .uT..
  .uT..
  .Tt..`;
const BIG_CLUB_DOWN = `
  .uT..
  .uT..
  .uT..
  .uT..
  .uT..
  .uT..
  .NNn.
  MNNNn
  NNNNn
  NNNnn
  .Nnn.`;
const GRUM_ROAR = over(GRUM_BODY, '.pPPooow', 9, 6);
const GRUM_PAL: Pal = {
  T: MADDER.base,
  t: MADDER.dark,
  u: MADDER.light,
};
// The tunic is madder here, so the club keeps its own oak keys.
const OAK_CLUB = (s: string): string => s.replace(/u/g, 'A').replace(/T/g, 'a').replace(/t/g, 'h');
const grum = (body: string, club: string, y: number): string => over(body, OAK_CLUB(club), 17, y);
def(
  'foe_grumgrim',
  22,
  26,
  [grum(GRUM_BODY, BIG_CLUB_UP, 1), grum(rowsFrom(GRUM_BODY, 20, GRUM_STEP), BIG_CLUB_UP, 1)],
  { ...GRUM_PAL, A: OAK.light, a: OAK.base, h: OAK.dark },
);
def(
  'foe_grumgrim_hit',
  22,
  26,
  [grum(GRUM_ROAR, BIG_CLUB_UP, 0), grum(GRUM_ROAR, BIG_CLUB_DOWN, 13)],
  { ...GRUM_PAL, A: OAK.light, a: OAK.base, h: OAK.dark },
);

// Hrimfang. The body is a tapering wave (typing 40 columns of it by hand is how a
// wyrm gets a kink); head and wings are stamped on.
const WYRM_HEAD = `
  .f..f.......
  ..fF.fF.....
  ..cFFFFFF...
  .cFFFFoeFFF.
  .FFFFFFFFFFF
  .FFCCCwCwCw.
  ..CCCCCCC...
  ...CCCC.....`;
const WYRM_HEAD_OPEN = `
  .f..f.......
  ..fF.fF.....
  ..cFFFFFF...
  .cFFFFoeFFF.
  .FFFFFFwFwFw
  .FFCoooo....
  ..CCCwCwCw..
  ...CCCCCC...`;
const WING_UP = `
  ........ff........
  .......fccf.......
  ......fcccFf......
  .....fcccFFf......
  ....fccFcFFFf.....
  ...fccFFcFFFFf....
  ..fccFFFcFFFFFf...
  .fccFFfFcFFFfFFf..
  .fcFFf.fcFFf.fFFf.
  .fFf...fFFf...fFFf
  .ff.....ff.....fFF`;

function wyrmBody(phase: number): string {
  return paint(40, 24, (x, y) => {
    if (x < 1 || x > 29) return '.';
    const yc = 14 + 2.5 * Math.sin((x - 4) / 5 + phase);
    const t = Math.min(1, Math.max(0, (x - 2) / 16));
    const r = 0.6 + 3 * t * t * (3 - 2 * t);
    const dy = y - yc;
    if (x % 4 === 1 && x > 6 && x < 26 && dy < -r && dy >= -r - 1) return 'f';
    if ((x === 14 || x === 22) && dy > r && dy <= r + 1.5) return 'f';
    if (Math.abs(dy) > r) return '.';
    if (dy > r * 0.35) return 'C';
    return dy < -r * 0.45 ? 'c' : 'F';
  });
}
const WYRM_PAL: Pal = { c: FROST.base, F: mix(FROST.base, FROST.dark, 0.5) };
const BLANK_40 = paint(40, 24, () => '.');
// Far wing (in shadow), then the body over it, then the near wing over the body.
function wyrm(phase: number, wing: string, wingY: number, headY: number): string {
  const far = over(BLANK_40, wing.replace(/[cF]/g, 'f'), 10, wingY);
  return over(over(over(far, wyrmBody(phase)), wing, 6, wingY), WYRM_HEAD, 27, headY);
}
def(
  'foe_hrimfang',
  40,
  24,
  [wyrm(0, WING_UP, 0, 7), wyrm(0.9, flipRows(WING_UP), 13, 8)],
  WYRM_PAL,
);

function perchBody(): string {
  return paint(32, 24, (x, y) => {
    // Haunches.
    const bx = (x - 13) / 7.5;
    const by = (y - 16.5) / 5.5;
    if (bx * bx + by * by <= 1) {
      if (x > 13 && y > 14) return 'C';
      return y < 14 && x < 13 ? 'c' : 'F';
    }
    // Neck, rising to the head.
    if (y >= 8 && y <= 14) {
      const nx = 17 + (14 - y) * 0.75;
      if (x >= nx - 1.5 && x <= nx + 1.5) return x > nx + 0.4 ? 'C' : 'F';
    }
    // Tail, curling along the roof.
    if (x >= 1 && x <= 7) {
      const ty = 19.5 + 1.5 * Math.sin(x / 1.6);
      if (Math.abs(y - ty) <= 0.4 + x * 0.16) return y > ty ? 'C' : 'F';
    }
    // Claws.
    if (y === 22 && (x === 10 || x === 12 || x === 16 || x === 18)) return 'f';
    return '.';
  });
}
def(
  'foe_hrimfang_perch',
  32,
  24,
  [
    over(over(perchBody(), WING_UP, 0, 2), WYRM_HEAD, 19, 3),
    over(over(perchBody(), WING_UP, 0, 3), WYRM_HEAD_OPEN, 19, 3),
  ],
  WYRM_PAL,
);

// ---------------------------------------------------------------------------
// Combat overlays.

// No alpha in a grid sprite, so the shadow is a checker of ink: half the ground shows through.
defineSprite('fx_shadow', {
  palette: { o: INK },
  frames: [
    paint(28, 8, (x, y) => {
      const dx = (x - 13.5) / 14;
      const dy = (y - 3.5) / 4;
      return dx * dx + dy * dy <= 1 && (x + y) % 2 === 0 ? 'o' : '.';
    }),
  ],
});

defineSprite('fx_arrow', {
  palette: P,
  // The fx layer turns it along the shot line.
  rotations: 16,
  frames: [
    `
    w...J.
    wuuuJJ`,
  ],
});

defineSprite('fx_frost', {
  palette: P,
  frames: [
    `
    ........
    ........
    ...cC...
    ..cCCF..
    ..FCCc..
    ...Fc...
    ........
    ........`,
    `
    ........
    ..cCc...
    .cCCCcF.
    .CCCCCc.
    .cCCCCc.
    .FcCCc..
    ...cF...
    ........`,
    `
    ..c..F..
    .C....c.
    c..C....
    ......C.
    .c......
    ....c..c
    F.C.....
    ....F.c.`,
  ],
});

defineSprite('fx_eyes', {
  palette: { ...P, g: GOLDLEAF.dark },
  frames: [
    `
    ee.ee
    eo.eo`,
    `
    .....
    gg.gg`,
  ],
});
