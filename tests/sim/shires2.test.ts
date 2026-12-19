import { describe, expect, it } from 'vitest';
import { CAL, YEAR_SECONDS } from '../../src/content/economy';
import { SHIRES } from '../../src/content/shires';
import { reignYears } from '../../src/sim/world';
import { reeveBot, SKILLS } from './bots';
import { runSim, type SimRun } from './harness';

// Shires 6 to 10 played to their end by the typical reeve. Balance is not asserted here
// (the balance ticket's table does that): only that each long reign runs clean to an end.
const NEW = ['fenwick', 'holloway', 'twyford', 'grimsdyke', 'kingsburh'] as const;

const logged = (run: SimRun, type: string): { tick: number; kind?: string; index?: number }[] =>
  run.events
    .filter((e) => e.type === type)
    .map((e) => ({ tick: e.tick, ...(JSON.parse(e.data) as { kind?: string; index?: number }) }));

describe('the five new shires, a whole reign each', () => {
  it.each(NEW)(
    '%s: the typical reeve reaches an end with nothing broken',
    (shire) => {
      const def = SHIRES[shire];
      const end = reignYears(def) * YEAR_SECONDS;
      let offeredAt = -1;
      const run = runSim('s1', reeveBot(SKILLS.typical), end + 240, {
        shire,
        onTick: (w) => {
          if (offeredAt < 0 && w.offered.length === def.buildings.length)
            offeredAt = w.cal.dayCount;
        },
      });
      // The bots do not read errands, so this is a reeve who lets most of them lie: every
      // held-back kind still joins the drawer, once each, before year 2 is out, and the
      // chain runs to its last errand.
      const staged = def.errands!.flatMap((e) => e.unlocks ?? []);
      expect(staged.length).toBeGreaterThanOrEqual(2);
      expect(
        logged(run, 'buildingUnlocked')
          .map((e) => e.kind)
          .sort(),
      ).toEqual([...staged].sort());
      expect(offeredAt).toBeGreaterThanOrEqual(0);
      expect(offeredAt).toBeLessThan(2 * 4 * CAL.daysPerSeason);
      expect(logged(run, 'errandStarted').map((e) => e.index)).toEqual(
        def.errands!.map((_, i) => i),
      );
      expect(run.result.outcome).not.toBe('timeout');
      if (run.result.outcome === 'victory') expect(run.result.endT).toBe(end);
      else expect(run.result.endT).toBeLessThan(end);
      expect(run.stats.droppedSpawns).toBe(0);
      expect(run.stats.badStores).toBe(false);
      expect(run.stats.goals).toBe(3);
      // The terror came, in the last autumn.
      expect(run.stats.terrorAt).toBeGreaterThan(end - YEAR_SECONDS);
      expect(run.events.filter((e) => e.type === 'reignEnded')).toHaveLength(1);
      expect(run.events.filter((e) => e.type === 'buildingFinished').length).toBeGreaterThan(10);
    },
    60000,
  );

  // Charter goals that hang on a held-back kind. Not balance (how often they are met is the
  // balance ticket's table): only that with the errands live a reeve can get there at all.
  const SEEDS = ['s1', 's2', 's3'];
  const expert = (shire: (typeof NEW)[number], seed: string): SimRun =>
    runSim(seed, reeveBot(SKILLS.expert), reignYears(SHIRES[shire]) * YEAR_SECONDS + 240, {
      shire,
    });

  it('fenwick: the minster the charter asks for is raised once the mason has come', () => {
    const goal = SHIRES.fenwick.charter.findIndex((g) => g.need.building?.kind === 'minster');
    expect(goal).toBeGreaterThanOrEqual(0);
    expect(SHIRES.fenwick.errands!.some((e) => e.unlocks?.includes('minster'))).toBe(true);
    let met = 0;
    for (const seed of SEEDS) {
      const run = expert('fenwick', seed);
      const mason = logged(run, 'buildingUnlocked').find((e) => e.kind === 'minster');
      const raised = logged(run, 'buildingFinished').find((e) => e.kind === 'minster');
      expect(mason, seed).toBeDefined();
      if (!raised) continue;
      expect(raised.tick, seed).toBeGreaterThan(mason!.tick);
      if (logged(run, 'charterGoalMet').some((e) => e.index === goal)) met++;
    }
    expect(met).toBeGreaterThanOrEqual(1);
  }, 60000);

  it('holloway: both dens are cleared by heroes of the held-back hide and lodge', () => {
    const goal = SHIRES.holloway.charter.findIndex((g) => g.need.lairsCleared === 2);
    expect(goal).toBeGreaterThanOrEqual(0);
    const staged = SHIRES.holloway.errands!.flatMap((e) => e.unlocks ?? []);
    expect([...staged].sort()).toEqual(['hide', 'lodge']);
    let met = 0;
    for (const seed of SEEDS) {
      const run = expert('holloway', seed);
      const hunter = logged(run, 'buildingUnlocked').find((e) => e.kind === 'hide');
      const cleared = logged(run, 'lairCleared');
      expect(hunter, seed).toBeDefined();
      for (const c of cleared) expect(c.tick, seed).toBeGreaterThan(hunter!.tick);
      if (cleared.length === 2 && logged(run, 'charterGoalMet').some((e) => e.index === goal))
        met++;
    }
    expect(met).toBeGreaterThanOrEqual(1);
  }, 60000);
});
