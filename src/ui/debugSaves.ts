import type { DebugSaveId } from '../debug/flags';
import { createDefaultSave, type SaveData } from '../meta';
import { SHIRE_IDS } from '../sim/types';

/** The six counsel hints (`src/content/lines.ts`), so `all` never shows the tutorial. */
const HINTS = ['hint_tap', 'hint_cot', 'hint_river', 'hint_winter', 'hint_well', 'hint_bounty'];

/**
 * Crafted saves for `?save=`: `fresh` is a new player, `all` is a player who has seen
 * everything (gold in all ten shires, so every shire is open and every heirloom is owned;
 * a full loadout of five; the Wyrdmark open to depth 4 with a few seeds played),
 * so store screenshots and ad capture can reach any screen.
 */
export function debugSave(id: DebugSaveId): SaveData {
  const s = createDefaultSave();
  if (id === 'all') {
    SHIRE_IDS.forEach((shire, i) => {
      s.progress.shires[shire] = { torc: 3, renown: 1240 + i * 90, reigns: 11 - i };
    });
    // A mix of old and new, so the loadout screen shows taken and left-behind rows of both.
    s.progress.heirloomsTaken = ['oldsword', 'writ', 'moothorn', 'linden', 'crown'];
    s.progress.wyrd = {
      depth: 4,
      best: { '1': 2210, '2': 2045, '3': 1930, '4': 1380 },
      recent: [
        { seed: 271828, depth: 4, renown: 1380, torc: 1 },
        { seed: 4217, depth: 3, renown: 1930, torc: 2 },
        { seed: 660066, depth: 3, renown: 1105, torc: 0 },
        { seed: 4217, depth: 2, renown: 2045, torc: 3 },
        { seed: 123456, depth: 1, renown: 2210, torc: 3 },
      ],
    };
    s.progress.records = [
      { name: 'Hild the Unyielding', kind: 'huscarl', shire: 'wyrdmark', kills: 58, year: 5 },
      { name: 'Godric Kingsman', kind: 'huscarl', shire: 'kingsburh', kills: 47, year: 6 },
      { name: 'Wulfric Ettinbane', kind: 'huscarl', shire: 'ettinmoor', kills: 33, year: 3 },
      { name: 'Eadgyth Far-Shot', kind: 'hunter', shire: 'saltmere', kills: 28, year: 4 },
      { name: 'Osgar the Quiet', kind: 'hunter', shire: 'barrowdown', kills: 19, year: 5 },
      { name: 'Leofa Wolf-Friend', kind: 'hunter', shire: 'meadowham', kills: 12, year: 3 },
    ];
    s.progress.hints = [...HINTS];
    s.stats.reigns = 70;
  }
  return s;
}
