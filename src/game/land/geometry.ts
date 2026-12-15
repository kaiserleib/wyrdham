// The pure parts of the land layer: where shore lips go, what the sweep has reached,
// and the reach square. No world, no drawing.
import { inMap, tileIndex } from '../../sim/grid';
import {
  MAP_COLS,
  MAP_H,
  MAP_ROWS,
  MAP_X,
  MAP_Y,
  TILE,
  type Season,
  type Terrain,
} from '../../sim/types';

/** Seconds the season edge takes to cross the map. T16's snow and petals fall for as long. */
export const SWEEP_SECONDS = 1.2;

/** Bits of `shoreEdges`, in the frame order of `tile_shore`. */
export const SHORE_N = 1;
export const SHORE_E = 2;
export const SHORE_S = 4;
export const SHORE_W = 8;

function isLand(terrain: readonly Terrain[], tx: number, ty: number): boolean {
  // Off the map the water runs on: no lip along the map's edge.
  return inMap(tx, ty) && terrain[tileIndex(tx, ty)] !== 'water';
}

/** Which sides of the water plot (tx, ty) meet land, as SHORE_* bits. 0 for a plot that isn't water. */
export function shoreEdges(terrain: readonly Terrain[], tx: number, ty: number): number {
  if (!inMap(tx, ty) || terrain[tileIndex(tx, ty)] !== 'water') return 0;
  return (
    (isLand(terrain, tx, ty - 1) ? SHORE_N : 0) |
    (isLand(terrain, tx + 1, ty) ? SHORE_E : 0) |
    (isLand(terrain, tx, ty + 1) ? SHORE_S : 0) |
    (isLand(terrain, tx - 1, ty) ? SHORE_W : 0)
  );
}

/** The sweep edge's y (playfield px) `elapsed` seconds after a season change, or null once it has crossed. */
export function sweepEdge(elapsed: number): number | null {
  if (!(elapsed >= 0) || elapsed >= SWEEP_SECONDS) return null;
  return MAP_Y + (MAP_H * elapsed) / SWEEP_SECONDS;
}

/**
 * The season row `ty` draws: the new one once the edge has passed the row's middle,
 * the old one below it. `sweepY` null = no sweep running.
 */
export function rowSeason(ty: number, season: Season, from: Season, sweepY: number | null): Season {
  if (sweepY === null) return season;
  return MAP_Y + ty * TILE + TILE / 2 < sweepY ? season : from;
}

export interface PxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The reach square `range` plots each way around (tx, ty), clipped to the map, in playfield px. */
export function reachRect(tx: number, ty: number, range: number, out: PxRect): PxRect {
  const x0 = Math.max(0, tx - range);
  const y0 = Math.max(0, ty - range);
  const x1 = Math.min(MAP_COLS - 1, tx + range);
  const y1 = Math.min(MAP_ROWS - 1, ty + range);
  out.x = MAP_X + x0 * TILE;
  out.y = MAP_Y + y0 * TILE;
  out.w = Math.max(0, x1 - x0 + 1) * TILE;
  out.h = Math.max(0, y1 - y0 + 1) * TILE;
  return out;
}
