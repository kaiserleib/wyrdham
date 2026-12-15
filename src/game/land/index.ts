import { GOLDLEAF, INK, WATER } from '../../gfx/palette';
import type { Renderer, SpriteOpts } from '../../gfx/renderer';
import { inMap, tileCx, tileCy, tileIndex, tileTx, tileTy } from '../../sim/grid';
import { rangeOf } from '../../sim/queries';
import {
  MAP_COLS,
  MAP_ROWS,
  MAP_X,
  MAP_Y,
  SEASONS,
  TILE,
  TILE_COUNT,
  WORLD_H,
  WORLD_W,
  type Season,
  type Terrain,
} from '../../sim/types';
import type { DrawLayer, World } from '../../sim/world';
import type { GameModule } from '../module';
import { viewOf } from '../view';
import { reachRect, rowSeason, shoreEdges, sweepEdge, type PxRect } from './geometry';

export { SWEEP_SECONDS, reachRect, rowSeason, shoreEdges, sweepEdge } from './geometry';

const SHIMMER_FPS = 1.5;
const CURSOR_FPS = 3;

// Ids by season index, built once so drawing never concatenates strings.
const MEADOW_IDS = SEASONS.map((s) => `tile_meadow_${s}`);
const FOREST_IDS = SEASONS.map((s) => `tile_forest_${s}`);
const WATER_IDS = SEASONS.map((s) => `tile_water_${s}`);
const ROCK_IDS = SEASONS.map((s) => `tile_rock_${s}`);

function rgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}
const REACH_FILL = rgba(GOLDLEAF.base, 0.35);

export interface SeasonShown {
  /** The season the land is turning to (drawn above the sweep edge, and everywhere once it has passed). */
  season: Season;
  /** The season still drawn below the edge. Equal to `season` when nothing is sweeping. */
  from: Season;
  /** The sweep edge, playfield px, or null when nothing is sweeping. */
  sweepY: number | null;
}

interface LandState {
  /** False until the reign's first `seasonChanged`, which sets the season without a sweep. */
  begun: boolean;
  season: Season;
  from: Season;
  /** `w.time` when the running (or last) sweep began. */
  sweepT0: number;
  shown: SeasonShown;
}

const states = new WeakMap<World, LandState>();

function stateOf(w: World): LandState {
  let s = states.get(w);
  if (!s) {
    s = {
      begun: false,
      season: w.cal.season,
      from: w.cal.season,
      sweepT0: -Infinity,
      shown: { season: w.cal.season, from: w.cal.season, sweepY: null },
    };
    states.set(w, s);
  }
  return s;
}

/**
 * What the land is drawing right now, so roofs can turn with it. The object is reused:
 * read it, don't keep it. Row by row, use `seasonAtRow`.
 */
export function seasonShown(w: World): SeasonShown {
  const s = stateOf(w);
  const out = s.shown;
  // Before the calendar has spoken (or in a world nobody wired up), the date is the truth.
  if (!s.begun) {
    out.season = out.from = w.cal.season;
    out.sweepY = null;
    return out;
  }
  out.sweepY = sweepEdge(w.time - s.sweepT0);
  out.season = s.season;
  out.from = out.sweepY === null ? s.season : s.from;
  return out;
}

/** The season plot row `ty` is drawn in this frame (the sweep turns the map a row at a time). */
export function seasonAtRow(w: World, ty: number): Season {
  const shown = seasonShown(w);
  return rowSeason(ty, shown.season, shown.from, shown.sweepY);
}

// One options object for every sprite call: the draw path allocates nothing.
const opt: SpriteOpts = { frame: 0 };

function variant(tx: number, ty: number): number {
  return (tx * 7 + ty * 13) % 2;
}

