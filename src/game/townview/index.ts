import { snes, WHITE } from '../../gfx/palette';
import type { TextOpts } from '../../gfx/renderer';
import { MAP_X, MAP_Y, TILE, type Building, type BuildingKind, type Lair } from '../../sim/types';
import type { DrawLayer } from '../../sim/world';
import type { GameModule } from '../module';

// Stub. T?? fills this folder: buildings, walkers, foes and heroes (z 40–50).
// TODO(T-ship): lettered rects stand in for the building and lair art.
const WALL = snes('#805030');
const LAIR = snes('#281820');
const LETTER: TextOpts = { color: WHITE, align: 'center' };
const INITIALS = new Map<BuildingKind, string>();

function initial(kind: BuildingKind): string {
  let s = INITIALS.get(kind);
  if (s === undefined) {
    s = kind.charAt(0).toUpperCase();
    INITIALS.set(kind, s);
  }
  return s;
}

const townLayer: DrawLayer = {
  name: 'town',
  z: 40,
  draw(w, r) {
    for (let i = 0; i < w.lairs.length; i++) {
      const l = w.lairs[i] as Lair;
      if (l.cleared) continue;
      r.rect(MAP_X + l.tx * TILE + 4, MAP_Y + l.ty * TILE + 4, TILE - 8, TILE - 8, LAIR);
    }
    for (let i = 0; i < w.buildings.length; i++) {
      const b = w.buildings[i] as Building;
      const size = (b.kind === 'hall' ? 2 : 1) * TILE;
      const x = MAP_X + b.tx * TILE;
      const y = MAP_Y + b.ty * TILE;
      r.rect(x + 2, y + 2, size - 4, size - 4, WALL);
      r.text(initial(b.kind), x + size / 2, y + size / 2 - 4, LETTER);
    }
  },
};

export const townviewModule: GameModule = {
  name: 'townview',
  layers: [townLayer],
};
