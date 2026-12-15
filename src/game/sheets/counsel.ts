// Counsel: old Wuffa's six hints, in Meadowham only, each once ever (the save remembers).
// A hint is given the first time its condition holds while no sheet is open and Wuffa
// is not already talking.
import { HINT_IDS, HINTS, type HintId } from '../../content/lines';
import { hintSeen, markHint } from '../../meta';
import type { Building } from '../../sim/types';
import type { World } from '../../sim/world';

/** What goes in front of a hint on the strip. */
export const HINT_PREFIX = 'WUFFA: ';
const AUTUMN = 2;
const WELL_COTS = 3;

export interface Counsel {
  /** A hero has come to the burh this reign. */
  heroCame: boolean;
}

export function createCounsel(w: World): Counsel {
  const c: Counsel = { heroCame: false };
  w.events.on('heroArrived', (e) => {
    if (e.kind !== 'fyrd') c.heroCame = true;
  });
  return c;
}

function denStands(w: World): boolean {
  for (let i = 0; i < w.lairs.length; i++) {
    const l = w.lairs[i]!;
    if (l.kind === 'den' && !l.cleared) return true;
  }
  return false;
}

function holds(w: World, c: Counsel, id: HintId): boolean {
  let cots = 0;
  let standing = 0;
  let farms = 0;
  let wells = 0;
  for (let i = 0; i < w.buildings.length; i++) {
    const b = w.buildings[i] as Building;
    if (b.kind === 'cot') {
      cots++;
      if (b.buildT <= 0) standing++;
    } else if (b.kind === 'farm') farms++;
    else if (b.kind === 'well') wells++;
  }
  switch (id) {
    case 'hint_tap':
      // Nothing but the hall yet, and the reign is young.
      return w.buildings.length <= 1 && w.cal.year === 1;
    case 'hint_cot':
      // Follows "tap a patch": that one is marked seen as it is given.
      return cots === 0 && hintSeen('hint_tap');
    case 'hint_river':
      return cots > 0 && farms === 0;
    case 'hint_winter':
      return w.cal.year === 1 && w.cal.season === AUTUMN;
    case 'hint_well':
      return standing >= WELL_COTS && wells === 0;
    case 'hint_bounty':
      return c.heroCame && denStands(w);
  }
}

/**
 * The hint to give right now, or null: the first unseen one whose condition holds.
 * The caller shows it and it is marked seen here.
 */
export function nextHint(w: World, c: Counsel): string | null {
  if (w.run.shire !== 'meadowham' || w.phase !== 'play') return null;
  for (let i = 0; i < HINT_IDS.length; i++) {
    const id = HINT_IDS[i] as HintId;
    if (hintSeen(id) || !holds(w, c, id)) continue;
    markHint(id);
    return HINT_PREFIX + HINTS[id];
  }
  return null;
}
