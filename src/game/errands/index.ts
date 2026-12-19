// Errands: the shire's chain of small tasks, staged buildings, the tutorial. Rules:
// design.md → "Errands". Stub until T25 (the helper below is the contract the Charter
// sheet and the strip read).
import type { Errand } from '../../sim/types';
import type { World } from '../../sim/world';
import type { GameModule } from '../module';

/** The active errand, or null before the first starts and after the last is done. */
export function currentErrand(w: World): Errand | null {
  const list = w.shire.errands;
  if (!list || w.errand.index < 0) return null;
  return list[w.errand.index] ?? null;
}

export const errandsModule: GameModule = {
  name: 'errands',
};
