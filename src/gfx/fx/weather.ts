import type { Rng } from '../../engine/rng';
import { MADDER, SNOW, WHITE } from '../palette';
import type { Renderer } from '../renderer';
import { MAP_H, MAP_W, MAP_X, MAP_Y, type Season } from '../../sim/types';

/** Flakes that fall all winter. */
export const SNOW_STEADY = 26;
/** The whole snow pool: the steady flakes plus the extra ones of the first flurry. */
export const SNOW_CAPACITY = 64;
export const PETAL_CAPACITY = 24;
/** The land's sweep takes this long (land's SWEEP_SECONDS); weather follows the same edge. */
export const FLURRY_SECONDS = 1.2;
export const PETAL_SECONDS = 2;
const FADE = 0.3;
const WINTER: Season = 3;
const SPRING: Season = 0;

const MAP_BOTTOM = MAP_Y + MAP_H;

/**
 * Snow and petals over the map. Both are fixed pools made once: flakes wrap around the
 * map instead of being spawned and freed, so the weather never allocates and never grows.
 */
export class Weather {
  readonly x = new Float32Array(SNOW_CAPACITY);
  readonly y = new Float32Array(SNOW_CAPACITY);
  readonly vy = new Float32Array(SNOW_CAPACITY);
  readonly phase = new Float32Array(SNOW_CAPACITY);
  readonly px = new Float32Array(PETAL_CAPACITY);
  readonly py = new Float32Array(PETAL_CAPACITY);
  readonly pvy = new Float32Array(PETAL_CAPACITY);
  readonly pphase = new Float32Array(PETAL_CAPACITY);

  /** off: no snow. snow: winter. thaw: winter is being swept away. */
  mode: 'off' | 'snow' | 'thaw' = 'off';
  /** Seconds since the season last turned (large when it never has). */
  private t = 999;
  /** True while the turn came with a sweep, so the weather keeps to the swept side of the edge. */
  private swept = false;
  private petalT = PETAL_SECONDS;
  private clock = 0;

  /** Flakes falling right now. */
  get flakes(): number {
    if (this.mode === 'off') return 0;
    if (this.mode === 'thaw') return SNOW_STEADY;
    return this.swept && this.t < FLURRY_SECONDS + FADE ? SNOW_CAPACITY : SNOW_STEADY;
  }

  get petals(): number {
    return this.petalT < PETAL_SECONDS ? PETAL_CAPACITY : 0;
  }

  /**
   * The season turned. `sweep` is false for the reign's first season (the land does not
   * sweep then either): winter just starts snowing, spring brings no petals.
   */
  turn(season: Season, sweep: boolean, rng: Rng): void {
    const wasSnowing = this.mode === 'snow';
    if (season === WINTER) {
      if (!wasSnowing) this.scatter(rng);
      this.mode = 'snow';
    } else {
      this.mode = wasSnowing && sweep ? 'thaw' : 'off';
    }
    this.t = 0;
    this.swept = sweep;
    this.petalT = PETAL_SECONDS;
    if (season === SPRING && sweep) {
      this.petalT = 0;
      for (let i = 0; i < PETAL_CAPACITY; i++) {
        this.px[i] = MAP_X + rng.range(0, MAP_W);
        // Spread up above the map, so they keep arriving for the whole two seconds.
        this.py[i] = MAP_Y + rng.range(-70, MAP_H * 0.55);
        this.pvy[i] = rng.range(34, 60);
        this.pphase[i] = rng.range(0, Math.PI * 2);
      }
    }
  }

