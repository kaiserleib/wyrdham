import { describe, expect, it } from 'vitest';
import { createRng } from '../../engine/rng';
import { MAP_H, MAP_W, MAP_X, MAP_Y } from '../../sim/types';
import {
  FLURRY_SECONDS,
  PETAL_CAPACITY,
  PETAL_SECONDS,
  SNOW_CAPACITY,
  SNOW_STEADY,
  Weather,
} from './weather';

const DT = 1 / 60;

function run(wx: Weather, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) wx.update(DT);
}

describe('Weather', () => {
  it('20 to 30 flakes fall all winter, more during the first 1.2 s, none after', () => {
    const wx = new Weather();
    const rng = createRng('wx');
    expect(SNOW_STEADY).toBeGreaterThanOrEqual(20);
    expect(SNOW_STEADY).toBeLessThanOrEqual(30);
    wx.turn(2, true, rng);
    expect(wx.flakes).toBe(0);
    wx.turn(3, true, rng);
    expect(wx.flakes).toBe(SNOW_CAPACITY);
    run(wx, FLURRY_SECONDS - 0.1);
    expect(wx.flakes).toBeGreaterThan(SNOW_STEADY);
    run(wx, 0.6);
    expect(wx.flakes).toBe(SNOW_STEADY);
    // The whole of a winter (15 s) and well past it.
    for (let i = 0; i < 60 * 40; i++) {
      wx.update(DT);
      expect(wx.flakes).toBe(SNOW_STEADY);
    }
    wx.turn(0, true, rng);
    run(wx, FLURRY_SECONDS + 0.1);
    expect(wx.flakes).toBe(0);
    expect(wx.mode).toBe('off');
  });

  it('the snow pool never grows and flakes wrap inside the map', () => {
    const wx = new Weather();
    const rng = createRng('wx');
    const arrays = [wx.x, wx.y, wx.vy, wx.phase, wx.px, wx.py, wx.pvy, wx.pphase];
    const buffers = arrays.map((a) => a.buffer);
    for (let year = 0; year < 5; year++) {
      for (const season of [0, 1, 2, 3] as const) {
        wx.turn(season, true, rng);
        for (let i = 0; i < 60 * 15; i++) {
          wx.update(DT);
          if (wx.mode === 'off') continue;
          for (let k = 0; k < SNOW_CAPACITY; k++) {
            expect(wx.x[k] as number).toBeGreaterThanOrEqual(MAP_X);
            expect(wx.x[k] as number).toBeLessThan(MAP_X + MAP_W);
            expect(wx.y[k] as number).toBeGreaterThanOrEqual(MAP_Y);
            expect(wx.y[k] as number).toBeLessThan(MAP_Y + MAP_H);
          }
        }
      }
    }
    expect([wx.x, wx.y, wx.vy, wx.phase, wx.px, wx.py, wx.pvy, wx.pphase]).toEqual(arrays);
    arrays.forEach((a, i) => expect(a.buffer).toBe(buffers[i]));
    expect(wx.x.length).toBe(SNOW_CAPACITY);
    expect(wx.px.length).toBe(PETAL_CAPACITY);
  });

  it('snow is slow', () => {
    const wx = new Weather();
    wx.turn(3, false, createRng('wx'));
    for (let k = 0; k < SNOW_STEADY; k++) expect(wx.vy[k] as number).toBeLessThanOrEqual(14);
  });

  it('petals fall for 2 s after spring comes, and not for any other season', () => {
    const wx = new Weather();
    const rng = createRng('wx');
    wx.turn(3, true, rng);
    expect(wx.petals).toBe(0);
    wx.turn(0, true, rng);
    expect(wx.petals).toBe(PETAL_CAPACITY);
    run(wx, PETAL_SECONDS - 0.1);
    expect(wx.petals).toBe(PETAL_CAPACITY);
    run(wx, 0.2);
    expect(wx.petals).toBe(0);
    wx.turn(1, true, rng);
    expect(wx.petals).toBe(0);
  });

  it('the first season of a reign comes without a flurry or petals', () => {
    const spring = new Weather();
    spring.turn(0, false, createRng('wx'));
    expect(spring.petals).toBe(0);
    const winter = new Weather();
    winter.turn(3, false, createRng('wx'));
    expect(winter.flakes).toBe(SNOW_STEADY);
  });

  it('uses only the rng it is handed, and only on a turn', () => {
    const wx = new Weather();
    const rng = createRng('wx');
    wx.turn(3, true, rng);
    const probe = rng.next();
    const again = createRng('wx');
    new Weather().turn(3, true, again);
    run(wx, 5);
    expect(again.next()).toBe(probe);
  });
});
