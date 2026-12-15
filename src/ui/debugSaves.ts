import type { DebugSaveId } from '../debug/flags';
import { createDefaultSave, type SaveData } from '../meta';
import { SHIRE_IDS } from '../sim/types';

/** The six counsel hints (`src/content/lines.ts`), so `all` never shows the tutorial. */
const HINTS = ['hint_tap', 'hint_cot', 'hint_river', 'hint_winter', 'hint_well', 'hint_bounty'];

/**
 * Crafted saves for `?save=`: `fresh` is a new player, `all` is a player who has seen
 * everything (gold everywhere, so every shire is open and every heirloom is in force),
 * so store screenshots and ad capture can reach any screen.
 */
export function debugSave(id: DebugSaveId): SaveData {
  const s = createDefaultSave();
  if (id === 'all') {
    SHIRE_IDS.forEach((shire, i) => {
      s.progress.shires[shire] = { torc: 3, renown: 1240 - i * 90, reigns: 6 - i };
    });
    s.progress.records = [
      { name: 'Hild the Unyielding', kind: 'huscarl', shire: 'wyrmfell', kills: 41, year: 4 },
      { name: 'Wulfric Ettinbane', kind: 'huscarl', shire: 'ettinmoor', kills: 33, year: 3 },
      { name: 'Eadgyth Far-Shot', kind: 'hunter', shire: 'saltmere', kills: 28, year: 4 },
      { name: 'Osgar the Quiet', kind: 'hunter', shire: 'barrowdown', kills: 19, year: 5 },
      { name: 'Leofa Wolf-Friend', kind: 'hunter', shire: 'meadowham', kills: 12, year: 3 },
    ];
    s.progress.hints = [...HINTS];
    s.stats.reigns = 20;
  }
  return s;
}
