import { expect, test, type Page } from '@playwright/test';
import {
  collectErrors,
  perfReset,
  perfStats,
  probe,
  tapSheet,
  waitForScene,
  type WorldProbe,
} from './helpers';

// The two heaviest Dev moments (design.md → Dev moments) on a mid-range phone budget:
// the dev build in headless Chromium with the CPU throttled 4x, at 1x and at 2x speed.
// Run with `PERF=1 E2E_PORT=5172 npm run e2e -- perf --trace off`; skipped otherwise.
//
// Every number is JavaScript time inside the page (`window.__perf`, src/debug/overlay.ts),
// so the budgets are per 60 Hz frame whatever rate the headless browser delivers frames
// at: one loop update (two sim steps at 2x) plus one render pass.
//
// `?god` keeps the hall standing, so the terror fights on for the whole stretch instead of
// ending the reign halfway through it (Hrimfang usually wins by 356 s).
const MOMENTS = ['?shire=wyrmfell&t=336', '?shire=saltmere&t=336'];
const THROTTLE = 4;
const SECONDS = 20;
/** These six-year reigns end at 360 s; stop short of the Yule so the judgement is not what is measured. */
const STOP_AT = 359;

const BUDGET = {
  /** Mean JavaScript per 60 Hz frame, ms. */
  frame: 16.7,
  /** 95th percentile of one update's sim, ms. */
  sim: 4,
  /** 95th percentile of one render pass, ms. */
  render: 10,
  /** Heap growth over the run, MB, measured after a forced collection at both ends. */
  heapMb: 2,
};

/** Milliseconds a fixed piece of arithmetic takes in the page: shows the throttle is real. */
function spin(page: Page): Promise<number> {
  return page.evaluate(() => {
    let best = Infinity;
    for (let run = 0; run < 5; run++) {
      const t0 = performance.now();
      let x = 0;
      for (let i = 0; i < 3_000_000; i++) x = (x + i * i) % 1000003;
      if (x >= 0) best = Math.min(best, performance.now() - t0);
    }
    return best;
  });
}

test.describe('perf', () => {
  test.skip(!process.env.PERF, 'set PERF=1 to measure');
  test.setTimeout(120_000);

  for (const moment of MOMENTS) {
    for (const speed of [1, 2]) {
      test(`${moment} at ${speed}x holds the frame budget`, async ({ page }, info) => {
        test.skip(info.project.name !== 'iphone', 'one device profile is enough');
        const errors = collectErrors(page);
        await page.goto(`/${moment}&god&mute&perf`);
        await waitForScene(page, 'GameScene');
        if (speed === 2) await tapSheet(page, 'speed');

        const cdp = await page.context().newCDPSession(page);
        const full = await spin(page);
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
        const slowdown = (await spin(page)) / full;
        const heap = async (): Promise<number> => {
          await cdp.send('HeapProfiler.collectGarbage');
          return (await cdp.send('Runtime.getHeapUsage')).usedSize;
        };
        // A second for the JIT and the sprite caches to settle.
        await page.waitForTimeout(1000);
        const heap0 = await heap();
        await perfReset(page);
        const before = await perfStats(page);
        const from = (await probe(page)) as WorldProbe;
        const t0 = Date.now();

        let now = from;
        let peak = 0;
        while (Date.now() - t0 < SECONDS * 1000 && now.time < STOP_AT) {
          await page.waitForTimeout(500);
          now = (await probe(page)) as WorldProbe;
          const s = await perfStats(page);
          peak = Math.max(peak, s.entities);
        }
        const s = await perfStats(page);
        const wall = (Date.now() - t0) / 1000;
        const heapMb = ((await heap()) - heap0) / (1024 * 1024);
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });

        const run = s.run;
        const frame = run.sim + run.render;
        const line =
          `${moment} ${speed}x: frame ${frame.toFixed(2)} ms ` +
          `(sim ${run.sim.toFixed(2)} + render ${run.render.toFixed(2)}), ` +
          `p95 sim ${run.tickP95.toFixed(2)}, p95 render ${run.renderP95.toFixed(2)}, ` +
          `worst frame ${run.frameMax.toFixed(1)}, pool overflows ${s.poolOverflows}, ` +
          `particles dropped ${s.particlesDropped - before.particlesDropped}, heap ${heapMb >= 0 ? '+' : ''}${heapMb.toFixed(2)} MB; ` +
          `${wall.toFixed(1)} s wall, reign ${from.time.toFixed(0)}..${now.time.toFixed(0)} s, ` +
          `${run.ticks} updates, ${run.frames} frames delivered, peak ${peak} foes and heroes, ` +
          `measured slowdown ${slowdown.toFixed(1)}x`;
        console.log(`PERF ${line}`);
        info.annotations.push({ type: 'perf', description: line });

        // The moment really was measured: throttled, the reign still running, a fight on.
        expect(slowdown).toBeGreaterThan(1.5);
        expect(now.phase).toBe('play');
        expect(run.ticks).toBeGreaterThan(300);
        expect(peak).toBeGreaterThan(0);

        expect(frame).toBeLessThanOrEqual(BUDGET.frame);
        expect(run.tickP95).toBeLessThanOrEqual(BUDGET.sim);
        expect(run.renderP95).toBeLessThanOrEqual(BUDGET.render);
        expect(s.poolOverflows).toBe(0);
        expect(heapMb).toBeLessThanOrEqual(BUDGET.heapMb);
        expect(errors).toEqual([]);
      });
    }
  }
});
