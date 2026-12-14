// Plot geometry. Pure: no world, no content. "Within N plots" is always Chebyshev
// distance (range 2 = the 5×5 square), so a reach is a square the player can see.
import { MAP_COLS, MAP_ROWS, MAP_X, MAP_Y, TILE, type Terrain, type TileMap } from './types';

export function inMap(tx: number, ty: number): boolean {
  return tx >= 0 && ty >= 0 && tx < MAP_COLS && ty < MAP_ROWS;
}

export function tileIndex(tx: number, ty: number): number {
  return ty * MAP_COLS + tx;
}

export function tileTx(index: number): number {
  return index % MAP_COLS;
}

export function tileTy(index: number): number {
  return Math.floor(index / MAP_COLS);
}

/** Centre of a plot, playfield px. */
export function tileCx(tx: number): number {
  return MAP_X + tx * TILE + TILE / 2;
}

export function tileCy(ty: number): number {
  return MAP_Y + ty * TILE + TILE / 2;
}

/** The plot under a playfield point, or -1 outside the map. */
export function tileAtPx(x: number, y: number): number {
  const tx = Math.floor((x - MAP_X) / TILE);
  const ty = Math.floor((y - MAP_Y) / TILE);
  return inMap(tx, ty) ? tileIndex(tx, ty) : -1;
}

/** Chebyshev distance in plots. */
export function plotDist(ax: number, ay: number, bx: number, by: number): number {
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
}

/** How many of the neighbours of (tx, ty) are `terrain`: 4 orthogonal, or all 8 with `diag`. */
export function countNear(
  map: TileMap,
  tx: number,
  ty: number,
  terrain: Terrain,
  diag: boolean,
): number {
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      if (!diag && dx !== 0 && dy !== 0) continue;
      if (inMap(tx + dx, ty + dy) && map.terrain[tileIndex(tx + dx, ty + dy)] === terrain) n++;
    }
  }
  return n;
}
