import { afterEach, describe, expect, it } from 'vitest';
import { WYRD } from '../content/wyrd';
import { HEIRLOOM_IDS, SHIRE_IDS } from '../sim/types';
import {
  createDefaultSave,
  DEFAULT_SETTINGS,
  getSave,
  getSettings,
  heirloomSlots,
  heirloomsOwned,
  heirloomsTaken,
  hintSeen,
  markHint,
  MAX_RECORDS,
  onSaveChange,
  recordReign,
  resetProgress,
  resetSave,
  resetSaveForTests,
  shireUnlocked,
  toggleHeirloom,
  torcPoints,
  updateSettings,
  useMemorySave,
  wyrdBest,
  wyrdDepth,
  wyrdRecent,
  type HeroRecord,
  type ReignReport,
  type SaveData,
  type Torc,
} from './index';

afterEach(() => resetSaveForTests());

function hero(name: string, kills = 5): HeroRecord {
  return { name, kind: 'hunter', shire: 'meadowham', kills, year: 3 };
}

/** A gold reign in Meadowham unless overridden. */
function reign(over: Partial<ReignReport> = {}): ReignReport {
  return {
    shire: 'meadowham',
    victory: true,
    renown: 800,
    goalsMet: 3,
    goals: 3,
    goldRenown: 700,
    heroes: [],
    ...over,
  };
}

/** A Wyrdmark reign: silver at depth 1 on seed 4217 unless overridden. */
function wyrd(over: Partial<ReignReport> = {}): ReignReport {
  return reign({ shire: 'wyrdmark', renown: 900, goldRenown: 1800, seed: 4217, depth: 1, ...over });
}

/** A save with the given best torcs, in `SHIRE_IDS` order. */
function withTorcs(...torcs: Torc[]): SaveData {
  const s = createDefaultSave();
  torcs.forEach((torc, i) => {
    const id = SHIRE_IDS[i];
    if (id) s.progress.shires[id].torc = torc;
  });
  return s;
}

describe('save API', () => {
  it('starts on defaults and never throws before boot', () => {
    expect(getSave()).toEqual(createDefaultSave());
  });

  it('updateSettings merges and repairs', () => {
    updateSettings({ musicVolume: 5, haptics: false });
    expect(getSettings().musicVolume).toBe(1);
    expect(getSettings().haptics).toBe(false);
  });

  it('notifies listeners across a memory-save swap', () => {
    const seen: number[] = [];
    onSaveChange((s) => seen.push(s.stats.reigns));
    const crafted = createDefaultSave();
    crafted.stats.reigns = 9;
    useMemorySave(crafted);
    recordReign(reign());
    expect(seen).toEqual([9, 10]);
  });
});

