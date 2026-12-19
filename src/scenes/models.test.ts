import { beforeEach, describe, expect, it } from 'vitest';
import {
  createDefaultSave,
  getSave,
  getSettings,
  recordReign,
  resetProgress,
  resetSaveForTests,
  toggleHeirloom,
  updateSettings,
  useMemorySave,
  type HeroRecord,
  type ReignResult,
} from '../meta';
import { FONT_UI, glyphFor } from '../gfx/font';
import { SHIRE_IDS, type EndCause } from '../sim/types';
import { debugSave } from '../ui/debugSaves';
import { judgement, type JudgedReign } from '../ui/results';
import { SLIDERS } from '../ui/settings';
import { generateWyrdmark, wyrdRunSeed } from '../wyrd';
import { reignReport, resolveLaunch } from './launch';
import {
  heirloomList,
  newestShirePage,
  recordsPage,
  RECORDS_PER_PAGE,
  shirePage,
  shireRows,
  wyrdBackspace,
  wyrdBanner,
  wyrdDeeper,
  wyrdDialStart,
  wyrdLoad,
  wyrdRoll,
  wyrdType,
  wyrdView,
  WYRD_ROWS,
} from './models';

const LOCKS_FRESH = [false, true, true, true, true, true, true, true, true, true];

/** Every string a player can be shown must be drawable in the UI font. */
function drawable(s: string): boolean {
  for (const ch of s)
    if (ch !== ' ' && !glyphFor(FONT_UI, ch.codePointAt(0) as number)) return false;
  return true;
}

describe('shire map', () => {
  it('a fresh save opens only the first of ten shires', () => {
    const rows = shireRows(debugSave('fresh'));
    expect(rows.map((r) => r.id)).toEqual([...SHIRE_IDS]);
    expect(rows).toHaveLength(10);
    expect(rows.map((r) => r.locked)).toEqual(LOCKS_FRESH);
    expect(rows[0]).toMatchObject({ lockText: '', torc: 0, best: 'Not yet ruled', ruled: false });
    expect(rows[1]?.lockText).toBe('Earn a torc in Meadowham');
    expect(rows[4]?.lockText).toBe('Earn a torc in Ettinmoor');
    expect(rows[5]?.lockText).toBe('Earn a torc in Wyrmfell');
    expect(rows[9]?.lockText).toBe('Earn a torc in Grimsdyke');
  });

  it('a torc opens the next shire, and only the next', () => {
    const s = createDefaultSave();
    s.progress.shires.meadowham = { torc: 1, renown: 512, reigns: 2 };
    const rows = shireRows(s);
    expect(rows.map((r) => r.locked)).toEqual([false, false, ...LOCKS_FRESH.slice(2)]);
    expect(rows[0]).toMatchObject({ torc: 1, best: 'RENOWN 512', ruled: true });
  });

  it('a lost reign shows its renown but opens nothing', () => {
    const s = createDefaultSave();
    s.progress.shires.meadowham = { torc: 0, renown: 90, reigns: 1 };
    const rows = shireRows(s);
    expect(rows[0]?.best).toBe('RENOWN 90');
    expect(rows[1]?.locked).toBe(true);
  });

  it('save=all: ten gold torcs, nothing locked', () => {
    const rows = shireRows(debugSave('all'));
    expect(rows).toHaveLength(10);
    expect(rows.every((r) => !r.locked && r.torc === 3)).toBe(true);
    expect(rows[0]?.best).toBe('RENOWN 1,240');
  });

  it('blurbs fit one line beside the thumbnail', () => {
    for (const r of shireRows(debugSave('fresh'))) expect(r.blurb).toHaveLength(1);
  });
});

