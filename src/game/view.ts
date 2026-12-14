// Presentation state that more than one module needs. The play UI writes it; the land
// and town layers read it. Never read by the sim.
import type { BuildingKind } from '../sim/types';
import type { World } from '../sim/world';

export interface ViewState {
  /** The chosen plot (tile index), or -1. */
  selected: number;
  /** Draw this building's reach around `selected` (a card is open in the drawer). */
  preview: BuildingKind | null;
  /** How far the map is shifted up right now, px (0 = at rest). */
  slideY: number;
}

const views = new WeakMap<World, ViewState>();

export function viewOf(w: World): ViewState {
  let v = views.get(w);
  if (!v) {
    v = { selected: -1, preview: null, slideY: 0 };
    views.set(w, v);
  }
  return v;
}
