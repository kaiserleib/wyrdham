import { describe, expect, it, vi } from 'vitest';
import { HEIRLOOM_IDS, SHIRE_IDS } from '../sim/types';
import {
  bestRenown,
  createDefaultSave,
  DEFAULT_SETTINGS,
  heirloomsOwned,
  MAX_RECORDS,
  normalize,
  parseSave,
  SAVE_VERSION,
  SaveFormatError,
  serializeSave,
  shireUnlocked,
  STICK_RADIUS_SCALE_MAX,
  torcFor,
  torcPoints,
  type HeroRecord,
  type SaveData,
  type Torc,
} from './schema';

const HILD: HeroRecord = {
  name: 'Hild the Bold',
  kind: 'huscarl',
  shire: 'meadowham',
  kills: 9,
  year: 3,
};

/** A save with the given best torcs, in `SHIRE_IDS` order. */
function withTorcs(...torcs: Torc[]): SaveData {
  const s = createDefaultSave();
  torcs.forEach((torc, i) => {
    const id = SHIRE_IDS[i];
    if (id) s.progress.shires[id].torc = torc;
  });
  return s;
}

describe('defaults', () => {
  it('start with default settings and no progress', () => {
    const s = createDefaultSave();
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.settings).toEqual(DEFAULT_SETTINGS);
    expect(Object.keys(s.progress.shires)).toEqual([...SHIRE_IDS]);
    for (const id of SHIRE_IDS)
      expect(s.progress.shires[id]).toEqual({ torc: 0, renown: 0, reigns: 0 });
    expect(s.progress.records).toEqual([]);
    expect(s.progress.hints).toEqual([]);
    expect(s.stats.reigns).toBe(0);
  });

  it('hands out independent objects', () => {
    const a = createDefaultSave();
    a.settings.musicVolume = 0;
    a.progress.shires.meadowham.torc = 3;
    a.progress.hints.push('hint_tap');
    const b = createDefaultSave();
    expect(b.settings.musicVolume).toBe(DEFAULT_SETTINGS.musicVolume);
    expect(b.progress.shires.meadowham.torc).toBe(0);
    expect(b.progress.hints).toEqual([]);
  });
});

describe('normalize', () => {
  it('round-trips a valid save', () => {
    const s = withTorcs(3, 1);
    s.progress.shires.meadowham.renown = 1230;
    s.progress.shires.meadowham.reigns = 4;
    s.progress.records = [HILD];
    s.progress.hints = ['hint_tap', 'hint_cot'];
    s.stats.reigns = 7;
    s.settings.haptics = false;
    expect(normalize(JSON.parse(serializeSave(s)))).toEqual(s);
  });

  it('turns anything that is not an object into defaults', () => {
    for (const v of [null, 5, 'x', [], undefined])
      expect(normalize(v)).toEqual(createDefaultSave());
  });

  it('repairs settings field by field and keeps the good ones', () => {
    const s = normalize({
      settings: { musicVolume: 7, sfxVolume: 'loud', haptics: 'yes', stickRadiusScale: 99 },
    }).settings;
    expect(s.musicVolume).toBe(1);
    expect(s.sfxVolume).toBe(DEFAULT_SETTINGS.sfxVolume);
    expect(s.haptics).toBe(DEFAULT_SETTINGS.haptics);
    expect(s.stickRadiusScale).toBe(STICK_RADIUS_SCALE_MAX);
    expect(s.stickOpacity).toBe(DEFAULT_SETTINGS.stickOpacity);
  });

  it('loads a v1 save: settings kept, the old score dropped', () => {
    const v1 = {
      version: 1,
      settings: { ...DEFAULT_SETTINGS, musicVolume: 0.2, haptics: false },
      progress: { highScore: 4200 },
      stats: { runs: 12 },
    };
    const s = parseSave(JSON.stringify(v1));
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.settings).toEqual(v1.settings);
    expect(s.progress).toEqual(createDefaultSave().progress);
    expect(s.stats).toEqual({ reigns: 0 });
    expect('highScore' in s.progress).toBe(false);
    expect('runs' in s.stats).toBe(false);
  });

  it('repairs shires field by field', () => {
    const s = normalize({
      progress: {
        shires: {
          meadowham: { torc: 9, renown: -5, reigns: 2.9 },
          barrowdown: { torc: 2.7, renown: 640.8 },
          saltmere: 'gold',
          ettinmoor: { torc: -1, renown: NaN, reigns: '3' },
          atlantis: { torc: 3, renown: 1, reigns: 1 },
        },
      },
    }).progress.shires;
    expect(s.meadowham).toEqual({ torc: 3, renown: 0, reigns: 2 });
    expect(s.barrowdown).toEqual({ torc: 2, renown: 640, reigns: 0 });
    expect(s.saltmere).toEqual({ torc: 0, renown: 0, reigns: 0 });
    expect(s.ettinmoor).toEqual({ torc: 0, renown: 0, reigns: 0 });
    expect(s.wyrmfell).toEqual({ torc: 0, renown: 0, reigns: 0 });
    expect(Object.keys(s)).toEqual([...SHIRE_IDS]);
  });

  it('survives malformed progress sections', () => {
    for (const progress of [null, 7, [], { shires: [], records: {}, hints: 'all' }])
      expect(normalize({ progress }).progress).toEqual(createDefaultSave().progress);
  });

  it('drops bad records, repairs their numbers and caps the list', () => {
    const records = normalize({
      progress: {
        records: [
          HILD,
          null,
          { ...HILD, name: '' },
          { ...HILD, name: 7 },
          { ...HILD, kind: 'fyrd' },
          { ...HILD, shire: 'atlantis' },
          { ...HILD, name: '  Osgar  ', kills: -3, year: 0, extra: 1 },
          { ...HILD, name: 'x'.repeat(200) },
        ],
      },
    }).progress.records;
    expect(records).toHaveLength(3);
    expect(records[0]).toEqual(HILD);
    expect(records[1]).toEqual({ ...HILD, name: 'Osgar', kills: 0, year: 1 });
    expect(records[2]?.name).toHaveLength(40);

    const many = Array.from({ length: 50 }, (_, i) => ({ ...HILD, kills: i }));
    const capped = normalize({ progress: { records: many } }).progress.records;
    expect(capped).toHaveLength(MAX_RECORDS);
    expect(capped[0]?.kills).toBe(0);
  });

  it('keeps hints that are distinct non-empty strings', () => {
    const hints = normalize({
      progress: { hints: ['hint_tap', 3, '', 'hint_tap', null, 'hint_cot'] },
    }).progress.hints;
    expect(hints).toEqual(['hint_tap', 'hint_cot']);
  });

  it('repairs stats', () => {
    expect(normalize({ stats: { reigns: 2.9 } }).stats).toEqual({ reigns: 2 });
    expect(normalize({ stats: { reigns: -1 } }).stats).toEqual({ reigns: 0 });
    expect(normalize({ stats: 'many' }).stats).toEqual({ reigns: 0 });
  });

  it('drops unknown fields and always writes the current version', () => {
    const s = normalize({ version: 99, extra: 1, settings: { extra: 2 } }) as unknown as Record<
      string,
      unknown
    >;
    expect(s.version).toBe(SAVE_VERSION);
    expect('extra' in s).toBe(false);
    expect('extra' in (s.settings as object)).toBe(false);
  });
});

