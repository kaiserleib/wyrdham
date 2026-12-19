import { beforeEach, describe, expect, it } from 'vitest';
import {
  createDefaultSave,
  getSave,
  getSettings,
  recordReign,
  resetProgress,
  resetSaveForTests,
  updateSettings,
  useMemorySave,
  type HeroRecord,
  type ReignResult,
} from '../meta';
import { SHIRE_IDS, type EndCause } from '../sim/types';
import { debugSave } from '../ui/debugSaves';
import { judgement, type JudgedReign } from '../ui/results';
import { SLIDERS } from '../ui/settings';
import { heirloomList, recordsPage, RECORDS_PER_PAGE, shireRows } from './models';

describe('shire map', () => {
  // Wave 0 of 1.1: ten shires and ten heirlooms; T29 rewrites this and removes the skip.
  it.skip('a fresh save opens only the first shire', () => {
    const rows = shireRows(debugSave('fresh'));
    expect(rows.map((r) => r.id)).toEqual([...SHIRE_IDS]);
    expect(rows.map((r) => r.locked)).toEqual([false, true, true, true, true]);
    expect(rows[0]).toMatchObject({ lockText: '', torc: 0, best: 'Not yet ruled', ruled: false });
    expect(rows[1]?.lockText).toBe('Earn a torc in Meadowham');
    expect(rows[4]?.lockText).toBe('Earn a torc in Ettinmoor');
  });

  // Wave 0 of 1.1: ten shires and ten heirlooms; T29 rewrites this and removes the skip.

  it.skip('a torc opens the next shire, and only the next', () => {
    const s = createDefaultSave();
    s.progress.shires.meadowham = { torc: 1, renown: 512, reigns: 2 };
    const rows = shireRows(s);
    expect(rows.map((r) => r.locked)).toEqual([false, false, true, true, true]);
    expect(rows[0]).toMatchObject({ torc: 1, best: 'RENOWN 512', ruled: true });
  });

  it('a lost reign shows its renown but opens nothing', () => {
    const s = createDefaultSave();
    s.progress.shires.meadowham = { torc: 0, renown: 90, reigns: 1 };
    const rows = shireRows(s);
    expect(rows[0]?.best).toBe('RENOWN 90');
    expect(rows[1]?.locked).toBe(true);
  });

  it('save=all: five gold torcs, nothing locked', () => {
    const rows = shireRows(debugSave('all'));
    expect(rows.every((r) => !r.locked && r.torc === 3)).toBe(true);
    expect(rows[0]?.best).toBe('RENOWN 1,240');
  });

  it('blurbs fit one line beside the thumbnail', () => {
    for (const r of shireRows(debugSave('fresh'))) expect(r.blurb).toHaveLength(1);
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

  // Wave 0 of 1.1: ten shires and ten heirlooms; T29 rewrites this and removes the skip.

  it.skip('none owned on a fresh save, each saying what it wants', () => {
    const l = heirloomList(debugSave('fresh'));
    expect(l.pointsText).toBe('0 TORC POINTS');
    expect(l.rows.map((r) => r.status)).toEqual([
      'AT 2 TORCS',
      'AT 4 TORCS',
      'AT 7 TORCS',
      'AT 10 TORCS',
      'AT 13 TORCS',
    ]);
    expect(l.rows.some((r) => r.owned)).toBe(false);
  });

  // Wave 0 of 1.1: ten shires and ten heirlooms; T29 rewrites this and removes the skip.

  it.skip('owned by torc points', () => {
    expect(withPoints([1]).pointsText).toBe('1 TORC POINT');
    expect(withPoints([2]).rows.map((r) => r.owned)).toEqual([true, false, false, false, false]);
    expect(withPoints([3, 3, 1]).rows.map((r) => r.owned)).toEqual([
      true,
      true,
      true,
      false,
      false,
    ]);
    expect(withPoints([3, 3, 1]).rows[2]?.status).toBe('OWNED');
  });

  // Wave 0 of 1.1: ten shires and ten heirlooms; T29 rewrites this and removes the skip.

  it.skip('save=all owns all five; gifts fit two lines', () => {
    const l = heirloomList(debugSave('all'));
    expect(l.points).toBe(15);
    expect(l.rows.every((r) => r.owned && r.gift.length <= 2)).toBe(true);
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

  // Wave 0 of 1.1: ten shires and ten heirlooms; T29 rewrites this and removes the skip.

  it.skip('erases torcs and records and keeps the settings', async () => {
    updateSettings({ musicVolume: 0.2, haptics: false });
    await resetProgress();
    expect(shireRows(getSave()).map((r) => r.locked)).toEqual([false, true, true, true, true]);
    expect(heirloomList(getSave()).points).toBe(0);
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
