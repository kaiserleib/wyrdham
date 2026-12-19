import { afterEach, describe, expect, it } from 'vitest';
import {
  createDefaultSave,
  getSave,
  heirloomSlots,
  heirloomsOwned,
  heirloomsTaken,
  hintSeen,
  reeveTitle,
  resetSaveForTests,
  shireUnlocked,
  torcPoints,
  useMemorySave,
  wyrdDepth,
  wyrdRecent,
  wyrdUnlocked,
} from '../meta';
import { HEIRLOOM_IDS, SHIRE_IDS } from '../sim/types';
import { debugSave } from './debugSaves';

afterEach(() => resetSaveForTests());

describe('debug saves', () => {
  it('fresh is a new player', () => {
    expect(debugSave('fresh')).toEqual(createDefaultSave());
  });

  it('all has gold everywhere, every heirloom, records and every hint, and is valid', () => {
    const all = debugSave('all');
    useMemorySave(all);
    // useMemorySave normalizes: a crafted save that survives unchanged is well-formed.
    expect(getSave()).toEqual(all);
    for (const id of SHIRE_IDS) {
      expect(all.progress.shires[id].torc).toBe(3);
      expect(shireUnlocked(all, id)).toBe(true);
    }
    expect(SHIRE_IDS).toHaveLength(10);
    expect(torcPoints(all)).toBe(30);
    expect(heirloomsOwned(all)).toEqual([...HEIRLOOM_IDS]);
    expect(heirloomSlots(all)).toBe(5);
    expect(heirloomsTaken(all)).toHaveLength(5);
    expect(wyrdUnlocked(all)).toBe(true);
    expect(wyrdDepth(all)).toBe(4);
    expect(wyrdRecent(all).length).toBeGreaterThan(2);
    expect(reeveTitle(all)).toBe('Bretwalda, Wyrd 4');
    expect(all.progress.records.length).toBeGreaterThan(2);
    for (const id of [
      'hint_tap',
      'hint_cot',
      'hint_river',
      'hint_winter',
      'hint_well',
      'hint_bounty',
    ])
      expect(hintSeen(id)).toBe(true);
  });
});
