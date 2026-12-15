import { describe, expect, it } from 'vitest';
import '../../art';
import { getSpriteEntry } from '../../gfx/sprite';
import { tileIndex } from '../../sim/grid';
import { MAP_H, MAP_Y, SEASONS, TILE, TILE_COUNT, type Terrain } from '../../sim/types';
import { createGame } from '../game';
import {
  SHORE_E,
  SHORE_N,
  SHORE_S,
  SHORE_W,
  SWEEP_SECONDS,
  reachRect,
  rowSeason,
  shoreEdges,
  sweepEdge,
} from './geometry';
import { landModule, seasonAtRow, seasonShown } from './index';

const DT = 1 / 60;

function terrainOf(...water: [number, number][]): Terrain[] {
  const t = new Array<Terrain>(TILE_COUNT).fill('meadow');
  for (const [tx, ty] of water) t[tileIndex(tx, ty)] = 'water';
  return t;
}

describe('shoreEdges', () => {
  it('a pond of one plot has a lip on all four sides', () => {
    expect(shoreEdges(terrainOf([4, 4]), 4, 4)).toBe(SHORE_N | SHORE_E | SHORE_S | SHORE_W);
  });

  it('no lip between two water plots', () => {
    const t = terrainOf([4, 4], [5, 4], [4, 5]);
    expect(shoreEdges(t, 4, 4)).toBe(SHORE_N | SHORE_W);
    expect(shoreEdges(t, 5, 4)).toBe(SHORE_N | SHORE_E | SHORE_S);
    expect(shoreEdges(t, 4, 5)).toBe(SHORE_E | SHORE_S | SHORE_W);
  });

  it('forest and rock count as land', () => {
    const t = terrainOf([4, 4]);
    t[tileIndex(4, 3)] = 'forest';
    t[tileIndex(5, 4)] = 'rock';
    expect(shoreEdges(t, 4, 4)).toBe(SHORE_N | SHORE_E | SHORE_S | SHORE_W);
  });

  it('the map edge is not a shore, and land plots have none', () => {
    const t = terrainOf([0, 0], [9, 11]);
    expect(shoreEdges(t, 0, 0)).toBe(SHORE_E | SHORE_S);
    expect(shoreEdges(t, 9, 11)).toBe(SHORE_N | SHORE_W);
    expect(shoreEdges(t, 3, 3)).toBe(0);
    expect(shoreEdges(t, -1, 0)).toBe(0);
  });
});

