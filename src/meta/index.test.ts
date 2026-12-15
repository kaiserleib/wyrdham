import { afterEach, describe, expect, it } from 'vitest';
import { HEIRLOOM_IDS, SHIRE_IDS } from '../sim/types';
import {
  createDefaultSave,
  DEFAULT_SETTINGS,
  getSave,
  getSettings,
  heirloomsOwned,
  hintSeen,
  markHint,
  MAX_RECORDS,
  onSaveChange,
  recordReign,
  recordRun,
  resetProgress,
  resetSave,
  resetSaveForTests,
  shireUnlocked,
  updateSettings,
  useMemorySave,
  type HeroRecord,
  type ReignReport,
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
    });
    expect(getSave().progress.shires.meadowham).toEqual({ torc: 3, renown: 812, reigns: 1 });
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
    expect(recordReign(reign({ shire: 'wyrmfell' })).unlockedShire).toBeNull();
  });

  it('reports each heirloom once, as the points pass 2, 4, 7, 10, 13', () => {
    const got = SHIRE_IDS.map((shire) => recordReign(reign({ shire })).newHeirlooms);
    expect(got).toEqual([['seedcorn'], ['oldsword'], ['bell'], ['writ'], ['anvil']]);
    expect(recordReign(reign()).newHeirlooms).toEqual([]);
    expect(heirloomsOwned(getSave())).toEqual([...HEIRLOOM_IDS]);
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

describe('recordRun (scaffold shim)', () => {
  it('tracks a session best without touching the save', () => {
    expect(recordRun(120)).toEqual({ score: 120, best: 120, prevBest: 0, newBest: true });
    expect(recordRun(80)).toEqual({ score: 80, best: 120, prevBest: 120, newBest: false });
    expect(recordRun(NaN).score).toBe(0);
    expect(getSave()).toEqual(createDefaultSave());
  });

  it('starts from the best renown in the save', () => {
    recordReign(reign({ renown: 500 }));
    expect(recordRun(300)).toMatchObject({ best: 500, prevBest: 500, newBest: false });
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
    markHint('hint_tap');
    updateSettings({ sfxVolume: 0, haptics: false });
    await resetProgress();
    expect(getSave()).toEqual({
      ...createDefaultSave(),
      settings: { ...DEFAULT_SETTINGS, sfxVolume: 0, haptics: false },
    });
    expect(recordRun(0).best).toBe(0);
  });

  it('resetSave is the same thing (the Settings overlay calls it)', async () => {
    recordReign(reign());
    updateSettings({ musicVolume: 0.1 });
    await resetSave();
    expect(getSave().progress).toEqual(createDefaultSave().progress);
    expect(getSettings().musicVolume).toBe(0.1);
  });
});