describe('shire map pages', () => {
  it('two pages of five, in shire order', () => {
    const first = shirePage(debugSave('fresh'), 0);
    expect(first.rows.map((r) => r.id)).toEqual(SHIRE_IDS.slice(0, 5));
    expect(first).toMatchObject({ page: 0, pages: 2, hasPrev: false, hasNext: true, label: 'I' });
    const second = shirePage(debugSave('fresh'), 1);
    expect(second.rows.map((r) => r.id)).toEqual(SHIRE_IDS.slice(5));
    expect(second).toMatchObject({ page: 1, hasPrev: true, hasNext: false, label: 'II' });
  });

  it('clamps a page out of range', () => {
    expect(shirePage(debugSave('all'), 7).page).toBe(1);
    expect(shirePage(debugSave('all'), -2).page).toBe(0);
  });

  it('opens on the page of the newest open shire', () => {
    const s = createDefaultSave();
    expect(newestShirePage(s)).toBe(0);
    // Wyrmfell is the fifth: a torc in Ettinmoor opens it, still on the first page.
    for (const id of SHIRE_IDS.slice(0, 4)) s.progress.shires[id].torc = 1;
    expect(newestShirePage(s)).toBe(0);
    // A torc in Wyrmfell opens Fenwick, the first of the second page.
    s.progress.shires.wyrmfell.torc = 1;
    expect(newestShirePage(s)).toBe(1);
    expect(newestShirePage(debugSave('all'))).toBe(1);
  });

  it('the Wyrdmark banner is locked until a torc in Kingsburh', () => {
    const s = createDefaultSave();
    expect(wyrdBanner(s)).toMatchObject({
      locked: true,
      lockText: 'Earn a torc in Kingsburh',
      map: null,
      depthText: '',
    });
    for (const id of SHIRE_IDS) s.progress.shires[id].torc = 1;
    const open = wyrdBanner(s);
    // Open, and no land ruled yet: the "?" thumbnail.
    expect(open).toMatchObject({ locked: false, lockText: '', map: null, depthText: 'WYRD 1' });
    expect(drawable(open.line)).toBe(true);
  });

  it('the Wyrdmark banner shows the last land ruled', () => {
    const b = wyrdBanner(debugSave('all'));
    const def = generateWyrdmark(271828, 4);
    expect(b).toMatchObject({ locked: false, depthText: 'WYRD 4', map: def.map });
    expect(b.line).toBe(`${def.name} 271828`);
  });
});

describe('heirlooms', () => {
  const withPoints = (torcs: number[]) => {
    const s = createDefaultSave();
    torcs.forEach((t, i) => {
      s.progress.shires[SHIRE_IDS[i]!].torc = t as 0 | 1 | 2 | 3;
    });
    return heirloomList(s);
  };

  it('none owned on a fresh save, each saying what it wants', () => {
    const l = heirloomList(debugSave('fresh'));
    expect(l.pointsText).toBe('0 TORC POINTS');
    expect(l.rows.map((r) => r.status)).toEqual([
      'AT 2 TORCS',
      'AT 4 TORCS',
      'AT 7 TORCS',
      'AT 10 TORCS',
      'AT 13 TORCS',
      'AT 16 TORCS',
      'AT 19 TORCS',
      'AT 22 TORCS',
      'AT 25 TORCS',
      'AT 28 TORCS',
    ]);
    expect(l.rows.some((r) => r.owned || r.taken)).toBe(false);
    expect(l).toMatchObject({ slots: 3, taken: 0, takenText: 'TAKEN 0/3' });
  });

  it('owned by torc points', () => {
    expect(withPoints([1]).pointsText).toBe('1 TORC POINT');
    expect(
      withPoints([2])
        .rows.filter((r) => r.owned)
        .map((r) => r.id),
    ).toEqual(['seedcorn']);
    const seven = withPoints([3, 3, 1]);
    expect(seven.rows.filter((r) => r.owned).map((r) => r.id)).toEqual([
      'seedcorn',
      'oldsword',
      'bell',
    ]);
    expect(seven.rows[3]).toMatchObject({ owned: false, taken: false, status: 'AT 10 TORCS' });
  });

  it('the loadout: taken, owned but left behind, and not yet owned', () => {
    const s = createDefaultSave();
    // 13 torc points: five owned, three slots.
    [3, 3, 3, 3, 1].forEach((t, i) => {
      s.progress.shires[SHIRE_IDS[i]!].torc = t as 0 | 1 | 2 | 3;
    });
    s.progress.heirloomsTaken = ['oldsword', 'writ', 'anvil'];
    const l = heirloomList(s);
    expect(l).toMatchObject({ points: 13, slots: 3, taken: 3, takenText: 'TAKEN 3/3' });
    expect(l.rows.slice(0, 6).map((r) => r.status)).toEqual([
      'OWNED',
      'TAKEN',
      'OWNED',
      'TAKEN',
      'TAKEN',
      'AT 16 TORCS',
    ]);
    expect(l.rows[1]).toMatchObject({ owned: true, taken: true });
    expect(l.rows[0]).toMatchObject({ owned: true, taken: false });
  });

  it('more slots at 15 and 25 torc points', () => {
    expect(withPoints([3, 3, 3, 3, 3]).takenText).toBe('TAKEN 0/4');
    expect(withPoints([3, 3, 3, 3, 3, 3, 3, 3, 1]).slots).toBe(5);
  });

  it('save=all owns all ten and carries five; every gift fits one line', () => {
    const l = heirloomList(debugSave('all'));
    expect(l.points).toBe(30);
    expect(l.rows).toHaveLength(10);
    expect(l.rows.every((r) => r.owned && r.gift.length === 1)).toBe(true);
    expect(l.takenText).toBe('TAKEN 5/5');
    expect(l.rows.filter((r) => r.taken).map((r) => r.id)).toEqual([
      'oldsword',
      'writ',
      'moothorn',
      'linden',
      'crown',
    ]);
  });
});