describe('recordReign', () => {
  it('returns what the judgement screen needs for a first gold', () => {
    expect(recordReign(reign({ renown: 812.7 }))).toEqual({
      torc: 3,
      renown: 812,
      bestRenown: 812,
      prevTorc: 0,
      newBest: true,
      torcPoints: 3,
      newHeirlooms: ['seedcorn'],
      unlockedShire: 'barrowdown',
      unlockedDepth: null,
    });
    expect(getSave().progress.shires.meadowham).toEqual({ torc: 3, renown: 812, reigns: 1 });
    expect(heirloomsTaken(getSave())).toEqual(['seedcorn']);
    expect(getSave().stats.reigns).toBe(1);
  });

  it('a defeat saves renown but no torc, and opens nothing', () => {
    const r = recordReign(reign({ victory: false, renown: 950 }));
    expect(r).toMatchObject({ torc: 0, bestRenown: 950, newBest: true, torcPoints: 0 });
    expect(r.newHeirlooms).toEqual([]);
    expect(r.unlockedShire).toBeNull();
    expect(getSave().progress.shires.meadowham).toEqual({ torc: 0, renown: 950, reigns: 1 });
    expect(shireUnlocked(getSave(), 'barrowdown')).toBe(false);
  });

  it('keeps the best torc and the best renown', () => {
    recordReign(reign({ renown: 800 }));
    const worse = recordReign(reign({ renown: 300, goalsMet: 1 }));
    expect(worse).toMatchObject({
      torc: 1,
      renown: 300,
      bestRenown: 800,
      prevTorc: 3,
      newBest: false,
      torcPoints: 3,
      newHeirlooms: [],
      unlockedShire: null,
    });
    expect(getSave().progress.shires.meadowham).toEqual({ torc: 3, renown: 800, reigns: 2 });
    // Renown and torc are best-of separately: a rich defeat doesn't cost the torc.
    recordReign(reign({ victory: false, renown: 990 }));
    expect(getSave().progress.shires.meadowham).toEqual({ torc: 3, renown: 990, reigns: 3 });
  });

  it('reports a shire as unlocked only the first time', () => {
    expect(recordReign(reign({ goalsMet: 0 })).unlockedShire).toBe('barrowdown');
    expect(recordReign(reign()).unlockedShire).toBeNull();
    expect(recordReign(reign({ shire: 'wyrmfell' })).unlockedShire).toBe('fenwick');
    expect(recordReign(reign({ shire: 'kingsburh' })).unlockedShire).toBeNull();
  });

  it('reports each heirloom once, as the points pass 2, 4, 7 … 28', () => {
    const got = SHIRE_IDS.map((shire) => recordReign(reign({ shire })).newHeirlooms);
    expect(got).toEqual([
      ['seedcorn'],
      ['oldsword'],
      ['bell'],
      ['writ'],
      ['anvil'],
      ['ledger'],
      ['moothorn'],
      ['linden'],
      ['harp'],
      ['crown'],
    ]);
    expect(recordReign(reign()).newHeirlooms).toEqual([]);
    expect(heirloomsOwned(getSave())).toEqual([...HEIRLOOM_IDS]);
    expect(torcPoints(getSave())).toBe(30);
  });

  it('takes a new heirloom while a slot is free, and not after', () => {
    const taken = SHIRE_IDS.map((shire) => {
      recordReign(reign({ shire }));
      return heirloomsTaken(getSave());
    });
    // Three slots fill at 9 points; the fourth heirloom (12 points) has nowhere to go.
    expect(taken[2]).toEqual(['seedcorn', 'oldsword', 'bell']);
    expect(taken[3]).toEqual(['seedcorn', 'oldsword', 'bell']);
    // 15 points: a fourth slot opens with the anvil, which takes it.
    expect(taken[4]).toEqual(['seedcorn', 'oldsword', 'bell', 'anvil']);
    expect(taken[7]).toEqual(['seedcorn', 'oldsword', 'bell', 'anvil']);
    // 27 points: the fifth slot (25) and the harp arrive together.
    expect(taken[8]).toEqual(['seedcorn', 'oldsword', 'bell', 'anvil', 'harp']);
    expect(taken[9]).toEqual(['seedcorn', 'oldsword', 'bell', 'anvil', 'harp']);
  });

  it('a new heirloom never pushes out one the player chose', () => {
    const save = withTorcs(3, 3, 3, 3, 3);
    save.progress.heirloomsTaken = ['bell', 'writ', 'anvil'];
    useMemorySave(save);
    // 18 points: the ledger unlocks into the one free slot (four at 15).
    expect(recordReign(reign({ shire: 'fenwick' })).newHeirlooms).toEqual(['ledger']);
    expect(heirloomsTaken(getSave())).toEqual(['bell', 'writ', 'anvil', 'ledger']);
    expect(recordReign(reign({ shire: 'holloway' })).newHeirlooms).toEqual(['moothorn']);
    expect(heirloomsTaken(getSave())).toEqual(['bell', 'writ', 'anvil', 'ledger']);
  });

  it('can unlock two heirlooms at once', () => {
    const save = createDefaultSave();
    save.progress.shires.barrowdown.torc = 1;
    useMemorySave(save);
    // 1 → 4 points passes both 2 and 4.
    expect(recordReign(reign()).newHeirlooms).toEqual(['seedcorn', 'oldsword']);
  });

  it('puts new heroes first and caps the hall of records at 30', () => {
    recordReign(reign({ heroes: [hero('Old One'), hero('Old Two')] }));
    recordReign(reign({ heroes: [hero('New One'), hero('New Two')] }));
    expect(getSave().progress.records.map((r) => r.name)).toEqual([
      'New One',
      'New Two',
      'Old One',
      'Old Two',
    ]);
    for (let i = 0; i < 10; i++)
      recordReign(reign({ heroes: [hero(`A${i}`), hero(`B${i}`), hero(`C${i}`)] }));
    const names = getSave().progress.records.map((r) => r.name);
    expect(names).toHaveLength(MAX_RECORDS);
    expect(names.slice(0, 3)).toEqual(['A9', 'B9', 'C9']);
    expect(names).not.toContain('Old One');
  });

  it('repairs a bad report rather than saving it', () => {
    const bad = { ...hero('Fyrdman'), kind: 'fyrd' } as unknown as HeroRecord;
    const r = recordReign(reign({ renown: NaN, heroes: [bad, hero('Hild', -4)] }));
    expect(r.renown).toBe(0);
    expect(r.torc).toBe(2);
    expect(getSave().progress.records).toEqual([{ ...hero('Hild'), kills: 0 }]);
  });
});

