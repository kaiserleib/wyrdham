// The one-line state of a building for its card. Pure: reads the world, changes nothing.
import { BUILDINGS } from '../../content/buildings';
import { HOUSES } from '../../content/economy';
import { rangeOf } from '../../sim/queries';
import type { Building } from '../../sim/types';
import type { World } from '../../sim/world';
import { dailyOutput } from './production';

/** The card's text column: `BuildingDef.desc` lines are held to the same width. */
export const STATUS_MAX = 34;

/** 1.2, 0.25, 1: at most two decimals and no trailing zeros. */
function amount(n: number): string {
  return String(Math.round(n * 100) / 100);
}

function busy(w: World, b: Building): string {
  const out = dailyOutput(w, b);
  switch (b.kind) {
    case 'farm':
      return out.food > 0 ? `${amount(out.food)} food a day.` : 'Fallow till spring.';
    case 'fisher':
      return `${amount(out.food)} food a day.`;
    case 'woodcutter':
      return `${amount(out.wood)} wood a day.`;
    case 'market':
      return `${amount(out.silver)} silver a day.`;
    case 'alehouse':
      return 'Brewing.';
    case 'minster':
      return 'Bells ring.';
    case 'smithy':
      return 'Forge is hot.';
    case 'tower':
      return 'On watch.';
    default:
      return '';
  }
}

function idle(w: World, b: Building): string {
  switch (b.kind) {
    case 'hall':
      return BUILDINGS.hall.desc[0];
    case 'cot':
      return b.hauntT > 0 ? 'Haunted.' : `Beds for ${HOUSES.beds[b.level - 1]}.`;
    case 'well':
      return `Water for ${rangeOf(w, 'well')} plots around.`;
    case 'lodge':
    case 'hide':
      return b.heroId !== 0 ? 'A hero lives here.' : 'Waiting for a hero.';
    case 'runestone':
      return BUILDINGS.runestone.desc[0];
    default:
      return '';
  }
}

/**
 * What the building card says under the name, at most `STATUS_MAX` characters:
 * "2/2 workers. 1.2 food a day.", "No workers.", "Scared off by wolves.", "Building... 2s".
 */
export function statusLine(w: World, b: Building): string {
  if (b.buildT > 0) return `Building... ${Math.ceil(b.buildT)}s`;
  const workers = BUILDINGS[b.kind].workers;
  if (workers === 0) return idle(w, b);
  if (b.scaredT > 0) return 'Scared off by wolves.';
  if (b.staff <= 0) {
    if (w.moot.fyrdT > 0) return 'Gone with the fyrd.';
    if (b.kind === 'alehouse' && w.town.food <= 0) return 'No food to brew.';
    return 'No workers.';
  }
  return `${b.staff}/${workers} workers. ${busy(w, b)}`;
}
