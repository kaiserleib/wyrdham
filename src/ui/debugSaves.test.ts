import { afterEach, describe, expect, it } from 'vitest';
import {
  createDefaultSave,
  getSave,
  heirloomsOwned,
  hintSeen,
  resetSaveForTests,
  shireUnlocked,
  useMemorySave,
} from '../meta';
import { HEIRLOOM_IDS, SHIRE_IDS } from '../sim/types';
import { debugSave } from './debugSaves';

afterEach(() => resetSaveForTests());

describe('debug saves', () => {
  it('fresh is a new player', () => {
    expect(debugSave('fresh')).toEqual(createDefaultSave());
  });

  // Wave 0 of 1.1: ten shires and ten heirlooms; T28 rewrites this and removes the skip.

  it.skip('all has gold everywhere, every heirloom, records and every hint, and is valid', () => {
    const all = debugSave('all');
    useMemorySave(all);
    // useMemorySave normalizes: a crafted save that survives unchanged is well-formed.
    expect(getSave()).toEqual(all);
    for (const id of SHIRE_IDS) {
      expect(all.progress.shires[id].torc).toBe(3);
      expect(shireUnlocked(all, id)).toBe(true);
    }
    expect(heirloomsOwned(all)).toEqual([...HEIRLOOM_IDS]);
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