describe('loadout taps', () => {
  beforeEach(() => {
    resetSaveForTests();
    useMemorySave(debugSave('all'));
  });

  it('leaves one behind, takes another, and refuses a sixth', () => {
    expect(toggleHeirloom('seedcorn')).toBe(false);
    expect(heirloomList(getSave()).takenText).toBe('TAKEN 5/5');
    expect(toggleHeirloom('crown')).toBe(true);
    expect(heirloomList(getSave()).rows[9]).toMatchObject({ taken: false, status: 'OWNED' });
    expect(toggleHeirloom('seedcorn')).toBe(true);
    const l = heirloomList(getSave());
    expect(l.rows[0]?.status).toBe('TAKEN');
    expect(l.takenText).toBe('TAKEN 5/5');
  });

  it('refuses one not yet owned', () => {
    useMemorySave(debugSave('fresh'));
    expect(toggleHeirloom('seedcorn')).toBe(false);
    expect(heirloomList(getSave()).taken).toBe(0);
  });
});

describe('the Wyrdmark screen', () => {
  const all = debugSave('all');

  it('opens on the last land ruled, at its depth', () => {
    expect(wyrdDialStart(all, 0.5)).toEqual({ seed: 271828, depth: 4 });
  });

  it('opens on a random land at the deepest depth when none was ruled', () => {
    const s = createDefaultSave();
    expect(wyrdDialStart(s, 0.5)).toEqual({ seed: 500000, depth: 1 });
    s.progress.wyrd.depth = 3;
    expect(wyrdDialStart(s, 0)).toEqual({ seed: 0, depth: 3 });
  });

  it('typed digits shift in from the right behind leading zeros', () => {
    let d = { seed: 0, depth: 2 };
    const shown: string[] = [];
    for (const digit of [4, 2, 1, 7]) {
      d = wyrdType(d, digit);
      shown.push(wyrdView(all, d).seed);
    }
    expect(shown).toEqual(['000004', '000042', '000421', '004217']);
    expect(d).toEqual({ seed: 4217, depth: 2 });
  });

  it('a seventh digit pushes the first one off', () => {
    expect(wyrdType({ seed: 271828, depth: 1 }, 5).seed).toBe(718285);
    // Six digits typed over anything leave exactly those six.
    let d = { seed: 999999, depth: 1 };
    for (const digit of [0, 0, 4, 2, 1, 7]) d = wyrdType(d, digit);
    expect(d.seed).toBe(4217);
  });

  it('ignores what is not a digit', () => {
    const d = { seed: 12, depth: 1 };
    expect(wyrdType(d, 10)).toBe(d);
    expect(wyrdType(d, -1)).toBe(d);
    expect(wyrdType(d, 1.5)).toBe(d);
  });

  it('backspace drops the last digit, down to 000000', () => {
    let d = { seed: 4217, depth: 3 };
    d = wyrdBackspace(d);
    expect(wyrdView(all, d).seed).toBe('000421');
    for (let i = 0; i < 5; i++) d = wyrdBackspace(d);
    expect(d).toEqual({ seed: 0, depth: 3 });
  });

  it('the die rolls any seed and keeps the depth', () => {
    expect(wyrdRoll({ seed: 1, depth: 3 }, 0.123456)).toEqual({ seed: 123456, depth: 3 });
    expect(wyrdRoll({ seed: 1, depth: 3 }, 0.9999999).seed).toBe(999999);
    expect(wyrdRoll({ seed: 1, depth: 3 }, 0).seed).toBe(0);
  });

  it('depth stays within 1 and the deepest opened', () => {
    let d = { seed: 4217, depth: 3 };
    d = wyrdDeeper(d, 1, all);
    expect(d.depth).toBe(4);
    expect(wyrdDeeper(d, 1, all).depth).toBe(4);
    expect(wyrdDeeper({ seed: 1, depth: 1 }, -1, all).depth).toBe(1);
    expect(wyrdDeeper({ seed: 1, depth: 1 }, 1, createDefaultSave()).depth).toBe(1);
    expect(wyrdDeeper(d, 1, all).seed).toBe(4217);
  });

  it('the view says what the seed makes and whether depth can move', () => {
    const def = generateWyrdmark(4217, 3);
    const v = wyrdView(all, { seed: 4217, depth: 3 });
    expect(v).toMatchObject({
      seed: '004217',
      depthText: 'WYRD 3',
      hasShallower: true,
      hasDeeper: true,
      best: 'BEST 1,930',
      name: def.name,
      years: '7 YEARS',
      map: def.map,
    });
    expect(v.goals).toEqual(def.charter.map((g) => g.text));
    expect(v.goals).toHaveLength(3);
    expect(v.terror).not.toBe('');
    expect(wyrdView(all, { seed: 4217, depth: 4 }).hasDeeper).toBe(false);
    expect(wyrdView(all, { seed: 4217, depth: 1 }).hasShallower).toBe(false);
  });

  it('a depth deeper than opened shows as the deepest', () => {
    const v = wyrdView(createDefaultSave(), { seed: 7, depth: 9 });
    expect(v).toMatchObject({ depthText: 'WYRD 1', best: 'Not yet ruled', recent: [] });
  });

  it('the depth changes the charter but not the land', () => {
    const one = wyrdView(all, { seed: 4217, depth: 1 });
    const four = wyrdView(all, { seed: 4217, depth: 4 });
    expect(four.map).toEqual(one.map);
    expect(four.name).toBe(one.name);
    expect(four.goals).not.toEqual(one.goals);
  });

  it('lists the newest seeds, marks the one dialled, and loads a tapped row', () => {
    const v = wyrdView(all, { seed: 4217, depth: 3 });
    expect(v.recent).toHaveLength(WYRD_ROWS);
    expect(v.recent[1]).toEqual({
      seed: '004217',
      depth: 'WYRD 3',
      renown: '1,930',
      torc: 2,
      current: true,
    });
    expect(v.recent.filter((r) => r.current)).toHaveLength(1);
    expect(wyrdLoad(all, 3)).toEqual({ seed: 4217, depth: 2 });
    expect(wyrdLoad(all, WYRD_ROWS)).toBeNull();
    expect(wyrdLoad(createDefaultSave(), 0)).toBeNull();
  });

  it('everything it writes can be drawn, for a spread of seeds', () => {
    for (let seed = 0; seed < 1_000_000; seed += 37_037) {
      const v = wyrdView(all, { seed, depth: 1 + (seed % 4) });
      for (const s of [v.name.toUpperCase(), v.terror, v.years, v.best, ...v.goals]) {
        expect(drawable(s), s).toBe(true);
      }
      // Beside the thumbnail there is room for about 26 characters.
      for (const g of v.goals) expect(g.length, g).toBeLessThanOrEqual(26);
    }
  });
});