describe('parseSave', () => {
  it('throws SaveFormatError on invalid JSON or a non-object', () => {
    expect(() => parseSave('{nope')).toThrow(SaveFormatError);
    expect(() => parseSave('[1,2]')).toThrow(SaveFormatError);
    expect(() => parseSave('null')).toThrow(SaveFormatError);
  });

  it('repairs an object with missing sections instead of throwing', () => {
    expect(parseSave('{}')).toEqual(createDefaultSave());
  });

  it('keeps what it understands from a newer version', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const s = parseSave(JSON.stringify({ version: SAVE_VERSION + 1, stats: { reigns: 50 } }));
    expect(s.stats.reigns).toBe(50);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('torcFor', () => {
  it('gives nothing for a defeat, however well it went', () => {
    expect(torcFor(false, 3, 3, 9999, 700)).toBe(0);
  });

  it('bronze for standing, silver for every goal, gold for renown on top', () => {
    expect(torcFor(true, 0, 3, 9999, 700)).toBe(1);
    expect(torcFor(true, 2, 3, 9999, 700)).toBe(1);
    expect(torcFor(true, 3, 3, 699, 700)).toBe(2);
    expect(torcFor(true, 3, 3, 700, 700)).toBe(3);
  });
});

describe('torc points, heirlooms and shires', () => {
  it('sums the best torcs', () => {
    expect(torcPoints(createDefaultSave())).toBe(0);
    expect(torcPoints(withTorcs(3, 2, 1))).toBe(6);
    expect(torcPoints(withTorcs(3, 3, 3, 3, 3))).toBe(15);
  });

  // Wave 0 of 1.1: ten shires and ten heirlooms; T28 rewrites this and removes the skip.

  it.skip('unlocks heirlooms at 2, 4, 7, 10 and 13 points', () => {
    const at = (...t: Torc[]) => heirloomsOwned(withTorcs(...t));
    expect(at(1)).toEqual([]);
    expect(at(2)).toEqual(['seedcorn']);
    expect(at(3)).toEqual(['seedcorn']);
    expect(at(3, 1)).toEqual(['seedcorn', 'oldsword']);
    expect(at(3, 3)).toEqual(['seedcorn', 'oldsword']);
    expect(at(3, 3, 1)).toEqual(['seedcorn', 'oldsword', 'bell']);
    expect(at(3, 3, 3)).toEqual(['seedcorn', 'oldsword', 'bell']);
    expect(at(3, 3, 3, 1)).toEqual(['seedcorn', 'oldsword', 'bell', 'writ']);
    expect(at(3, 3, 3, 3)).toEqual(['seedcorn', 'oldsword', 'bell', 'writ']);
    expect(at(3, 3, 3, 3, 1)).toEqual([...HEIRLOOM_IDS]);
  });

  // Wave 0 of 1.1: ten shires and ten heirlooms; T28 rewrites this and removes the skip.

  it.skip('opens each shire with a torc in the one before', () => {
    const fresh = createDefaultSave();
    expect(SHIRE_IDS.map((id) => shireUnlocked(fresh, id))).toEqual([
      true,
      false,
      false,
      false,
      false,
    ]);
    const two = withTorcs(1, 2);
    expect(SHIRE_IDS.map((id) => shireUnlocked(two, id))).toEqual([true, true, true, false, false]);
    // A torc further on doesn't open what comes after a gap.
    const gap = withTorcs(0, 3);
    expect(shireUnlocked(gap, 'barrowdown')).toBe(false);
    expect(shireUnlocked(gap, 'saltmere')).toBe(true);
  });

  it('finds the best renown of any shire', () => {
    const s = createDefaultSave();
    expect(bestRenown(s)).toBe(0);
    s.progress.shires.meadowham.renown = 300;
    s.progress.shires.saltmere.renown = 810;
    expect(bestRenown(s)).toBe(810);
  });
});