  update(dt: number): void {
    this.clock += dt;
    if (this.t < 999) this.t += dt;
    if (this.mode === 'thaw' && this.t >= FLURRY_SECONDS) this.mode = 'off';
    if (this.mode !== 'off') {
      const flurry = this.mode === 'snow' && this.swept && this.t < FLURRY_SECONDS + FADE;
      const n = flurry ? SNOW_CAPACITY : SNOW_STEADY;
      for (let i = 0; i < n; i++) {
        // The flurry's extra flakes come down fast; the steady ones drift.
        const fast = i >= SNOW_STEADY ? 5 : 1;
        let y = (this.y[i] as number) + (this.vy[i] as number) * fast * dt;
        let x =
          (this.x[i] as number) + Math.sin(this.clock * 1.3 + (this.phase[i] as number)) * 5 * dt;
        if (y >= MAP_BOTTOM) y -= MAP_H;
        if (x < MAP_X) x += MAP_W;
        else if (x >= MAP_X + MAP_W) x -= MAP_W;
        this.x[i] = x;
        this.y[i] = y;
      }
    }
    if (this.petalT < PETAL_SECONDS) {
      this.petalT += dt;
      for (let i = 0; i < PETAL_CAPACITY; i++) {
        this.py[i] = (this.py[i] as number) + (this.pvy[i] as number) * dt;
        this.px[i] =
          (this.px[i] as number) + Math.sin(this.clock * 4 + (this.pphase[i] as number)) * 22 * dt;
      }
    }
  }

  /** Everything stays inside the map rect: flakes wrap within it, petals outside it are skipped. */
  draw(r: Renderer, tick: number): void {
    // Where the land's sweep edge is: winter (or spring) has only arrived above it.
    const edge =
      this.swept && this.t < FLURRY_SECONDS
        ? MAP_Y + (this.t / FLURRY_SECONDS) * MAP_H
        : MAP_BOTTOM;
    if (this.mode !== 'off') {
      const thaw = this.mode === 'thaw';
      const extras = this.swept && this.t < FLURRY_SECONDS + FADE;
      // The extra flakes flicker out once the sweep has passed.
      const blink = this.t >= FLURRY_SECONDS && (tick & 1) !== 0;
      const n = !thaw && extras && !blink ? SNOW_CAPACITY : SNOW_STEADY;
      for (let i = 0; i < n; i++) {
        // Whole pixels, so nothing rounds its way out of the map.
        const y = Math.floor(this.y[i] as number);
        if (thaw ? y < edge : y >= edge - 2) continue;
        const x = Math.floor(this.x[i] as number);
        // Blue-grey under the white, so a flake still reads over snowy ground.
        if ((i & 1) === 0 && x + 3 <= MAP_X + MAP_W && y + 3 <= MAP_BOTTOM) {
          // A fat flake.
          r.rect(x, y + 2, 2, 1, SNOW.dark);
          r.rect(x + 2, y + 1, 1, 1, SNOW.dark);
          r.rect(x, y, 2, 2, WHITE);
        } else {
          if (y + 1 < MAP_BOTTOM) r.rect(x, y + 1, 1, 1, SNOW.dark);
          r.rect(x, y, 1, 1, WHITE);
        }
      }
    }
    if (this.petalT < PETAL_SECONDS) {
      if (this.petalT > PETAL_SECONDS - FADE && (tick & 1) !== 0) return;
      for (let i = 0; i < PETAL_CAPACITY; i++) {
        const x = Math.floor(this.px[i] as number);
        const y = Math.floor(this.py[i] as number);
        if (y < MAP_Y || y >= edge - 3 || x < MAP_X || x >= MAP_X + MAP_W - 3) continue;
        // Blossom: pink with a white edge, bigger than the meadow's one-pixel flowers.
        const flat = Math.sin(this.clock * 9 + (this.pphase[i] as number)) > 0;
        const pink = (i & 1) === 0 ? MADDER.hot : MADDER.light;
        if (flat) {
          r.rect(x, y, 3, 2, pink);
          r.rect(x, y, 2, 1, WHITE);
        } else {
          r.rect(x, y, 2, 3, pink);
          r.rect(x, y, 1, 2, WHITE);
        }
      }
    }
  }

  clear(): void {
    this.mode = 'off';
    this.t = 999;
    this.swept = false;
    this.petalT = PETAL_SECONDS;
  }

  private scatter(rng: Rng): void {
    for (let i = 0; i < SNOW_CAPACITY; i++) {
      this.x[i] = MAP_X + rng.range(0, MAP_W);
      this.y[i] = MAP_Y + rng.range(0, MAP_H);
      this.vy[i] = rng.range(7, 14);
      this.phase[i] = rng.range(0, Math.PI * 2);
    }
  }
}