describe('launching a reign', () => {
  const none = { seed: null, shire: null, wyrd: null, depth: null };

  it('a Wyrdmark launch plays the land on its own world seed', () => {
    expect(resolveLaunch({ shire: 'wyrdmark', wyrdSeed: 4217, depth: 3, seed: 'x' }, none)).toEqual(
      {
        seed: wyrdRunSeed(4217, 3),
        shire: 'wyrdmark',
        wyrdSeed: 4217,
        depth: 3,
        startT: undefined,
      },
    );
  });

  it('RULE AGAIN and RESTART data resolve to the same reign', () => {
    const first = resolveLaunch({ shire: 'wyrdmark', wyrdSeed: 4217, depth: 3 }, none);
    const again = resolveLaunch(
      { seed: undefined, shire: first.shire, wyrdSeed: first.wyrdSeed, depth: first.depth },
      none,
    );
    expect(again).toEqual(first);
  });

  it('?wyrd= and ?depth= start a Wyrdmark reign when no shire is asked for', () => {
    const f = { seed: 'abc', shire: 'saltmere' as const, wyrd: 42, depth: 2 };
    expect(resolveLaunch({ startT: 90 }, f)).toMatchObject({
      seed: 'wyrd-000042-2',
      shire: 'wyrdmark',
      wyrdSeed: 42,
      depth: 2,
      startT: 90,
    });
    expect(resolveLaunch({}, { ...none, wyrd: 42 }).depth).toBe(1);
    // A banner tapped on the shire map is still that shire.
    expect(resolveLaunch({ shire: 'meadowham', seed: 's' }, f)).toEqual({
      seed: 's',
      shire: 'meadowham',
      startT: undefined,
    });
  });

  it('a scripted launch keeps its seed, or takes the flag, or the moment seed', () => {
    expect(resolveLaunch({ shire: 'saltmere' }, { ...none, seed: 'abc' }).seed).toBe('abc');
    expect(resolveLaunch({ startT: 30 }, { ...none, shire: 'saltmere' })).toEqual({
      seed: 'moment',
      shire: 'saltmere',
      startT: 30,
    });
    expect(resolveLaunch({}, none).seed).not.toBe('');
  });

  const summaryOf = (shire: 'wyrdmark' | 'meadowham') => ({
    shire,
    shireName: 'x',
    victory: true,
    cause: 'yule' as const,
    renown: 900,
    goals: [{ text: 'g', met: true }],
    goalsMet: 1,
    goldRenown: 1800,
    terrorSlain: false,
    folk: 30,
    lairsCleared: 0,
    parts: [],
  });

  it('the report carries the seed and depth of a Wyrdmark reign only', () => {
    expect(reignReport(summaryOf('wyrdmark'), [], 4217, 3)).toMatchObject({ seed: 4217, depth: 3 });
    const plain = reignReport(summaryOf('meadowham'), [], 4217, 3);
    expect('seed' in plain || 'depth' in plain).toBe(false);
  });

  it('a recorded Wyrdmark reign shows on the screen under its seed', () => {
    resetSaveForTests();
    useMemorySave(debugSave('all'));
    const res = recordReign(reignReport(summaryOf('wyrdmark'), [], 31337, 2));
    expect(res.unlockedDepth).toBeNull();
    const v = wyrdView(getSave(), wyrdDialStart(getSave(), 0));
    expect(v.seed).toBe('031337');
    expect(v.depthText).toBe('WYRD 2');
    expect(v.recent[0]).toMatchObject({ seed: '031337', depth: 'WYRD 2', renown: '900' });
  });
});

