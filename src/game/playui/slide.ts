// The map slide: how far the map must move up so a sheet doesn't cover the chosen plot.
import { MAP_Y, TILE, WORLD_H } from '../../sim/types';

/** Seconds the map takes to slide (the same as a sheet takes to come up). */
export const SLIDE_SECONDS = 0.18;
/** Clear ground kept between the chosen plot's row and the sheet's top edge, px. */
export const SLIDE_GAP = 12;

/**
 * Slide that puts plot row `ty` `SLIDE_GAP` px above a sheet `sheetHeight` px tall
 * (resting on the playfield's bottom). 0 when the row is already clear.
 */
export function slideFor(ty: number, sheetHeight: number): number {
  const rowBottom = MAP_Y + (ty + 1) * TILE;
  const sheetTop = WORLD_H - sheetHeight;
  return Math.max(0, rowBottom + SLIDE_GAP - sheetTop);
}

export function easeOut(t: number): number {
  const u = 1 - (t > 1 ? 1 : t < 0 ? 0 : t);
  return 1 - u * u * u;
}
