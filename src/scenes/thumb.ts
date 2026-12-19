import { FOREST, GOLDLEAF, INK, MEADOW, mix, ROCK, VELLUM, WATER } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import { MAP_COLS, MAP_ROWS } from '../sim/types';
import { kit } from '../ui';

function plotColor(ch: string): string {
  switch (ch) {
    case 'f':
    case 'D':
      return FOREST.base;
    case '~':
    case 'L':
      return WATER.base;
    case '^':
    case 'C':
      return ROCK.base;
    case 'H':
      return GOLDLEAF.base;
    default:
      return MEADOW.base;
  }
}

/** A map as one colour per plot, row by row; washed out for a locked shire. */
export function mapColors(map: readonly string[], locked = false): string[] {
  const out: string[] = [];
  for (const row of map) {
    for (let x = 0; x < MAP_COLS; x++) {
      const c = plotColor(row.charAt(x));
      out.push(locked ? mix(c, VELLUM.shade, 0.7) : c);
    }
  }
  return out;
}

/** Outer size of a thumbnail drawn at `plot` px per plot (a 1 px frame around the map). */
export function thumbSize(plot: number): { w: number; h: number } {
  return { w: MAP_COLS * plot + 2, h: MAP_ROWS * plot + 2 };
}

/** Draws `colors` (from `mapColors`) framed in ink with its top-left at (x, y). */
export function drawThumb(
  r: Renderer,
  colors: readonly string[],
  x: number,
  y: number,
  plot: number,
  faint = false,
): void {
  r.rect(x, y, MAP_COLS * plot + 2, MAP_ROWS * plot + 2, faint ? kit.INK_FAINT : INK);
  for (let p = 0; p < colors.length; p++) {
    const px = x + 1 + (p % MAP_COLS) * plot;
    const py = y + 1 + Math.floor(p / MAP_COLS) * plot;
    r.rect(px, py, plot, plot, colors[p] as string);
  }
}