describe('records paging', () => {
  const hero = (i: number): HeroRecord => ({
    name: `Hild ${i}`,
    kind: i % 2 ? 'hunter' : 'huscarl',
    shire: 'saltmere',
    kills: i,
    year: 3,
  });
  const many = Array.from({ length: 19 }, (_, i) => hero(i));

  it('no records: the empty lines, one page, no paging', () => {
    const p = recordsPage([], 0);
    expect(p.empty).toEqual(['No names yet.', 'Level a hero to three.']);
    expect(p).toMatchObject({ rows: [], pages: 1, hasPrev: false, hasNext: false, label: '' });
  });

  it('formats a row', () => {
    const p = recordsPage([hero(1), hero(7)], 0);
    expect(p.rows[0]).toEqual({
      name: 'Hild 1',
      kills: '1 kill',
      detail: 'Hunter of Saltmere, year 3',
    });
    expect(p.rows[1]?.kills).toBe('7 kills');
    expect(p.label).toBe('');
  });

  it('pages through 19 records eight at a time', () => {
    const first = recordsPage(many, 0);
    expect(first.rows).toHaveLength(RECORDS_PER_PAGE);
    expect(first).toMatchObject({ pages: 3, hasPrev: false, hasNext: true, label: '1 / 3' });
    const last = recordsPage(many, 2);
    expect(last.rows.map((r) => r.name)).toEqual(['Hild 16', 'Hild 17', 'Hild 18']);
    expect(last).toMatchObject({ hasPrev: true, hasNext: false, label: '3 / 3' });
  });

  it('clamps a page out of range', () => {
    expect(recordsPage(many, 9).page).toBe(2);
    expect(recordsPage(many, -1).page).toBe(0);
  });

  it('a full hall of 30 is four pages', () => {
    expect(
      recordsPage(
        Array.from({ length: 30 }, (_, i) => hero(i)),
        0,
      ).pages,
    ).toBe(4);
  });
});

