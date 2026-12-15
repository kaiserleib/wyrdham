// Words only the play UI says. (Reject reasons and building text live in src/content.)
import { BUILDINGS } from '../../content/buildings';
import { BUILDING_KINDS, type BuildingKind, type Terrain } from '../../sim/types';

/** A tap on land that can't be built on names it and says what it is good for. */
export const TERRAIN_LINES: Readonly<Record<Terrain, string>> = {
  meadow: 'Meadow. Good ground to build on.',
  forest: 'Forest. Woodcutters want it near.',
  water: 'Water. Fishers and farms love it.',
  rock: 'Rock. Nothing stands on it.',
};

/** Until the dooms and charter sheets land. */
export const SOON = 'SOON';

/** Names short enough for a 76 px drawer button in the main font. */
export const SHORT_NAMES: Readonly<Record<BuildingKind, string>> = {
  hall: 'HALL',
  cot: 'COT',
  farm: 'FARM',
  fisher: 'FISHER',
  woodcutter: 'WOODCUTTER',
  well: 'WELL',
  alehouse: 'ALEHOUSE',
  market: 'MARKET',
  minster: 'MINSTER',
  smithy: 'SMITHY',
  tower: 'TOWER',
  lodge: 'LODGE',
  hide: 'HIDE',
  runestone: 'RUNE STONE',
};

function numbers(pick: (k: BuildingKind) => number): Record<BuildingKind, string> {
  const out = {} as Record<BuildingKind, string>;
  for (const k of BUILDING_KINDS) out[k] = String(pick(k));
  return out;
}

/** Costs as text, made once: drawing a card never builds a string. */
export const WOOD_TEXT = numbers((k) => BUILDINGS[k].wood);
export const SILVER_TEXT = numbers((k) => BUILDINGS[k].silver);

/** A number as text, rebuilt only when the number changes: steady frames don't allocate. */
export class NumberText {
  private n = NaN;
  private s = '';

  of(n: number): string {
    if (n !== this.n) {
      this.n = n;
      this.s = String(n);
    }
    return this.s;
  }
}

/** "8/12": two numbers, same idea. */
export class PairText {
  private a = NaN;
  private b = NaN;
  private s = '';

  of(a: number, b: number): string {
    if (a !== this.a || b !== this.b) {
      this.a = a;
      this.b = b;
      this.s = `${a}/${b}`;
    }
    return this.s;
  }
}