const landLayer: DrawLayer = {
  name: 'land',
  z: 0,
  draw(w, r) {
    r.rect(0, 0, WORLD_W, WORLD_H, INK);
    const terrain = w.map.terrain;
    const shown = seasonShown(w);
    const shimmer = Math.floor(w.time * SHIMMER_FPS);

    for (let ty = 0; ty < MAP_ROWS; ty++) {
      const season = rowSeason(ty, shown.season, shown.from, shown.sweepY);
      const cy = tileCy(ty);
      for (let tx = 0; tx < MAP_COLS; tx++) {
        const cx = tileCx(tx);
        if (terrain[tileIndex(tx, ty)] === 'water') {
          // Neighbouring plots shimmer out of step, so the river isn't a grid of one tile.
          opt.frame = (shimmer + tx + ty) % 2;
          r.sprite(WATER_IDS[season] as string, cx, cy, opt);
        } else {
          // Trees and crags stand on grass.
          opt.frame = variant(tx, ty);
          r.sprite(MEADOW_IDS[season] as string, cx, cy, opt);
        }
      }
    }

    for (let ty = 0; ty < MAP_ROWS; ty++) {
      for (let tx = 0; tx < MAP_COLS; tx++) {
        const edges = shoreEdges(terrain, tx, ty);
        if (edges === 0) continue;
        for (let side = 0; side < 4; side++) {
          if ((edges & (1 << side)) === 0) continue;
          opt.frame = side;
          r.sprite('tile_shore', tileCx(tx), tileCy(ty), opt);
        }
      }
    }

    // Back to front, so a crown overlaps the row above and is overlapped by the row below.
    for (let ty = 0; ty < MAP_ROWS; ty++) {
      const season = rowSeason(ty, shown.season, shown.from, shown.sweepY);
      const foot = MAP_Y + (ty + 1) * TILE;
      for (let tx = 0; tx < MAP_COLS; tx++) {
        const t = terrain[tileIndex(tx, ty)] as Terrain;
        if (t !== 'forest' && t !== 'rock') continue;
        opt.frame = variant(tx, ty);
        r.sprite((t === 'forest' ? FOREST_IDS : ROCK_IDS)[season] as string, tileCx(tx), foot, opt);
      }
    }
  },
};

function frame(r: Renderer, x: number, y: number, w: number, h: number, color: string): void {
  r.rect(x, y, w, 1, color);
  r.rect(x, y + h - 1, w, 1, color);
  r.rect(x, y + 1, 1, h - 2, color);
  r.rect(x + w - 1, y + 1, 1, h - 2, color);
}

/** Frames every neighbour of (tx, ty) that is `terrain`: the 4 orthogonal ones, or all 8 with `diag`. */
function ringNear(
  w: World,
  r: Renderer,
  tx: number,
  ty: number,
  terrain: Terrain,
  diag: boolean,
  color: string,
): void {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      if (!diag && dx !== 0 && dy !== 0) continue;
      const nx = tx + dx;
      const ny = ty + dy;
      if (!inMap(nx, ny) || w.map.terrain[tileIndex(nx, ny)] !== terrain) continue;
      frame(r, MAP_X + nx * TILE, MAP_Y + ny * TILE, TILE, TILE, color);
    }
  }
}

const rect: PxRect = { x: 0, y: 0, w: 0, h: 0 };

const cursorLayer: DrawLayer = {
  name: 'landCursor',
  z: 60,
  draw(w, r) {
    const view = viewOf(w);
    const sel = view.selected;
    if (sel < 0 || sel >= TILE_COUNT) return;
    const tx = tileTx(sel);
    const ty = tileTy(sel);
    const kind = view.preview;
    // The three that work the land show what they would work; the rest show their reach.
    if (kind === 'farm') ringNear(w, r, tx, ty, 'water', true, WATER.hot);
    else if (kind === 'woodcutter') ringNear(w, r, tx, ty, 'forest', true, GOLDLEAF.base);
    else if (kind === 'fisher') ringNear(w, r, tx, ty, 'water', false, WATER.hot);
    else if (kind !== null) {
      const range = rangeOf(w, kind);
      if (range > 0) {
        reachRect(tx, ty, range, rect);
        r.rect(rect.x, rect.y, rect.w, rect.h, REACH_FILL);
        frame(r, rect.x, rect.y, rect.w, rect.h, GOLDLEAF.dark);
      }
    }
    opt.frame = Math.floor(w.time * CURSOR_FPS) % 2;
    r.sprite('fx_cursor', tileCx(tx), tileCy(ty), opt);
  },
};

export const landModule: GameModule = {
  name: 'land',
  init(w) {
    w.events.on('seasonChanged', (e) => {
      const s = stateOf(w);
      if (!s.begun) {
        s.begun = true;
        s.season = s.from = e.season;
        return;
      }
      if (e.season === s.season) return;
      s.from = s.season;
      s.season = e.season;
      s.sweepT0 = w.time;
    });
  },
  layers: [landLayer, cursorLayer],
};
