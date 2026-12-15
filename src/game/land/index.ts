import { snes } from '../../gfx/palette';
import {
  MAP_COLS,
  MAP_ROWS,
  MAP_X,
  MAP_Y,
  TILE,
  WORLD_H,
  WORLD_W,
  type Terrain,
} from '../../sim/types';
import type { DrawLayer } from '../../sim/world';
import type { GameModule } from '../module';

// Stub. T?? fills this folder: the terrain tiles, the plot cursor's ground, reaches.
// TODO(T-ship): flat colours stand in for the tile art.
const GROUND = snes('#183018');
const COLORS: Readonly<Record<Terrain, string>> = {
  meadow: snes('#487830'),
  forest: snes('#204820'),
  water: snes('#3060a8'),
  rock: snes('#787878'),
};

const landLayer: DrawLayer = {
  name: 'land',
  z: 0,
  draw(w, r) {
    r.rect(0, 0, WORLD_W, WORLD_H, GROUND);
    const terrain = w.map.terrain;
    for (let ty = 0; ty < MAP_ROWS; ty++) {
      for (let tx = 0; tx < MAP_COLS; tx++) {
        const t = terrain[ty * MAP_COLS + tx] as Terrain;
        r.rect(MAP_X + tx * TILE, MAP_Y + ty * TILE, TILE, TILE, COLORS[t]);
      }
    }
  },
};

export const landModule: GameModule = {
  name: 'land',
  layers: [landLayer],
};
