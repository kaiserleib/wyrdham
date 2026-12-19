import { describe, expect, it } from 'vitest';
import { CAL, REIGN_SECONDS, YEAR_SECONDS } from '../../src/content/economy';
import { ERRAND_RULES } from '../../src/content/errands';
import { SHIRES } from '../../src/content/shires';
import { issue } from '../../src/sim/world';
import { idleBot, reeveBot, SKILLS, type Bot } from './bots';
import { runSim, type SimRun } from './harness';

const indexes = (run: SimRun, type: 'errandStarted' | 'errandDone'): number[] =>
  run.events
    .filter((e) => e.type === type)
    .map((e) => (JSON.parse(e.data) as { index: number }).index);

describe('errands, played', () => {
  // The bots do not read the errands yet (T30 teaches them): this is a reeve who builds a
  // sound town without being told. The one errand such a reeve misses is "Have 40 wood":
  // the bot spends wood as it comes. Nothing counts oaths until the oath sitting lands (T24).
  it('the typical reeve works down Meadowham’s chain to the oath errand', () => {
    const OATH = SHIRES.meadowham.errands!.findIndex((e) => e.need.oaths !== undefined);
    const WOOD = SHIRES.meadowham.errands!.findIndex((e) => e.need.wood !== undefined);
    expect(OATH).toBe(10);
    let reached = 0;
    for (const seed of ['e1', 'e2', 'e3', 'e4']) {
      const run = runSim(seed, reeveBot(SKILLS.typical), REIGN_SECONDS + 120);
      expect(run.result.outcome, seed).not.toBe('timeout');
      const started = indexes(run, 'errandStarted');
      const done = indexes(run, 'errandDone');
      // In order, one at a time, none twice.
      expect(started, seed).toEqual(started.map((_, i) => i));
      for (const i of done) expect(started, seed).toContain(i);
      if (!started.includes(OATH)) continue;
      reached++;
      const missed = started.filter((i) => i < OATH && !done.includes(i));
      expect(
        missed.filter((i) => i !== WOOD),
        seed,
      ).toEqual([]);
      expect(run.stats.renown, seed).toBeGreaterThan(0);
    }
    expect(reached).toBeGreaterThanOrEqual(3);
  });

  it('an idle reeve’s Meadowham reign still runs its course: each hold lets go', () => {
    let held = 0;
    const run = runSim('idle', idleBot(), REIGN_SECONDS + 4 * 20 + 2 * ERRAND_RULES.holdMax + 10, {
      onTick: (w) => {
        if (w.clockHeld) held++;
      },
    });
    expect(run.result.outcome).not.toBe('timeout');
    expect(run.result.endT).toBeGreaterThan(REIGN_SECONDS - YEAR_SECONDS);
    // The two tutorial holds, 30 s each and no more.
    expect(held / 60).toBeCloseTo(2 * ERRAND_RULES.holdMax, 0);
    expect(indexes(run, 'errandDone')).toEqual([]);
    expect(indexes(run, 'errandStarted').length).toBeGreaterThanOrEqual(4);
  });

  // "Never hold back what the shire needs past year 2": a reeve who does no more for the
  // errands than the first one (a farm, a fisher's hut) has the whole drawer by then.
  it.each(['barrowdown', 'saltmere'] as const)(
    '%s: every building is in the drawer by the end of year 2',
    (shire) => {
      const def = SHIRES[shire];
      const first = def.errands![0]!;
      const kind = first.need.building!.kind;
      const [tx, ty] = first.plots![0]!;
      const typical = reeveBot(SKILLS.typical);
      let ordered = false;
      const bot: Bot = {
        ...typical,
        decide(w) {
          if (!ordered) {
            ordered = true;
            issue(w, { type: 'build', kind, tx, ty });
          }
          typical.decide(w);
        },
      };
      let offeredAt = -1;
      const all = def.buildings.length;
      runSim('stage', bot, 2 * YEAR_SECONDS + 10, {
        shire,
        onTick: (w) => {
          if (offeredAt < 0 && w.offered.length === all) offeredAt = w.cal.dayCount;
        },
      });
      expect(offeredAt).toBeGreaterThanOrEqual(0);
      expect(offeredAt).toBeLessThan(2 * 4 * CAL.daysPerSeason);
    },
  );
});