describe('judgement', () => {
  const reign = (cause: EndCause, met: boolean[]): JudgedReign => ({
    shire: 'meadowham',
    cause,
    renown: 700,
    goals: met.map((m, i) => ({ text: `goal ${i}`, met: m })),
  });
  const result = (r: Partial<ReignResult>): ReignResult => ({
    torc: 0,
    renown: 700,
    bestRenown: 900,
    prevTorc: 0,
    newBest: false,
    torcPoints: 0,
    newHeirlooms: [],
    unlockedShire: null,
    unlockedDepth: null,
    ...r,
  });

  it('defeat: the hall burned, no torc, nothing unlocked', () => {
    const j = judgement(reign('hallBurned', [true, false]), result({}));
    expect(j).toMatchObject({
      shire: 'Meadowham',
      headline: 'THE HALL BURNED',
      won: false,
      torc: 0,
      torcName: 'NO TORC',
      newBest: false,
      unlocks: [],
    });
    expect(j.goals.map((g) => g.met)).toEqual([true, false]);
    expect(j.line.join(' ')).toBe('A hall is easier kept than rebuilt.');
  });

  it('defeat: the folk are gone, with a line of its own', () => {
    const j = judgement(reign('abandoned', [false]), result({}), 1);
    expect(j.headline).toBe('THE FOLK ARE GONE');
    expect(j.line.join(' ')).toBe('Even the dogs left. Think on that.');
  });

  it('bronze that opens a shire', () => {
    const j = judgement(
      reign('yule', [true, false]),
      result({ torc: 1, unlockedShire: 'barrowdown', newBest: true }),
    );
    expect(j).toMatchObject({ headline: 'THE HALL STANDS', won: true, torc: 1, newBest: true });
    expect(j.torcName).toBe('BRONZE TORC');
    expect(j.unlocks).toEqual([{ icon: 'icon_tick', label: 'NEW SHIRE', name: 'Barrowdown' }]);
    expect(j.line.join(' ')).toBe('The hall stands. That is something.');
  });

  it('silver with nothing new is not a new best', () => {
    const j = judgement(reign('yule', [true, true]), result({ torc: 2, prevTorc: 3 }), 2);
    expect(j).toMatchObject({
      torcName: 'SILVER TORC',
      newBest: false,
      unlocks: [],
      bestRenown: 900,
    });
    expect(j.line.join(' ')).toBe('A sound reeve. I shall say so.');
  });

  it('a better torc is a new best even without more renown', () => {
    expect(judgement(reign('yule', [true]), result({ torc: 2, prevTorc: 1 })).newBest).toBe(true);
  });

  it('gold with two heirlooms and a shire', () => {
    const j = judgement(
      reign('yule', [true, true]),
      result({ torc: 3, newHeirlooms: ['seedcorn', 'oldsword'], unlockedShire: 'barrowdown' }),
    );
    expect(j.torcName).toBe('GOLD TORC');
    expect(j.unlocks.map((u) => `${u.label}: ${u.name}`)).toEqual([
      'HEIRLOOM: Seed-corn',
      'HEIRLOOM: The Old Sword',
      'NEW SHIRE: Barrowdown',
    ]);
    expect(j.unlocks[0]?.icon).toBe('icon_heirloom_seedcorn');
  });

  it('renown terms come through in order, oaths and errands among them', () => {
    const j = judgement(
      {
        ...reign('yule', [true]),
        parts: [
          { label: 'Folk', amount: 1240 },
          { label: 'Oaths', amount: -45 },
          { label: 'Errands', amount: 240 },
        ],
      },
      result({ torc: 1 }),
    );
    expect(j.parts).toEqual([
      { label: 'Folk', amount: '1,240', bad: false },
      { label: 'Oaths', amount: '-45', bad: true },
      { label: 'Errands', amount: '240', bad: false },
    ]);
    expect(j.seedLine).toBe('');
    expect(judgement(reign('yule', [true]), result({})).parts).toEqual([]);
  });

  it('a Wyrdmark reign: the generated name, the seed and depth, and the depth it opened', () => {
    const def = generateWyrdmark(4217, 3);
    const j = judgement(
      {
        shire: 'wyrdmark',
        shireName: def.name,
        cause: 'yule',
        renown: 1930,
        goals: def.charter.map((g) => ({ text: g.text, met: true })),
        seed: 4217,
        depth: 3,
      },
      result({ torc: 2, unlockedDepth: 4, newBest: true }),
    );
    expect(j.shire).toBe(def.name);
    expect(j.seedLine).toBe('SEED 004217, WYRD 3');
    expect(drawable(j.seedLine)).toBe(true);
    expect(j.unlocks).toEqual([{ icon: 'icon_tick', label: 'WYRD 4 OPENED', name: '' }]);
    expect(j.torcName).toBe('SILVER TORC');
  });

  it('a Wyrdmark reign that opens nothing shows the seed and no unlock', () => {
    const j = judgement(
      { shire: 'wyrdmark', cause: 'hallBurned', renown: 300, goals: [], seed: 7, depth: 1 },
      result({}),
    );
    expect(j.shire).toBe('Wyrdmark');
    expect(j.seedLine).toBe('SEED 000007, WYRD 1');
    expect(j.unlocks).toEqual([]);
  });

  it('a scripted reign never shows a seed', () => {
    expect(judgement({ ...reign('yule', []), seed: 5, depth: 2 }, result({})).seedLine).toBe('');
  });

  it("every line of the king's fits the panel in one row", () => {
    for (const cause of ['yule', 'hallBurned', 'abandoned'] as const) {
      for (const torc of [1, 2, 3] as const) {
        for (let pick = 0; pick < 3; pick++) {
          const j = judgement(reign(cause, []), result({ torc }), pick);
          expect(j.line).toHaveLength(1);
        }
      }
    }
  });
});

