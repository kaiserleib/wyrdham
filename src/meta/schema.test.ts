import { describe, expect, it, vi } from 'vitest';
import { HEIRLOOM_RULES, HEIRLOOMS, REEVE_TITLES } from '../content/heirlooms';
import { WYRD } from '../content/wyrd';
import { FONT_UI, glyphFor } from '../gfx/font';
import { HEIRLOOM_IDS, SHIRE_IDS } from '../sim/types';
import {
  bestRenown,
  createDefaultSave,
  DEFAULT_SETTINGS,
  heirloomSlots,
  heirloomsOwned,
  heirloomsTaken,
  MAX_RECORDS,
  normalize,
  parseSave,
  reeveTitle,
  SAVE_VERSION,
  SaveFormatError,
  serializeSave,
  shireUnlocked,
  STICK_RADIUS_SCALE_MAX,
  torcFor,
  torcPoints,
  wyrdBest,
  wyrdDepth,
  wyrdRecent,
  wyrdUnlocked,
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

function drawable(s: string): boolean {
  for (const ch of s)
    if (ch !== ' ' && !glyphFor(FONT_UI, ch.codePointAt(0) as number)) return false;
  return true;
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
    expect(s.progress.heirloomsTaken).toEqual([]);
    expect(s.progress.wyrd).toEqual({ depth: 1, best: {}, recent: [] });
    expect(s.stats.reigns).toBe(0);
  });

  it('hands out independent objects', () => {
    const a = createDefaultSave();
    a.settings.musicVolume = 0;
    a.progress.shires.meadowham.torc = 3;
    a.progress.hints.push('hint_tap');
    a.progress.wyrd.best['1'] = 5;
    a.progress.wyrd.recent.push({ seed: 1, depth: 1, renown: 5, torc: 1 });
    const b = createDefaultSave();
    expect(b.progress.wyrd).toEqual({ depth: 1, best: {}, recent: [] });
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
    s.progress.heirloomsTaken = ['oldsword'];
    s.progress.wyrd = {
      depth: 3,
      best: { '1': 900, '3': 400 },
      recent: [
        { seed: 4217, depth: 3, renown: 400, torc: 1 },
        { seed: 0, depth: 1, renown: 900, torc: 3 },
      ],
    };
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
    expect(s.kingsburh).toEqual({ torc: 0, renown: 0, reigns: 0 });
    expect(Object.keys(s)).toEqual([...SHIRE_IDS]);
  });

  it('repairs the loadout: owned ids only, once each, within the slots, in order', () => {
    const taken = (v: unknown, ...torcs: Torc[]) =>
      normalize({ progress: { shires: withTorcs(...torcs).progress.shires, heirloomsTaken: v } })
        .progress.heirloomsTaken;
    // 10 points: four owned, three slots.
    expect(taken(['writ', 'seedcorn'], 3, 3, 3, 1)).toEqual(['seedcorn', 'writ']);
    expect(taken(['bell', 'bell', 'excalibur', 7, null, 'anvil'], 3, 3, 3, 1)).toEqual(['bell']);
    // Over the slots: the first three as stored are kept.
    expect(taken(['writ', 'bell', 'oldsword', 'seedcorn'], 3, 3, 3, 1)).toEqual([
      'oldsword',
      'bell',
      'writ',
    ]);
    // An empty loadout is a choice and stays empty.
    expect(taken([], 3, 3, 3, 1)).toEqual([]);
    // Not a list at all: the first owned that fit.
    expect(taken('all', 3, 3, 3, 1)).toEqual(['seedcorn', 'oldsword', 'bell']);
    expect(taken(undefined)).toEqual([]);
  });

  it('repairs the Wyrdmark field by field', () => {
    const wyrd = (v: unknown) => normalize({ progress: { wyrd: v } }).progress.wyrd;
    for (const v of [null, 7, [], 'deep', {}])
      expect(wyrd(v)).toEqual(createDefaultSave().progress.wyrd);
    expect(wyrd({ depth: 0 }).depth).toBe(1);
    expect(wyrd({ depth: -4 }).depth).toBe(1);
    expect(wyrd({ depth: 3.9 }).depth).toBe(3);
    expect(wyrd({ depth: NaN }).depth).toBe(1);
    expect(
      wyrd({
        depth: 3,
        best: { '1': 812.6, '2': -5, '3': 'lots', '4': 900, '01': 7, deep: 1, '2.5': 3 },
      }).best,
    ).toEqual({ '1': 812 });
    expect(wyrd({ depth: 2, best: [1, 2] }).best).toEqual({});
    const ok = { seed: 4217, depth: 2, renown: 640, torc: 2 };
    expect(
      wyrd({
        depth: 2,
        recent: [
          ok,
          null,
          { ...ok, seed: -1 },
          { ...ok, seed: WYRD.seedMax + 1 },
          { ...ok, seed: 1.5 },
          { ...ok, seed: '004217' },
          { ...ok, depth: 3 },
          { ...ok, depth: 0 },
          { ...ok, renown: 1 },
          { seed: WYRD.seedMax, depth: 1, renown: -3, torc: 9, extra: 1 },
          { seed: 0, depth: 1 },
        ],
      }).recent,
    ).toEqual([
      ok,
      { seed: WYRD.seedMax, depth: 1, renown: 0, torc: 3 },
      { seed: 0, depth: 1, renown: 0, torc: 0 },
    ]);
    const many = Array.from({ length: 20 }, (_, i) => ({ ...ok, seed: i }));
    const capped = wyrd({ depth: 2, recent: many }).recent;
    expect(capped).toHaveLength(WYRD.recent);
    expect(capped[0]?.seed).toBe(0);
    expect(wyrd({ recent: 'all' }).recent).toEqual([]);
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

/** A v2 blob as the 1.0 build wrote it (`serializeSave` of the v2 `SaveData`): 11 torc points. */
const V2_BLOB = JSON.stringify({
  version: 2,
  settings: {
    musicVolume: 0.35,
    sfxVolume: 0.6,
    haptics: false,
    stickOpacity: 0.5,
    stickRadiusScale: 1,
  },
  progress: {
    shires: {
      meadowham: { torc: 3, renown: 1184, reigns: 6 },
      barrowdown: { torc: 3, renown: 1320, reigns: 4 },
      saltmere: { torc: 2, renown: 970, reigns: 3 },
      ettinmoor: { torc: 2, renown: 1015, reigns: 5 },
      wyrmfell: { torc: 1, renown: 640, reigns: 2 },
    },
    records: [
      { name: 'Hild the Unyielding', kind: 'huscarl', shire: 'wyrmfell', kills: 41, year: 4 },
      { name: 'Eadgyth Far-Shot', kind: 'hunter', shire: 'saltmere', kills: 28, year: 4 },
    ],
    hints: ['hint_tap', 'hint_cot', 'hint_river', 'hint_winter', 'hint_well', 'hint_bounty'],
  },
  stats: { reigns: 20 },
});

describe('migration', () => {
  it('v2 → v3: everything carries, new shires are empty, the first owned heirlooms are taken', () => {
    const v2 = JSON.parse(V2_BLOB) as SaveData;
    const s = parseSave(V2_BLOB);
    expect(s.version).toBe(3);
    expect(s.settings).toEqual(v2.settings);
    expect(s.stats).toEqual({ reigns: 20 });
    expect(s.progress.records).toEqual(v2.progress.records);
    expect(s.progress.hints).toEqual(v2.progress.hints);
    for (const id of SHIRE_IDS.slice(0, 5))
      expect(s.progress.shires[id]).toEqual(v2.progress.shires[id]);
    for (const id of SHIRE_IDS.slice(5))
      expect(s.progress.shires[id]).toEqual({ torc: 0, renown: 0, reigns: 0 });
    expect(Object.keys(s.progress.shires)).toEqual([...SHIRE_IDS]);
    expect(torcPoints(s)).toBe(11);
    // Four owned at 11 points; three slots below 15.
    expect(heirloomsOwned(s)).toEqual(['seedcorn', 'oldsword', 'bell', 'writ']);
    expect(s.progress.heirloomsTaken).toEqual(['seedcorn', 'oldsword', 'bell']);
    expect(s.progress.wyrd).toEqual({ depth: 1, best: {}, recent: [] });
    expect(shireUnlocked(s, 'fenwick')).toBe(true);
    expect(wyrdUnlocked(s)).toBe(false);
    // Stable: saving and loading the migrated save changes nothing.
    expect(parseSave(serializeSave(s))).toEqual(s);
  });

  it('a v2 save with every torc keeps all 15 points and takes four heirlooms', () => {
    const v2 = JSON.parse(V2_BLOB) as SaveData;
    for (const id of SHIRE_IDS.slice(0, 5)) v2.progress.shires[id].torc = 3;
    const s = parseSave(JSON.stringify(v2));
    expect(torcPoints(s)).toBe(15);
    expect(s.progress.heirloomsTaken).toEqual(['seedcorn', 'oldsword', 'bell', 'writ']);
  });

  it('a v2 save ignores a stray loadout field; a v3 save keeps an empty one', () => {
    const v2 = JSON.parse(V2_BLOB) as SaveData;
    v2.progress.heirloomsTaken = [];
    expect(parseSave(JSON.stringify(v2)).progress.heirloomsTaken).toHaveLength(3);
    const v3 = parseSave(V2_BLOB);
    v3.progress.heirloomsTaken = [];
    expect(parseSave(serializeSave(v3)).progress.heirloomsTaken).toEqual([]);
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
    const newer = createDefaultSave();
    newer.progress.shires.meadowham.torc = 3;
    newer.progress.heirloomsTaken = [];
    newer.progress.wyrd.depth = 5;
    const s = parseSave(
      JSON.stringify({ ...newer, version: SAVE_VERSION + 1, stats: { reigns: 50 }, guild: {} }),
    );
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.stats.reigns).toBe(50);
    expect(s.progress).toEqual(newer.progress);
    expect('guild' in s).toBe(false);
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

  it('ten shires are worth 30 points', () => {
    expect(SHIRE_IDS).toHaveLength(10);
    expect(torcPoints(withTorcs(3, 3, 3, 3, 3, 3, 3, 3, 3, 3))).toBe(30);
  });

  it('unlocks ten heirlooms at 2, 4, 7, 10, 13, 16, 19, 22, 25 and 28 points', () => {
    expect(HEIRLOOM_IDS.map((id) => HEIRLOOMS[id].torcs)).toEqual([
      2, 4, 7, 10, 13, 16, 19, 22, 25, 28,
    ]);
    const at = (...t: Torc[]) => heirloomsOwned(withTorcs(...t));
    expect(at(1)).toEqual([]);
    expect(at(2)).toEqual(['seedcorn']);
    expect(at(3)).toEqual(['seedcorn']);
    expect(at(3, 1)).toEqual(['seedcorn', 'oldsword']);
    expect(at(3, 3)).toEqual(['seedcorn', 'oldsword']);
    expect(at(3, 3, 1)).toEqual(['seedcorn', 'oldsword', 'bell']);
    expect(at(3, 3, 3, 1)).toEqual(['seedcorn', 'oldsword', 'bell', 'writ']);
    expect(at(3, 3, 3, 3, 1)).toEqual(HEIRLOOM_IDS.slice(0, 5));
    expect(at(3, 3, 3, 3, 3)).toEqual(HEIRLOOM_IDS.slice(0, 5));
    expect(at(3, 3, 3, 3, 3, 1)).toEqual(HEIRLOOM_IDS.slice(0, 6));
    expect(at(3, 3, 3, 3, 3, 3, 1)).toEqual(HEIRLOOM_IDS.slice(0, 7));
    expect(at(3, 3, 3, 3, 3, 3, 3, 1)).toEqual(HEIRLOOM_IDS.slice(0, 8));
    expect(at(3, 3, 3, 3, 3, 3, 3, 3, 1)).toEqual(HEIRLOOM_IDS.slice(0, 9));
    expect(at(3, 3, 3, 3, 3, 3, 3, 3, 3)).toEqual(HEIRLOOM_IDS.slice(0, 9));
    expect(at(3, 3, 3, 3, 3, 3, 3, 3, 3, 1)).toEqual([...HEIRLOOM_IDS]);
  });

  it('carries three heirlooms, four from 15 points, five from 25', () => {
    expect(HEIRLOOM_RULES.slots).toBe(3);
    expect([...HEIRLOOM_RULES.moreSlotsAt]).toEqual([15, 25]);
    const slots = (...t: Torc[]) => heirloomSlots(withTorcs(...t));
    expect(slots()).toBe(3);
    expect(slots(3, 3, 3, 3, 2)).toBe(3);
    expect(slots(3, 3, 3, 3, 3)).toBe(4);
    expect(slots(3, 3, 3, 3, 3, 3, 3, 3)).toBe(4);
    expect(slots(3, 3, 3, 3, 3, 3, 3, 3, 1)).toBe(5);
    expect(slots(3, 3, 3, 3, 3, 3, 3, 3, 3, 3)).toBe(5);
  });

  it('reads the loadout safely from a save edited by hand', () => {
    const s = withTorcs(3, 1);
    s.progress.heirloomsTaken = ['oldsword', 'crown', 'seedcorn'];
    expect(heirloomsTaken(s)).toEqual(['seedcorn', 'oldsword']);
  });

  it('opens each shire with a torc in the one before', () => {
    const fresh = createDefaultSave();
    expect(SHIRE_IDS.map((id) => shireUnlocked(fresh, id))).toEqual([
      true,
      ...Array.from({ length: 9 }, () => false),
    ]);
    const two = withTorcs(1, 2);
    expect(SHIRE_IDS.filter((id) => shireUnlocked(two, id))).toEqual([
      'meadowham',
      'barrowdown',
      'saltmere',
    ]);
    // A torc further on doesn't open what comes after a gap.
    const gap = withTorcs(0, 3);
    expect(shireUnlocked(gap, 'barrowdown')).toBe(false);
    expect(shireUnlocked(gap, 'saltmere')).toBe(true);
    // The sixth shire follows the fifth.
    expect(shireUnlocked(withTorcs(1, 1, 1, 1, 1), 'fenwick')).toBe(true);
    expect(shireUnlocked(withTorcs(1, 1, 1, 1, 0), 'fenwick')).toBe(false);
  });

  it('finds the best renown of any shire', () => {
    const s = createDefaultSave();
    expect(bestRenown(s)).toBe(0);
    s.progress.shires.meadowham.renown = 300;
    s.progress.shires.saltmere.renown = 810;
    expect(bestRenown(s)).toBe(810);
  });
});

describe('titles', () => {
  it('names the reeve by torc points', () => {
    const title = (...t: Torc[]) => reeveTitle(withTorcs(...t));
    expect(title()).toBe('Reeve');
    expect(title(3, 2)).toBe('Reeve');
    expect(title(3, 3)).toBe('High-Reeve');
    expect(title(3, 3, 3, 2)).toBe('High-Reeve');
    expect(title(3, 3, 3, 3)).toBe('Thegn');
    expect(title(3, 3, 3, 3, 3, 3)).toBe('Ealdorman');
    expect(title(3, 3, 3, 3, 3, 3, 3, 3)).toBe('Atheling');
    expect(title(3, 3, 3, 3, 3, 3, 3, 3, 3, 2)).toBe('Atheling');
    expect(title(3, 3, 3, 3, 3, 3, 3, 3, 3, 3)).toBe('Bretwalda');
  });

  it('past Bretwalda, adds the deepest Wyrdmark depth opened', () => {
    const top = withTorcs(3, 3, 3, 3, 3, 3, 3, 3, 3, 3);
    top.progress.wyrd.depth = 1;
    expect(reeveTitle(top)).toBe('Bretwalda');
    top.progress.wyrd.depth = 7;
    expect(reeveTitle(top)).toBe('Bretwalda, Wyrd 7');
    // The ladder alone doesn't make a Bretwalda.
    const climber = withTorcs(3, 3, 3, 3, 3, 3, 3, 3, 3, 1);
    climber.progress.wyrd.depth = 7;
    expect(reeveTitle(climber)).toBe('Atheling');
  });

  it('every title can be drawn in the UI font', () => {
    for (const t of REEVE_TITLES) expect(drawable(t.name), t.name).toBe(true);
    expect(drawable('Bretwalda, Wyrd 12')).toBe(true);
  });
});

describe('the Wyrdmark', () => {
  it('opens with a bronze torc in Kingsburh', () => {
    expect(wyrdUnlocked(createDefaultSave())).toBe(false);
    expect(wyrdUnlocked(withTorcs(3, 3, 3, 3, 3, 3, 3, 3, 3))).toBe(false);
    expect(wyrdUnlocked(withTorcs(1, 1, 1, 1, 1, 1, 1, 1, 1, 1))).toBe(true);
  });

  it('reads the ladder', () => {
    const s = createDefaultSave();
    expect(wyrdDepth(s)).toBe(1);
    expect(wyrdRecent(s)).toEqual([]);
    expect(wyrdBest(s, 1)).toBe(0);
    s.progress.wyrd = {
      depth: 2,
      best: { '1': 700 },
      recent: [{ seed: 9, depth: 1, renown: 700, torc: 2 }],
    };
    expect(wyrdDepth(s)).toBe(2);
    expect(wyrdRecent(s)).toEqual([{ seed: 9, depth: 1, renown: 700, torc: 2 }]);
    expect(wyrdBest(s, 1)).toBe(700);
    expect(wyrdBest(s, 2)).toBe(0);
  });
});
