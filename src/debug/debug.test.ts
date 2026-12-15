import { describe, expect, it } from 'vitest';
import { DebugOverlay, percentile } from './overlay';

describe('DebugOverlay', () => {
  it('reports a window and the running total', () => {
    const o = new DebugOverlay();
    let now = 0;
    // 100 frames at 60 Hz, one 2 ms tick and a 3 ms render each; one catch-up frame of 3 ticks.
    for (let i = 0; i < 100; i++) {
      o.recordTick(2);
      if (i === 10) {
        o.recordTick(30);
        o.recordTick(30);
      }
      o.recordFrame(3, now);
      now += 1000 / 60;
    }
    const s = o.stats();
    expect(s.fps).toBeGreaterThan(59);
    expect(s.fps).toBeLessThan(62);
    expect(s.simMax).toBe(30);
    expect(s.render).toBeCloseTo(3);
    expect(s.frameMax).toBe(65);
    expect(s.run.frames).toBe(100);
    expect(s.run.ticks).toBe(102);
    expect(s.run.slowFrames).toBe(1);
    expect(s.run.frame).toBeCloseTo((100 * 5 + 60) / 100);
    o.reset();
    expect(o.stats().run.frames).toBe(0);
  });

  it('reports 95th percentiles per tick, per frame of ticks and per render', () => {
    const o = new DebugOverlay();
    // 100 frames: two 1 ms ticks each, but ten frames have 4 ms ticks and a 9 ms render.
    for (let i = 0; i < 100; i++) {
      const slow = i % 10 === 0;
      o.recordTick(slow ? 4 : 1);
      o.recordTick(slow ? 4 : 1);
      o.recordFrame(slow ? 9 : 2, i * 16);
    }
    const run = o.stats().run;
    expect(run.tickP95).toBe(4);
    expect(run.simP95).toBe(8);
    expect(run.renderP95).toBe(9);
    expect(run.frameP95).toBe(17);
    o.reset();
    expect(o.stats().run.simP95).toBe(0);
  });

  it('percentile is nearest rank over the first n samples', () => {
    const a = Float32Array.from([5, 1, 3, 2, 4, 99]);
    expect(percentile(a, 5, 0.5)).toBe(3);
    expect(percentile(a, 5, 0.95)).toBe(5);
    expect(percentile(a, 5, 0)).toBe(1);
    expect(percentile(a, 0, 0.95)).toBe(0);
  });
});