describe('the loadout', () => {
  it('takes and leaves owned heirlooms within the slots', () => {
    const save = withTorcs(3, 3, 3, 1);
    useMemorySave(save);
    expect(heirloomSlots(getSave())).toBe(3);
    expect(heirloomsTaken(getSave())).toEqual([]);
    expect(toggleHeirloom('writ')).toBe(true);
    expect(toggleHeirloom('seedcorn')).toBe(true);
    expect(heirloomsTaken(getSave())).toEqual(['seedcorn', 'writ']);
    expect(toggleHeirloom('bell')).toBe(true);
    // Full: a fourth is refused until one is left behind.
    expect(toggleHeirloom('oldsword')).toBe(false);
    expect(heirloomsTaken(getSave())).toEqual(['seedcorn', 'bell', 'writ']);
    expect(toggleHeirloom('seedcorn')).toBe(true);
    expect(toggleHeirloom('oldsword')).toBe(true);
    expect(heirloomsTaken(getSave())).toEqual(['oldsword', 'bell', 'writ']);
    expect(getSave().progress.heirloomsTaken).toEqual(['oldsword', 'bell', 'writ']);
  });

  it('refuses a heirloom not yet owned and writes nothing', () => {
    let writes = 0;
    onSaveChange(() => writes++);
    expect(toggleHeirloom('crown')).toBe(false);
    expect(toggleHeirloom('seedcorn')).toBe(false);
    expect(writes).toBe(0);
    expect(heirloomsTaken(getSave())).toEqual([]);
  });

  it('an emptied loadout stays empty', () => {
    recordReign(reign());
    expect(toggleHeirloom('seedcorn')).toBe(true);
    expect(heirloomsTaken(getSave())).toEqual([]);
    // A reign that unlocks nothing new doesn't put it back.
    recordReign(reign());
    expect(heirloomsTaken(getSave())).toEqual([]);
  });
});