describe('RESET PROGRESS', () => {
  beforeEach(() => {
    resetSaveForTests();
    useMemorySave(debugSave('all'));
  });

  it('erases torcs, the loadout, the Wyrdmark and records, and keeps the settings', async () => {
    updateSettings({ musicVolume: 0.2, haptics: false });
    await resetProgress();
    expect(shireRows(getSave()).map((r) => r.locked)).toEqual(LOCKS_FRESH);
    expect(heirloomList(getSave())).toMatchObject({ points: 0, taken: 0 });
    expect(wyrdBanner(getSave()).locked).toBe(true);
    expect(wyrdView(getSave(), { seed: 1, depth: 4 })).toMatchObject({
      depthText: 'WYRD 1',
      recent: [],
    });
    expect(recordsPage(getSave().progress.records, 0).rows).toEqual([]);
    expect(getSettings()).toMatchObject({ musicVolume: 0.2, haptics: false });
  });

  it('a reign after it shows on the map', async () => {
    await resetProgress();
    const res = recordReign({
      shire: 'meadowham',
      victory: true,
      renown: 420,
      goalsMet: 1,
      goals: 2,
      goldRenown: 700,
      heroes: [],
    });
    expect(res.unlockedShire).toBe('barrowdown');
    const rows = shireRows(getSave());
    expect(rows[0]).toMatchObject({ torc: 1, best: 'RENOWN 420' });
    expect(rows[1]?.locked).toBe(false);
  });
});

describe('settings', () => {
  it('has no stick slider: there is no stick', () => {
    expect(SLIDERS.map((s) => s.key)).toEqual(['musicVolume', 'sfxVolume']);
  });
});