describe('the sweep', () => {
  it('the edge crosses the map top to bottom in SWEEP_SECONDS, then is gone', () => {
    expect(sweepEdge(0)).toBe(MAP_Y);
    expect(sweepEdge(SWEEP_SECONDS / 2)).toBeCloseTo(MAP_Y + MAP_H / 2);
    expect(sweepEdge(SWEEP_SECONDS)).toBeNull();
    expect(sweepEdge(99)).toBeNull();
    expect(sweepEdge(-1)).toBeNull();
    expect(sweepEdge(Infinity)).toBeNull();
  });

  it('rows above the edge draw the new season, rows below the old', () => {
    const edge = MAP_Y + 3 * TILE;
    expect(rowSeason(0, 3, 2, edge)).toBe(3);
    expect(rowSeason(2, 3, 2, edge)).toBe(3);
    expect(rowSeason(3, 3, 2, edge)).toBe(2);
    expect(rowSeason(11, 3, 2, edge)).toBe(2);
    // A row turns as the edge passes its middle.
    expect(rowSeason(3, 3, 2, edge + TILE / 2)).toBe(2);
    expect(rowSeason(3, 3, 2, edge + TILE / 2 + 1)).toBe(3);
    expect(rowSeason(5, 3, 2, null)).toBe(3);
    expect(rowSeason(0, 3, 2, MAP_Y)).toBe(2);
  });

  function landGame() {
    const game = createGame({ seed: 'land', modules: [landModule] });
    const w = game.world;
    const run = (seconds: number) => {
      for (let i = 0; i < Math.round(seconds / DT); i++) game.step(DT);
    };
    return { w, run };
  }

  it('does not sweep on the first season of a reign, whatever it is', () => {
    const { w, run } = landGame();
    expect(seasonShown(w)).toMatchObject({ season: 0, sweepY: null });
    w.cal.season = 2;
    w.events.emit('seasonChanged', { year: 3, season: 2 });
    expect(seasonShown(w)).toEqual({ season: 2, from: 2, sweepY: null });
    run(0.5);
    expect(seasonShown(w).sweepY).toBeNull();
  });

  it('sweeps once per season change', () => {
    const { w, run } = landGame();
    w.events.emit('seasonChanged', { year: 1, season: 0 });
    run(1);
    w.events.emit('seasonChanged', { year: 1, season: 1 });
    expect(seasonShown(w)).toEqual({ season: 1, from: 0, sweepY: MAP_Y });
    expect(seasonAtRow(w, 0)).toBe(0);

    run(SWEEP_SECONDS / 2);
    const mid = seasonShown(w);
    expect(mid.sweepY).toBeCloseTo(MAP_Y + MAP_H / 2, 0);
    expect(seasonAtRow(w, 0)).toBe(1);
    expect(seasonAtRow(w, 5)).toBe(1);
    expect(seasonAtRow(w, 6)).toBe(0);
    expect(seasonAtRow(w, 11)).toBe(0);

    run(SWEEP_SECONDS / 2 + 0.1);
    expect(seasonShown(w)).toEqual({ season: 1, from: 1, sweepY: null });
    expect(seasonAtRow(w, 11)).toBe(1);
    run(5);
    expect(seasonShown(w).sweepY).toBeNull();
  });

  it('keeps each world its own season', () => {
    const a = landGame();
    const b = landGame();
    a.w.events.emit('seasonChanged', { year: 1, season: 0 });
    b.w.events.emit('seasonChanged', { year: 1, season: 0 });
    a.w.events.emit('seasonChanged', { year: 1, season: 1 });
    expect(seasonShown(a.w).sweepY).not.toBeNull();
    expect(seasonShown(b.w)).toEqual({ season: 0, from: 0, sweepY: null });
  });
});

describe('reachRect', () => {
  const out = { x: 0, y: 0, w: 0, h: 0 };

  it('is the square `range` plots each way', () => {
    expect(reachRect(5, 5, 2, out)).toEqual({
      x: 3 * TILE,
      y: MAP_Y + 3 * TILE,
      w: 5 * TILE,
      h: 5 * TILE,
    });
  });

  it('is clipped at the map edges', () => {
    expect(reachRect(0, 0, 2, out)).toEqual({ x: 0, y: MAP_Y, w: 3 * TILE, h: 3 * TILE });
    expect(reachRect(9, 11, 3, out)).toEqual({
      x: 6 * TILE,
      y: MAP_Y + 8 * TILE,
      w: 4 * TILE,
      h: 4 * TILE,
    });
    expect(reachRect(4, 1, 3, out)).toEqual({ x: TILE, y: MAP_Y, w: 7 * TILE, h: 5 * TILE });
  });
});

describe('land sprites', () => {
  it('every tile exists in every season at its contract size', () => {
    for (const s of SEASONS) {
      expect(getSpriteEntry(`tile_meadow_${s}`)).toMatchObject({ w: 24, h: 24, frameCount: 2 });
      expect(getSpriteEntry(`tile_forest_${s}`)).toMatchObject({
        w: 24,
        h: 30,
        frameCount: 2,
        anchor: 'bottom',
      });
      expect(getSpriteEntry(`tile_rock_${s}`)).toMatchObject({ w: 24, h: 24, frameCount: 2 });
      expect(getSpriteEntry(`tile_water_${s}`)).toMatchObject({
        w: 24,
        h: 24,
        frameCount: s === 'winter' ? 1 : 2,
      });
    }
    expect(getSpriteEntry('tile_shore')).toMatchObject({ w: 24, h: 24, frameCount: 4 });
    expect(getSpriteEntry('fx_cursor')).toMatchObject({ w: 26, h: 26, frameCount: 2 });
  });
});