describe('the Wyrdmark ladder', () => {
  it('a silver torc at the deepest depth opens the next', () => {
    expect(recordReign(wyrd())).toEqual({
      torc: 2,
      renown: 900,
      bestRenown: 900,
      prevTorc: 0,
      newBest: true,
      torcPoints: 0,
      newHeirlooms: [],
      unlockedShire: null,
      unlockedDepth: 2,
    });
    expect(wyrdDepth(getSave())).toBe(2);
    // Again at depth 1: nothing new to open.
    expect(recordReign(wyrd({ renown: 2000 })).unlockedDepth).toBeNull();
    expect(wyrdDepth(getSave())).toBe(2);
    expect(recordReign(wyrd({ depth: 2, renown: 2000, goldRenown: 1950 }))).toMatchObject({
      torc: 3,
      unlockedDepth: 3,
    });
    expect(wyrdDepth(getSave())).toBe(3);
  });

  it('bronze or a defeat opens nothing', () => {
    expect(recordReign(wyrd({ goalsMet: 2 }))).toMatchObject({ torc: 1, unlockedDepth: null });
    expect(recordReign(wyrd({ victory: false }))).toMatchObject({ torc: 0, unlockedDepth: null });
    expect(wyrdDepth(getSave())).toBe(1);
  });

  it('gives no torc points, heirlooms or shires, but counts the reign and its heroes', () => {
    const r = recordReign(wyrd({ renown: 5000, heroes: [{ ...hero('Hild'), shire: 'wyrdmark' }] }));
    expect(r).toMatchObject({ torc: 3, torcPoints: 0, newHeirlooms: [], unlockedShire: null });
    expect(torcPoints(getSave())).toBe(0);
    expect(heirloomsOwned(getSave())).toEqual([]);
    expect(getSave().progress.shires).toEqual(createDefaultSave().progress.shires);
    expect(getSave().stats.reigns).toBe(1);
    expect(getSave().progress.records).toEqual([{ ...hero('Hild'), shire: 'wyrdmark' }]);
  });

  it('keeps the best renown at each depth', () => {
    recordReign(wyrd({ renown: 900 }));
    expect(recordReign(wyrd({ renown: 700, seed: 5 }))).toMatchObject({
      bestRenown: 900,
      newBest: false,
    });
    expect(recordReign(wyrd({ renown: 400, depth: 2 }))).toMatchObject({
      bestRenown: 400,
      newBest: true,
    });
    expect(recordReign(wyrd({ renown: 1200.9, victory: false }))).toMatchObject({
      bestRenown: 1200,
      newBest: true,
    });
    expect(getSave().progress.wyrd.best).toEqual({ '1': 1200, '2': 400 });
    expect(wyrdBest(getSave(), 1)).toBe(1200);
    expect(wyrdBest(getSave(), 3)).toBe(0);
  });

  it('lists the last seeds newest first, one line per seed and depth, capped', () => {
    recordReign(wyrd({ seed: 1, renown: 900 }));
    recordReign(wyrd({ seed: 2, renown: 800, goalsMet: 0 }));
    recordReign(wyrd({ seed: 1, depth: 2, renown: 300, victory: false }));
    expect(wyrdRecent(getSave())).toEqual([
      { seed: 1, depth: 2, renown: 300, torc: 0 },
      { seed: 2, depth: 1, renown: 800, torc: 1 },
      { seed: 1, depth: 1, renown: 900, torc: 2 },
    ]);
    // The same seed and depth again moves to the front and keeps its best renown and torc.
    expect(recordReign(wyrd({ seed: 1, renown: 500, victory: false })).prevTorc).toBe(2);
    expect(wyrdRecent(getSave())).toEqual([
      { seed: 1, depth: 1, renown: 900, torc: 2 },
      { seed: 1, depth: 2, renown: 300, torc: 0 },
      { seed: 2, depth: 1, renown: 800, torc: 1 },
    ]);
    for (let seed = 100; seed < 100 + WYRD.recent; seed++) recordReign(wyrd({ seed }));
    const recent = wyrdRecent(getSave());
    expect(recent).toHaveLength(WYRD.recent);
    expect(recent[0]?.seed).toBe(100 + WYRD.recent - 1);
    expect(recent.some((e) => e.seed === 1)).toBe(false);
  });

  it('repairs a bad seed or depth rather than saving it', () => {
    // Depth 9 isn't open: it counts as the deepest that is.
    expect(recordReign(wyrd({ seed: 1e9, depth: 9 })).unlockedDepth).toBe(2);
    recordReign(wyrd({ seed: NaN, depth: -2, renown: NaN }));
    recordReign(reign({ shire: 'wyrdmark' }));
    expect(wyrdRecent(getSave())).toEqual([
      { seed: 0, depth: 1, renown: 800, torc: 3 },
      { seed: WYRD.seedMax, depth: 1, renown: 900, torc: 2 },
    ]);
    // What was stored survives a reload untouched.
    const stored = getSave();
    useMemorySave(stored);
    expect(getSave()).toEqual(stored);
  });
});

describe('hints', () => {
  it('marks a hint once', () => {
    let writes = 0;
    onSaveChange(() => writes++);
    expect(hintSeen('hint_tap')).toBe(false);
    markHint('hint_tap');
    markHint('hint_tap');
    markHint('');
    expect(hintSeen('hint_tap')).toBe(true);
    expect(hintSeen('hint_cot')).toBe(false);
    expect(getSave().progress.hints).toEqual(['hint_tap']);
    expect(writes).toBe(1);
  });
});

describe('reset', () => {
  it('erases torcs, renown, records, hints and stats but keeps settings', async () => {
    recordReign(reign({ heroes: [hero('Hild')] }));
    recordReign(wyrd());
    markHint('hint_tap');
    updateSettings({ sfxVolume: 0, haptics: false });
    await resetProgress();
    expect(getSave()).toEqual({
      ...createDefaultSave(),
      settings: { ...DEFAULT_SETTINGS, sfxVolume: 0, haptics: false },
    });
  });

  it('resetSave is the same thing (the Settings overlay calls it)', async () => {
    recordReign(reign());
    updateSettings({ musicVolume: 0.1 });
    await resetSave();
    expect(getSave().progress).toEqual(createDefaultSave().progress);
    expect(getSettings().musicVolume).toBe(0.1);
  });
});
